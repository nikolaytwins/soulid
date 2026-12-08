"use server";

import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { revalidatePath } from "next/cache";

function revalidateCatalog() {
  for (const locale of ["ru", "en", "ar"] as const) {
    revalidatePath(`/${locale}/admin/products`);
  }
  revalidatePath("/admin/products");
}

export async function saveProductPriceAction(form: FormData) {
  const admin = await requireAdmin();
  if (!admin) return;
  const id = String(form.get("id"));
  const product = await prisma.product.findUnique({ where: { id } });
  if (!product) return;

  const accessRaw = String(form.get("access") ?? "");
  const legacyFree = form.get("isFree") === "1" || form.get("isFree") === "on";
  const access =
    accessRaw === "free" || accessRaw === "paid" || accessRaw === "locked"
      ? accessRaw
      : legacyFree
        ? "free"
        : product.isFree
          ? "free"
          : product.kind === "sphere" && (!product.isActive || product.priceAmount <= 0)
            ? "locked"
            : "paid";

  const majorRub = Number(String(form.get("amountRub") ?? form.get("rubles") ?? "").replace(",", "."));
  const majorUsd = Number(String(form.get("amountUsd") ?? form.get("amount") ?? "").replace(",", "."));
  const priceAmount = Number.isFinite(majorRub) ? Math.max(0, Math.round(majorRub * 100)) : 0;
  const priceAmountUsd = Number.isFinite(majorUsd) ? Math.max(0, Math.round(majorUsd * 100)) : 0;

  if (product.kind === "sphere") {
    if (access === "free") {
      await prisma.product.update({
        where: { id },
        data: { isFree: true, isActive: true, priceAmount: 0, priceAmountUsd: 0, currency: "RUB" }
      });
    } else if (access === "locked") {
      await prisma.product.update({
        where: { id },
        data: { isFree: false, isActive: false, priceAmount, priceAmountUsd, currency: "RUB" }
      });
    } else {
      const rub = priceAmount > 0 ? priceAmount : 0;
      const usd = priceAmountUsd > 0 ? priceAmountUsd : 0;
      await prisma.product.update({
        where: { id },
        data: {
          isFree: false,
          isActive: true,
          priceAmount: rub,
          priceAmountUsd: usd,
          currency: rub > 0 ? "RUB" : "USD"
        }
      });
    }
  } else {
    const isFree = access === "free" || legacyFree;
    await prisma.product.update({
      where: { id },
      data: isFree
        ? { isFree: true, isActive: true, priceAmount: 0, priceAmountUsd: 0, currency: "RUB" }
        : {
            isFree: false,
            isActive: true,
            priceAmount,
            priceAmountUsd,
            currency: priceAmount > 0 ? "RUB" : "USD"
          }
    });
  }

  for (const locale of ["ru", "en", "ar"] as const) {
    revalidatePath(`/${locale}`);
    revalidatePath(`/${locale}/star`, "layout");
    revalidatePath(`/${locale}/account`);
  }
  revalidateCatalog();
}

export async function saveSphereCopyAction(form: FormData) {
  const admin = await requireAdmin();
  if (!admin) return;
  const productId = String(form.get("productId") ?? "");
  if (!productId) return;
  const product = await prisma.product.findUnique({ where: { id: productId } });
  if (!product || product.kind !== "sphere") return;

  for (const locale of ["ru", "en", "ar"] as const) {
    const name = String(form.get(`name_${locale}`) ?? "").trim().slice(0, 120);
    const description = String(form.get(`description_${locale}`) ?? "").trim().slice(0, 2000);
    if (!name && !description) continue;
    await prisma.productTranslation.upsert({
      where: { productId_locale: { productId, locale } },
      create: {
        productId,
        locale,
        name: name || product.sku,
        description
      },
      update: {
        ...(name ? { name } : {}),
        description
      }
    });
  }

  for (const locale of ["ru", "en", "ar"] as const) {
    revalidatePath(`/${locale}`);
    revalidatePath(`/${locale}/star`, "layout");
  }
  revalidateCatalog();
}

