import { prisma } from "@/lib/db";
import {
  ANCESTRAL_BRIDGE_IDS,
  ANCESTRAL_CONTENT_SPHERE,
  ANCESTRAL_SHARED_POINT,
  CHILD_MATRIX_SPHERE,
  CHILD_TALENT_POINTS,
  CHILD_UPBRINGING_POINT,
  FATAL_BRIDGE_ID,
  FATAL_CONTENT_SPHERE,
  GREETING_VIDEO_POINT,
  GREETING_VIDEO_SPHERE,
  HOVER_INTRO_ARCANA,
  HOVER_INTRO_POINT,
  SPHERE_IDS,
  ancestralLegacySlots,
  fatalLegacySlots,
  isAncestralBridgeId,
  readingPointFor,
  type AncestralBridgeId,
  type SphereId
} from "@/lib/engine";
import { sampleTitle } from "@/lib/domain/sample-readings";

export type ContentBlock =
  | { type: "plain"; title: string; lead?: string; paragraphs: string[]; videoUrl?: string; isDemo: boolean }
  | { type: "structured"; title: string; blocks: { mark: string; label: string; text: string }[]; isDemo: boolean };

async function readInterpretation(params: {
  sphere: string;
  point: string;
  value: number;
  locale: string;
}): Promise<ContentBlock | null> {
  const point = readingPointFor(params.sphere, params.point);
  const canonical = await findInterpretation(params.sphere, point, params.value, params.locale);
  if (isUsableReading(canonical) && canonical) return parseInterpretationRow(canonical);
  return pendingReading(params.locale);
}

/**
 * Arcana names are the same everywhere ("1. Маг"), so the site writes them itself.
 * Only the birth month (spirituality apex) keeps its own written title.
 */
export function hasOwnTitle(sphere: string, point: string): boolean {
  return sphere === "spirituality" && point === "apex";
}

export function arcanaTitle(value: number, locale: string): string {
  return sampleTitle(value, locale);
}

function withArcanaTitle(
  block: ContentBlock | null,
  sphere: string,
  point: string,
  value: number,
  locale: string
): ContentBlock | null {
  if (!block || hasOwnTitle(sphere, point)) return block;
  return { ...block, title: arcanaTitle(value, locale) };
}

export async function getInterpretation(params: {
  sphere: string;
  point: string;
  value: number;
  locale: string;
}): Promise<ContentBlock | null> {
  return withArcanaTitle(await readInterpretation(params), params.sphere, params.point, params.value, params.locale);
}

export async function getAncestralInterpretation(params: {
  bridge: AncestralBridgeId;
  value: number;
  locale: string;
}): Promise<ContentBlock | null> {
  return withArcanaTitle(
    await readAncestralInterpretation(params),
    ANCESTRAL_CONTENT_SPHERE,
    params.bridge,
    params.value,
    params.locale
  );
}

export async function getFatalInterpretation(params: { value: number; locale: string }): Promise<ContentBlock | null> {
  return withArcanaTitle(
    await readFatalInterpretation(params),
    FATAL_CONTENT_SPHERE,
    FATAL_BRIDGE_ID,
    params.value,
    params.locale
  );
}

export async function getChildTalentInterpretation(params: {
  point: string;
  value: number;
  locale: string;
}): Promise<ContentBlock | null> {
  return withArcanaTitle(
    await readChildTalentInterpretation(params),
    CHILD_MATRIX_SPHERE,
    params.point,
    params.value,
    params.locale
  );
}

export async function getUpbringingInterpretation(params: { value: number; locale: string }): Promise<ContentBlock | null> {
  return withArcanaTitle(
    await readUpbringingInterpretation(params),
    CHILD_MATRIX_SPHERE,
    CHILD_UPBRINGING_POINT,
    params.value,
    params.locale
  );
}

export type EditableBlock = { mark: string; label: string; text: string };

export type EditableInterpretation = {
  lead: string;
  text: string;
  blocks: EditableBlock[];
  videoUrl: string;
};

export function videoUrlFromBody(body: string): string {
  try {
    const parsed = JSON.parse(body) as { videoUrl?: unknown };
    return typeof parsed.videoUrl === "string" ? parsed.videoUrl.trim() : "";
  } catch {
    return "";
  }
}

