import { prisma } from "@/lib/db";
import {
  CONTENT_LOCALES,
  canAutoOverwrite,
  isContentLocale,
  syncQuery,
  translateInterpretation,
  type ContentLocale
} from "./translate";

export { syncQuery };

export type TranslationSyncResult = {
  auto: ContentLocale[];
  kept: ContentLocale[];
  fail: ContentLocale[];
};

export async function syncAutoTranslations(params: {
  sphere: string;
  point: string;
  arcanaValue: number;
  sourceLocale: string;
  title: string;
  contentType: string;
  body: string;
}): Promise<TranslationSyncResult> {
  const result: TranslationSyncResult = { auto: [], kept: [], fail: [] };
  if (!isContentLocale(params.sourceLocale)) return result;
  const targets = CONTENT_LOCALES.filter((locale) => locale !== params.sourceLocale);

  for (const locale of targets) {
    const sibling = await prisma.interpretation.findUnique({
      where: {
        sphere_point_arcanaValue_locale: {
          sphere: params.sphere,
          point: params.point,
          arcanaValue: params.arcanaValue,
          locale
        }
      }
    });
    if (sibling && !canAutoOverwrite(sibling.origin)) {
      result.kept.push(locale);
      continue;
    }
    try {
      const { videoUrlFromBody, withVideoUrl } = await import("@/lib/domain/content");
      const keptVideo = sibling ? videoUrlFromBody(sibling.body) : "";
      const translated = await translateInterpretation({
        title: params.title,
        contentType: params.contentType,
        body: params.body,
        from: params.sourceLocale,
        to: locale
      });
      const body = withVideoUrl(translated.body, keptVideo);
      await prisma.interpretation.upsert({
        where: {
          sphere_point_arcanaValue_locale: {
            sphere: params.sphere,
            point: params.point,
            arcanaValue: params.arcanaValue,
            locale
          }
        },
        create: {
          sphere: params.sphere,
          point: params.point,
          arcanaValue: params.arcanaValue,
          locale,
          title: translated.title,
          body,
          contentType: params.contentType,
          isDemo: false,
          origin: "auto"
        },
        update: {
          title: translated.title,
          body,
          contentType: params.contentType,
          isDemo: false,
          origin: "auto"
        }
      });
      result.auto.push(locale);
    } catch {
      result.fail.push(locale);
    }
  }

  return result;
}

export type PendingTranslationResult = {
  translated: number;
  failed: number;
  failedIds: string[];
  remaining: number;
};

/**
 * Translates finished Russian readings whose English or Arabic copy is missing,
 * still a placeholder, or older than the Russian text. Hand-edited copies
 * (origin "manual") are never touched. Works in small batches so one request
 * stays short; call again until remaining is 0.
 */
export async function translatePendingBatch(limit = 2, skipIds: string[] = []): Promise<PendingTranslationResult> {
  const { isUsableReading } = await import("@/lib/domain/content");
  const sources = await prisma.interpretation.findMany({
    where: { locale: "ru", isDemo: false },
    orderBy: [{ sphere: "asc" }, { point: "asc" }, { arcanaValue: "asc" }]
  });
  const targets = CONTENT_LOCALES.filter((locale) => locale !== "ru");
  const siblings = await prisma.interpretation.findMany({
    where: { locale: { in: [...targets] } },
    select: { sphere: true, point: true, arcanaValue: true, locale: true, origin: true, isDemo: true, body: true, updatedAt: true }
  });
  const byKey = new Map(siblings.map((row) => [`${row.sphere}|${row.point}|${row.arcanaValue}|${row.locale}`, row]));
  const skip = new Set(skipIds);

  const pending = sources.filter((source) => {
    if (skip.has(source.id) || !isUsableReading(source)) return false;
    return targets.some((locale) => {
      const sibling = byKey.get(`${source.sphere}|${source.point}|${source.arcanaValue}|${locale}`);
      if (!sibling) return true;
      if (!canAutoOverwrite(sibling.origin)) return false;
      return !isUsableReading(sibling) || sibling.updatedAt < source.updatedAt;
    });
  });

  let translated = 0;
  const failedIds: string[] = [];
  for (const source of pending.slice(0, limit)) {
    const sync = await syncAutoTranslations({
      sphere: source.sphere,
      point: source.point,
      arcanaValue: source.arcanaValue,
      sourceLocale: "ru",
      title: source.title,
      contentType: source.contentType,
      body: source.body
    });
    if (sync.fail.length) failedIds.push(source.id);
    else translated++;
  }
  return { translated, failed: failedIds.length, failedIds, remaining: Math.max(0, pending.length - translated) };
}
