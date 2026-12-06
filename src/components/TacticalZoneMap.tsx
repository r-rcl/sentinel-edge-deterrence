"use client";

import { useId } from "react";
import type {
  CameraEvent,
  MonitoringMode,
  ThreatAssessment,
} from "@/lib/threat-scoring";

export interface TacticalZoneMapProps {
  mode: MonitoringMode;
  locationLabel: string;
  activeEvents: CameraEvent[];
  assessment: ThreatAssessment;
  isSimulating: boolean;
}

interface PlotPoint {
  x: number;
  y: number;
  event: CameraEvent;
  index: number;
}

function getHomePoints(events: CameraEvent[]): PlotPoint[] {
  return events.map((event, index) => {
    if (event.zoneType === "DOOR_ENTRY") {
      if (event.doorInteraction) {
        return { x: 280, y: 118, event, index };
      }
      if (event.dwellSeconds > 15) {
        return { x: 298, y: 146, event, index };
      }
      return { x: 262, y: 164, event, index };
    }
    if (event.zoneType === "SIDEWALK") {
      return {
        x: index === 0 ? 132 : 422,
        y: 316,
        event,
        index,
      };
    }
    return { x: 280, y: 224, event, index };
  });
}

function getUrbanPoints(events: CameraEvent[]): PlotPoint[] {
  return events.map((event, index) => {
    if (event.speedShift === "SPRINT_TO_WALK") {
      return { x: 472, y: 298, event, index };
    }
    if (event.doorInteraction) {
      return { x: 266, y: 202, event, index };
    }
    if (event.speedShift === "SUDDEN_APPROACH") {
      return { x: 238, y: 218, event, index };
    }
    if (event.zoneType === "SLOW_TRAFFIC_LANE") {
      return { x: 174, y: 252, event, index };
    }
    return { x: 118, y: 292, event, index };
  });
}

function getThreatStrokeColor(assessment: ThreatAssessment): string {
  switch (assessment.threatLevel) {
    case "LEVEL_3_CRITICAL":
      return "#ef4444";
    case "LEVEL_2_DETERRENCE":
      return "#f97316";
    case "LEVEL_1_WARNING":
      return "#f59e0b";
    default:
      return "#10b981";
  }
}