function blockedCopy(prevName: string, curName: string, locale: "ru" | "en" | "ar") {
  if (locale === "en") {
    return {
      title: `Open ${prevName} first`,
      body: `You cannot enter ${curName} before ${prevName} is unlocked.`
    };
  }
  if (locale === "ar") {
    return {
      title: `افتح مجال ${prevName} أولاً`,
      body: `لا يمكن الانتقال إلى ${curName} قبل فتح ${prevName}.`
    };
  }
  return {
    title: `Сначала раскройте сферу ${prevName}`,
    body: `Невозможно перейти к сфере ${curName}, пока не раскрыта сфера ${prevName}.`
  };
}

export async function reorderUnlocksAction(orderedIds: string[]) {
  const admin = await requireAdmin();
  if (!admin) return;
  const ids = orderedIds.filter(Boolean);
  if (ids.length === 0) return;
  const rules = await prisma.unlockRule.findMany();
  if (rules.length !== ids.length || ids.some((id) => !rules.some((r) => r.id === id))) return;
  const products = await prisma.product.findMany({
    where: { kind: "sphere" },
    include: { translations: true }
  });
  const name = (sphere: string, locale: string) =>
    products.find((p) => p.sphere === sphere)?.translations.find((t) => t.locale === locale)?.name ?? sphere;

  const ordered = ids.map((id) => rules.find((r) => r.id === id)!);
  for (let i = 0; i < ordered.length; i++) {
    const rule = ordered[i];
    const prev = i === 0 ? null : ordered[i - 1];
    const ru = prev ? blockedCopy(name(prev.sphere, "ru"), name(rule.sphere, "ru"), "ru") : { title: "", body: "" };
    const en = prev ? blockedCopy(name(prev.sphere, "en"), name(rule.sphere, "en"), "en") : { title: "", body: "" };
    const ar = prev ? blockedCopy(name(prev.sphere, "ar"), name(rule.sphere, "ar"), "ar") : { title: "", body: "" };
    await prisma.unlockRule.update({
      where: { id: rule.id },
      data: {
        sortOrder: i,
        requiredPrev: prev?.sphere ?? null,
        blockedTitleRu: ru.title,
        blockedBodyRu: ru.body,
        blockedTitleEn: en.title,
        blockedBodyEn: en.body,
        blockedTitleAr: ar.title,
        blockedBodyAr: ar.body
      }
    });
    const product = products.find((p) => p.sphere === rule.sphere);
    if (product) {
      await prisma.product.update({ where: { id: product.id }, data: { sortOrder: i } });
    }
  }
  revalidateCatalog();
}

export async function saveInterpretationAction(form: FormData): Promise<{
  ok: boolean;
  sync: { auto: string[]; kept: string[]; fail: string[] };
}> {
  const empty = { ok: false as const, sync: { auto: [] as string[], kept: [] as string[], fail: [] as string[] } };
  const admin = await requireAdmin();
  if (!admin) return empty;
  const { serializePlainBody, videoUrlFromBody } = await import("@/lib/domain/content");
  const { HOVER_INTRO_ARCANA } = await import("@/lib/engine");
  const { nextHoverVideoUrl } = await import("@/lib/media/hover-video");
  const { syncAutoTranslations } = await import("@/lib/domain/sync-translations");
  const title = String(form.get("title") ?? "");
  const current = await prisma.interpretation.findUnique({ where: { id: String(form.get("id")) } });
  if (!current) return empty;
  let videoUrl = videoUrlFromBody(current.body);
  try {
    if (current.arcanaValue === HOVER_INTRO_ARCANA) {
      videoUrl = await nextHoverVideoUrl(form, videoUrl);
    }
  } catch {
    return empty;
  }
  const body = serializePlainBody(String(form.get("text") ?? ""), { videoUrl });
  await prisma.interpretation.update({
    where: { id: current.id },
    data: {
      title,
      body,
      contentType: "plain",
      isDemo: false,
      origin: "manual"
    }
  });
  const sync = await syncAutoTranslations({
    sphere: current.sphere,
    point: current.point,
    arcanaValue: current.arcanaValue,
    sourceLocale: current.locale,
    title,
    contentType: "plain",
    body
  });
  return { ok: true, sync };
}

