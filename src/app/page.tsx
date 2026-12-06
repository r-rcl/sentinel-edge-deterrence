"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { HistoricalPatternsPanel } from "@/components/HistoricalPatternsPanel";
import { TacticalZoneMap } from "@/components/TacticalZoneMap";
import { DEMO_SCENARIOS } from "@/lib/demo-scenarios";
import {
  evaluateEventSequence,
  type CameraEvent,
  type ThreatAssessment,
  type ThreatLevel,
  type TriggeredAction,
} from "@/lib/threat-scoring";

interface TriageBrief {
  summary: string;
  recommendedAction: string;
  confidenceNote: string;
  source: "llm" | "deterministic-fallback";
}

const STEP_INTERVAL_MS = 1500;
const SCENARIO_LETTERS = ["A", "B", "C"] as const;

interface ThreatStyleConfig {
  label: string;
  symbol: string;
  strokeHex: string;
  textClass: string;
  badgeClass: string;
  borderClass: string;
}

const THREAT_STYLES: Record<ThreatLevel, ThreatStyleConfig> = {
  NORMAL: {
    label: "NORMAL",
    symbol: "●",
    strokeHex: "#10b981",
    textClass: "text-emerald-400",
    badgeClass: "bg-emerald-950/80 border-emerald-500/60 text-emerald-200",
    borderClass: "border-emerald-500/40",
  },
  LEVEL_1_WARNING: {
    label: "LEVEL 1 // WARNING",
    symbol: "▲",
    strokeHex: "#f59e0b",
    textClass: "text-amber-400",
    badgeClass: "bg-amber-950/80 border-amber-500/60 text-amber-200",
    borderClass: "border-amber-500/50",
  },
  LEVEL_2_DETERRENCE: {
    label: "LEVEL 2 // DETERRENCE",
    symbol: "◆",
    strokeHex: "#f97316",
    textClass: "text-orange-400",
    badgeClass: "bg-orange-950/80 border-orange-500/60 text-orange-200",
    borderClass: "border-orange-500/60",
  },
  LEVEL_3_CRITICAL: {
    label: "LEVEL 3 // CRITICAL",
    symbol: "■",
    strokeHex: "#ef4444",
    textClass: "text-red-400",
    badgeClass: "bg-red-950/90 border-red-500/75 text-red-100",
    borderClass: "border-red-500/70",
  },
};

interface ActionMetadata {
  category: string;
  detail: string;
  severity: "warning" | "deterrence" | "critical";
}

const ACTION_METADATA: Record<TriggeredAction, ActionMetadata> = {
  FLOODLIGHTS_ON: {
    category: "PHYSICAL DETERRENCE",
    detail:
      "Activated perimeter LED floodlights (3,200 lm) across entry zone.",
    severity: "deterrence",
  },
  DETERRENCE_VOICE_WARNING: {
    category: "AUDIO DETERRENCE",
    detail:
      "Broadcast automated perimeter warning: area under active recording.",
    severity: "deterrence",
  },
  LOCAL_SIREN_ACTIVE: {
    category: "ACOUSTIC ALARM",
    detail:
      "Engaged 110 dB local deterrent siren at roofline beacon without human sign-off.",
    severity: "critical",
  },
  INCIDENT_MONITORING_FLAGGED: {
    category: "CORRIDOR TELEMETRY",
    detail:
      "Flagged traffic corridor stream for elevated behavioral monitoring.",
    severity: "warning",
  },
  HOTSPOT_PATTERN_TAGGED: {
    category: "PATTERN ENGINE",
    detail:
      "Appended behavioral signature to 30-day hotspot corridor index.",
    severity: "deterrence",
  },
  DISPATCH_PRE_ALERT: {
    category: "DISPATCH QUEUE",
    detail:
      "Staged priority pre-alert packet with frame telemetry for nearest unit.",
    severity: "deterrence",
  },
  DISPATCH_ALERT_SENT: {
    category: "REAL-TIME DISPATCH",
    detail:
      "Transmitted autonomous dispatch alert with corridor coordinates & evasion vector.",
    severity: "critical",
  },
};

