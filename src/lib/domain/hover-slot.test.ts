import { describe, expect, it } from "vitest";
import { hoverSlotForTip } from "./hover-slot";

describe("hoverSlotForTip", () => {
  it("maps apex, inner, mission, ancestral and fatal points", () => {
    expect(hoverSlotForTip({ kind: "apex", zone: 0 })).toEqual({ sphere: "spirituality", point: "hoverIntro" });
    expect(hoverSlotForTip({ kind: "inner", zone: 4, slot: 0 })).toEqual({ sphere: "personality", point: "innerLeft" });
    expect(hoverSlotForTip({ kind: "mission" })).toEqual({ sphere: "soulMission", point: "hoverIntro" });
    expect(hoverSlotForTip({ kind: "bridge", j: 4 })).toEqual({ sphere: "ancestralPrograms", point: "p12" });
    expect(hoverSlotForTip({ kind: "bridge", j: 0 })).toEqual({ sphere: "ancestralPrograms", point: "p12" });
    expect(hoverSlotForTip({ kind: "bridge", j: 3 })).toEqual({ sphere: "ancestralPrograms", point: "p12" });
    expect(hoverSlotForTip({ kind: "bridge", j: 2 })).toEqual({ sphere: "fatalError", point: "p45" });
  });
});
