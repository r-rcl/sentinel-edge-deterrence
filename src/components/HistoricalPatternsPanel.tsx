"use client";

import type { MonitoringMode } from "@/lib/threat-scoring";

export interface HistoricalPatternsPanelProps {
  mode: MonitoringMode;
  activeHour: number | null;
  hotspotTagged: boolean;
}

interface HourlyBucket {
  label: string;
  startHour: number;
  endHour: number;
  incidents: number;
}

interface HighRiskCorridor {
  id: string;
  name: string;
  incidents30d: number;
  signature: string;
}

const HOURLY_DISTRIBUTIONS: Record<MonitoringMode, readonly HourlyBucket[]> = {
  HOME_PERIMETER: [
    { label: "00", startHour: 0, endHour: 1, incidents: 14 },
    { label: "02", startHour: 2, endHour: 3, incidents: 21 },
    { label: "04", startHour: 4, endHour: 5, incidents: 16 },
    { label: "06", startHour: 6, endHour: 7, incidents: 4 },
    { label: "08", startHour: 8, endHour: 9, incidents: 2 },
    { label: "10", startHour: 10, endHour: 11, incidents: 3 },
    { label: "12", startHour: 12, endHour: 13, incidents: 3 },
    { label: "14", startHour: 14, endHour: 15, incidents: 4 },
    { label: "16", startHour: 16, endHour: 17, incidents: 5 },
    { label: "18", startHour: 18, endHour: 19, incidents: 6 },
    { label: "20", startHour: 20, endHour: 21, incidents: 7 },
    { label: "22", startHour: 22, endHour: 23, incidents: 11 },
  ],
  URBAN_TRANSIT: [
    { label: "00", startHour: 0, endHour: 1, incidents: 4 },
    { label: "02", startHour: 2, endHour: 3, incidents: 2 },
    { label: "04", startHour: 4, endHour: 5, incidents: 3 },
    { label: "06", startHour: 6, endHour: 7, incidents: 9 },
    { label: "08", startHour: 8, endHour: 9, incidents: 22 },
    { label: "10", startHour: 10, endHour: 11, incidents: 10 },
    { label: "12", startHour: 12, endHour: 13, incidents: 13 },
    { label: "14", startHour: 14, endHour: 15, incidents: 11 },
    { label: "16", startHour: 16, endHour: 17, incidents: 18 },
    { label: "18", startHour: 18, endHour: 19, incidents: 28 },
    { label: "20", startHour: 20, endHour: 21, incidents: 16 },
    { label: "22", startHour: 22, endHour: 23, incidents: 7 },
  ],
};

const TOP_CORRIDORS: Record<MonitoringMode, readonly HighRiskCorridor[]> = {
  HOME_PERIMETER: [
    {
      id: "home-entry",
      name: "Front Porch / DOOR_ENTRY Alcoves",
      incidents30d: 19,
      signature: "Nocturnal dwell >15s + handle testing",
    },
    {
      id: "home-gate",
      name: "Sidewalk-to-Gate Perimeter Transitions",
      incidents30d: 11,
      signature: "00:00–05:00 stealth approach",
    },
    {
      id: "home-drive",
      name: "Unlit Driveway / Garage Aprons",
      incidents30d: 8,
      signature: "Repeated casing & vehicle checks",
    },
  ],
  URBAN_TRANSIT: [
    {
      id: "urban-central",
      name: "Av. Central Corridor // SLOW_TRAFFIC_LANE",
      incidents30d: 27,
      signature: "Gridlock sudden approach + SPRINT_TO_WALK",
    },
    {
      id: "urban-north",
      name: "Northbound Collector — Junction 14",
      incidents30d: 18,
      signature: "Window snatch during red-phase queue",
    },
    {
      id: "urban-south",
      name: "South Transit Hub — Curbside Bay",
      incidents30d: 13,
      signature: "Curb loitering + rapid sidewalk egress",
    },
  ],
};