export function withVideoUrl(body: string, videoUrl: string): string {
  try {
    const parsed = JSON.parse(body) as Record<string, unknown>;
    if (videoUrl.trim()) parsed.videoUrl = videoUrl.trim();
    else delete parsed.videoUrl;
    return JSON.stringify(parsed);
  } catch {
    return body;
  }
}

export function parseEditableBody(contentType: string, body: string): EditableInterpretation {
  const videoUrl = videoUrlFromBody(body);
  try {
    const parsed = JSON.parse(body) as {
      paragraphs?: string[];
      lead?: string;
      blocks?: EditableBlock[];
    };
    if (contentType === "structured") {
      // Every reading is edited as one text now (like personality); old blocks fold into it.
      const incoming = Array.isArray(parsed.blocks) ? parsed.blocks : [];
      return { lead: "", text: blocksToParagraphs(incoming).join("\n\n"), blocks: [], videoUrl };
    }
    const paragraphs = parsed.paragraphs?.length ? parsed.paragraphs : [typeof body === "string" ? body : ""];
    const bodyText = paragraphs.join("\n\n");
    const lead = (parsed.lead ?? "").trim();
    // Fold legacy lead into the single textarea so nothing is lost when editing.
    const text = lead ? (bodyText ? `${lead}\n\n${bodyText}` : lead) : bodyText;
    return { lead: "", text, blocks: [], videoUrl };
  } catch {
    return { lead: "", text: body, blocks: [], videoUrl };
  }
}

/** Old four-block readings ("Талант", "Проявление в плюсе"…) as plain paragraphs: heading line, then its text. */
export function blocksToParagraphs(blocks: readonly { label?: string; text?: string }[]): string[] {
  return blocks
    .map((b) => {
      const label = (b.label ?? "").trim();
      const text = (b.text ?? "").trim();
      if (!text) return "";
      return label ? `${label}\n${text}` : text;
    })
    .filter(Boolean);
}

/** One article of text for the star page — not a grid of old four-block cards. */
export function readingText(block: ContentBlock | null | undefined): string {
  if (!block) return "";
  if (block.type === "structured") return blocksToParagraphs(block.blocks).join("\n\n");
  return [block.lead, ...block.paragraphs].filter((p): p is string => Boolean(p?.trim())).join("\n\n");
}

export function serializePlainBody(text: string, extra?: { videoUrl?: string }): string {
  const paragraphs = text
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
  const payload: { paragraphs: string[]; videoUrl?: string } = {
    paragraphs: paragraphs.length ? paragraphs : [""]
  };
  const videoUrl = extra?.videoUrl?.trim();
  if (videoUrl) payload.videoUrl = videoUrl;
  return JSON.stringify(payload);
}

export function serializeStructuredBody(blocks: EditableBlock[]): string {
  return JSON.stringify({
    blocks: blocks.map((b) => ({ mark: b.mark.trim() || "•", label: b.label.trim(), text: b.text }))
  });
}

export function pointKeyForBridge(sphere: SphereId, bridgeId: string, triangle: { leftBase: { id: string }; rightBase: { id: string } }): "leftBase" | "rightBase" {
  if (triangle.leftBase.id === bridgeId) return "leftBase";
  if (triangle.rightBase.id === bridgeId) return "rightBase";
  return "leftBase";
}

/**
 * Phrases only the built-in sample generator writes. A reading that contains one of them
 * is a stand-in, not the author's text, even if it was saved: the site never shows it.
 */
const TEMPLATE_MARKERS = [
  "Это опорный тон сферы",
  "Практическая проверка:",
  "рабочую гипотезу для этой сферы",
  "Деньги и результат начинают служить позе",
  "с одним реальным делом на этой неделе",
  "Внутренняя грань той же сферы",
  "Тема приходит как семейный сценарий",
  "Здесь число показывает повторяющуюся ошибку",
  "Верхняя точка звезды: здесь читается месяц рождения",
  "Центр звезды: число собирает пять сфер",
  "This is the sphere's keynote",
  "A practical check:",
  "as a working hypothesis for this sphere",
  "Money and output start serving the pose",
  "against one real deliverable this week",
  "هذا هو النغم الأساس للمجال",
  "فحص عملي:",
  "كفرضية عمل",
  "يبدأ المال والناتج بخدمة الوضعية"
];

export function isTemplateText(body: string): boolean {
  return TEMPLATE_MARKERS.some((m) => body.includes(m));
}

