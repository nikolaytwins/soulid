import { prisma } from "@/lib/db";

export const RECOMMENDATION_SKU = "personal_recommendation";
export const FATAL_ERROR_SKU = "sphere_fatal_error";

/** Public support inbox (cabinet “Write us”). */
export const SUPPORT_EMAIL = process.env.SUPPORT_EMAIL?.trim() || "Blot.92@mail.ru";

export type PricedProduct = {
  priceAmount: number;
  priceAmountUsd?: number | null;
  currency?: string | null;
};

/** Pick RUB for Russian UI, USD otherwise — with fallback if one side is empty. */
export function resolveProductMoney(
  product: PricedProduct,
  locale: string
): { amount: number; currency: "RUB" | "USD" } {
  const rub = product.priceAmount ?? 0;
  const usd = product.priceAmountUsd ?? 0;
  const preferRub = locale === "ru";
  if (preferRub) {
    if (rub > 0) return { amount: rub, currency: "RUB" };
    if (usd > 0) return { amount: usd, currency: "USD" };
    return { amount: 0, currency: "RUB" };
  }
  if (usd > 0) return { amount: usd, currency: "USD" };
  if (rub > 0) return { amount: rub, currency: "RUB" };
  return { amount: 0, currency: "USD" };
}

export function formatProductPrice(product: PricedProduct, locale: string): string {
  const { amount, currency } = resolveProductMoney(product, locale);
  return formatMoney(amount, currency, locale);
}

export function formatMoney(amountMinor: number, currency: string, locale: string): string {
  const major = amountMinor / 100;
  if (currency === "USD") {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 0
    }).format(major);
  }
  if (currency === "RUB") {
    const formatted = new Intl.NumberFormat(locale === "en" ? "en-US" : locale === "ar" ? "ar" : "ru-RU", {
      maximumFractionDigits: 0
    }).format(major);
    return `${formatted} ₽`;
  }
  try {
    return new Intl.NumberFormat(locale === "ar" ? "ar" : locale === "ru" ? "ru-RU" : "en-US", {
      style: "currency",
      currency,
      maximumFractionDigits: 0
    }).format(major);
  } catch {
    return `${major} ${currency}`;
  }
}

export function isIndividuallySold(product: {
  kind: string;
  isFree: boolean;
  isActive: boolean;
  priceAmount: number;
  priceAmountUsd?: number | null;
}): boolean {
  const priced = (product.priceAmount ?? 0) > 0 || (product.priceAmountUsd ?? 0) > 0;
  return product.kind === "sphere" && product.isActive && !product.isFree && priced;
}

export async function getProductBySku(sku: string) {
  return prisma.product.findUnique({
    where: { sku },
    include: { translations: true }
  });
}

export async function getSphereProduct(sphere: string) {
  return prisma.product.findFirst({
    where: { sphere, kind: "sphere", isActive: true },
    include: { translations: true }
  });
}

export function productName(
  product: { translations: { locale: string; name: string; description: string }[] },
  locale: string
) {
  return (
    product.translations.find((t) => t.locale === locale) ??
    product.translations.find((t) => t.locale === "en") ??
    product.translations[0]
  );
}

export async function getSetting(key: string, fallback = ""): Promise<string> {
  const row = await prisma.siteSetting.findUnique({ where: { key } });
  return row?.value ?? fallback;
}

export async function ensureFatalErrorProduct() {
  const paidSphere = await prisma.product.findFirst({
    where: {
      kind: "sphere",
      isActive: true,
      isFree: false,
      NOT: { sphere: "fatalError" },
      OR: [{ priceAmount: { gt: 0 } }, { priceAmountUsd: { gt: 0 } }]
    },
    orderBy: { sortOrder: "asc" }
  });
  const priceAmount = paidSphere && paidSphere.priceAmount > 0 ? paidSphere.priceAmount : 249000;
  const priceAmountUsd = paidSphere && (paidSphere.priceAmountUsd ?? 0) > 0 ? paidSphere.priceAmountUsd! : 2500;

  const existing = await prisma.product.findFirst({
    where: { OR: [{ sku: FATAL_ERROR_SKU }, { sphere: "fatalError", kind: "sphere" }] },
    include: { translations: true }
  });
  await prisma.unlockRule.deleteMany({ where: { sphere: "fatalError" } });
  if (existing) {
    if (existing.priceAmount !== priceAmount || existing.priceAmountUsd !== priceAmountUsd || existing.isFree) {
      return prisma.product.update({
        where: { id: existing.id },
        data: { priceAmount, priceAmountUsd, isFree: false, isActive: true },
        include: { translations: true }
      });
    }
    return existing;
  }
  return prisma.product.create({
    data: {
      sku: FATAL_ERROR_SKU,
      sphere: "fatalError",
      kind: "sphere",
      sortOrder: 50,
      priceAmount,
      priceAmountUsd,
      currency: "RUB",
      isActive: true,
      isFree: false,
      translations: {
        create: [
          {
            locale: "ru",
            name: "Роковая ошибка",
            description: "Нижняя точка внутреннего пятиугольника. Отдельная сфера: одна расшифровка на значение аркана."
          },
          {
            locale: "en",
            name: "Fatal error",
            description: "The bottom inner-pentagon point. A separate sphere: one reading per arcana value."
          },
          {
            locale: "ar",
            name: "الخطأ القدري",
            description: "النقطة السفلى للخماسي الداخلي. مجال منفصل: تفسير واحد لكل قيمة أركان."
          }
        ]
      }
    },
    include: { translations: true }
  });
}

export async function ensureRecommendationProduct() {
  const existing = await prisma.product.findUnique({
    where: { sku: RECOMMENDATION_SKU },
    include: { translations: true }
  });
  if (existing) return existing;
  return prisma.product.create({
    data: {
      sku: RECOMMENDATION_SKU,
      kind: "addon",
      sortOrder: 100,
      priceAmount: 199000,
      priceAmountUsd: 2500,
      currency: "RUB",
      isActive: true,
      isFree: false,
      translations: {
        create: [
          {
            locale: "ru",
            name: "Персональная рекомендация",
            description: "Резюме открытых сфер и рекомендации по связям между ними"
          },
          {
            locale: "en",
            name: "Personal recommendation",
            description: "A summary of opened spheres and advice on how they connect"
          },
          {
            locale: "ar",
            name: "توصية شخصية",
            description: "ملخص للمجالات المفتوحة وتوصيات تراعي الروابط بينها"
          }
        ]
      }
    },
    include: { translations: true }
  });
}

export function formatRecEta(locale: string, from: Date): string {
  const eta = new Date(from.getTime() + 24 * 60 * 60 * 1000);
  const date = new Intl.DateTimeFormat(locale === "en" ? "en-GB" : locale === "ar" ? "ar" : "ru-RU", {
    day: "numeric",
    month: "long"
  }).format(eta);
  const time = new Intl.DateTimeFormat(locale === "en" ? "en-GB" : locale === "ar" ? "ar" : "ru-RU", {
    hour: "2-digit",
    minute: "2-digit"
  }).format(eta);
  return `${date}, ${time}`;
}