export async function saveHoverIntroAction(form: FormData): Promise<{
  ok: boolean;
  title: string;
  paragraphs: string[];
  videoUrl: string;
}> {
  const empty = { ok: false as const, title: "", paragraphs: [] as string[], videoUrl: "" };
  const admin = await requireAdmin();
  if (!admin) return empty;
  const { serializePlainBody, parseEditableBody, videoUrlFromBody } = await import("@/lib/domain/content");
  const { HOVER_INTRO_ARCANA } = await import("@/lib/engine");
  const { nextHoverVideoUrl } = await import("@/lib/media/hover-video");
  const { syncAutoTranslations } = await import("@/lib/domain/sync-translations");
  const sphere = String(form.get("sphere") ?? "").trim();
  const point = String(form.get("point") ?? "").trim();
  const localeRaw = String(form.get("locale") ?? "ru");
  const locale = localeRaw === "en" || localeRaw === "ar" ? localeRaw : "ru";
  if (!sphere || !point) return empty;
  const title = String(form.get("title") ?? "");
  const existing = await prisma.interpretation.findUnique({
    where: { sphere_point_arcanaValue_locale: { sphere, point, arcanaValue: HOVER_INTRO_ARCANA, locale } }
  });
  let videoUrl = "";
  try {
    videoUrl = await nextHoverVideoUrl(form, existing ? videoUrlFromBody(existing.body) : "");
  } catch {
    return empty;
  }
  const body = serializePlainBody(String(form.get("text") ?? ""), { videoUrl });
  await prisma.interpretation.upsert({
    where: {
      sphere_point_arcanaValue_locale: { sphere, point, arcanaValue: HOVER_INTRO_ARCANA, locale }
    },
    create: {
      sphere,
      point,
      arcanaValue: HOVER_INTRO_ARCANA,
      locale,
      title,
      body,
      contentType: "plain",
      isDemo: false,
      origin: "manual"
    },
    update: {
      title,
      body,
      contentType: "plain",
      isDemo: false,
      origin: "manual"
    }
  });
  await syncAutoTranslations({
    sphere,
    point,
    arcanaValue: HOVER_INTRO_ARCANA,
    sourceLocale: locale,
    title,
    contentType: "plain",
    body
  });
  const parsed = parseEditableBody("plain", body);
  const paragraphs = parsed.text.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  const sphereName = title.trim();
  if (sphereName) {
    const product = await prisma.product.findFirst({ where: { sphere, kind: "sphere" } });
    if (product) {
      await prisma.productTranslation.upsert({
        where: { productId_locale: { productId: product.id, locale } },
        create: { productId: product.id, locale, name: sphereName, description: "" },
        update: { name: sphereName }
      });
    }
  }
  for (const loc of ["ru", "en", "ar"] as const) {
    revalidatePath(`/${loc}`);
    revalidatePath(`/${loc}/star`, "layout");
  }
  revalidateCatalog();
  return { ok: true, title, paragraphs, videoUrl };
}