const PENDING_TEXT: Record<string, string> = {
  ru: "Расшифровка готовится.",
  en: "This reading is being prepared.",
  ar: "التفسير قيد الإعداد."
};

/** Shown where the author has not written a reading yet — never generated text. */
function pendingReading(locale: string): ContentBlock {
  return { type: "plain", title: "", paragraphs: [PENDING_TEXT[locale] ?? PENDING_TEXT.ru], isDemo: true };
}

export function isUsableReading(row: { isDemo: boolean; origin: string; body: string } | null): boolean {
  if (!row) return false;
  if (row.isDemo || row.origin === "demo") return false;
  const body = row.body.trim();
  if (isTemplateText(body)) return false;
  return Boolean(body) && body !== JSON.stringify({ paragraphs: [""] });
}

async function findInterpretation(sphere: string, point: string, value: number, locale: string) {
  return (
    (await prisma.interpretation.findUnique({
      where: { sphere_point_arcanaValue_locale: { sphere, point, arcanaValue: value, locale } }
    })) ??
    (await prisma.interpretation.findUnique({
      where: { sphere_point_arcanaValue_locale: { sphere, point, arcanaValue: value, locale: "en" } }
    }))
  );
}

function parseInterpretationRow(source: {
  title: string;
  body: string;
  contentType: string;
  isDemo: boolean;
}): ContentBlock {
  try {
    const parsed = JSON.parse(source.body) as {
      paragraphs?: string[];
      lead?: string;
      videoUrl?: string;
      blocks?: { mark: string; label: string; text: string }[];
    };
    const videoUrl = typeof parsed.videoUrl === "string" ? parsed.videoUrl.trim() : "";
    if (source.contentType === "structured" && parsed.blocks) {
      // Same shape as personality on the site: title, then plain paragraphs.
      return {
        type: "plain",
        title: source.title,
        paragraphs: blocksToParagraphs(parsed.blocks),
        videoUrl: videoUrl || undefined,
        isDemo: source.isDemo
      };
    }
    return {
      type: "plain",
      title: source.title,
      lead: parsed.lead,
      paragraphs: parsed.paragraphs ?? [source.body],
      videoUrl: videoUrl || undefined,
      isDemo: source.isDemo
    };
  } catch {
    return { type: "plain", title: source.title, paragraphs: [source.body], isDemo: source.isDemo };
  }
}

async function readAncestralInterpretation(params: {
  bridge: AncestralBridgeId;
  value: number;
  locale: string;
}): Promise<ContentBlock | null> {
  // One shared set for every ancestral point; only the arcana value differs.
  const canonical = await findInterpretation(
    ANCESTRAL_CONTENT_SPHERE,
    ANCESTRAL_SHARED_POINT,
    params.value,
    params.locale
  );
  if (isUsableReading(canonical) && canonical) return parseInterpretationRow(canonical);
  return pendingReading(params.locale);
}

async function readFatalInterpretation(params: {
  value: number;
  locale: string;
}): Promise<ContentBlock | null> {
  const canonical = await findInterpretation(FATAL_CONTENT_SPHERE, FATAL_BRIDGE_ID, params.value, params.locale);
  if (isUsableReading(canonical) && canonical) return parseInterpretationRow(canonical);

  for (const slot of fatalLegacySlots()) {
    const legacy = await findInterpretation(slot.sphere, slot.point, params.value, params.locale);
    if (isUsableReading(legacy) && legacy) return parseInterpretationRow(legacy);
  }

  return pendingReading(params.locale);
}

async function readChildTalentInterpretation(params: {
  point: string;
  value: number;
  locale: string;
}): Promise<ContentBlock | null> {
  const canonical = await findInterpretation(CHILD_MATRIX_SPHERE, params.point, params.value, params.locale);
  if (isUsableReading(canonical) && canonical) return parseInterpretationRow(canonical);

  const adult = await findInterpretation(
    "personality",
    readingPointFor("personality", params.point),
    params.value,
    params.locale
  );
  if (isUsableReading(adult) && adult) return parseInterpretationRow(adult);

  return pendingReading(params.locale);
}

