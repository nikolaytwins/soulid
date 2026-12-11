import { prisma } from "@/lib/db";
import {
  ANCESTRAL_BRIDGE_IDS,
  ANCESTRAL_BRIDGE_SPHERES,
  CHILD_MATRIX_SPHERE,
  CHILD_TALENT_POINTS,
  CHILD_UPBRINGING_POINT,
  FATAL_BRIDGE_ID,
  calculateStarFromIso,
  parseProfileFormat,
  SPHERE_IDS,
  readsWholeTriangle,
  sphereSlotKind,
  type AncestralBridgeId,
  type ProfileFormat,
  type SphereId,
  type StarResult
} from "@/lib/engine";
import {
  ensureFreeEntitlements,
  getUnlockOrder,
  getUnlockedSpheres,
  isAncestralUnlocked,
  isFatalUnlocked,
  isPointReadable,
  nextPurchasable
} from "@/lib/domain/access";
import {
  ensureExtraSphereProducts,
  ensureRecommendationProduct,
  formatProductPrice,
  resolveProductMoney,
  formatRecEta,
  isIndividuallySold,
  productName,
  RECOMMENDATION_SKU
} from "@/lib/domain/catalog";
import {
  getAncestralInterpretation,
  getChildTalentInterpretation,
  getFatalInterpretation,
  getInterpretation,
  getUpbringingInterpretation,
  type ContentBlock
} from "@/lib/domain/content";
import { formatDob } from "@/lib/domain/dob";
import { defaultSavedCard, type PublicSavedCard } from "@/lib/payments/saved";

export { formatDob };

export type SphereCopy = {
  id: SphereId;
  name: string;
  purpose: string;
  part: string;
  zone: number;
};

export type ArcReading = {
  id: string;
  point: string;
  value: number;
  role: string;
  roleUp: string;
  content: ContentBlock | null;
  /** True when sphere is not purchased and this is not the free preview arcana. */
  locked: boolean;
};

export type ExtraSpherePrice = {
  sku: string;
  amount: number;
  formatted: string;
  isFree: boolean;
  soldSeparately: boolean;
};

function extraProductPrice(
  product:
    | {
        sku: string;
        isFree: boolean;
        kind: string;
        isActive: boolean;
        priceAmount: number;
        priceAmountUsd?: number | null;
      }
    | undefined,
  locale: string
): ExtraSpherePrice | null {
  if (!product) return null;
  const money = resolveProductMoney(product, locale);
  return {
    sku: product.sku,
    amount: money.amount,
    formatted: formatProductPrice(product, locale),
    isFree: product.isFree,
    soldSeparately: isIndividuallySold(product)
  };
}

export type StarPageModel = {
  profileId: string;
  isoDate: string;
  displayDate: string;
  displayName: string;
  format: ProfileFormat;
  star: StarResult;
  order: SphereId[];
  unlocked: SphereId[];
  nextSphere: SphereId | null;
  spheres: Record<SphereId, SphereCopy>;
  prices: Record<SphereId, ExtraSpherePrice>;
  fatalUnlocked: boolean;
  fatalPrice: ExtraSpherePrice | null;
  ancestralUnlocked: boolean;
  ancestralPrice: ExtraSpherePrice | null;
  bundle: { sku: string; amount: number; formatted: string } | null;
  showBundle: boolean;
  loggedIn: boolean;
  locale: string;
  canEdit: boolean;
  savedCard: PublicSavedCard | null;
  recommendation: {
    sku: string;
    formatted: string;
    ordered: boolean;
    eta: string | null;
    channel: "email" | "tg" | null;
  } | null;
  siblingStars: { id: string; displayDate: string; name: string; unlocked: number; total: number }[];
  unlockCopy: Record<
    string,
    { blockedTitle: string; blockedBody: string; whyTitle: string; whyBody: string }
  >;
};

const PARTS: Record<SphereId, { ru: string; en: string; ar: string; zone: number }> = {
  personality: { ru: "Левая часть звезды", en: "Left point of the star", ar: "الرأس الأيسر", zone: 4 },
  spirituality: { ru: "Верхняя часть звезды", en: "Top point of the star", ar: "الرأس العلوي", zone: 0 },
  money: { ru: "Правая часть звезды", en: "Right point of the star", ar: "الرأس الأيمن", zone: 1 },
  relationships: { ru: "Нижняя правая часть звезды", en: "Lower-right point", ar: "الرأس الأيمن السفلي", zone: 2 },
  health: { ru: "Нижняя левая часть звезды", en: "Lower-left point", ar: "الرأس الأيسر السفلي", zone: 3 }
};

