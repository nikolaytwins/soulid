export const SPHERE_IDS = [
  "personality",
  "spirituality",
  "money",
  "relationships",
  "health"
] as const;

export type SphereId = (typeof SPHERE_IDS)[number];

export type CoreId = SphereId | "soulMission";

export const BRIDGE_IDS = ["p12", "p23", "p34", "p45", "p51"] as const;
export type BridgeId = (typeof BRIDGE_IDS)[number];

/** Inner-pentagon vertices that are ancestral programs (all except the bottom fatal p45). */
export const ANCESTRAL_BRIDGE_IDS = ["p12", "p23", "p34", "p51"] as const;
export type AncestralBridgeId = (typeof ANCESTRAL_BRIDGE_IDS)[number];

/** Content namespace for ancestral-program readings — one text per bridge, not per sphere. */
export const ANCESTRAL_CONTENT_SPHERE = "ancestralPrograms" as const;

/**
 * All four ancestral points read one shared set of 22 texts and one hover note,
 * stored under the first bridge. Each point still uses its own arcana value.
 */
export const ANCESTRAL_SHARED_POINT = "p12" as const satisfies AncestralBridgeId;

export function isAncestralBridgeId(id: string): id is AncestralBridgeId {
  return (ANCESTRAL_BRIDGE_IDS as readonly string[]).includes(id);
}

/** Bottom inner-pentagon vertex — dedicated fatal-error readings, not duplicated on spheres. */
export const FATAL_BRIDGE_ID = "p45" as const;
export const FATAL_CONTENT_SPHERE = "fatalError" as const;

/** Child star: talent readings + upbringing advice, stored apart from the adult star. */
export const CHILD_MATRIX_SPHERE = "childMatrix" as const;
export const CHILD_TALENT_POINTS = ["apex", "innerLeft", "innerRight", "innerBottom"] as const;
export type ChildTalentPoint = (typeof CHILD_TALENT_POINTS)[number];
export const CHILD_UPBRINGING_POINT = "upbringing" as const;

export const PROFILE_FORMATS = ["star", "childMatrix"] as const;
export type ProfileFormat = (typeof PROFILE_FORMATS)[number];

export function parseProfileFormat(raw: string | null | undefined): ProfileFormat {
  return (PROFILE_FORMATS as readonly string[]).includes(raw ?? "") ? (raw as ProfileFormat) : "star";
}

/** Expert-written hover explanation (not an arcana reading). */
export const HOVER_INTRO_POINT = "hoverIntro" as const;
export const HOVER_INTRO_ARCANA = 0;
/** Greeting clip above the star — one file per locale. */
export const GREETING_VIDEO_SPHERE = "starGreeting" as const;
export const GREETING_VIDEO_POINT = "video" as const;

export function isFatalBridgeId(id: string): id is typeof FATAL_BRIDGE_ID {
  return id === FATAL_BRIDGE_ID;
}

export const SPHERE_POINT_IDS = [
  "apex",
  "leftBase",
  "rightBase",
  "innerLeft",
  "innerRight",
  "innerBottom"
] as const;
export type SpherePointId = (typeof SPHERE_POINT_IDS)[number];

export type PointKind =
  | "apex"
  | "birth_month"
  | "ancestral_program"
  | "fatal_error"
  | "past_life"
  | "soul_mission";

export interface BirthDate {
  year: number;
  month: number;
  day: number;
}

export interface ArcanaValue {
  value: number;
  raw: number;
  steps: string[];
}

export interface StarPoint {
  id: string;
  kind: PointKind;
  value: number;
  raw: number;
  steps: string[];
  spheres: SphereId[];
}

export interface SphereTriangle {
  sphere: SphereId;
  apex: StarPoint;
  leftBase: StarPoint;
  rightBase: StarPoint;
  innerLeft: StarPoint;
  innerRight: StarPoint;
  innerBottom: StarPoint;
}

export interface StarResult {
  birthDate: BirthDate;
  isoDate: string;
  core: {
    personality: StarPoint;
    spirituality: StarPoint;
    money: StarPoint;
    relationships: StarPoint;
    health: StarPoint;
    soulMission: StarPoint;
  };
  bridges: {
    p12: StarPoint;
    p23: StarPoint;
    p34: StarPoint;
    p45: StarPoint;
    p51: StarPoint;
  };
  spheres: Record<SphereId, SphereTriangle>;
}

export interface DebugStep {
  id: string;
  label: string;
  formula: string;
  raw: number;
  value: number;
  steps: string[];
}

export interface StarResultDebug extends StarResult {
  debug: DebugStep[];
}

export const SPHERE_META: Record<
  SphereId,
  {
    zone: number;
    neighbors: [BridgeId, BridgeId];
  }
> = {
  spirituality: { zone: 0, neighbors: ["p12", "p23"] },
  money: { zone: 1, neighbors: ["p23", "p34"] },
  relationships: { zone: 2, neighbors: ["p34", "p45"] },
  health: { zone: 3, neighbors: ["p45", "p51"] },
  personality: { zone: 4, neighbors: ["p51", "p12"] }
};

/**
 * Outer bridges between spheres are shared edge numbers.
 * The bottom inner-pentagon vertex (p45, zone 2) is the star's fatal error;
 * the other four bridges are ancestral programs. Inner points stay ordinary.
 */
export const BRIDGE_KIND: Record<BridgeId, Extract<PointKind, "ancestral_program" | "fatal_error">> = {
  p12: "ancestral_program",
  p23: "ancestral_program",
  p34: "ancestral_program",
  p45: "fatal_error",
  p51: "ancestral_program"
};

