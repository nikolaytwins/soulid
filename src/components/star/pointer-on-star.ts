export type StarPointerLeave = {
  currentTarget: EventTarget;
  relatedTarget: EventTarget | null;
  clientX: number;
  clientY: number;
};

/** True when the pointer left one hit for another inside the same star (not off the SVG). */
export function pointerStillOnStar(e: StarPointerLeave): boolean {
  const node = e.currentTarget as Element;
  const svg =
    (node instanceof SVGElement && (node.ownerSVGElement ?? (node instanceof SVGSVGElement ? node : null))) ||
    node.closest?.("svg") ||
    null;
  if (!svg) return false;
  if (e.relatedTarget instanceof Node && svg.contains(e.relatedTarget)) return true;
  if (typeof document === "undefined") return false;
  const under = document.elementFromPoint(e.clientX, e.clientY);
  return Boolean(under && svg.contains(under));
}