function loc<T extends { ru: string; en: string; ar: string }>(obj: T, locale: string): string {
  if (locale === "en") return obj.en;
  if (locale === "ar") return obj.ar;
  return obj.ru;
}

export async function loadStarPage(profileId: string, locale: string, userId: string | null): Promise<StarPageModel | null> {
  const profile = await prisma.birthProfile.findUnique({ where: { id: profileId } });
  if (!profile) return null;
  if (userId) {
    const viewer = await prisma.user.findUnique({
      where: { id: userId },
      select: { role: true, blockedAt: true }
    });
    if (!viewer || viewer.blockedAt) {
      if (profile.userId) return null;
      userId = null;
    }
  }
  if (profile.userId) {
    if (!userId) return null;
    if (profile.userId !== userId) {
      const user = await prisma.user.findUnique({ where: { id: userId } });
      if (user?.role !== "admin") return null;
    } else {
      await ensureFreeEntitlements({ userId, profileId: profile.id });
    }
  }

  let star: StarResult;
  try {
    star = JSON.parse(profile.calculationJson) as StarResult;
  } catch {
    star = calculateStarFromIso(profile.dateOfBirth);
  }

  const order = await getUnlockOrder();
  const unlockedSet = await getUnlockedSpheres(profileId);
  if (!userId) {
    const free = await prisma.product.findMany({ where: { isFree: true, kind: "sphere" } });
    for (const p of free) {
      if (p.sphere && (SPHERE_IDS as readonly string[]).includes(p.sphere)) unlockedSet.add(p.sphere as SphereId);
    }
  }
  const unlocked = order.filter((s) => unlockedSet.has(s));
  const nextSphere = nextPurchasable(order, unlockedSet);

  await ensureRecommendationProduct();
  await ensureExtraSphereProducts();
  const products = await prisma.product.findMany({ include: { translations: true } });
  const [fatalUnlocked, ancestralUnlocked] = await Promise.all([
    isFatalUnlocked(profileId),
    isAncestralUnlocked(profileId)
  ]);
  const fatalPrice = extraProductPrice(
    products.find((p) => p.sphere === "fatalError" && p.kind === "sphere"),
    locale
  );
  const ancestralPrice = extraProductPrice(
    products.find((p) => p.sphere === "ancestralPrograms" && p.kind === "sphere"),
    locale
  );
  const prices = {} as StarPageModel["prices"];
  const spheres = {} as Record<SphereId, SphereCopy>;

  for (const id of SPHERE_IDS) {
    const product = products.find((p) => p.sphere === id && p.kind === "sphere");
    const tr = product ? productName(product, locale) : null;
    spheres[id] = {
      id,
      name: tr?.name ?? id,
      purpose: tr?.description ?? "",
      part: loc(PARTS[id], locale),
      zone: PARTS[id].zone
    };
    if (product) {
      const money = resolveProductMoney(product, locale);
      prices[id] = {
        sku: product.sku,
        amount: money.amount,
        formatted: formatProductPrice(product, locale),
        isFree: product.isFree,
        soldSeparately: isIndividuallySold(product)
      };
    }
  }

  const bundleProd = products.find((p) => p.kind === "bundle");
  const show = (await prisma.siteSetting.findUnique({ where: { key: "show_unlock_everything" } }))?.value !== "false";

  const rules = await prisma.unlockRule.findMany();
  const unlockCopy: StarPageModel["unlockCopy"] = {};
  for (const r of rules) {
    unlockCopy[r.sphere] = {
      blockedTitle: locale === "en" ? r.blockedTitleEn : locale === "ar" ? r.blockedTitleAr : r.blockedTitleRu,
      blockedBody: locale === "en" ? r.blockedBodyEn : locale === "ar" ? r.blockedBodyAr : r.blockedBodyRu,
      whyTitle: locale === "en" ? r.whyTitleEn : locale === "ar" ? r.whyTitleAr : r.whyTitleRu,
      whyBody: locale === "en" ? r.whyBodyEn : locale === "ar" ? r.whyBodyAr : r.whyBodyRu
    };
  }

  const siblingStars: StarPageModel["siblingStars"] = [];
  const canListSiblings = Boolean(
    profile.userId && userId && (profile.userId === userId || (await prisma.user.findUnique({ where: { id: userId } }))?.role === "admin")
  );
  if (canListSiblings && profile.userId) {
    const siblings = await prisma.birthProfile.findMany({
      where: { userId: profile.userId },
      include: { entitlements: true },
      orderBy: { createdAt: "desc" }
    });
    for (const sibling of siblings) {
      siblingStars.push({
        id: sibling.id,
        displayDate: formatDob(sibling.dateOfBirth, locale),
        name: (sibling.displayName ?? "").trim(),
        unlocked: sibling.entitlements.filter((e) => (SPHERE_IDS as readonly string[]).includes(e.sphere)).length,
        total: order.length
      });
    }
  }

  const recProduct = products.find((p) => p.sku === RECOMMENDATION_SKU && p.isActive);
  const recPaid = recProduct
    ? await prisma.purchase.findFirst({
        where: { profileId, productId: recProduct.id, status: "paid" },
        orderBy: { paidAt: "desc" }
      })
    : null;
  let recChannel: "email" | "tg" | null = null;
  if (recPaid?.metadataJson) {
    try {
      const meta = JSON.parse(recPaid.metadataJson) as { recChannel?: string };
      if (meta.recChannel === "email" || meta.recChannel === "tg") recChannel = meta.recChannel;
    } catch {
      recChannel = null;
    }
  }

  return {
    profileId,
    isoDate: profile.dateOfBirth,
    displayDate: formatDob(profile.dateOfBirth, locale),
    displayName: (profile.displayName ?? "").trim(),
    format: parseProfileFormat(profile.format),
    star,
    order,
    unlocked,
    nextSphere,
    spheres,
    prices,
    fatalUnlocked,
    fatalPrice,
    ancestralUnlocked,
    ancestralPrice,
    bundle: bundleProd
      ? {
          sku: bundleProd.sku,
          amount: resolveProductMoney(bundleProd, locale).amount,
          formatted: formatProductPrice(bundleProd, locale)
        }
      : null,
    showBundle: show,
    loggedIn: !!userId,
    savedCard: userId ? await defaultSavedCard(userId, process.env.PAYMENT_PROVIDER ?? "mock") : null,
    recommendation: recProduct
      ? {
          sku: recProduct.sku,
          formatted: formatProductPrice(recProduct, locale),
          ordered: Boolean(recPaid),
          eta: recPaid?.paidAt ? formatRecEta(locale, recPaid.paidAt) : null,
          channel: recChannel
        }
      : null,
    locale,
    canEdit: !profile.userId || profile.userId === userId,
    siblingStars,
    unlockCopy
  };
}