export function HistoricalPatternsPanel({
  mode,
  activeHour,
  hotspotTagged,
}: HistoricalPatternsPanelProps) {
  const buckets = HOURLY_DISTRIBUTIONS[mode];
  const corridors = TOP_CORRIDORS[mode];
  const maxIncidents = Math.max(...buckets.map((b) => b.incidents), 1);
  const maxCorridorCount = Math.max(
    ...corridors.map((c, idx) =>
      idx === 0 && hotspotTagged ? c.incidents30d + 1 : c.incidents30d,
    ),
    1,
  );

  return (
    <section
      aria-label="Historical pattern intelligence"
      className="bg-[#0b111d] border border-slate-800 rounded-sm overflow-hidden flex flex-col"
    >
      <div className="px-3.5 py-2.5 border-b border-slate-800 bg-[#0d1524] flex items-center justify-between gap-2">
        <h2 className="text-[11px] font-mono uppercase tracking-wider text-slate-200">
          RECURRING PATTERN INTELLIGENCE
        </h2>
        <span className="text-[10px] font-mono px-1.5 py-0.5 border border-slate-700 bg-slate-900 text-slate-300 rounded-sm">
          30D ROLLING
        </span>
      </div>

      <div className="p-3.5 space-y-4">
        {/* Hourly Incident Distribution */}
        <div>
          <div className="flex items-center justify-between gap-2 mb-2.5">
            <h3 className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
              Hourly Incident Distribution
            </h3>
            {activeHour !== null && (
              <span className="text-[10px] font-mono text-amber-300">
                WINDOW: {String(activeHour).padStart(2, "0")}:00
              </span>
            )}
          </div>

          <div
            className="grid grid-cols-12 gap-1.5 items-end h-28 pt-3 px-1.5 pb-1 bg-[#070b13] border border-slate-800/90 rounded-sm"
            role="img"
            aria-label={`Hourly incident distribution for ${mode} mode`}
          >
            {buckets.map((bucket) => {
              const isActiveWindow =
                activeHour !== null &&
                activeHour >= bucket.startHour &&
                activeHour <= bucket.endHour;
              const isPeak = bucket.incidents >= maxIncidents * 0.65;
              const heightPct = Math.max(
                10,
                Math.round((bucket.incidents / maxIncidents) * 100),
              );

              return (
                <div
                  key={bucket.label}
                  className="flex flex-col items-center justify-end h-full gap-1"
                  title={`${bucket.label}:00–${String(bucket.endHour).padStart(2, "0")}:59 — ${bucket.incidents} incidents`}
                >
                  <span className="text-[9px] font-mono tabular-nums text-slate-400 leading-none">
                    {bucket.incidents}
                  </span>
                  <div className="w-full flex-1 flex items-end">
                    <div
                      style={{ height: `${heightPct}%` }}
                      className={`w-full rounded-t-[2px] transition-colors ${
                        isActiveWindow
                          ? "bg-amber-400 ring-1 ring-amber-200"
                          : isPeak
                            ? "bg-red-500/80"
                            : "bg-slate-600/80"
                      }`}
                    />
                  </div>
                  <span
                    className={`text-[9px] font-mono tabular-nums leading-none ${
                      isActiveWindow
                        ? "text-amber-300 font-bold underline"
                        : "text-slate-400"
                    }`}
                  >
                    {bucket.label}
                  </span>
                </div>
              );
            })}
          </div>
          <div className="mt-1.5 flex items-center justify-between text-[10px] font-mono text-slate-400">
            <span>
              Peak:{" "}
              {mode === "HOME_PERIMETER"
                ? "00:00–05:00 Nocturnal"
                : "08:00 & 18:00 Gridlock"}
            </span>
            <span className="text-amber-300">■ Active Event Hour</span>
          </div>
        </div>

        {/* Top High-Risk Corridors / Zones */}
        <div className="pt-2 border-t border-slate-800/80">
          <div className="flex items-center justify-between gap-2 mb-2.5">
            <h3 className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
              Top High-Risk Corridors &amp; Zones
            </h3>
            {hotspotTagged && (
              <span className="text-[10px] font-mono px-1.5 py-0.5 bg-red-950/90 border border-red-500/70 text-red-200 rounded-sm">
                +1 LIVE HOTSPOT TAG
              </span>
            )}
          </div>

          <ul className="space-y-2.5">
            {corridors.map((corridor, idx) => {
              const count =
                idx === 0 && hotspotTagged
                  ? corridor.incidents30d + 1
                  : corridor.incidents30d;
              const widthPct = Math.round((count / maxCorridorCount) * 100);
              const isTaggedTop = idx === 0 && hotspotTagged;

              return (
                <li
                  key={corridor.id}
                  className={`p-2 rounded-sm border ${
                    isTaggedTop
                      ? "bg-red-950/30 border-red-500/60"
                      : "bg-[#070b13] border-slate-800/90"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-medium text-slate-100 leading-snug">
                      {idx + 1}. {corridor.name}
                    </span>
                    <span className="text-xs font-mono tabular-nums text-amber-300 shrink-0">
                      {count} evt
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {corridor.signature}
                  </p>
                  <div className="mt-1.5 h-1.5 w-full bg-slate-900 rounded-full overflow-hidden">
                    <div
                      style={{ width: `${widthPct}%` }}
                      className={`h-full rounded-full ${
                        isTaggedTop
                          ? "bg-red-500"
                          : idx === 0
                            ? "bg-amber-500"
                            : "bg-slate-500"
                      }`}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        </div>

        {/* Proactive Intelligence Takeaway */}
        <p className="text-[11px] text-slate-400 border-t border-slate-800/80 pt-2.5 leading-relaxed">
          <span className="font-mono text-slate-200 uppercase">
            Proactive Intel:
          </span>{" "}
          Edge-tagged behavioral sequences convert passive video feeds into
          predictive patrol scheduling and localized deterrence thresholds.
        </p>
      </div>
    </section>
  );
}