async function readUpbringingInterpretation(params: {
  value: number;
  locale: string;
}): Promise<ContentBlock | null> {
  const canonical = await findInterpretation(
    CHILD_MATRIX_SPHERE,
    CHILD_UPBRINGING_POINT,
    params.value,
    params.locale
  );
  if (isUsableReading(canonical) && canonical) return parseInterpretationRow(canonical);
  return pendingReading(params.locale);
}

export async function ensureChildMatrixCatalog(): Promise<void> {
  await ensureSphereCatalog(CHILD_MATRIX_SPHERE, [...CHILD_TALENT_POINTS, CHILD_UPBRINGING_POINT]);
}

export function isMeaningfulContent(block: ContentBlock | null): block is ContentBlock {
  if (!block) return false;
  if (block.type === "structured") return block.blocks.some((b) => b.text.trim());
  const title = block.title.trim();
  const lead = (block.lead ?? "").trim();
  const videoUrl = block.videoUrl?.trim() ?? "";
  return Boolean(title || lead || videoUrl || block.paragraphs.some((p) => p.trim()));
}

export function contentParagraphs(block: ContentBlock): string[] {
  if (block.type === "structured") {
    return block.blocks
      .map((b) => [b.label, b.text].filter((s) => s.trim()).join(" — "))
      .filter((p) => p.trim());
  }
  return [block.lead, ...block.paragraphs].filter((p): p is string => Boolean(p?.trim()));
}

async function hoverIntroRow(sphere: string, point: string, locale: string) {
  return prisma.interpretation.findUnique({
    where: {
      sphere_point_arcanaValue_locale: {
        sphere,
        point,
        arcanaValue: HOVER_INTRO_ARCANA,
        locale
      }
    }
  });
}

function withoutForeignVideo(block: ContentBlock, fromLocale: string, wantLocale: string): ContentBlock | null {
  if (fromLocale === wantLocale) return block;
  if (block.type !== "plain" || !block.videoUrl) return block;
  const stripped = { ...block, videoUrl: undefined };
  return isMeaningfulContent(stripped) ? stripped : null;
}

/** Expert hover copy for a sphere or gold point. Empty until filled. */
export async function getHoverIntro(sphere: string, rawPoint: string, locale: string): Promise<ContentBlock | null> {
  // Ancestral points share one hover note.
  const point = sphere === ANCESTRAL_CONTENT_SPHERE && isAncestralBridgeId(rawPoint) ? ANCESTRAL_SHARED_POINT : rawPoint;
  const locales = locale === "en" ? ["en"] : [locale, "en"];
  const points = point === HOVER_INTRO_POINT ? [HOVER_INTRO_POINT] : [point, HOVER_INTRO_POINT];
  for (const loc of locales) {
    for (const slot of points) {
      const row = await hoverIntroRow(sphere, slot, loc);
      if (!row) continue;
      const block = parseInterpretationRow(row);
      const scoped = withoutForeignVideo(block, loc, locale);
      if (isMeaningfulContent(scoped)) return scoped;
    }
  }
  return null;
}

export type LocaleVideoUrls = { ru: string; en: string; ar: string };

export async function getLocaleVideoUrls(sphere: string, point: string): Promise<LocaleVideoUrls> {
  const urls: LocaleVideoUrls = { ru: "", en: "", ar: "" };
  for (const loc of ["ru", "en", "ar"] as const) {
    const row = await hoverIntroRow(sphere, point, loc);
    urls[loc] = row ? videoUrlFromBody(row.body) : "";
  }
  return urls;
}

/** Greeting clip for this interface language only — never falls back to another locale. */
export async function getGreetingVideoUrl(locale: string): Promise<string> {
  const urls = await getLocaleVideoUrls(GREETING_VIDEO_SPHERE, GREETING_VIDEO_POINT);
  if (locale === "en" || locale === "ar") return urls[locale];
  return urls.ru;
}

export async function getGreetingVideoUrls(): Promise<LocaleVideoUrls> {
  return getLocaleVideoUrls(GREETING_VIDEO_SPHERE, GREETING_VIDEO_POINT);
}

const EMPTY_PLAIN = JSON.stringify({ paragraphs: [""] });

const INNER_HOVER_POINTS = ["innerLeft", "innerRight", "innerBottom"] as const;

