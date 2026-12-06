export type MonitoringMode = "HOME_PERIMETER" | "URBAN_TRANSIT";

export type ZoneType = "SIDEWALK" | "DOOR_ENTRY" | "SLOW_TRAFFIC_LANE";

export type SpeedShift = "STEADY" | "SUDDEN_APPROACH" | "SPRINT_TO_WALK";

export type ThreatLevel =
  | "NORMAL"
  | "LEVEL_1_WARNING"
  | "LEVEL_2_DETERRENCE"
  | "LEVEL_3_CRITICAL";

export type TriggeredAction =
  | "FLOODLIGHTS_ON"
  | "DETERRENCE_VOICE_WARNING"
  | "LOCAL_SIREN_ACTIVE"
  | "INCIDENT_MONITORING_FLAGGED"
  | "HOTSPOT_PATTERN_TAGGED"
  | "DISPATCH_PRE_ALERT"
  | "DISPATCH_ALERT_SENT";

/** Single edge-camera behavioral observation within a monitoring sequence. */
export interface CameraEvent {
  id: string;
  timestamp: string;
  /** Hour of day in 24-hour format (0-23). */
  hour: number;
  mode: MonitoringMode;
  zoneType: ZoneType;
  dwellSeconds: number;
  speedShift: SpeedShift;
  doorInteraction: boolean;
  description: string;
}

/** Deterministic risk evaluation output for an event sequence. */
export interface ThreatAssessment {
  riskScore: number;
  threatLevel: ThreatLevel;
  triggeredActions: TriggeredAction[];
  matchedPatterns: string[];
}

const BASE_RISK_SCORE = 10;

const HOME_ACTIONS_BY_LEVEL: Record<
  Exclude<ThreatLevel, "NORMAL">,
  readonly TriggeredAction[]
> = {
  LEVEL_1_WARNING: ["FLOODLIGHTS_ON"],
  LEVEL_2_DETERRENCE: ["FLOODLIGHTS_ON", "DETERRENCE_VOICE_WARNING"],
  LEVEL_3_CRITICAL: ["FLOODLIGHTS_ON", "LOCAL_SIREN_ACTIVE"],
};

const URBAN_ACTIONS_BY_LEVEL: Record<
  Exclude<ThreatLevel, "NORMAL">,
  readonly TriggeredAction[]
> = {
  LEVEL_1_WARNING: ["INCIDENT_MONITORING_FLAGGED"],
  LEVEL_2_DETERRENCE: ["HOTSPOT_PATTERN_TAGGED", "DISPATCH_PRE_ALERT"],
  LEVEL_3_CRITICAL: ["DISPATCH_ALERT_SENT", "HOTSPOT_PATTERN_TAGGED"],
};

function resolveThreatLevel(riskScore: number): ThreatLevel {
  if (riskScore >= 90) return "LEVEL_3_CRITICAL";
  if (riskScore >= 70) return "LEVEL_2_DETERRENCE";
  if (riskScore >= 40) return "LEVEL_1_WARNING";
  return "NORMAL";
}

function resolveTriggeredActions(
  threatLevel: ThreatLevel,
  hasHomeEvents: boolean,
  hasUrbanEvents: boolean,
): TriggeredAction[] {
  if (threatLevel === "NORMAL") {
    return [];
  }

  const actions = new Set<TriggeredAction>();
  if (hasHomeEvents) {
    for (const action of HOME_ACTIONS_BY_LEVEL[threatLevel]) {
      actions.add(action);
    }
  }
  if (hasUrbanEvents) {
    for (const action of URBAN_ACTIONS_BY_LEVEL[threatLevel]) {
      actions.add(action);
    }
  }
  return Array.from(actions);
}

/**
 * Deterministically evaluates a sequence of camera events to compute a clamped
 * risk score (0-100), threat level, autonomous deterrence actions, and matched rules.
 */
export function evaluateEventSequence(
  events: CameraEvent[],
): ThreatAssessment {
  if (events.length === 0) {
    return {
      riskScore: 0,
      threatLevel: "NORMAL",
      triggeredActions: [],
      matchedPatterns: [],
    };
  }

  let score = BASE_RISK_SCORE;
  const matchedPatterns: string[] = [];

  const homeEvents = events.filter((event) => event.mode === "HOME_PERIMETER");
  const urbanEvents = events.filter((event) => event.mode === "URBAN_TRANSIT");

  if (homeEvents.length > 0) {
    if (homeEvents.some((event) => event.hour >= 23 || event.hour <= 5)) {
      score += 25;
      matchedPatterns.push(
        "HOME_PERIMETER: Late-night activity detected (23:00-05:59) (+25)",
      );
    }

    if (
      homeEvents.some(
        (event) => event.zoneType === "DOOR_ENTRY" && event.dwellSeconds > 15,
      )
    ) {
      score += 35;
      matchedPatterns.push(
        "HOME_PERIMETER: Prolonged loitering at DOOR_ENTRY (>15s dwell) (+35)",
      );
    }

    if (homeEvents.some((event) => event.doorInteraction)) {
      score += 30;
      matchedPatterns.push(
        "HOME_PERIMETER: Physical door/handle interaction detected (+30)",
      );
    }
  }

  if (urbanEvents.length > 0) {
    if (urbanEvents.some((event) => event.zoneType === "SLOW_TRAFFIC_LANE")) {
      score += 15;
      matchedPatterns.push(
        "URBAN_TRANSIT: Activity in SLOW_TRAFFIC_LANE congestion zone (+15)",
      );
    }

    const hasSuddenApproachAndDoorInteraction =
      urbanEvents.some(
        (event) =>
          event.speedShift === "SUDDEN_APPROACH" && event.doorInteraction,
      ) ||
      (urbanEvents.some((event) => event.speedShift === "SUDDEN_APPROACH") &&
        urbanEvents.some((event) => event.doorInteraction));

    if (hasSuddenApproachAndDoorInteraction) {
      score += 40;
      matchedPatterns.push(
        "URBAN_TRANSIT: Sudden approach combined with abrupt vehicle door/window interaction (+40)",
      );
    }

    if (urbanEvents.some((event) => event.speedShift === "SPRINT_TO_WALK")) {
      score += 35;
      matchedPatterns.push(
        "URBAN_TRANSIT: Post-incident SPRINT_TO_WALK evasion pattern (+35)",
      );
    }
  }

  const riskScore = Math.min(100, Math.max(0, score));
  const threatLevel = resolveThreatLevel(riskScore);
  const triggeredActions = resolveTriggeredActions(
    threatLevel,
    homeEvents.length > 0,
    urbanEvents.length > 0,
  );

  return {
    riskScore,
    threatLevel,
    triggeredActions,
    matchedPatterns,
  };
}