export async function loadSphereArcs(
  star: StarResult,
  sphere: SphereId,
  locale: string,
  labels: {
    ancestral: string;
    fatal: string;
    apex: string;
    inner: string;
    birthMonth: string;
    triangleLeft: string;
    triangleRight: string;
    mainTalent?: string;
    moneyPotential?: string;
    healthReading?: string;
    talent?: string;
    idealPartner?: string;
    relationshipPrograms?: string;
  },
  fullyUnlocked: ReadonlySet<string>
): Promise<ArcReading[]> {
  const t = star.spheres[sphere];
  if (readsWholeTriangle(sphere)) {
    // Personality: the apex is the main talent, the other five points are talents.
    // Money: all six points are the money potential.
    // Health: all six points share one health reading.
    // Relationships: the apex is the ideal partner, the other five points are relationship programs.
    // The base corners are ancestral programs too, but that reading lives in its own section.
    const sharedPoints = ["apex", "leftBase", "rightBase", "innerLeft", "innerRight", "innerBottom"] as const;
    const out: ArcReading[] = [];
    for (const point of sharedPoints) {
      const role =
        sphere === "relationships"
          ? point === "apex"
            ? (labels.idealPartner ?? labels.apex)
            : (labels.relationshipPrograms ?? labels.inner)
          : sphere === "money"
          ? (labels.moneyPotential ?? labels.apex)
          : sphere === "health"
          ? (labels.healthReading ?? labels.apex)
          : point === "apex"
            ? (labels.mainTalent ?? labels.apex)
            : (labels.talent ?? labels.inner);
      const value = t[point].value;
      const locked = !isPointReadable(sphere, point, fullyUnlocked);
      const content = locked ? null : await getInterpretation({ sphere, point, value, locale });
      out.push({
        id: `arc-${sphere}-${point}`,
        point,
        value,
        role,
        roleUp: locale === "ar" ? role : role.toUpperCase(),
        content,
        locked
      });
    }
    return out;
  }
  const apexRole = sphereSlotKind(sphere, "apex") === "birth_month" ? labels.birthMonth : labels.apex;
  const items: { point: string; value: number; role: string; kind: string }[] = [
    { point: "apex", value: t.apex.value, role: apexRole, kind: sphereSlotKind(sphere, "apex") }
  ];
  for (const point of ["leftBase", "rightBase"] as const) {
    const kind = sphereSlotKind(sphere, point);
    if (kind === "fatal_error") continue;
    if (kind === "ancestral_program" && sphere !== "spirituality") continue;
    const role =
      sphere === "spirituality"
        ? point === "leftBase"
          ? labels.triangleLeft
          : labels.triangleRight
        : labels.ancestral;
    items.push({
      point,
      value: t[point].value,
      role,
      kind
    });
  }
  items.push(
    { point: "innerLeft", value: t.innerLeft.value, role: labels.inner, kind: "inner" },
    { point: "innerRight", value: t.innerRight.value, role: labels.inner, kind: "inner" },
    { point: "innerBottom", value: t.innerBottom.value, role: labels.inner, kind: "inner" }
  );
  const out: ArcReading[] = [];
  for (const it of items) {
    const locked = !isPointReadable(sphere, it.point, fullyUnlocked);
    const content = locked
      ? null
      : await getInterpretation({ sphere, point: it.point, value: it.value, locale });
    out.push({
      id: `arc-${sphere}-${it.point}`,
      point: it.point,
      value: it.value,
      role: it.role,
      roleUp: locale === "ar" ? it.role : it.role.toUpperCase(),
      content,
      locked
    });
  }
  return out;
}