const HOVER_INTRO_SLOTS: { sphere: string; point: string }[] = [
  ...SPHERE_IDS.flatMap((sphere) => [
    { sphere, point: HOVER_INTRO_POINT },
    ...INNER_HOVER_POINTS.map((point) => ({ sphere, point }))
  ]),
  { sphere: "soulMission", point: HOVER_INTRO_POINT },
  ...ANCESTRAL_BRIDGE_IDS.map((point) => ({ sphere: ANCESTRAL_CONTENT_SPHERE, point })),
  { sphere: FATAL_CONTENT_SPHERE, point: FATAL_BRIDGE_ID }
];

export async function ensureHoverIntroCatalog(): Promise<void> {
  const locales = ["ru", "en", "ar"] as const;
  for (const slot of HOVER_INTRO_SLOTS) {
    for (const locale of locales) {
      await prisma.interpretation.upsert({
        where: {
          sphere_point_arcanaValue_locale: {
            sphere: slot.sphere,
            point: slot.point,
            arcanaValue: HOVER_INTRO_ARCANA,
            locale
          }
        },
        create: {
          sphere: slot.sphere,
          point: slot.point,
          arcanaValue: HOVER_INTRO_ARCANA,
          locale,
          title: "",
          body: EMPTY_PLAIN,
          contentType: "plain",
          isDemo: true,
          origin: "demo"
        },
        update: {}
      });
    }
  }

  for (const locale of locales) {
    for (const sphere of [ANCESTRAL_CONTENT_SPHERE, FATAL_CONTENT_SPHERE] as const) {
      const shared = await hoverIntroRow(sphere, HOVER_INTRO_POINT, locale);
      if (!shared) continue;
      const sharedBlock = parseInterpretationRow(shared);
      if (!isMeaningfulContent(sharedBlock)) continue;
      const targets = HOVER_INTRO_SLOTS.filter((s) => s.sphere === sphere);
      for (const slot of targets) {
        const current = await hoverIntroRow(sphere, slot.point, locale);
        if (current && isMeaningfulContent(parseInterpretationRow(current))) continue;
        await prisma.interpretation.update({
          where: {
            sphere_point_arcanaValue_locale: {
              sphere,
              point: slot.point,
              arcanaValue: HOVER_INTRO_ARCANA,
              locale
            }
          },
          data: {
            title: shared.title,
            body: shared.body,
            contentType: shared.contentType,
            isDemo: shared.isDemo,
            origin: shared.origin
          }
        });
      }
    }
  }
}

function sourceRank(row: { origin: string; isDemo: boolean }): number {
  if (!row.isDemo && (row.origin === "manual" || row.origin === "agent")) return 0;
  if (!row.isDemo && row.origin === "auto") return 1;
  return 2;
}

/** Fill missing 1–22 slots so the expert always sees forms for a sphere/point set. */
export async function ensureSphereCatalog(sphere: string, points: readonly string[]): Promise<void> {
  if (!points.length) return;
  const locales = ["ru", "en", "ar"] as const;
  const existing = await prisma.interpretation.findMany({
    where: { sphere, point: { in: [...points] } },
    select: { point: true, arcanaValue: true, locale: true }
  });
  const have = new Set(existing.map((r) => `${r.point}:${r.arcanaValue}:${r.locale}`));
  const toCreate: {
    sphere: string;
    point: string;
    arcanaValue: number;
    locale: string;
    title: string;
    body: string;
    contentType: string;
    isDemo: boolean;
    origin: string;
  }[] = [];
  for (const point of points) {
    for (const locale of locales) {
      for (let arcanaValue = 1; arcanaValue <= 22; arcanaValue++) {
        if (have.has(`${point}:${arcanaValue}:${locale}`)) continue;
        toCreate.push({
          sphere,
          point,
          arcanaValue,
          locale,
          title: "",
          body: EMPTY_PLAIN,
          contentType: "plain",
          isDemo: true,
          origin: "demo"
        });
      }
    }
  }
  const CHUNK = 100;
  for (let i = 0; i < toCreate.length; i += CHUNK) {
    await prisma.interpretation.createMany({ data: toCreate.slice(i, i + CHUNK) });
  }
}

