import { prisma } from "@/lib/db";
import {
  ANCESTRAL_BRIDGE_IDS,
  ANCESTRAL_CONTENT_SPHERE,
  CHILD_MATRIX_SPHERE,
  CHILD_TALENT_POINTS,
  CHILD_UPBRINGING_POINT,
  FATAL_BRIDGE_ID,
  FATAL_CONTENT_SPHERE,
  SPHERE_IDS,
  sphereContentPoints
} from "@/lib/engine";

export type IngestSlot = {
  sphere: string;
  point: string;
  arcanaValue: number;
  locale: string;
  id: string | null;
  origin: string | null;
  isDemo: boolean | null;
  title: string | null;
  needsFill: boolean;
};

export type FillMode = "empty_or_demo" | "empty" | "all";

export function parseFillMode(raw: string): FillMode {
  if (raw === "empty" || raw === "all" || raw === "empty_or_demo") return raw;
  return "empty_or_demo";
}

export function parseTargetLocales(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (Array.isArray(parsed)) {
      return parsed.map(String).filter((l) => l === "ru" || l === "en" || l === "ar");
    }
  } catch {
    /* ignore */
  }
  return ["ru"];
}

function needsFill(mode: FillMode, row: { origin: string; isDemo: boolean; body: string } | null): boolean {
  if (mode === "all") return true;
  if (!row) return true;
  if (mode === "empty") return !row.body.trim() || row.body === JSON.stringify({ paragraphs: [""] });
  // empty_or_demo
  return row.isDemo || row.origin === "demo" || !row.body.trim() || row.body === JSON.stringify({ paragraphs: [""] });
}

/** Full catalog of interpretation slots the agent should fill from the book. */
export async function listIngestSlots(params: {
  locales: string[];
  fillMode: FillMode;
  onlyNeedsFill?: boolean;
  offset?: number;
  limit?: number;
}): Promise<{ total: number; slots: IngestSlot[] }> {
  const locales = params.locales.length ? params.locales : ["ru"];
  const existing = await prisma.interpretation.findMany({
    where: { locale: { in: locales } },
    select: {
      id: true,
      sphere: true,
      point: true,
      arcanaValue: true,
      locale: true,
      origin: true,
      isDemo: true,
      title: true,
      body: true
    }
  });
  const byKey = new Map(
    existing.map((r) => [`${r.sphere}:${r.point}:${r.arcanaValue}:${r.locale}`, r] as const)
  );

  const catalog: Array<{ sphere: string; point: string }> = [
    ...SPHERE_IDS.flatMap((sphere) => sphereContentPoints(sphere).map((point) => ({ sphere, point }))),
    { sphere: "soulMission", point: "apex" },
    ...ANCESTRAL_BRIDGE_IDS.map((point) => ({ sphere: ANCESTRAL_CONTENT_SPHERE, point })),
    { sphere: FATAL_CONTENT_SPHERE, point: FATAL_BRIDGE_ID },
    ...CHILD_TALENT_POINTS.map((point) => ({ sphere: CHILD_MATRIX_SPHERE, point })),
    { sphere: CHILD_MATRIX_SPHERE, point: CHILD_UPBRINGING_POINT }
  ];

  const all: IngestSlot[] = [];
  for (const { sphere, point } of catalog) {
    for (let arcanaValue = 1; arcanaValue <= 22; arcanaValue++) {
      for (const locale of locales) {
        const row = byKey.get(`${sphere}:${point}:${arcanaValue}:${locale}`) ?? null;
        const fill = needsFill(params.fillMode, row);
        if (params.onlyNeedsFill !== false && !fill) continue;
        all.push({
          sphere,
          point,
          arcanaValue,
          locale,
          id: row?.id ?? null,
          origin: row?.origin ?? null,
          isDemo: row?.isDemo ?? null,
          title: row?.title ?? null,
          needsFill: fill
        });
      }
    }
  }

  const offset = Math.max(0, params.offset ?? 0);
  const limit = Math.min(500, Math.max(1, params.limit ?? 100));
  return { total: all.length, slots: all.slice(offset, offset + limit) };
}

export function ingestCatalogMeta() {
  return {
    spheres: [...SPHERE_IDS, "soulMission", ANCESTRAL_CONTENT_SPHERE, FATAL_CONTENT_SPHERE, CHILD_MATRIX_SPHERE],
    points: {
      sphere: {
        apex: "Main arcana of the sphere (spirituality apex = month of birth)",
        innerLeft: "Inner left",
        innerRight: "Inner right",
        innerBottom: "Inner bottom"
      },
      ancestralPrograms: [...ANCESTRAL_BRIDGE_IDS],
      fatalError: [FATAL_BRIDGE_ID],
      childMatrix: [...CHILD_TALENT_POINTS, CHILD_UPBRINGING_POINT]
    },
    arcanaRange: { min: 1, max: 22 },
    locales: ["ru", "en", "ar"] as const,
    bodyFormat: {
      plain: 'JSON string: {"paragraphs":["…"]}. Or send raw text; server wraps it.',
      contentType: "plain"
    },
    pointHints: {
      apex: "Main arcana of the sphere (spirituality apex = month of birth)",
      innerLeft: "Inner left",
      innerRight: "Inner right",
      innerBottom: "Inner bottom",
      p12: "Ancestral program personality–spirituality",
      p23: "Ancestral program spirituality–money",
      p34: "Ancestral program money–relationships",
      p51: "Ancestral program health–personality",
      p45: "Fatal error — dedicated section, not duplicated on spheres"
    }
  };
}
