import {
  ANCESTRAL_CONTENT_SPHERE,
  ANCESTRAL_SHARED_POINT,
  BRIDGE_KIND,
  FATAL_BRIDGE_ID,
  FATAL_CONTENT_SPHERE,
  HOVER_INTRO_POINT,
  ZONE_TO_SPHERE
} from "@/lib/engine";

const BRIDGES = ["p23", "p34", "p45", "p51", "p12"] as const;
const INNER_SLOTS = ["innerLeft", "innerRight", "innerBottom"] as const;

export type HoverSlotTip =
  | { kind: "bridge"; j: number }
  | { kind: "apex"; zone: number }
  | { kind: "inner"; zone: number; slot: 0 | 1 | 2 }
  | { kind: "mission" };

export function hoverSlotForTip(tip: HoverSlotTip): { sphere: string; point: string } {
  if (tip.kind === "apex") return { sphere: ZONE_TO_SPHERE[tip.zone], point: HOVER_INTRO_POINT };
  if (tip.kind === "inner") return { sphere: ZONE_TO_SPHERE[tip.zone], point: INNER_SLOTS[tip.slot] };
  if (tip.kind === "mission") return { sphere: "soulMission", point: HOVER_INTRO_POINT };
  const bridge = BRIDGES[tip.j];
  if (BRIDGE_KIND[bridge] === "fatal_error") return { sphere: FATAL_CONTENT_SPHERE, point: FATAL_BRIDGE_ID };
  // All ancestral tips share one hover note / video slot (same as getHoverIntro).
  return { sphere: ANCESTRAL_CONTENT_SPHERE, point: ANCESTRAL_SHARED_POINT };
}