/** Create 22 empty (or migrated) slots so the expert can type ancestral readings in admin. */
export async function ensureAncestralCatalog(): Promise<void> {
  const locales = ["ru", "en", "ar"] as const;
  const existing = await prisma.interpretation.findMany({
    where: { sphere: ANCESTRAL_CONTENT_SPHERE },
    select: { point: true, arcanaValue: true, locale: true }
  });
  const have = new Set(existing.map((r) => `${r.point}:${r.arcanaValue}:${r.locale}`));

  const legacy = await prisma.interpretation.findMany({
    where: {
      OR: ANCESTRAL_BRIDGE_IDS.flatMap((bridge) =>
        ancestralLegacySlots(bridge).map((slot) => ({ sphere: slot.sphere, point: slot.point }))
      )
    }
  });
  const legacyByKey = new Map(legacy.map((r) => [`${r.sphere}:${r.point}:${r.arcanaValue}:${r.locale}`, r] as const));

  const toCreate: {
    sphere: string;
    point: string;
    arcanaValue: number;
    locale: string;
    title: string;
    body: string;
    contentType: string;
    isDemo: boolean;
    origin: string;
  }[] = [];

  for (const bridge of ANCESTRAL_BRIDGE_IDS) {
    for (const locale of locales) {
      for (let arcanaValue = 1; arcanaValue <= 22; arcanaValue++) {
        if (have.has(`${bridge}:${arcanaValue}:${locale}`)) continue;
        const candidates = ancestralLegacySlots(bridge)
          .map((slot) => legacyByKey.get(`${slot.sphere}:${slot.point}:${arcanaValue}:${locale}`))
          .filter((row): row is NonNullable<typeof row> => Boolean(row && isUsableReading(row)))
          .sort((a, b) => sourceRank(a) - sourceRank(b));
        const src = candidates[0];
        toCreate.push({
          sphere: ANCESTRAL_CONTENT_SPHERE,
          point: bridge,
          arcanaValue,
          locale,
          title: src?.title ?? "",
          body: src?.body ?? EMPTY_PLAIN,
          contentType: src?.contentType ?? "plain",
          isDemo: src ? src.isDemo : true,
          origin: src?.origin ?? "demo"
        });
      }
    }
  }

  const CHUNK = 100;
  for (let i = 0; i < toCreate.length; i += CHUNK) {
    await prisma.interpretation.createMany({ data: toCreate.slice(i, i + CHUNK) });
  }
}

/** Create 22 empty (or migrated) slots so the expert can type the fatal-error reading in admin. */
export async function ensureFatalCatalog(): Promise<void> {
  const locales = ["ru", "en", "ar"] as const;
  const existing = await prisma.interpretation.findMany({
    where: { sphere: FATAL_CONTENT_SPHERE, point: FATAL_BRIDGE_ID },
    select: { arcanaValue: true, locale: true }
  });
  const have = new Set(existing.map((r) => `${r.arcanaValue}:${r.locale}`));

  const legacy = await prisma.interpretation.findMany({
    where: { OR: fatalLegacySlots().map((slot) => ({ sphere: slot.sphere, point: slot.point })) }
  });
  const legacyByKey = new Map(legacy.map((r) => [`${r.sphere}:${r.point}:${r.arcanaValue}:${r.locale}`, r] as const));

  const toCreate: {
    sphere: string;
    point: string;
    arcanaValue: number;
    locale: string;
    title: string;
    body: string;
    contentType: string;
    isDemo: boolean;
    origin: string;
  }[] = [];

  for (const locale of locales) {
    for (let arcanaValue = 1; arcanaValue <= 22; arcanaValue++) {
      if (have.has(`${arcanaValue}:${locale}`)) continue;
      const candidates = fatalLegacySlots()
        .map((slot) => legacyByKey.get(`${slot.sphere}:${slot.point}:${arcanaValue}:${locale}`))
        .filter((row): row is NonNullable<typeof row> => Boolean(row && isUsableReading(row)))
        .sort((a, b) => sourceRank(a) - sourceRank(b));
      const src = candidates[0];
      toCreate.push({
        sphere: FATAL_CONTENT_SPHERE,
        point: FATAL_BRIDGE_ID,
        arcanaValue,
        locale,
        title: src?.title ?? "",
        body: src?.body ?? EMPTY_PLAIN,
        contentType: src?.contentType ?? "plain",
        isDemo: src ? src.isDemo : true,
        origin: src?.origin ?? "demo"
      });
    }
  }

  const CHUNK = 100;
  for (let i = 0; i < toCreate.length; i += CHUNK) {
    await prisma.interpretation.createMany({ data: toCreate.slice(i, i + CHUNK) });
  }
}
