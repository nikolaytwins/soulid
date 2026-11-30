import { prisma } from "@/lib/db";
import { SPHERE_IDS, SPHERE_POINT_IDS } from "@/lib/engine";
import { serializePlainBody } from "@/lib/domain/content";

export type IngestItemInput = {
  sphere: string;
  point: string;
  arcanaValue: number;
  locale: string;
  title?: string;
  body: string;
  contentType?: string;
};

function normalizeBody(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return JSON.stringify({ paragraphs: [""] });
  try {
    const parsed = JSON.parse(trimmed) as { paragraphs?: unknown; blocks?: unknown };
    if (parsed && (Array.isArray(parsed.paragraphs) || Array.isArray(parsed.blocks))) {
      return trimmed;
    }
  } catch {
    /* plain text */
  }
  return serializePlainBody(trimmed);
}

function validSlot(item: IngestItemInput): boolean {
  if (!(SPHERE_IDS as readonly string[]).includes(item.sphere)) return false;
  if (!(SPHERE_POINT_IDS as readonly string[]).includes(item.point)) return false;
  if (!Number.isInteger(item.arcanaValue) || item.arcanaValue < 1 || item.arcanaValue > 22) return false;
  if (item.locale !== "ru" && item.locale !== "en" && item.locale !== "ar") return false;
  return Boolean(item.body?.trim());
}

export async function applyIngestItems(items: IngestItemInput[]): Promise<{
  written: number;
  skipped: number;
  errors: { index: number; error: string }[];
}> {
  let written = 0;
  let skipped = 0;
  const errors: { index: number; error: string }[] = [];

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    if (!validSlot(item)) {
      skipped += 1;
      errors.push({ index: i, error: "invalid_slot_or_empty" });
      continue;
    }
    const title =
      (item.title ?? "").trim().slice(0, 200) ||
      `${item.sphere} · ${item.point} · ${item.arcanaValue}`;
    const body = normalizeBody(item.body);
    const contentType = item.contentType === "structured" ? "structured" : "plain";
    try {
      await prisma.interpretation.upsert({
        where: {
          sphere_point_arcanaValue_locale: {
            sphere: item.sphere,
            point: item.point,
            arcanaValue: item.arcanaValue,
            locale: item.locale
          }
        },
        create: {
          sphere: item.sphere,
          point: item.point,
          arcanaValue: item.arcanaValue,
          locale: item.locale,
          title,
          body,
          contentType,
          isDemo: false,
          origin: "agent"
        },
        update: {
          title,
          body,
          contentType,
          isDemo: false,
          origin: "agent"
        }
      });
      written += 1;
    } catch (err) {
      skipped += 1;
      errors.push({ index: i, error: err instanceof Error ? err.message : "write_failed" });
    }
  }

  return { written, skipped, errors: errors.slice(0, 50) };
}
