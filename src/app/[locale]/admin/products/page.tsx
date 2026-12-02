import { prisma } from "@/lib/db";
import { getTranslations } from "next-intl/server";
import { ensureExtraSphereProducts, productName } from "@/lib/domain/catalog";
import { SPHERE_IDS } from "@/lib/engine";
import { UnlockOrder } from "./unlock-order";
import { PriceRow, accessFromProduct } from "./price-row";
import { SphereCopyForm } from "./sphere-copy-form";

export const dynamic = "force-dynamic";

export default async function AdminProducts({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations("admin");
  await ensureExtraSphereProducts();
  const [products, rules] = await Promise.all([
    prisma.product.findMany({ include: { translations: true }, orderBy: { sortOrder: "asc" } }),
    prisma.unlockRule.findMany({ orderBy: { sortOrder: "asc" } })
  ]);
  const spheres = products.filter((p) => p.kind === "sphere");
  const sequenceSpheres = spheres.filter((p) => p.sphere && (SPHERE_IDS as readonly string[]).includes(p.sphere));
  const bundles = products.filter((p) => p.kind !== "sphere");
  const label = (p: (typeof products)[number]) => productName(p, locale)?.name ?? p.sku;

  const orderItems = rules
    .filter((r) => (SPHERE_IDS as readonly string[]).includes(r.sphere))
    .map((r) => {
      const product = sequenceSpheres.find((p) => p.sphere === r.sphere);
      const access = product ? accessFromProduct(product) : ("paid" as const);
      return {
        id: r.id,
        name: product ? label(product) : r.sphere,
        free: access === "free",
        locked: access === "locked"
      };
    });

  return (
    <div className="flex flex-col gap-10">
      <div>
        <h1 className="font-[Forum,serif] text-3xl font-normal tracking-[0.02em]">{t("products")}</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted">{t("pricesLead")}</p>
      </div>

      <section>
        <h2 className="font-[Forum,serif] text-2xl font-normal">{t("orderTitle")}</h2>
        <p className="mt-1 text-sm text-muted">{t("orderLead")}</p>
        <div className="mt-4">
          <UnlockOrder items={orderItems} />
        </div>
      </section>

      <section>
        <h2 className="font-[Forum,serif] text-2xl font-normal">{t("sphereCopyTitle")}</h2>
        <p className="mt-1 max-w-2xl text-sm text-muted">{t("sphereCopyLead")}</p>
        <div className="mt-4 flex flex-col gap-4">
          {spheres.map((p) => (
            <SphereCopyForm
              key={p.id}
              productId={p.id}
              sphereKey={p.sphere ?? p.sku}
              title={label(p)}
              translations={p.translations.map((tr) => ({
                locale: tr.locale,
                name: tr.name,
                description: tr.description
              }))}
            />
          ))}
        </div>
      </section>

      <section>
        <h2 className="font-[Forum,serif] text-2xl font-normal">{t("accessTitle")}</h2>
        <p className="mt-1 max-w-2xl text-sm text-muted">{t("accessLead")}</p>
        <div className="mt-4 flex flex-col gap-2">
          {spheres.map((p) => (
            <PriceRow
              key={`${p.id}-${p.isFree}-${p.isActive}-${p.priceAmount}-${p.priceAmountUsd}`}
              id={p.id}
              name={label(p)}
              amountRub={Math.round(p.priceAmount / 100)}
              amountUsd={Math.round((p.priceAmountUsd ?? 0) / 100)}
              access={accessFromProduct(p)}
              kind={p.kind}
              hint={
                p.sphere === "health"
                  ? t("healthGiftHint")
                  : p.sphere === "fatalError"
                    ? t("fatalPaidHint")
                    : p.sphere === "ancestralPrograms"
                      ? t("ancestralPaidHint")
                      : undefined
              }
            />
          ))}
        </div>
      </section>

      <section>
        <h2 className="font-[Forum,serif] text-2xl font-normal">{t("pricesTitle")}</h2>
        <p className="mt-1 text-sm text-muted">{t("pricesHint")}</p>
        <div className="mt-4 flex flex-col gap-2">
          {bundles.map((p) => (
            <PriceRow
              key={`${p.id}-${p.isFree}-${p.priceAmount}-${p.priceAmountUsd}`}
              id={p.id}
              name={label(p)}
              hint={t("bundleHint")}
              amountRub={Math.round(p.priceAmount / 100)}
              amountUsd={Math.round((p.priceAmountUsd ?? 0) / 100)}
              access={accessFromProduct(p)}
              kind={p.kind}
            />
          ))}
        </div>
      </section>
    </div>
  );
}
