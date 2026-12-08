# SENTINEL EDGE // Active Deterrence & Pattern Engine

> **"Traditional security cameras don't prevent robberies—they only record them after the fact."**

🔗 **Live Interactive Prototype:** [sentinel-edge-deterrence.vercel.app](https://sentinel-edge-deterrence.vercel.app)
🌐 **Language:** **English** | [Español](README.es.md)
---

## 1. The Problem, Real-World Motivation & Proposed Solutions

In residential neighborhoods, congested transit corridors, and crowded open-air markets across Latin America, both private and public CCTV deployments operate primarily as passive forensic archives rather than active prevention tools:

1. **Residential perimeters & legacy hardware costs:** Older or basic home CCTV cameras record footage onto local drives without triggering any immediate warning while an intruder lingers outside or tests a door. Replacing an entire camera fleet with specialized hardware is also cost-prohibitive for households and small businesses.
2. **Urban traffic chokepoints (*trancaderas*):** Even in busy intersections equipped with public surveillance cameras, human operators cannot watch every live feed simultaneously. When an opportunist approaches or boards a stopped vehicle in heavy traffic, snatches a passenger's phone, and flees on foot, the camera records the theft in silence—by the time footage is reviewed, stolen property has already been moved or resold.
3. **Crowded open-air markets (*ferias*):** In dense street markets, pickpockets follow distinct behavioral kinematics compared to normal shoppers—hovering at crowd bottlenecks, repeatedly closing distance near bags or pockets without inspecting stalls, and peeling away sharply after contact. Simple single-frame motion or line-crossing rules fail completely in high-density crowds.

### Proposed Solutions

**Sentinel Edge** is a product concept and interactive proof-of-concept exploring a software-first layer that transforms passive camera events into real-time risk awareness and structured response without requiring upfront hardware replacement:

- **Software layer over existing cameras:** Evaluates structured behavioral telemetry on a local edge node (`dwell time`, `zone transitions`, `cadence shifts`, `proximity/door interaction`) rather than forcing expensive camera replacements or relying on single-frame motion triggers.
- **Residential perimeters (tiered autonomous deterrence):** Scores multi-step sequences locally in milliseconds to escalate proportionally (`NORMAL` to `LEVEL 3`), triggering physical deterrence (`FLOODLIGHTS_ON`, `DETERRENCE_VOICE_WARNING`, `LOCAL_SIREN_ACTIVE`) only when hostile sequences are confirmed—avoiding alert fatigue.
- **Urban traffic chokepoints (automated priority triage & heatmaps):** Replaces passive human screen-watching with instant behavioral alerts (`DISPATCH_ALERT_SENT`) and 30-day hotspot indexing (`HOTSPOT_PATTERN_TAGGED`) so monitoring centers and patrols can anticipate high-risk intersections proactively.
- **Crowded open-air markets (trajectory & proximity risk flags):** Extends the same sequence-scoring model to flag repeated close-proximity behavior without stall interaction followed by sharp peel-away exits, sending discreet zone alerts to on-site security personnel instead of noisy sirens.

*(Note: This web application is an interactive proof-of-concept built with Next.js, TypeScript, and Tailwind CSS simulating three core scenarios—daytime delivery baseline, nocturnal perimeter breach, and gridlock transit snatch—to validate the deterministic scoring engine, deterrence workflow, and grounded AI triage structure; physical RTSP camera integration, crowd-vision models, and field validation are future stages.)*

---

## 2. Core Architecture

```text
+-----------------------+     +-----------------------------------+     +----------------------------------+
| Edge Camera Telemetry | --> | Deterministic Behavioral Scoring  | --> | Autonomous Deterrence / Dispatch |
| (zone, dwell, speed,  |     | evaluateEventSequence() [0..100]  |     | Floodlights / Siren / Pre-Alert  |
|  doorInteraction, hr) |     | Normal | L1 | L2 | L3 Thresholds  |     | + 30-Day Hotspot Pattern Index   |
+-----------------------+     +-----------------------------------+     +----------------------------------+
                                                |
                                                v
                              +-----------------------------------+
                              | Grounded LLM Triage (/api/triage) |
                              | gpt-4o-mini (temp 0.2, JSON) OR   |
                              | Deterministic Fallback Brief      |
                              +-----------------------------------+
```

### Why Deterministic Scoring Runs Before the LLM

LLMs are strong at summarizing structured evidence for human operators, but poorly suited to owning real-time security math or triggering physical sirens:

- **Zero hallucinated thresholds:** An LLM must never guess whether `25s` of porch dwell or a `SUDDEN_APPROACH` merits a 110 dB siren. `evaluateEventSequence()` in `src/lib/threat-scoring.ts` computes exact, reproducible scores (`0–100`), threshold levels, and matched rule strings first.
- **Deterministic latency & offline safety:** Rule evaluation executes synchronously in-memory in microseconds, guaranteeing physical deterrence works even if external LLM APIs or WAN links are down.
- **Strict grounding:** The `/api/triage` route (`src/app/api/triage/route.ts`) passes the already-computed `ThreatAssessment` and structured `CameraEvent[]` sequence to `gpt-4o-mini` (`temperature: 0.2`, JSON mode) and explicitly forbids inventing faces, weapons, or unrecorded actions. When `OPENAI_API_KEY` is absent or an upstream request fails/times out, the server immediately returns a deterministic fallback brief derived from `assessment.matchedPatterns` and `events`.

### Key Modules

- `src/lib/threat-scoring.ts` — Strict `CameraEvent` / `ThreatAssessment` types and `evaluateEventSequence()`.
- `src/lib/demo-scenarios.ts` — `DEMO_SCENARIOS` containing 3 multi-step event sequences.
- `src/components/TacticalZoneMap.tsx` — Dynamic SVG spatial schematic switching between `HOME_PERIMETER` floorplan and `URBAN_TRANSIT` multi-lane corridor.
- `src/components/HistoricalPatternsPanel.tsx` — 30-day rolling hourly distribution chart and ranked high-risk corridor index with live `+1` hotspot tagging.
- `src/app/page.tsx` — Dark-mode Command Center dashboard with 1.5s step-by-step replay, Risk Score gauge, Autonomous Deterrence Log, and auto-triggered AI Incident Triage Brief.
- `src/app/api/triage/route.ts` — Validated `POST` endpoint supporting OpenAI `gpt-4o-mini` and automatic deterministic fallback.

---

## 3. Key Scenarios Included

| Scenario | Mode | Behavioral Sequence | Expected Score & Outcome |
| :--- | :--- | :--- | :--- |
| **A: Daytime Package Delivery** | `HOME_PERIMETER` | `14:20` — Courier walks on `SIDEWALK`, dwells `8s` at `DOOR_ENTRY` with `STEADY` pace and `doorInteraction: false`, then departs. | **10 (`NORMAL`)** — Passive logging only; no siren or floodlights triggered. |
| **B: Nocturnal Perimeter Breach** | `HOME_PERIMETER` | `02:45` — Subject approaches at night (`+25`), loiters at `DOOR_ENTRY` for `25s` (`+35`), then forces door handle (`+30`). | **100 (`LEVEL_3_CRITICAL`)** — Triggers `FLOODLIGHTS_ON`, `LOCAL_SIREN_ACTIVE`, and auto-generates triage brief. |
| **C: Gridlock Opportunistic Snatch** | `URBAN_TRANSIT` | `18:50` — Subject lingers by `SLOW_TRAFFIC_LANE` (`+15`), executes `SUDDEN_APPROACH` + abrupt `doorInteraction` on stopped car (`+40`), then flees with `SPRINT_TO_WALK` (`+35`). | **100 (`LEVEL_3_CRITICAL`)** — Triggers `DISPATCH_ALERT_SENT`, `HOTSPOT_PATTERN_TAGGED` (`+1` corridor count), and auto-generates triage brief. |

---

## 4. Local Setup & Engineering Trade-offs

### Running Locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

Optional OpenAI configuration (create `.env.local` at the project root; if omitted, the app uses the deterministic fallback engine automatically with zero setup):

```bash
OPENAI_API_KEY=sk-your-key-here
```

Verification commands:

```bash
npx tsc --noEmit
npm run build
```

### Engineering Trade-offs

- **Simulated event streams vs. live RTSP/YOLO edge worker:** This prototype replays deterministic `CameraEvent` sequences rather than decoding live RTSP video streams. In production, an on-device CV pipeline (e.g., TensorRT/ONNX YOLOv8 + ByteTrack/BoT-SORT) running on an edge box (Jetson Orin Nano / N100) emits structured JSON zone/dwell/kinematic events at 5–10 FPS into the exact same scoring interface (`CameraEvent`).
- **Offline resilience (SQLite WAL queue design):** The header indicates `OFFLINE QUEUE READY` to reflect the target edge deployment model: a local SQLite database in WAL mode buffers scored incidents and encrypted clip pointers during WAN outages and flushes to central dispatch/hotspot analytics once connectivity recovers, while keeping local floodlight/siren deterrence 100% independent of internet access.
- **Static rule weights vs. site-calibrated thresholds:** Fixed additive weights (`+25` night, `+35` dwell `>15s`, etc.) make behavior transparent and auditable for demos, whereas multi-site deployments would parameterize dwell thresholds and active hours per camera geometry (e.g., narrow urban stoop vs. deep gated driveway).
