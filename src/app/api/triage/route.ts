import type {
  CameraEvent,
  MonitoringMode,
  SpeedShift,
  ThreatAssessment,
  ThreatLevel,
  ZoneType,
} from "@/lib/threat-scoring";

interface TriageRequestBody {
  events: CameraEvent[];
  assessment: ThreatAssessment;
  scenarioTitle: string;
}

interface TriageBriefResponse {
  summary: string;
  recommendedAction: string;
  confidenceNote: string;
  source: "llm" | "deterministic-fallback";
}

const VALID_MODES = new Set<MonitoringMode>(["HOME_PERIMETER", "URBAN_TRANSIT"]);
const VALID_ZONES = new Set<ZoneType>([
  "SIDEWALK",
  "DOOR_ENTRY",
  "SLOW_TRAFFIC_LANE",
]);
const VALID_SPEED_SHIFTS = new Set<SpeedShift>([
  "STEADY",
  "SUDDEN_APPROACH",
  "SPRINT_TO_WALK",
]);
const VALID_THREAT_LEVELS = new Set<ThreatLevel>([
  "NORMAL",
  "LEVEL_1_WARNING",
  "LEVEL_2_DETERRENCE",
  "LEVEL_3_CRITICAL",
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isValidCameraEvent(value: unknown): value is CameraEvent {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === "string" &&
    value.id.trim().length > 0 &&
    typeof value.timestamp === "string" &&
    value.timestamp.trim().length > 0 &&
    typeof value.hour === "number" &&
    Number.isInteger(value.hour) &&
    value.hour >= 0 &&
    value.hour <= 23 &&
    typeof value.mode === "string" &&
    VALID_MODES.has(value.mode as MonitoringMode) &&
    typeof value.zoneType === "string" &&
    VALID_ZONES.has(value.zoneType as ZoneType) &&
    typeof value.dwellSeconds === "number" &&
    Number.isFinite(value.dwellSeconds) &&
    value.dwellSeconds >= 0 &&
    typeof value.speedShift === "string" &&
    VALID_SPEED_SHIFTS.has(value.speedShift as SpeedShift) &&
    typeof value.doorInteraction === "boolean" &&
    typeof value.description === "string"
  );
}

function isValidThreatAssessment(value: unknown): value is ThreatAssessment {
  if (!isRecord(value)) return false;
  return (
    typeof value.riskScore === "number" &&
    Number.isFinite(value.riskScore) &&
    value.riskScore >= 0 &&
    value.riskScore <= 100 &&
    typeof value.threatLevel === "string" &&
    VALID_THREAT_LEVELS.has(value.threatLevel as ThreatLevel) &&
    Array.isArray(value.triggeredActions) &&
    value.triggeredActions.every((item) => typeof item === "string") &&
    Array.isArray(value.matchedPatterns) &&
    value.matchedPatterns.every((item) => typeof item === "string")
  );
}

function validateTriagePayload(
  payload: unknown,
): { ok: true; data: TriageRequestBody } | { ok: false; error: string } {
  if (!isRecord(payload)) {
    return { ok: false, error: "Request body must be a JSON object." };
  }

  if (
    typeof payload.scenarioTitle !== "string" ||
    payload.scenarioTitle.trim().length === 0
  ) {
    return {
      ok: false,
      error: "Field 'scenarioTitle' must be a non-empty string.",
    };
  }

  if (!Array.isArray(payload.events) || payload.events.length === 0) {
    return {
      ok: false,
      error: "Field 'events' must be a non-empty array of CameraEvent objects.",
    };
  }

  if (!payload.events.every(isValidCameraEvent)) {
    return {
      ok: false,
      error: "One or more items in 'events' failed CameraEvent validation.",
    };
  }

  if (!isValidThreatAssessment(payload.assessment)) {
    return {
      ok: false,
      error: "Field 'assessment' must be a valid ThreatAssessment object.",
    };
  }

  return {
    ok: true,
    data: {
      events: payload.events,
      assessment: payload.assessment,
      scenarioTitle: payload.scenarioTitle.trim(),
    },
  };
}

function buildDeterministicFallback(
  events: CameraEvent[],
  assessment: ThreatAssessment,
  scenarioTitle: string,
): TriageBriefResponse {
  const firstEvent = events[0];
  const lastEvent = events[events.length - 1];
  const primaryMode = lastEvent.mode;
  const maxDwell = Math.max(...events.map((e) => e.dwellSeconds));
  const hasDoorInteraction = events.some((e) => e.doorInteraction);
  const hasSprintToWalk = events.some((e) => e.speedShift === "SPRINT_TO_WALK");
  const hasSuddenApproach = events.some(
    (e) => e.speedShift === "SUDDEN_APPROACH",
  );
  const actionsLabel =
    assessment.triggeredActions.length > 0
      ? assessment.triggeredActions.join(", ")
      : "NONE (PASSIVE LOGGING)";

  if (assessment.threatLevel === "NORMAL") {
    return {
      summary: `${scenarioTitle} observed ${events.length} telemetry events (${firstEvent.timestamp}–${lastEvent.timestamp}) with a maximum dwell of ${maxDwell}s and steady movement cadence. Because no forced door interaction, late-night intrusion window, or evasive speed shifts occurred, the sequence reflects benign routine activity rather than hostile intent.`,
      recommendedAction:
        "Maintain passive telemetry logging only; keep floodlights, acoustic siren, and external dispatch suppressed to avoid false-positive neighborhood fatigue.",
      confidenceNote: `Grounded by deterministic scoring engine (${assessment.riskScore}/100, ${assessment.matchedPatterns.length} risk rules triggered). Zero unverified visual inferences were added.`,
      source: "deterministic-fallback",
    };
  }

  if (primaryMode === "HOME_PERIMETER") {
    const entryDwell = Math.max(
      0,
      ...events
        .filter((e) => e.zoneType === "DOOR_ENTRY")
        .map((e) => e.dwellSeconds),
    );
    const doorDetail = hasDoorInteraction
      ? "escalating to direct physical door/handle contact"
      : "remaining within the entry alcove without physical handle contact";

    return {
      summary: `${scenarioTitle} recorded ${events.length} sequential events (${firstEvent.timestamp}–${lastEvent.timestamp}) culminating in ${entryDwell}s of DOOR_ENTRY dwell and ${doorDetail}. This late-hour behavioral progression diverges sharply from brief daytime delivery visits and confirms elevated perimeter intrusion risk.`,
      recommendedAction: `Verify live porch camera feed while edge deterrence (${actionsLabel}) remains active; if subject does not clear the perimeter within 20 seconds, escalate buffered clip to private response or local dispatch.`,
      confidenceNote: `Deterministic rule engine scored ${assessment.riskScore}/100 (${assessment.threatLevel}) from ${assessment.matchedPatterns.length} matched rules: ${assessment.matchedPatterns.join("; ")}.`,
      source: "deterministic-fallback",
    };
  }

  const evasionClause = hasSprintToWalk
    ? "followed by a SPRINT_TO_WALK cadence drop onto the pedestrian sidewalk to blend into foot traffic"
    : "with active movement along the congestion corridor";

  return {
    summary: `${scenarioTitle} captured ${events.length} events (${firstEvent.timestamp}–${lastEvent.timestamp}) in a SLOW_TRAFFIC_LANE congestion zone, combining ${hasSuddenApproach ? "a sudden curb-to-vehicle approach" : "curbside positioning"} and ${hasDoorInteraction ? "abrupt vehicle door/window interaction" : "close-range vehicle proximity"}, ${evasionClause}. The multi-step kinematic shift distinguishes opportunistic theft from normal pedestrian transit.`,
    recommendedAction: `Route nearest patrol unit to intercept along the sidewalk egress vector while preserving the tagged corridor record (${actionsLabel}) in the 30-day hotspot index.`,
    confidenceNote: `Deterministic rule engine scored ${assessment.riskScore}/100 (${assessment.threatLevel}) across ${assessment.matchedPatterns.length} verified rules: ${assessment.matchedPatterns.join("; ")}.`,
    source: "deterministic-fallback",
  };
}

async function generateOpenAiBrief(
  events: CameraEvent[],
  assessment: ThreatAssessment,
  scenarioTitle: string,
  apiKey: string,
): Promise<TriageBriefResponse | null> {
  try {
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      signal: AbortSignal.timeout(10000),
      body: JSON.stringify({
        model: "gpt-4o-mini",
        temperature: 0.2,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content:
              "You are an edge-security incident triage analyst. Use ONLY the provided structured camera telemetry and deterministic ThreatAssessment. Never invent faces, weapons, vehicle plates, or unrecorded actions. Return a JSON object with exact string keys: summary (2-3 concise sentences explaining the behavioral sequence and why it confirms hostile intent vs. normal activity), recommendedAction (immediate operational response), and confidenceNote (brief note explaining how the deterministic rules grounded the analysis).",
          },
          {
            role: "user",
            content: JSON.stringify({
              scenarioTitle,
              assessment,
              events,
            }),
          },
        ],
      }),
    });

    if (!response.ok) {
      return null;
    }

    const completion = (await response.json()) as {
      choices?: Array<{ message?: { content?: string | null } }>;
    };
    const rawContent = completion.choices?.[0]?.message?.content;
    if (typeof rawContent !== "string" || rawContent.trim().length === 0) {
      return null;
    }

    const parsed = JSON.parse(rawContent) as unknown;
    if (!isRecord(parsed)) {
      return null;
    }

    const summary =
      typeof parsed.summary === "string" ? parsed.summary.trim() : "";
    const recommendedAction =
      typeof parsed.recommendedAction === "string"
        ? parsed.recommendedAction.trim()
        : "";
    const confidenceNote =
      typeof parsed.confidenceNote === "string"
        ? parsed.confidenceNote.trim()
        : "";

    if (!summary || !recommendedAction || !confidenceNote) {
      return null;
    }

    return {
      summary,
      recommendedAction,
      confidenceNote,
      source: "llm",
    };
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const validation = validateTriagePayload(rawBody);
  if (!validation.ok) {
    return Response.json({ error: validation.error }, { status: 400 });
  }

  const { events, assessment, scenarioTitle } = validation.data;
  const apiKey = process.env.OPENAI_API_KEY?.trim();

  if (apiKey) {
    const llmBrief = await generateOpenAiBrief(
      events,
      assessment,
      scenarioTitle,
      apiKey,
    );
    if (llmBrief) {
      return Response.json(llmBrief);
    }
  }

  const fallbackBrief = buildDeterministicFallback(
    events,
    assessment,
    scenarioTitle,
  );
  return Response.json(fallbackBrief);
}
