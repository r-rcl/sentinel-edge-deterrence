import type { CameraEvent, MonitoringMode } from "./threat-scoring";

/** Pre-configured behavioral event sequence for deterministic simulation. */
export interface DemoScenario {
  id: string;
  name: string;
  mode: MonitoringMode;
  locationLabel: string;
  summary: string;
  events: CameraEvent[];
}

export const DEMO_SCENARIOS: DemoScenario[] = [
  {
    id: "daytime-package-delivery",
    name: "Daytime Package Delivery",
    mode: "HOME_PERIMETER",
    locationLabel: "Residence Front Entry — Cam 01",
    summary:
      "14:20 hrs: Courier walks on sidewalk, approaches door for 8 seconds, and leaves parcel without forced door interaction.",
    events: [
      {
        id: "deliv-1",
        timestamp: "14:20:02",
        hour: 14,
        mode: "HOME_PERIMETER",
        zoneType: "SIDEWALK",
        dwellSeconds: 4,
        speedShift: "STEADY",
        doorInteraction: false,
        description:
          "Delivery courier enters sidewalk corridor carrying parcel at steady walking pace.",
      },
      {
        id: "deliv-2",
        timestamp: "14:20:10",
        hour: 14,
        mode: "HOME_PERIMETER",
        zoneType: "DOOR_ENTRY",
        dwellSeconds: 8,
        speedShift: "STEADY",
        doorInteraction: false,
        description:
          "Courier approaches front door entry for 8s and sets package on threshold without touching door handle.",
      },
      {
        id: "deliv-3",
        timestamp: "14:20:16",
        hour: 14,
        mode: "HOME_PERIMETER",
        zoneType: "SIDEWALK",
        dwellSeconds: 3,
        speedShift: "STEADY",
        doorInteraction: false,
        description:
          "Courier steps back onto sidewalk and departs perimeter at steady pace.",
      },
    ],
  },
  {
    id: "nocturnal-perimeter-breach",
    name: "Nocturnal Perimeter Breach",
    mode: "HOME_PERIMETER",
    locationLabel: "Residence Front Entry — Cam 01",
    summary:
      "02:45 hrs: Unidentified subject loiters at DOOR_ENTRY for 25 seconds before testing/forcing the door handle.",
    events: [
      {
        id: "breach-1",
        timestamp: "02:45:03",
        hour: 2,
        mode: "HOME_PERIMETER",
        zoneType: "SIDEWALK",
        dwellSeconds: 5,
        speedShift: "STEADY",
        doorInteraction: false,
        description:
          "Late-night subject detected entering residential sidewalk corridor at 02:45.",
      },
      {
        id: "breach-2",
        timestamp: "02:45:14",
        hour: 2,
        mode: "HOME_PERIMETER",
        zoneType: "DOOR_ENTRY",
        dwellSeconds: 11,
        speedShift: "STEADY",
        doorInteraction: false,
        description:
          "Subject steps off walkway into shadowed DOOR_ENTRY alcove near porch.",
      },
      {
        id: "breach-3",
        timestamp: "02:45:28",
        hour: 2,
        mode: "HOME_PERIMETER",
        zoneType: "DOOR_ENTRY",
        dwellSeconds: 25,
        speedShift: "STEADY",
        doorInteraction: false,
        description:
          "Subject remains stationary at DOOR_ENTRY for 25s, scanning interior entry area.",
      },
      {
        id: "breach-4",
        timestamp: "02:45:36",
        hour: 2,
        mode: "HOME_PERIMETER",
        zoneType: "DOOR_ENTRY",
        dwellSeconds: 33,
        speedShift: "SUDDEN_APPROACH",
        doorInteraction: true,
        description:
          "Subject lunges forward and forcefully tests/pulls front door handle.",
      },
    ],
  },
  {
    id: "gridlock-opportunistic-snatch",
    name: "Gridlock Opportunistic Snatch",
    mode: "URBAN_TRANSIT",
    locationLabel: "Av. Central Corridor — Cam 04",
    summary:
      "18:50 hrs: Slow traffic congestion; subject executes SUDDEN_APPROACH to stopped car window/door, abrupt doorInteraction, and SPRINT_TO_WALK escape.",
    events: [
      {
        id: "snatch-1",
        timestamp: "18:50:05",
        hour: 18,
        mode: "URBAN_TRANSIT",
        zoneType: "SLOW_TRAFFIC_LANE",
        dwellSeconds: 14,
        speedShift: "STEADY",
        doorInteraction: false,
        description:
          "Evening gridlock detected in SLOW_TRAFFIC_LANE; individual lingers along curb beside stalled vehicles.",
      },
      {
        id: "snatch-2",
        timestamp: "18:50:12",
        hour: 18,
        mode: "URBAN_TRANSIT",
        zoneType: "SLOW_TRAFFIC_LANE",
        dwellSeconds: 3,
        speedShift: "SUDDEN_APPROACH",
        doorInteraction: false,
        description:
          "Subject breaks from curb with SUDDEN_APPROACH toward stopped passenger vehicle window/door.",
      },
      {
        id: "snatch-3",
        timestamp: "18:50:15",
        hour: 18,
        mode: "URBAN_TRANSIT",
        zoneType: "SLOW_TRAFFIC_LANE",
        dwellSeconds: 2,
        speedShift: "SUDDEN_APPROACH",
        doorInteraction: true,
        description:
          "Abrupt vehicle door/window interaction and reach-in snatch recorded on stopped car.",
      },
      {
        id: "snatch-4",
        timestamp: "18:50:21",
        hour: 18,
        mode: "URBAN_TRANSIT",
        zoneType: "SIDEWALK",
        dwellSeconds: 4,
        speedShift: "SPRINT_TO_WALK",
        doorInteraction: false,
        description:
          "Subject flees lane at high speed then decelerates into SPRINT_TO_WALK evasion gait on sidewalk.",
      },
    ],
  },
];