export function sphereSlotKind(sphere: SphereId, point: SpherePointId): PointKind {
  if (point === "apex" && sphere === "spirituality") return "birth_month";
  if (point === "apex") return "apex";
  if (point === "innerLeft" || point === "innerRight" || point === "innerBottom") return "past_life";
  if (point === "leftBase" || point === "rightBase") {
    const [leftId, rightId] = SPHERE_META[sphere].neighbors;
    return BRIDGE_KIND[point === "leftBase" ? leftId : rightId];
  }
  return "ancestral_program";
}

/** Five non-apex points of the spirituality triangle (own subdivision, separate from birth month). */
export const SPIRIT_LOWER_POINTS = [
  "leftBase",
  "rightBase",
  "innerLeft",
  "innerRight",
  "innerBottom"
] as const satisfies readonly SpherePointId[];

/**
 * Personality is the talent triangle: the apex is the main talent, the other five points
 * (both base corners and the three inner points) are talents too, and all six read the
 * same 22 apex texts — only the arcana value differs. The base corners keep their own
 * ancestral-program readings in the ancestral section.
 */
export const TALENT_SPHERE = "personality" as const satisfies SphereId;

/**
 * Spheres whose six points all read the apex texts: personality (talents),
 * money (money potential) and health (one reading for the whole triangle). Their base corners keep ancestral readings in that section.
 */
export const SHARED_APEX_SPHERES = [TALENT_SPHERE, "money", "health"] as const satisfies readonly SphereId[];

export function sharesApexReadings(sphere: string): boolean {
  return (SHARED_APEX_SPHERES as readonly string[]).includes(sphere);
}

/**
 * Relationships: the apex is the ideal partner (its own 22 texts); the other five points
 * (both base corners and the three inner points) are relationship programs and share one
 * set of 22 texts, stored under innerLeft.
 */
export const RELATIONSHIP_SPHERE = "relationships" as const satisfies SphereId;
export const RELATIONSHIP_PROGRAM_POINT = "innerLeft" as const satisfies SpherePointId;

/**
 * Spirituality: the apex is the birth month (its own 22 texts); the five lower points share
 * one set of 22 texts, stored under leftBase.
 */
export const SPIRIT_LOWER_SHARED_POINT = "leftBase" as const satisfies SpherePointId;

/** Spheres whose base corners are read inside the sphere (they also keep their ancestral/fatal reading). */
export function readsWholeTriangle(sphere: string): boolean {
  return sharesApexReadings(sphere) || sphere === RELATIONSHIP_SPHERE;
}

/** The stored points the admin edits for a sphere with shared readings; null = the usual set. */
export function editedPointsFor(sphere: string): SpherePointId[] | null {
  if (sharesApexReadings(sphere)) return ["apex"];
  if (sphere === RELATIONSHIP_SPHERE) return ["apex", RELATIONSHIP_PROGRAM_POINT];
  if (sphere === "spirituality") return ["apex", SPIRIT_LOWER_SHARED_POINT];
  return null;
}

/** The stored point whose texts a sphere point reads. */
export function readingPointFor(sphere: string, point: string): string {
  const isSpherePoint = (SPHERE_POINT_IDS as readonly string[]).includes(point);
  if (sharesApexReadings(sphere) && isSpherePoint) return "apex";
  if (sphere === RELATIONSHIP_SPHERE && isSpherePoint && point !== "apex") return RELATIONSHIP_PROGRAM_POINT;
  if (sphere === "spirituality" && isSpherePoint && point !== "apex") return SPIRIT_LOWER_SHARED_POINT;
  return point;
}

/** Sphere decode / admin slots: skip ancestral/fatal bases — those have their own sections. */
export function sphereContentPoints(sphere: SphereId): SpherePointId[] {
  if (sphere === "spirituality") return [...SPHERE_POINT_IDS];
  return SPHERE_POINT_IDS.filter((point) => {
    const kind = sphereSlotKind(sphere, point);
    return kind !== "ancestral_program" && kind !== "fatal_error";
  });
}

export const ANCESTRAL_BRIDGE_SPHERES: Record<AncestralBridgeId, [SphereId, SphereId]> = {
  p12: ["personality", "spirituality"],
  p23: ["spirituality", "money"],
  p34: ["money", "relationships"],
  p51: ["health", "personality"]
};

export function bridgePointOnSphere(sphere: SphereId, bridge: BridgeId): SpherePointId | null {
  const [leftId, rightId] = SPHERE_META[sphere].neighbors;
  if (leftId === bridge) return "leftBase";
  if (rightId === bridge) return "rightBase";
  return null;
}

export function ancestralLegacySlots(
  bridge: AncestralBridgeId
): Array<{ sphere: SphereId; point: SpherePointId }> {
  return ANCESTRAL_BRIDGE_SPHERES[bridge].flatMap((sphere) => {
    const point = bridgePointOnSphere(sphere, bridge);
    return point ? [{ sphere, point }] : [];
  });
}

export const FATAL_BRIDGE_SPHERES: [SphereId, SphereId] = ["relationships", "health"];

export function fatalLegacySlots(): Array<{ sphere: SphereId; point: SpherePointId }> {
  return FATAL_BRIDGE_SPHERES.flatMap((sphere) => {
    const point = bridgePointOnSphere(sphere, FATAL_BRIDGE_ID);
    return point ? [{ sphere, point }] : [];
  });
}

/** Inner pentagon vertex index in the SVG (clockwise from between spirit/money). */
export const BRIDGE_ZONE_INDEX: Record<BridgeId, number> = {
  p23: 0,
  p34: 1,
  p45: 2,
  p51: 3,
  p12: 4
};

export const ZONE_TO_SPHERE: SphereId[] = [
  "spirituality",
  "money",
  "relationships",
  "health",
  "personality"
];