export default function CommandCenterPage() {
  const [selectedScenarioId, setSelectedScenarioId] = useState<string>(
    DEMO_SCENARIOS[0].id,
  );
  const [visibleCount, setVisibleCount] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [triageBrief, setTriageBrief] = useState<TriageBrief | null>(null);
  const [triageLoading, setTriageLoading] = useState<boolean>(false);
  const [triageError, setTriageError] = useState<string | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);
  const lastAutoTriggerKeyRef = useRef<string | null>(null);

  const selectedScenario = useMemo(
    () =>
      DEMO_SCENARIOS.find((s) => s.id === selectedScenarioId) ??
      DEMO_SCENARIOS[0],
    [selectedScenarioId],
  );

  const totalEvents = selectedScenario.events.length;

  useEffect(() => {
    if (!isPlaying) return;

    const timer = window.setInterval(() => {
      setVisibleCount((prev) => {
        if (prev >= totalEvents) {
          setIsPlaying(false);
          return prev;
        }
        const next = prev + 1;
        if (next >= totalEvents) {
          setIsPlaying(false);
        }
        return next;
      });
    }, STEP_INTERVAL_MS);

    return () => {
      window.clearInterval(timer);
    };
  }, [isPlaying, totalEvents]);

  const visibleEvents = useMemo(
    () => selectedScenario.events.slice(0, visibleCount),
    [selectedScenario.events, visibleCount],
  );

  const assessment = useMemo(
    () => evaluateEventSequence(visibleEvents),
    [visibleEvents],
  );

  const threatStyle = THREAT_STYLES[assessment.threatLevel];
  const latestEvent =
    visibleEvents.length > 0
      ? visibleEvents[visibleEvents.length - 1]
      : null;

  const arcRadius = 86;
  const arcCircumference = Math.PI * arcRadius;
  const arcOffset = arcCircumference * (1 - assessment.riskScore / 100);

  const clearTriageState = useCallback(() => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    lastAutoTriggerKeyRef.current = null;
    setTriageBrief(null);
    setTriageLoading(false);
    setTriageError(null);
  }, []);

  const requestTriageBrief = useCallback(
    async (
      eventsToEvaluate: CameraEvent[],
      assessmentToEvaluate: ThreatAssessment,
      title: string,
    ) => {
      if (eventsToEvaluate.length === 0) return;

      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;

      setTriageLoading(true);
      setTriageError(null);

      try {
        const response = await fetch("/api/triage", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            events: eventsToEvaluate,
            assessment: assessmentToEvaluate,
            scenarioTitle: title,
          }),
          signal: controller.signal,
        });

        const payload = (await response.json()) as
          | TriageBrief
          | { error?: string };

        if (!response.ok) {
          const message =
            "error" in payload && typeof payload.error === "string"
              ? payload.error
              : `Triage request failed (${response.status}).`;
          throw new Error(message);
        }

        if (!controller.signal.aborted) {
          setTriageBrief(payload as TriageBrief);
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        if (!controller.signal.aborted) {
          setTriageError(
            err instanceof Error
              ? err.message
              : "Failed to synthesize incident triage brief.",
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setTriageLoading(false);
        }
      }
    },
    [],
  );

  useEffect(() => {
    if (
      visibleEvents.length > 0 &&
      (assessment.threatLevel === "LEVEL_2_DETERRENCE" ||
        assessment.threatLevel === "LEVEL_3_CRITICAL")
    ) {
      const triggerKey = `${selectedScenario.id}:${assessment.threatLevel}`;
      if (lastAutoTriggerKeyRef.current !== triggerKey) {
        lastAutoTriggerKeyRef.current = triggerKey;
        void requestTriageBrief(
          visibleEvents,
          assessment,
          selectedScenario.name,
        );
      }
    }
  }, [
    assessment,
    requestTriageBrief,
    selectedScenario.id,
    selectedScenario.name,
    visibleEvents,
  ]);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  const handleSelectScenario = (scenarioId: string) => {
    setIsPlaying(false);
    setSelectedScenarioId(scenarioId);
    setVisibleCount(0);
    clearTriageState();
  };

  const handleRunOrPause = () => {
    if (isPlaying) {
      setIsPlaying(false);
      return;
    }
    if (visibleCount === 0 || visibleCount >= totalEvents) {
      clearTriageState();
      setVisibleCount(1);
    }
    setIsPlaying(true);
  };

  const handleReset = () => {
    setIsPlaying(false);
    setVisibleCount(0);
    clearTriageState();
  };

  const playbackStatusLabel = isPlaying
    ? `REPLAYING STEP ${visibleCount}/${totalEvents}`
    : visibleCount >= totalEvents
      ? `SEQUENCE COMPLETE (${totalEvents}/${totalEvents})`
      : visibleCount > 0
        ? `PAUSED AT STEP ${visibleCount}/${totalEvents}`
        : `STANDBY (0/${totalEvents})`;

  return (
    <div className="min-h-screen bg-[#06090f] text-slate-100 flex flex-col">
      {/* Top Header */}
      <header className="border-b border-slate-800 bg-[#080d16] px-4 lg:px-6 py-3">
        <div className="max-w-[1680px] mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className="w-2.5 h-7 bg-amber-400 rounded-[1px]"
              aria-hidden="true"
            />
            <div>
              <h1 className="text-sm sm:text-base font-mono font-semibold tracking-wider text-slate-50">
                SENTINEL EDGE // Active Deterrence &amp; Pattern Engine
              </h1>
              <p className="text-[11px] font-mono text-slate-400">
                ON-DEVICE BEHAVIORAL TELEMETRY • DETERMINISTIC RISK ENGINE
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 px-3 py-1.5 bg-[#0b111d] border border-emerald-500/40 rounded-sm">
            <span
              className="inline-block w-2 h-2 rounded-full bg-emerald-400"
              aria-hidden="true"
            />
            <span className="text-[11px] font-mono tracking-wide text-emerald-300">
              EDGE NODE: ONLINE • LATENCY 14ms • OFFLINE QUEUE READY
            </span>
          </div>
        </div>
      </header>

      {/* Scenario Controls Bar */}
      <section
        aria-label="Simulation scenario controls"
        className="border-b border-slate-800 bg-[#0a101b] px-4 lg:px-6 py-3"
      >
        <div className="max-w-[1680px] mx-auto flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 flex-1">
            {DEMO_SCENARIOS.map((scenario, idx) => {
              const isSelected = scenario.id === selectedScenario.id;
              return (
                <button
                  key={scenario.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => handleSelectScenario(scenario.id)}
                  className={`text-left px-3 py-2 rounded-sm border transition-colors cursor-pointer ${
                    isSelected
                      ? "bg-[#121c2e] border-amber-400 text-slate-50"
                      : "bg-[#070b13] border-slate-800 text-slate-300 hover:border-slate-600 hover:text-slate-100"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-mono uppercase tracking-wider text-amber-300">
                      SCENARIO {SCENARIO_LETTERS[idx]}
                    </span>
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded-sm bg-slate-900 border border-slate-700 text-slate-300">
                      {scenario.mode}
                    </span>
                  </div>
                  <div className="text-xs font-medium mt-1 truncate">
                    {scenario.name}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <span className="text-[11px] font-mono tabular-nums px-2.5 py-1.5 bg-[#070b13] border border-slate-800 text-slate-300 rounded-sm">
              {playbackStatusLabel}
            </span>
            <button
              type="button"
              onClick={handleRunOrPause}
              className="px-4 py-2 rounded-sm border border-amber-400 bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 text-xs font-mono uppercase tracking-wider font-semibold transition-colors cursor-pointer"
            >
              {isPlaying ? "Pause" : "Run Simulation"}
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="px-3.5 py-2 rounded-sm border border-slate-700 bg-[#070b13] hover:border-slate-500 text-slate-200 text-xs font-mono uppercase tracking-wider transition-colors cursor-pointer"
            >
              Reset
            </button>
          </div>
        </div>
      </section>

      {/* Main 3-Column Tactical Grid */}
      <main className="flex-1 px-4 lg:px-6 py-4">
        <div className="max-w-[1680px] mx-auto grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
          {/* LEFT COLUMN: TacticalZoneMap + Step Briefing */}
          <div className="xl:col-span-5 space-y-4">
            <TacticalZoneMap
              mode={selectedScenario.mode}
              locationLabel={selectedScenario.locationLabel}
              activeEvents={visibleEvents}
              assessment={assessment}
              isSimulating={isPlaying}
            />

            {/* Scenario Briefing & Step Progress Strip */}
            <section
              aria-label="Scenario sequence progress"
              className="bg-[#0b111d] border border-slate-800 rounded-sm p-3.5 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-[11px] font-mono uppercase tracking-wider text-slate-300">
                  ACTIVE SCENARIO BRIEF // {selectedScenario.name}
                </h2>
                <span className="text-[10px] font-mono text-slate-400 tabular-nums">
                  {totalEvents} EVENTS @ 1.5s STEP
                </span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                {selectedScenario.summary}
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {selectedScenario.events.map((evt, idx) => {
                  const arrived = idx < visibleCount;
                  const isCurrent = idx === visibleCount - 1;
                  return (
                    <button
                      key={evt.id}
                      type="button"
                      onClick={() => {
                        setIsPlaying(false);
                        setVisibleCount(idx + 1);
                      }}
                      className={`px-2 py-1.5 rounded-sm border text-left transition-colors cursor-pointer ${
                        isCurrent
                          ? "bg-amber-500/15 border-amber-400 text-amber-100"
                          : arrived
                            ? "bg-[#111b2d] border-slate-600 text-slate-200"
                            : "bg-[#070b13] border-slate-800 text-slate-500 hover:border-slate-700"
                      }`}
                    >
                      <div className="text-[10px] font-mono uppercase">
                        STEP {idx + 1}
                      </div>
                      <div className="text-[11px] font-mono tabular-nums">
                        {evt.timestamp}
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          </div>

          {/* CENTER COLUMN: Risk Score Gauge + Live Event Feed + Autonomous Deterrence Log */}
          <div className="xl:col-span-4 space-y-4">
            {/* Risk Score Gauge */}
            <section
              aria-label="Live risk score gauge"
              className={`bg-[#0b111d] border ${threatStyle.borderClass} rounded-sm overflow-hidden`}
            >
              <div className="px-3.5 py-2.5 border-b border-slate-800 bg-[#0d1524] flex items-center justify-between gap-2">
                <h2 className="text-[11px] font-mono uppercase tracking-wider text-slate-200">
                  BEHAVIORAL RISK SCORE
                </h2>
                <span
                  className={`text-[10px] font-mono px-2 py-0.5 rounded-sm border font-semibold ${threatStyle.badgeClass}`}
                >
                  <span aria-hidden="true" className="mr-1">
                    {threatStyle.symbol}
                  </span>
                  {threatStyle.label}
                </span>
              </div>

              <div className="p-4 flex flex-col items-center">
                <div className="relative w-full max-w-[230px]">
                  <svg
                    viewBox="0 0 220 124"
                    role="img"
                    aria-label={`Risk score ${assessment.riskScore} out of 100, threat level ${threatStyle.label}`}
                    className="w-full h-auto block"
                  >
                    {/* Track Arc */}
                    <path
                      d="M 24 106 A 86 86 0 0 1 196 106"
                      fill="none"
                      stroke="#1e293b"
                      strokeWidth="14"
                      strokeLinecap="butt"
                    />
                    {/* Active Score Arc */}
                    <path
                      d="M 24 106 A 86 86 0 0 1 196 106"
                      fill="none"
                      stroke={threatStyle.strokeHex}
                      strokeWidth="14"
                      strokeLinecap="butt"
                      strokeDasharray={arcCircumference}
                      strokeDashoffset={arcOffset}
                      style={{
                        transition:
                          "stroke-dashoffset 450ms ease-out, stroke 300ms ease-out",
                      }}
                    />
                    <text
                      x="110"
                      y="86"
                      textAnchor="middle"
                      fill="#f8fafc"
                      fontSize="36"
                      fontFamily="monospace"
                      fontWeight="700"
                    >
                      {assessment.riskScore}
                    </text>
                    <text
                      x="110"
                      y="108"
                      textAnchor="middle"
                      fill="#94a3b8"
                      fontSize="10"
                      fontFamily="monospace"
                      letterSpacing="1.5"
                    >
                      INDEX / 100
                    </text>
                  </svg>
                </div>

                {/* Threshold Legend */}
                <div className="w-full grid grid-cols-4 gap-1 mt-2 pt-2.5 border-t border-slate-800/80 text-center font-mono text-[10px]">
                  <div className="px-1 py-1 rounded-sm bg-emerald-950/40 border border-emerald-500/30 text-emerald-300">
                    0–39 NORM
                  </div>
                  <div className="px-1 py-1 rounded-sm bg-amber-950/40 border border-amber-500/30 text-amber-300">
                    40–69 L1
                  </div>
                  <div className="px-1 py-1 rounded-sm bg-orange-950/40 border border-orange-500/30 text-orange-300">
                    70–89 L2
                  </div>
                  <div className="px-1 py-1 rounded-sm bg-red-950/40 border border-red-500/30 text-red-300">
                    90–100 L3
                  </div>
                </div>
              </div>
            </section>

            {/* Live Event Feed Timeline */}
            <section
              aria-label="Live camera event feed"
              className="bg-[#0b111d] border border-slate-800 rounded-sm overflow-hidden"
            >
              <div className="px-3.5 py-2.5 border-b border-slate-800 bg-[#0d1524] flex items-center justify-between gap-2">
                <h2 className="text-[11px] font-mono uppercase tracking-wider text-slate-200">
                  LIVE EVENT TELEMETRY FEED
                </h2>
                <span className="text-[10px] font-mono text-slate-400 tabular-nums">
                  {visibleEvents.length} / {totalEvents} EVENTS
                </span>
              </div>

              <div
                aria-live="polite"
                className="p-3 space-y-2 max-h-[300px] overflow-y-auto"
              >
                {visibleEvents.length === 0 ? (
                  <div className="p-4 border border-dashed border-slate-800 rounded-sm text-center bg-[#070b13]">
                    <p className="text-xs font-mono text-slate-400">
                      NO EVENTS RECEIVED — PRESS &quot;RUN SIMULATION&quot; TO
                      INGEST STREAM
                    </p>
                  </div>
                ) : (
                  visibleEvents.map((event, idx) => {
                    const isLatest = idx === visibleEvents.length - 1;
                    return (
                      <article
                        key={event.id}
                        className={`p-2.5 rounded-sm border ${
                          isLatest
                            ? "bg-[#111b2d] border-amber-500/70"
                            : "bg-[#070b13] border-slate-800"
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] font-mono px-1.5 py-0.5 bg-slate-900 border border-slate-700 text-slate-200 rounded-sm">
                              E{idx + 1}
                            </span>
                            <span className="text-xs font-mono tabular-nums text-amber-300">
                              {event.timestamp}
                            </span>
                          </div>
                          <span className="text-[10px] font-mono text-slate-300">
                            {event.zoneType}
                          </span>
                        </div>
                        <p className="text-xs text-slate-200 mt-1.5 leading-snug">
                          {event.description}
                        </p>
                        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10px] font-mono">
                          <span className="px-1.5 py-0.5 bg-slate-900 border border-slate-800 text-slate-300 rounded-sm tabular-nums">
                            DWELL: {event.dwellSeconds}s
                          </span>
                          <span className="px-1.5 py-0.5 bg-slate-900 border border-slate-800 text-slate-300 rounded-sm">
                            {event.speedShift}
                          </span>
                          {event.doorInteraction && (
                            <span className="px-1.5 py-0.5 bg-red-950/90 border border-red-500/70 text-red-200 rounded-sm font-semibold">
                              DOOR INTERACTION: TRUE
                            </span>
                          )}
                        </div>
                      </article>
                    );
                  })
                )}
              </div>
            </section>

            {/* Autonomous Deterrence Log */}
            <section
              aria-label="Autonomous deterrence log"
              className="bg-[#0b111d] border border-slate-800 rounded-sm overflow-hidden"
            >
              <div className="px-3.5 py-2.5 border-b border-slate-800 bg-[#0d1524] flex items-center justify-between gap-2">
                <h2 className="text-[11px] font-mono uppercase tracking-wider text-slate-200">
                  AUTONOMOUS DETERRENCE LOG
                </h2>
                <span className="text-[10px] font-mono text-slate-400">
                  ZERO HUMAN INTERVENTION
                </span>
              </div>

              <div className="p-3 space-y-2">
                {assessment.triggeredActions.length === 0 ? (
                  <div className="p-3 rounded-sm border border-slate-800 bg-[#070b13] flex items-center justify-between gap-2">
                    <span className="text-xs font-mono text-emerald-300">
                      ● PASSIVE MODE — NO DETERRENCE ACTIONS TRIGGERED
                    </span>
                  </div>
                ) : (
                  assessment.triggeredActions.map((action) => {
                    const meta = ACTION_METADATA[action];
                    const severityClass =
                      meta.severity === "critical"
                        ? "bg-red-950/40 border-red-500/70 text-red-100"
                        : meta.severity === "deterrence"
                          ? "bg-amber-950/35 border-amber-500/60 text-amber-100"
                          : "bg-slate-900 border-slate-700 text-slate-100";

                    return (
                      <div
                        key={action}
                        className={`p-2.5 rounded-sm border ${severityClass}`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-mono font-semibold">
                            {action}
                          </span>
                          <span className="text-[10px] font-mono opacity-85">
                            {latestEvent?.timestamp ?? "—"}
                          </span>
                        </div>
                        <div className="text-[10px] font-mono uppercase tracking-wider opacity-80 mt-0.5">
                          {meta.category} • AUTONOMOUS
                        </div>
                        <p className="text-xs mt-1 opacity-95 leading-snug">
                          {meta.detail}
                        </p>
                      </div>
                    );
                  })
                )}
              </div>
            </section>

            {/* AI Incident Triage Brief */}
            <section
              aria-label="AI incident triage brief"
              className="bg-[#0b111d] border border-slate-800 rounded-sm overflow-hidden"
            >
              <div className="px-3.5 py-2.5 border-b border-slate-800 bg-[#0d1524] flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <h2 className="text-[11px] font-mono uppercase tracking-wider text-slate-200">
                    AI INCIDENT TRIAGE BRIEF
                  </h2>
                  {triageBrief && (
                    <span
                      className={`text-[10px] font-mono px-1.5 py-0.5 rounded-sm border ${
                        triageBrief.source === "llm"
                          ? "bg-emerald-950/80 border-emerald-500/60 text-emerald-200"
                          : "bg-amber-950/70 border-amber-500/50 text-amber-200"
                      }`}
                    >
                      {triageBrief.source === "llm"
                        ? "● LLM GROUNDED"
                        : "◆ EDGE FALLBACK ENGINE"}
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  disabled={visibleEvents.length === 0 || triageLoading}
                  onClick={() =>
                    void requestTriageBrief(
                      visibleEvents,
                      assessment,
                      selectedScenario.name,
                    )
                  }
                  className="px-2.5 py-1 rounded-sm border border-sky-500/60 bg-sky-500/15 hover:bg-sky-500/25 disabled:opacity-45 disabled:cursor-not-allowed text-sky-200 text-[10px] font-mono uppercase tracking-wider transition-colors cursor-pointer"
                >
                  {triageLoading ? "Synthesizing…" : "Generate AI Brief"}
                </button>
              </div>

              <div className="p-3 space-y-2.5" aria-live="polite">
                {triageLoading && (
                  <div className="p-3 rounded-sm border border-sky-500/40 bg-[#070b13] text-xs font-mono text-sky-300">
                    SYNTHESIZING GROUNDED BRIEF FROM EDGE TELEMETRY…
                  </div>
                )}

                {triageError && !triageLoading && (
                  <div
                    role="alert"
                    className="p-3 rounded-sm border border-red-500/70 bg-red-950/40 text-xs font-mono text-red-200"
                  >
                    {triageError}
                  </div>
                )}

                {!triageLoading && !triageError && triageBrief && (
                  <div className="space-y-2.5">
                    <div className="p-2.5 rounded-sm bg-[#070b13] border border-slate-800">
                      <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
                        Behavioral Assessment
                      </div>
                      <p className="text-xs text-slate-100 mt-1 leading-relaxed">
                        {triageBrief.summary}
                      </p>
                    </div>

                    <div className="p-2.5 rounded-sm bg-[#070b13] border border-slate-800">
                      <div className="text-[10px] font-mono uppercase tracking-wider text-amber-300">
                        Recommended Action
                      </div>
                      <p className="text-xs text-slate-100 mt-1 leading-relaxed">
                        {triageBrief.recommendedAction}
                      </p>
                    </div>

                    <div className="px-2.5 py-2 rounded-sm bg-slate-900/70 border border-slate-800 text-[11px] font-mono text-slate-300 leading-snug">
                      {triageBrief.confidenceNote}
                    </div>
                  </div>
                )}

                {!triageLoading && !triageError && !triageBrief && (
                  <div className="p-3 rounded-sm border border-dashed border-slate-800 bg-[#070b13]">
                    <p className="text-xs font-mono text-slate-400 leading-relaxed">
                      Auto-generates at LEVEL 2 / LEVEL 3, or press
                      &quot;Generate AI Brief&quot; after ingesting at least one
                      telemetry event.
                    </p>
                  </div>
                )}
              </div>
            </section>
          </div>

          {/* RIGHT COLUMN: Matched Behavioral Patterns + HistoricalPatternsPanel */}
          <div className="xl:col-span-3 space-y-4">
            <section
              aria-label="Matched behavioral patterns"
              className="bg-[#0b111d] border border-slate-800 rounded-sm overflow-hidden"
            >
              <div className="px-3.5 py-2.5 border-b border-slate-800 bg-[#0d1524] flex items-center justify-between gap-2">
                <h2 className="text-[11px] font-mono uppercase tracking-wider text-slate-200">
                  MATCHED BEHAVIORAL PATTERNS
                </h2>
                <span className="text-[10px] font-mono text-slate-400 tabular-nums">
                  {assessment.matchedPatterns.length} RULES
                </span>
              </div>

              <div className="p-3 space-y-2">
                {visibleEvents.length === 0 ? (
                  <p className="text-xs font-mono text-slate-400 p-2 bg-[#070b13] border border-slate-800 rounded-sm">
                    Rule engine idle. Start simulation to evaluate behavioral
                    sequence.
                  </p>
                ) : (
                  <>
                    <div className="px-2.5 py-1.5 rounded-sm bg-[#070b13] border border-slate-800 flex items-center justify-between text-[11px] font-mono text-slate-300">
                      <span>BASELINE SEQUENCE FLOOR</span>
                      <span className="text-slate-100">+10</span>
                    </div>

                    {assessment.matchedPatterns.length === 0 ? (
                      <div className="px-2.5 py-2 rounded-sm bg-emerald-950/35 border border-emerald-500/40 text-xs font-mono text-emerald-200">
                        ● NO RISK PATTERNS TRIGGERED — BENIGN BEHAVIORAL PROFILE
                      </div>
                    ) : (
                      <ul className="space-y-1.5">
                        {assessment.matchedPatterns.map((pattern) => (
                          <li
                            key={pattern}
                            className="p-2 rounded-sm bg-amber-950/25 border border-amber-500/50 text-xs font-mono text-amber-100 leading-snug"
                          >
                            {pattern}
                          </li>
                        ))}
                      </ul>
                    )}
                  </>
                )}
              </div>
            </section>

            <HistoricalPatternsPanel
              mode={selectedScenario.mode}
              activeHour={
                latestEvent
                  ? latestEvent.hour
                  : (selectedScenario.events[0]?.hour ?? null)
              }
              hotspotTagged={assessment.triggeredActions.includes(
                "HOTSPOT_PATTERN_TAGGED",
              )}
            />
          </div>
        </div>
      </main>
    </div>
  );
}