export function ancestralPairLabel(
  bridge: AncestralBridgeId,
  sphereNames: Record<SphereId, string>
): string {
  const [a, b] = ANCESTRAL_BRIDGE_SPHERES[bridge];
  return `${sphereNames[a]} — ${sphereNames[b]}`;
}

export async function loadAncestralArcs(
  star: StarResult,
  locale: string,
  labels: { ancestral: string },
  ancestralUnlocked: boolean,
  sphereNames: Record<SphereId, string>
): Promise<ArcReading[]> {
  const out: ArcReading[] = [];
  for (const bridge of ANCESTRAL_BRIDGE_IDS) {
    const point = star.bridges[bridge];
    const pair = ancestralPairLabel(bridge, sphereNames);
    const locked = !ancestralUnlocked;
    const content = locked ? null : await getAncestralInterpretation({ bridge, value: point.value, locale });
    out.push({
      id: `arc-ancestral-${bridge}`,
      point: bridge,
      value: point.value,
      role: pair,
      roleUp: locale === "ar" ? labels.ancestral : labels.ancestral.toUpperCase(),
      content,
      locked
    });
  }
  return out;
}

export async function loadFatalArcs(
  star: StarResult,
  locale: string,
  labels: { fatal: string },
  fatalUnlocked: boolean
): Promise<ArcReading[]> {
  const point = star.bridges[FATAL_BRIDGE_ID];
  const locked = !fatalUnlocked;
  const content = locked ? null : await getFatalInterpretation({ value: point.value, locale });
  return [
    {
      id: `arc-fatal-${FATAL_BRIDGE_ID}`,
      point: FATAL_BRIDGE_ID,
      value: point.value,
      role: labels.fatal,
      roleUp: locale === "ar" ? labels.fatal : labels.fatal.toUpperCase(),
      content,
      locked
    }
  ];
}

export async function loadChildTalentArcs(
  star: StarResult,
  locale: string,
  labels: { apex: string; inner: string }
): Promise<ArcReading[]> {
  const talents = star.spheres.personality;
  const out: ArcReading[] = [];
  for (const point of CHILD_TALENT_POINTS) {
    const value = talents[point].value;
    const role = point === "apex" ? labels.apex : labels.inner;
    const content = await getChildTalentInterpretation({ point, value, locale });
    out.push({
      id: `arc-${CHILD_MATRIX_SPHERE}-${point}`,
      point,
      value,
      role,
      roleUp: locale === "ar" ? role : role.toUpperCase(),
      content,
      locked: false
    });
  }
  return out;
}

export async function loadUpbringingArcs(
  star: StarResult,
  locale: string,
  role: string
): Promise<ArcReading[]> {
  const talents = star.spheres.personality;
  const seen = new Set<number>();
  const values: number[] = [];
  for (const point of CHILD_TALENT_POINTS) {
    const value = talents[point].value;
    if (seen.has(value)) continue;
    seen.add(value);
    values.push(value);
  }
  const out: ArcReading[] = [];
  for (const value of values) {
    const content = await getUpbringingInterpretation({ value, locale });
    out.push({
      id: `arc-${CHILD_MATRIX_SPHERE}-${CHILD_UPBRINGING_POINT}-${value}`,
      point: CHILD_UPBRINGING_POINT,
      value,
      role,
      roleUp: locale === "ar" ? role : role.toUpperCase(),
      content,
      locked: false
    });
  }
  return out;
}