export async function saveLocaleVideoAction(form: FormData): Promise<{ ok: boolean; videoUrl: string; locale: string }> {
  const empty = { ok: false as const, videoUrl: "", locale: "ru" };
  const admin = await requireAdmin();
  if (!admin) return empty;
  const { serializePlainBody, parseEditableBody, videoUrlFromBody } = await import("@/lib/domain/content");
  const { GREETING_VIDEO_POINT, GREETING_VIDEO_SPHERE, HOVER_INTRO_ARCANA } = await import("@/lib/engine");
  const { nextHoverVideoUrl } = await import("@/lib/media/hover-video");
  const localeRaw = String(form.get("locale") ?? "ru");
  const locale = localeRaw === "en" || localeRaw === "ar" ? localeRaw : "ru";
  const sphere = String(form.get("sphere") ?? "").trim() || GREETING_VIDEO_SPHERE;
  const point = String(form.get("point") ?? "").trim() || GREETING_VIDEO_POINT;
  const existing = await prisma.interpretation.findUnique({
    where: {
      sphere_point_arcanaValue_locale: { sphere, point, arcanaValue: HOVER_INTRO_ARCANA, locale }
    }
  });
  let videoUrl = "";
  try {
    videoUrl = await nextHoverVideoUrl(form, existing ? videoUrlFromBody(existing.body) : "");
  } catch {
    return { ...empty, locale };
  }
  const text = existing ? parseEditableBody(existing.contentType, existing.body).text : "";
  const title = existing?.title ?? "";
  const body = serializePlainBody(text, { videoUrl });
  await prisma.interpretation.upsert({
    where: {
      sphere_point_arcanaValue_locale: { sphere, point, arcanaValue: HOVER_INTRO_ARCANA, locale }
    },
    create: {
      sphere,
      point,
      arcanaValue: HOVER_INTRO_ARCANA,
      locale,
      title,
      body,
      contentType: "plain",
      isDemo: false,
      origin: "manual"
    },
    update: {
      body,
      contentType: "plain",
      isDemo: false,
      origin: "manual"
    }
  });
  for (const loc of ["ru", "en", "ar"] as const) {
    revalidatePath(`/${loc}`);
    revalidatePath(`/${loc}/star`, "layout");
  }
  return { ok: true, videoUrl, locale };
}

export async function saveGreetingVideoAction(form: FormData): Promise<{ ok: boolean; videoUrl: string }> {
  const { GREETING_VIDEO_POINT, GREETING_VIDEO_SPHERE } = await import("@/lib/engine");
  if (!String(form.get("sphere") ?? "").trim()) form.set("sphere", GREETING_VIDEO_SPHERE);
  if (!String(form.get("point") ?? "").trim()) form.set("point", GREETING_VIDEO_POINT);
  const res = await saveLocaleVideoAction(form);
  return { ok: res.ok, videoUrl: res.videoUrl };
}

export async function loadLocaleVideosAction(form: FormData): Promise<{ ru: string; en: string; ar: string }> {
  const empty = { ru: "", en: "", ar: "" };
  const admin = await requireAdmin();
  if (!admin) return empty;
  const { getLocaleVideoUrls } = await import("@/lib/domain/content");
  const { GREETING_VIDEO_POINT, GREETING_VIDEO_SPHERE } = await import("@/lib/engine");
  const sphere = String(form.get("sphere") ?? "").trim() || GREETING_VIDEO_SPHERE;
  const point = String(form.get("point") ?? "").trim() || GREETING_VIDEO_POINT;
  return getLocaleVideoUrls(sphere, point);
}

function parseArcanaList(raw: string): number[] {
  return [...new Set(raw.split(/[,+\s]+/).map((part) => Number(part.trim())).filter((n) => Number.isInteger(n) && n >= 1 && n <= 22))].sort(
    (a, b) => a - b
  );
}

export async function savePatternAction(form: FormData) {
  const admin = await requireAdmin();
  if (!admin) return;
  const { canonicalMatchKey } = await import("@/lib/engine/patterns");
  const id = String(form.get("id") ?? "");
  const kind = String(form.get("kind") ?? "repeating") === "combination" ? "combination" : "repeating";
  const values = parseArcanaList(String(form.get("values") ?? ""));
  if (values.length === 0) return;
  const scope = String(form.get("scope") ?? "star") === "sphere" ? "sphere" : "star";
  const sphereRaw = String(form.get("sphere") ?? "").trim();
  const sphere = scope === "sphere" && sphereRaw ? sphereRaw : null;
  const locale = String(form.get("locale") ?? "ru");
  const minCount = Math.max(2, Number(form.get("minCount") ?? 2) || 2);
  const matchKey = canonicalMatchKey(kind, values, sphere);
  const data = {
    kind,
    matchKey,
    valuesJson: JSON.stringify(kind === "repeating" ? [values[0]] : values),
    minCount: kind === "repeating" ? minCount : values.length,
    scope,
    sphere,
    locale,
    title: String(form.get("title") ?? ""),
    body: String(form.get("body") ?? ""),
    contentType: "plain",
    isActive: form.get("isActive") === "on",
    sortOrder: Number(form.get("sortOrder") ?? 0) || 0
  };
  if (id) {
    await prisma.patternRule.update({ where: { id }, data });
  } else {
    await prisma.patternRule.create({ data });
  }
  revalidatePath("/admin/patterns");
}

