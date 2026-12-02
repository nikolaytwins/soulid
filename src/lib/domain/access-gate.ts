/** Neighbour-AND helper (unused for purchase). Ancestral programs unlock via a dedicated SKU. */
export function isAncestralReadable(
  neighborSpheres: readonly string[],
  fullyUnlocked: ReadonlySet<string>
): boolean {
  return neighborSpheres.length > 0 && neighborSpheres.every((sphere) => fullyUnlocked.has(sphere));
}

export type EntitlementRecord = {
  sphere: string;
  source: string;
  purchase: { status: string; paidAt: Date | null } | null;
};

export function entitlementIsReadable(row: EntitlementRecord, freeSpheres: Set<string>): boolean {
  if (row.source === "admin") return true;
  /** First sphere in unlock order — always fully open. */
  if (row.source === "starter") return true;
  if (row.source === "free") return freeSpheres.has(row.sphere);
  if (row.source === "purchase" || row.source === "bundle") {
    return row.purchase?.status === "paid" && Boolean(row.purchase.paidAt);
  }
  return false;
}