export function TacticalZoneMap({
  mode,
  locationLabel,
  activeEvents,
  assessment,
  isSimulating,
}: TacticalZoneMapProps) {
  const uid = useId().replace(/:/g, "");
  const gridPatternId = `grid-${uid}`;
  const arrowMarkerId = `arrow-${uid}`;
  const sprintArrowId = `sprint-arrow-${uid}`;
  const floodlightGradId = `flood-${uid}`;

  const latestEvent =
    activeEvents.length > 0 ? activeEvents[activeEvents.length - 1] : null;

  const hasFloodlights =
    assessment.triggeredActions.includes("FLOODLIGHTS_ON");
  const hasSiren = assessment.triggeredActions.includes("LOCAL_SIREN_ACTIVE");
  const hasVoiceWarning = assessment.triggeredActions.includes(
    "DETERRENCE_VOICE_WARNING",
  );
  const hasDispatch = assessment.triggeredActions.includes(
    "DISPATCH_ALERT_SENT",
  );
  const hasHotspot = assessment.triggeredActions.includes(
    "HOTSPOT_PATTERN_TAGGED",
  );

  const threatColor = getThreatStrokeColor(assessment);
  const points =
    mode === "HOME_PERIMETER"
      ? getHomePoints(activeEvents)
      : getUrbanPoints(activeEvents);
  const latestPoint = points.length > 0 ? points[points.length - 1] : null;

  const activeDoorEntry = latestEvent?.zoneType === "DOOR_ENTRY";
  const activeSlowLane = latestEvent?.zoneType === "SLOW_TRAFFIC_LANE";
  const activeSidewalk = latestEvent?.zoneType === "SIDEWALK";

  return (
    <section
      aria-label="Spatial zone schematic"
      className="bg-[#0b111d] border border-slate-800 rounded-sm overflow-hidden flex flex-col"
    >
      {/* Top Telemetry Bar */}
      <div className="px-3.5 py-2.5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-[#0d1524]">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={`inline-block w-2 h-2 rounded-full shrink-0 ${
              isSimulating
                ? "bg-amber-400"
                : latestEvent
                  ? "bg-emerald-400"
                  : "bg-slate-500"
            }`}
            aria-hidden="true"
          />
          <h2 className="text-[11px] font-mono uppercase tracking-wider text-slate-200 truncate">
            {mode === "HOME_PERIMETER"
              ? "SPATIAL TELEMETRY // HOME PERIMETER FLOORPLAN"
              : "SPATIAL TELEMETRY // URBAN TRANSIT CORRIDOR"}
          </h2>
        </div>
        <span className="text-[11px] font-mono text-slate-400 shrink-0">
          {locationLabel}
        </span>
      </div>

      {/* Interactive SVG Canvas */}
      <div className="relative bg-[#070b13] p-2.5">
        <svg
          viewBox="0 0 560 390"
          role="img"
          aria-label={
            mode === "HOME_PERIMETER"
              ? "Architectural floorplan showing sidewalk, front gate, door entry zone, camera field of view, and active deterrence indicators"
              : "Urban transit avenue schematic showing through lane, slow traffic lane with stopped vehicles, sidewalk, camera field of view, and subject escape trajectory"
          }
          className="w-full h-auto block border border-slate-800/80 rounded-sm bg-[#060a12]"
        >
          <defs>
            <pattern
              id={gridPatternId}
              width="20"
              height="20"
              patternUnits="userSpaceOnUse"
            >
              <path
                d="M 20 0 L 0 0 0 20"
                fill="none"
                stroke="#132036"
                strokeWidth="0.75"
              />
            </pattern>

            <marker
              id={arrowMarkerId}
              viewBox="0 0 10 10"
              refX="7"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill={threatColor} />
            </marker>

            <marker
              id={sprintArrowId}
              viewBox="0 0 10 10"
              refX="7"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="#f59e0b" />
            </marker>

            <linearGradient
              id={floodlightGradId}
              x1="0%"
              y1="0%"
              x2="0%"
              y2="100%"
            >
              <stop offset="0%" stopColor="#fde68a" stopOpacity="0.48" />
              <stop offset="65%" stopColor="#f59e0b" stopOpacity="0.18" />
              <stop offset="100%" stopColor="#f59e0b" stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {/* Tactical Grid Background */}
          <rect width="560" height="390" fill={`url(#${gridPatternId})`} />

          {/* Corner Calibration Ticks */}
          <path
            d="M 10 22 L 10 10 L 22 10 M 538 10 L 550 10 L 550 22 M 10 368 L 10 380 L 22 380 M 538 380 L 550 380 L 550 368"
            fill="none"
            stroke="#334155"
            strokeWidth="1.25"
          />

          {mode === "HOME_PERIMETER" ? (
            <g>
              {/* Residence Interior Structure */}
              <rect
                x="44"
                y="26"
                width="472"
                height="72"
                fill="#0f172a"
                stroke="#334155"
                strokeWidth="1.5"
              />
              <text
                x="60"
                y="50"
                fill="#94a3b8"
                fontSize="10"
                fontFamily="monospace"
                letterSpacing="1.2"
              >
                RESIDENCE STRUCTURE // INTERIOR PROTECTED
              </text>

              {/* Entry Door Frame */}
              <rect
                x="244"
                y="93"
                width="72"
                height="9"
                fill={latestEvent?.doorInteraction ? "#7f1d1d" : "#1e293b"}
                stroke={latestEvent?.doorInteraction ? "#ef4444" : "#64748b"}
                strokeWidth="1.5"
              />
              <text
                x="280"
                y="86"
                textAnchor="middle"
                fill={latestEvent?.doorInteraction ? "#fca5a5" : "#cbd5e1"}
                fontSize="9"
                fontFamily="monospace"
              >
                FRONT DOOR
              </text>

              {/* Floodlight Illumination Cones (when active) */}
              {hasFloodlights && (
                <g aria-label="Floodlights active">
                  <polygon
                    points="174,102 96,292 268,292"
                    fill={`url(#${floodlightGradId})`}
                  />
                  <polygon
                    points="386,102 292,292 464,292"
                    fill={`url(#${floodlightGradId})`}
                  />
                </g>
              )}

              {/* Camera FOV Cone (Edge Cam 01) */}
              <polygon
                points="428,100 105,346 476,346"
                fill="rgba(56, 189, 248, 0.08)"
                stroke="rgba(56, 189, 248, 0.35)"
                strokeWidth="1"
                strokeDasharray="4 4"
              />
              <text
                x="412"
                y="224"
                fill="#38bdf8"
                fontSize="9"
                fontFamily="monospace"
                opacity="0.85"
              >
                CAM-01 FOV 110°
              </text>

              {/* DOOR_ENTRY Zone */}
              <rect
                x="184"
                y="106"
                width="192"
                height="82"
                rx="2"
                fill={
                  activeDoorEntry
                    ? latestEvent?.doorInteraction
                      ? "rgba(239, 68, 68, 0.16)"
                      : "rgba(245, 158, 11, 0.14)"
                    : "rgba(30, 41, 59, 0.35)"
                }
                stroke={
                  activeDoorEntry
                    ? latestEvent?.doorInteraction
                      ? "#ef4444"
                      : "#f59e0b"
                    : "#475569"
                }
                strokeWidth={activeDoorEntry ? "1.75" : "1"}
                strokeDasharray={activeDoorEntry ? undefined : "4 3"}
              />
              <text
                x="194"
                y="181"
                fill={activeDoorEntry ? "#fde68a" : "#94a3b8"}
                fontSize="9.5"
                fontFamily="monospace"
                fontWeight="600"
              >
                ZONE: DOOR_ENTRY
              </text>
              {activeDoorEntry && latestEvent && (
                <text
                  x="368"
                  y="181"
                  textAnchor="end"
                  fill={latestEvent.doorInteraction ? "#fca5a5" : "#fcd34d"}
                  fontSize="9.5"
                  fontFamily="monospace"
                >
                  DWELL {latestEvent.dwellSeconds}s
                </text>
              )}

              {/* Front Walkway */}
              <rect
                x="246"
                y="188"
                width="68"
                height="86"
                fill="#0f172a"
                stroke="#334155"
                strokeWidth="1"
              />

              {/* Perimeter Fence & Front Gate */}
              <line
                x1="44"
                y1="274"
                x2="238"
                y2="274"
                stroke="#475569"
                strokeWidth="2.5"
              />
              <line
                x1="322"
                y1="274"
                x2="516"
                y2="274"
                stroke="#475569"
                strokeWidth="2.5"
              />
              <rect
                x="234"
                y="267"
                width="9"
                height="14"
                fill="#64748b"
                rx="1"
              />
              <rect
                x="317"
                y="267"
                width="9"
                height="14"
                fill="#64748b"
                rx="1"
              />
              <line
                x1="243"
                y1="274"
                x2="317"
                y2="274"
                stroke="#94a3b8"
                strokeWidth="1.25"
                strokeDasharray="3 3"
              />
              <text
                x="280"
                y="261"
                textAnchor="middle"
                fill="#cbd5e1"
                fontSize="9"
                fontFamily="monospace"
              >
                FRONT GATE
              </text>

              {/* Sidewalk Zone */}
              <rect
                x="24"
                y="286"
                width="512"
                height="62"
                fill={
                  activeSidewalk
                    ? "rgba(16, 185, 129, 0.12)"
                    : "rgba(15, 23, 42, 0.72)"
                }
                stroke={activeSidewalk ? "#10b981" : "#334155"}
                strokeWidth={activeSidewalk ? "1.5" : "1"}
              />
              <text
                x="38"
                y="340"
                fill={activeSidewalk ? "#6ee7b7" : "#94a3b8"}
                fontSize="9.5"
                fontFamily="monospace"
              >
                ZONE: SIDEWALK // PUBLIC APPROACH CORRIDOR
              </text>

              {/* Corner Floodlight Fixtures */}
              <g>
                <rect
                  x="166"
                  y="95"
                  width="16"
                  height="7"
                  rx="1"
                  fill={hasFloodlights ? "#fbbf24" : "#334155"}
                  stroke={hasFloodlights ? "#fef3c7" : "#64748b"}
                  strokeWidth="1"
                />
                <rect
                  x="378"
                  y="95"
                  width="16"
                  height="7"
                  rx="1"
                  fill={hasFloodlights ? "#fbbf24" : "#334155"}
                  stroke={hasFloodlights ? "#fef3c7" : "#64748b"}
                  strokeWidth="1"
                />
              </g>

              {/* Edge Camera Node */}
              <g>
                <circle
                  cx="428"
                  cy="100"
                  r="6"
                  fill="#0284c7"
                  stroke="#bae6fd"
                  strokeWidth="1.5"
                />
                <text
                  x="440"
                  y="103"
                  fill="#bae6fd"
                  fontSize="9"
                  fontFamily="monospace"
                >
                  EDGE CAM-01
                </text>
              </g>

              {/* Local Siren Acoustic Beacon */}
              <g>
                {hasSiren && (
                  <>
                    <circle
                      cx="280"
                      cy="62"
                      r="16"
                      fill="none"
                      stroke="#ef4444"
                      strokeWidth="2"
                      className="sentinel-pulse-ring"
                    />
                    <circle
                      cx="280"
                      cy="62"
                      r="25"
                      fill="none"
                      stroke="#f97316"
                      strokeWidth="1.25"
                      className="sentinel-pulse-ring"
                    />
                  </>
                )}
                <circle
                  cx="280"
                  cy="62"
                  r="7"
                  fill={hasSiren ? "#dc2626" : "#1e293b"}
                  stroke={hasSiren ? "#fecaca" : "#64748b"}
                  strokeWidth="1.5"
                />
                <text
                  x="294"
                  y="65"
                  fill={hasSiren ? "#fecaca" : "#94a3b8"}
                  fontSize="9"
                  fontFamily="monospace"
                >
                  {hasSiren ? "SIREN ACTIVE" : "SIREN STANDBY"}
                </text>
              </g>

              {/* Door Breach Callout */}
              {latestEvent?.doorInteraction && (
                <g>
                  <line
                    x1="176"
                    y1="137"
                    x2="270"
                    y2="120"
                    stroke="#ef4444"
                    strokeWidth="1"
                    strokeDasharray="3 3"
                  />
                  <rect
                    x="44"
                    y="128"
                    width="132"
                    height="18"
                    rx="2"
                    fill="#7f1d1d"
                    stroke="#ef4444"
                    strokeWidth="1"
                  />
                  <text
                    x="110"
                    y="140"
                    textAnchor="middle"
                    fill="#fef2f2"
                    fontSize="8.5"
                    fontFamily="monospace"
                    fontWeight="700"
                  >
                    ! DOOR HANDLE FORCE
                  </text>
                </g>
              )}
            </g>
          ) : (
            <g>
              {/* Through Traffic Lane */}
              <rect
                x="24"
                y="46"
                width="512"
                height="74"
                fill="#0b1322"
                stroke="#334155"
                strokeWidth="1"
              />
              <text
                x="38"
                y="65"
                fill="#64748b"
                fontSize="9.5"
                fontFamily="monospace"
              >
                THROUGH TRAFFIC LANE // FREE FLOW
              </text>

              {/* Lane Divider */}
              <line
                x1="24"
                y1="120"
                x2="536"
                y2="120"
                stroke="#94a3b8"
                strokeWidth="1.5"
                strokeDasharray="12 10"
              />

              {/* SLOW_TRAFFIC_LANE */}
              <rect
                x="24"
                y="120"
                width="512"
                height="108"
                fill={
                  activeSlowLane
                    ? "rgba(245, 158, 11, 0.12)"
                    : "rgba(15, 23, 42, 0.68)"
                }
                stroke={activeSlowLane ? "#f59e0b" : "#334155"}
                strokeWidth={activeSlowLane ? "1.5" : "1"}
              />
              <text
                x="38"
                y="138"
                fill={activeSlowLane ? "#fcd34d" : "#94a3b8"}
                fontSize="9.5"
                fontFamily="monospace"
                fontWeight="600"
              >
                ZONE: SLOW_TRAFFIC_LANE // GRIDLOCK QUEUE
              </text>

              {/* Stopped Vehicles in Congestion */}
              {/* Vehicle 1 */}
              <g opacity="0.82">
                <rect
                  x="62"
                  y="156"
                  width="92"
                  height="42"
                  rx="5"
                  fill="#1e293b"
                  stroke="#475569"
                  strokeWidth="1.25"
                />
                <rect
                  x="84"
                  y="162"
                  width="46"
                  height="30"
                  rx="2"
                  fill="#0f172a"
                />
                <circle cx="66" cy="164" r="2.5" fill="#ef4444" />
                <circle cx="66" cy="190" r="2.5" fill="#ef4444" />
              </g>

              {/* Target Vehicle (Center) */}
              <g>
                <rect
                  x="202"
                  y="154"
                  width="116"
                  height="46"
                  rx="6"
                  fill={latestEvent?.doorInteraction ? "#3f1720" : "#1e293b"}
                  stroke={
                    latestEvent?.doorInteraction ? "#ef4444" : "#94a3b8"
                  }
                  strokeWidth={latestEvent?.doorInteraction ? "2" : "1.5"}
                />
                <rect
                  x="228"
                  y="161"
                  width="62"
                  height="32"
                  rx="2"
                  fill="#0f172a"
                />
                {/* Passenger door/window highlight */}
                <line
                  x1="246"
                  y1="200"
                  x2="286"
                  y2="200"
                  stroke={
                    latestEvent?.doorInteraction ? "#fca5a5" : "#38bdf8"
                  }
                  strokeWidth="3"
                />
                <circle cx="206" cy="164" r="2.5" fill="#ef4444" />
                <circle cx="206" cy="190" r="2.5" fill="#ef4444" />
                <text
                  x="260"
                  y="148"
                  textAnchor="middle"
                  fill={latestEvent?.doorInteraction ? "#fca5a5" : "#cbd5e1"}
                  fontSize="8.5"
                  fontFamily="monospace"
                >
                  STOPPED TARGET VEHICLE
                </text>
              </g>

              {/* Vehicle 3 */}
              <g opacity="0.82">
                <rect
                  x="374"
                  y="156"
                  width="98"
                  height="42"
                  rx="5"
                  fill="#1e293b"
                  stroke="#475569"
                  strokeWidth="1.25"
                />
                <rect
                  x="396"
                  y="162"
                  width="50"
                  height="30"
                  rx="2"
                  fill="#0f172a"
                />
                <circle cx="378" cy="164" r="2.5" fill="#ef4444" />
                <circle cx="378" cy="190" r="2.5" fill="#ef4444" />
              </g>

              {/* Curb Line */}
              <rect x="24" y="228" width="512" height="7" fill="#334155" />

              {/* Sidewalk Zone */}
              <rect
                x="24"
                y="235"
                width="512"
                height="112"
                fill={
                  activeSidewalk
                    ? "rgba(245, 158, 11, 0.1)"
                    : "rgba(11, 17, 29, 0.9)"
                }
                stroke={activeSidewalk ? "#f59e0b" : "#334155"}
                strokeWidth={activeSidewalk ? "1.5" : "1"}
              />
              <text
                x="38"
                y="336"
                fill={activeSidewalk ? "#fcd34d" : "#94a3b8"}
                fontSize="9.5"
                fontFamily="monospace"
              >
                ZONE: SIDEWALK // PEDESTRIAN EVASION CORRIDOR
              </text>

              {/* Camera FOV Cone (Urban Cam 04) */}
              <polygon
                points="504,242 96,124 96,338"
                fill="rgba(56, 189, 248, 0.08)"
                stroke="rgba(56, 189, 248, 0.35)"
                strokeWidth="1"
                strokeDasharray="4 4"
              />
              <circle
                cx="504"
                cy="242"
                r="6"
                fill="#0284c7"
                stroke="#bae6fd"
                strokeWidth="1.5"
              />
              <text
                x="530"
                y="258"
                textAnchor="end"
                fill="#bae6fd"
                fontSize="9"
                fontFamily="monospace"
              >
                URBAN CAM-04
              </text>

              {/* Contact ring on target vehicle when doorInteraction occurs */}
              {activeEvents.some((e) => e.doorInteraction) && (
                <g>
                  <circle
                    cx="266"
                    cy="202"
                    r="13"
                    fill="none"
                    stroke="#ef4444"
                    strokeWidth="2"
                    className="sentinel-pulse-ring"
                  />
                  <rect
                    x="184"
                    y="108"
                    width="152"
                    height="17"
                    rx="2"
                    fill="#7f1d1d"
                    stroke="#ef4444"
                    strokeWidth="1"
                  />
                  <text
                    x="260"
                    y="120"
                    textAnchor="middle"
                    fill="#fef2f2"
                    fontSize="8.5"
                    fontFamily="monospace"
                    fontWeight="700"
                  >
                    ! DOOR / WINDOW SNATCH
                  </text>
                </g>
              )}
            </g>
          )}

          {/* Subject Trajectory Path & Step Markers */}
          {points.length > 1 &&
            points.slice(0, -1).map((fromPt, idx) => {
              const toPt = points[idx + 1];
              const isSprintToWalk = toPt.event.speedShift === "SPRINT_TO_WALK";

              if (mode === "URBAN_TRANSIT" && isSprintToWalk) {
                const curbBreakX = 354;
                const curbBreakY = 248;
                return (
                  <g key={`${fromPt.event.id}-${toPt.event.id}`}>
                    <line
                      x1={fromPt.x}
                      y1={fromPt.y}
                      x2={curbBreakX}
                      y2={curbBreakY}
                      stroke="#ef4444"
                      strokeWidth="2.5"
                      strokeDasharray="6 4"
                      className="sentinel-trajectory-flow"
                    />
                    <line
                      x1={curbBreakX}
                      y1={curbBreakY}
                      x2={toPt.x}
                      y2={toPt.y}
                      stroke="#f59e0b"
                      strokeWidth="2.25"
                      strokeDasharray="6 6"
                      markerEnd={`url(#${sprintArrowId})`}
                      className="sentinel-trajectory-flow"
                    />
                    <rect
                      x="292"
                      y="272"
                      width="124"
                      height="16"
                      rx="2"
                      fill="#451a03"
                      stroke="#f59e0b"
                      strokeWidth="0.9"
                    />
                    <text
                      x="354"
                      y="283"
                      textAnchor="middle"
                      fill="#fde68a"
                      fontSize="8"
                      fontFamily="monospace"
                      fontWeight="700"
                    >
                      SPRINT → WALK EVASION
                    </text>
                  </g>
                );
              }

              return (
                <line
                  key={`${fromPt.event.id}-${toPt.event.id}`}
                  x1={fromPt.x}
                  y1={fromPt.y}
                  x2={toPt.x}
                  y2={toPt.y}
                  stroke={threatColor}
                  strokeWidth="2.25"
                  strokeDasharray="6 4"
                  markerEnd={`url(#${arrowMarkerId})`}
                  className="sentinel-trajectory-flow"
                />
              );
            })}

          {/* Step Nodes */}
          {points.map((pt) => {
            const isCurrent = pt.index === points.length - 1;
            return (
              <g key={pt.event.id}>
                {isCurrent && (
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r="14"
                    fill="none"
                    stroke={threatColor}
                    strokeWidth="1.5"
                    className="sentinel-pulse-ring"
                  />
                )}
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={isCurrent ? 7.5 : 5.5}
                  fill={isCurrent ? threatColor : "#0f172a"}
                  stroke={isCurrent ? "#f8fafc" : threatColor}
                  strokeWidth="1.75"
                />
                <text
                  x={pt.x}
                  y={pt.y - 11}
                  textAnchor="middle"
                  fill="#f1f5f9"
                  fontSize="8.5"
                  fontFamily="monospace"
                  fontWeight="700"
                >
                  E{pt.index + 1}
                </text>
              </g>
            );
          })}

          {/* Active Deterrence & Dispatch Status Pills inside SVG HUD */}
          <g transform="translate(24, 360)">
            {!latestEvent && (
              <text
                x="0"
                y="14"
                fill="#94a3b8"
                fontSize="9.5"
                fontFamily="monospace"
              >
                STANDBY // PRESS &quot;RUN SIMULATION&quot; TO STREAM EDGE TELEMETRY
              </text>
            )}
            {hasFloodlights && (
              <g transform="translate(0, 0)">
                <rect
                  width="118"
                  height="18"
                  rx="2"
                  fill="#451a03"
                  stroke="#f59e0b"
                  strokeWidth="1"
                />
                <text
                  x="59"
                  y="12.5"
                  textAnchor="middle"
                  fill="#fde68a"
                  fontSize="8.5"
                  fontFamily="monospace"
                  fontWeight="700"
                >
                  FLOODLIGHTS: ON
                </text>
              </g>
            )}
            {hasVoiceWarning && (
              <g transform={`translate(${hasFloodlights ? 126 : 0}, 0)`}>
                <rect
                  width="148"
                  height="18"
                  rx="2"
                  fill="#431407"
                  stroke="#f97316"
                  strokeWidth="1"
                />
                <text
                  x="74"
                  y="12.5"
                  textAnchor="middle"
                  fill="#fed7aa"
                  fontSize="8.5"
                  fontFamily="monospace"
                  fontWeight="700"
                >
                  VOICE DETERRENCE: ON
                </text>
              </g>
            )}
            {hasSiren && (
              <g transform={`translate(${hasFloodlights ? 126 : 0}, 0)`}>
                <rect
                  width="136"
                  height="18"
                  rx="2"
                  fill="#450a0a"
                  stroke="#ef4444"
                  strokeWidth="1"
                />
                <text
                  x="68"
                  y="12.5"
                  textAnchor="middle"
                  fill="#fecaca"
                  fontSize="8.5"
                  fontFamily="monospace"
                  fontWeight="700"
                >
                  LOCAL SIREN: ACTIVE
                </text>
              </g>
            )}
            {hasDispatch && (
              <g transform="translate(0, 0)">
                <rect
                  width="150"
                  height="18"
                  rx="2"
                  fill="#450a0a"
                  stroke="#ef4444"
                  strokeWidth="1"
                />
                <text
                  x="75"
                  y="12.5"
                  textAnchor="middle"
                  fill="#fecaca"
                  fontSize="8.5"
                  fontFamily="monospace"
                  fontWeight="700"
                >
                  DISPATCH ALERT: SENT
                </text>
              </g>
            )}
            {hasHotspot && (
              <g transform={`translate(${hasDispatch ? 158 : 0}, 0)`}>
                <rect
                  width="136"
                  height="18"
                  rx="2"
                  fill="#451a03"
                  stroke="#f59e0b"
                  strokeWidth="1"
                />
                <text
                  x="68"
                  y="12.5"
                  textAnchor="middle"
                  fill="#fde68a"
                  fontSize="8.5"
                  fontFamily="monospace"
                  fontWeight="700"
                >
                  HOTSPOT: TAGGED
                </text>
              </g>
            )}
            {latestEvent &&
              assessment.triggeredActions.length === 0 && (
                <g transform="translate(0, 0)">
                  <rect
                    width="192"
                    height="18"
                    rx="2"
                    fill="#052e16"
                    stroke="#10b981"
                    strokeWidth="1"
                  />
                  <text
                    x="96"
                    y="12.5"
                    textAnchor="middle"
                    fill="#a7f3d0"
                    fontSize="8.5"
                    fontFamily="monospace"
                    fontWeight="700"
                  >
                    PERIMETER NOMINAL // PASSIVE
                  </text>
                </g>
              )}
          </g>

          {/* Subtle Target Readout */}
          {latestPoint && (
            <text
              x="536"
              y="373"
              textAnchor="end"
              fill="#94a3b8"
              fontSize="9"
              fontFamily="monospace"
            >
              TARGET @ ({latestPoint.x},{latestPoint.y})
            </text>
          )}
        </svg>
      </div>

      {/* Footer Telemetry Strip */}
      <div className="grid grid-cols-3 border-t border-slate-800 divide-x divide-slate-800 bg-[#0d1524]">
        <div className="px-3 py-2">
          <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
            Active Zone
          </div>
          <div className="text-xs font-mono text-slate-100 mt-0.5 truncate">
            {latestEvent ? latestEvent.zoneType : "AWAITING STREAM"}
          </div>
        </div>
        <div className="px-3 py-2">
          <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
            Speed Shift
          </div>
          <div className="text-xs font-mono text-slate-100 mt-0.5 truncate">
            {latestEvent ? latestEvent.speedShift : "—"}
          </div>
        </div>
        <div className="px-3 py-2">
          <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
            Dwell / Door
          </div>
          <div className="text-xs font-mono text-slate-100 mt-0.5 tabular-nums truncate">
            {latestEvent
              ? `${latestEvent.dwellSeconds}s • ${latestEvent.doorInteraction ? "CONTACT" : "NONE"}`
              : "—"}
          </div>
        </div>
      </div>
    </section>
  );
}