export async function deletePatternAction(form: FormData) {
  const admin = await requireAdmin();
  if (!admin) return;
  await prisma.patternRule.delete({ where: { id: String(form.get("id")) } });
  revalidatePath("/admin/patterns");
}

const LOCALES = ["ru", "en", "ar"] as const;

function revalidateEntitlementSurfaces(profileId: string, userId: string) {
  for (const locale of LOCALES) {
    revalidatePath(`/${locale}/star/${profileId}`);
    revalidatePath(`/${locale}/v2/star/${profileId}`);
    revalidatePath(`/${locale}/account`);
    revalidatePath(`/${locale}/v2/account`);
    revalidatePath(`/${locale}/admin/unlocks`);
    revalidatePath(`/${locale}/admin/users`);
    revalidatePath(`/${locale}/admin/users/${userId}`);
    revalidatePath(`/${locale}/admin/unlocks`, "page");
  }
  revalidatePath(`/admin/unlocks`);
}

export async function saveFormulaAction(form: FormData) {
  const admin = await requireAdmin();
  if (!admin) return { ok: false as const };
  const { parseStarFormula } = await import("@/lib/engine");
  const { saveStarFormula } = await import("@/lib/domain/formula");
  let parsed = null;
  try {
    parsed = parseStarFormula(JSON.parse(String(form.get("formula") ?? "")));
  } catch {
    parsed = null;
  }
  if (!parsed) return { ok: false as const };
  await saveStarFormula(parsed);
  for (const locale of LOCALES) {
    revalidatePath(`/${locale}/admin/formula`);
  }
  revalidatePath("/admin/formula");
  return { ok: true as const };
}

export async function resetFormulaAction() {
  const admin = await requireAdmin();
  if (!admin) return { ok: false as const };
  const { BOOK_FORMULA } = await import("@/lib/engine");
  const { saveStarFormula } = await import("@/lib/domain/formula");
  await saveStarFormula(BOOK_FORMULA);
  for (const locale of LOCALES) {
    revalidatePath(`/${locale}/admin/formula`);
  }
  revalidatePath("/admin/formula");
  return { ok: true as const };
}

export async function adminGrantSphereAction(form: FormData) {
  const admin = await requireAdmin();
  if (!admin) return;
  const { ADMIN_ENTITLEMENT_SOURCE, grantSpheres, getUnlockOrder } = await import("@/lib/domain/access");
  const { ANCESTRAL_CONTENT_SPHERE, FATAL_CONTENT_SPHERE, SPHERE_IDS } = await import("@/lib/engine");
  const profileId = String(form.get("profileId") ?? "");
  const action = String(form.get("action") ?? "");
  const profile = await prisma.birthProfile.findUnique({ where: { id: profileId } });
  if (!profile?.userId) return;

  const order = await getUnlockOrder();
  if (action === "reset") {
    const { resetProfileEntitlements } = await import("@/lib/domain/access");
    await resetProfileEntitlements({ userId: profile.userId, profileId: profile.id });
    revalidateEntitlementSurfaces(profile.id, profile.userId);
    return;
  }

  let spheres: string[] = [];
  if (action === "all") {
    spheres = [...order];
  } else if (
    (SPHERE_IDS as readonly string[]).includes(action) ||
    action === FATAL_CONTENT_SPHERE ||
    action === ANCESTRAL_CONTENT_SPHERE
  ) {
    spheres = [action];
  } else {
    return;
  }

  await grantSpheres({
    userId: profile.userId,
    profileId: profile.id,
    spheres,
    purchaseId: null,
    source: ADMIN_ENTITLEMENT_SOURCE
  });
  revalidateEntitlementSurfaces(profile.id, profile.userId);
}
