import { prisma } from "@/lib/db";
import { Link } from "@/i18n/routing";
import { getTranslations } from "next-intl/server";
import {
  ANCESTRAL_BRIDGE_IDS,
  ANCESTRAL_BRIDGE_SPHERES,
  ANCESTRAL_CONTENT_SPHERE,
  FATAL_BRIDGE_ID,
  FATAL_CONTENT_SPHERE,
  HOVER_INTRO_ARCANA,
  HOVER_INTRO_POINT,
  SPHERE_IDS,
  SPIRIT_LOWER_POINTS,
  isAncestralBridgeId,
  sphereContentPoints,
  type AncestralBridgeId
} from "@/lib/engine";
import { productName } from "@/lib/domain/catalog";
import {
  ensureAncestralCatalog,
  ensureFatalCatalog,
  ensureHoverIntroCatalog,
  ensureSphereCatalog,
  parseEditableBody
} from "@/lib/domain/content";
import { demoPointLabel } from "@/lib/domain/demo-content";
import { InterpretationForm } from "./interpretation-form";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const CONTENT_SPHERES = [...SPHERE_IDS, ANCESTRAL_CONTENT_SPHERE, FATAL_CONTENT_SPHERE, "soulMission"] as const;
const POINT_KEYS = {
  apex: "contentPointApex",
  leftBase: "contentPointLeft",
  rightBase: "contentPointRight",
  innerLeft: "contentPointInnerL",
  innerRight: "contentPointInnerR",
  innerBottom: "contentPointInnerB"
} as const;

type AdminGroup = "birth" | "lower" | "intro" | "readings";

function isHoverSection(sphere: string): boolean {
  return sphere === ANCESTRAL_CONTENT_SPHERE || sphere === FATAL_CONTENT_SPHERE;
}

function allPointsFor(sphere: (typeof CONTENT_SPHERES)[number]): readonly string[] {
  if (sphere === "soulMission") return ["apex"];
  if (sphere === ANCESTRAL_CONTENT_SPHERE) return ANCESTRAL_BRIDGE_IDS;
  if (sphere === FATAL_CONTENT_SPHERE) return [FATAL_BRIDGE_ID];
  return sphereContentPoints(sphere);
}

function visiblePoints(sphere: (typeof CONTENT_SPHERES)[number], group: AdminGroup | null): readonly string[] {
  if (sphere === "spirituality") return group === "lower" ? SPIRIT_LOWER_POINTS : ["apex"];
  if (isHoverSection(sphere) && group === "intro") return [HOVER_INTRO_POINT];
  return allPointsFor(sphere);
}

export default async function AdminContent({
  params,
  searchParams
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ sphere?: string; point?: string; locale?: string; group?: string }>;
}) {
  const { locale: uiLocale } = await params;
  const sp = await searchParams;
  const t = await getTranslations("admin");
  const terms = await getTranslations("terms");
  const arcana = terms("arcana");
  const products = await prisma.product.findMany({ where: { kind: "sphere" }, include: { translations: true } });
  const sphereName = (id: string) =>
    id === "soulMission"
      ? t("soulMissionName")
      : id === ANCESTRAL_CONTENT_SPHERE
        ? t("ancestralProgramsName")
        : id === FATAL_CONTENT_SPHERE
          ? t("fatalErrorName")
          : (productName(products.find((p) => p.sphere === id) ?? { translations: [] }, uiLocale)?.name ?? id);

  const ancestralPointLabel = (id: AncestralBridgeId) => {
    const [a, b] = ANCESTRAL_BRIDGE_SPHERES[id];
    return t("contentAncestralPair", { a: sphereName(a), b: sphereName(b) });
  };

  const sphere = CONTENT_SPHERES.includes(sp.sphere as (typeof CONTENT_SPHERES)[number])
    ? (sp.sphere as (typeof CONTENT_SPHERES)[number])
    : "personality";

  if (sphere === ANCESTRAL_CONTENT_SPHERE) {
    await ensureAncestralCatalog();
    await ensureHoverIntroCatalog();
  } else if (sphere === FATAL_CONTENT_SPHERE) {
    await ensureFatalCatalog();
    await ensureHoverIntroCatalog();
  } else await ensureSphereCatalog(sphere, allPointsFor(sphere));

  const adminGroup: AdminGroup | null =
    sphere === "spirituality"
      ? sp.group === "lower" || (sp.point ? (SPIRIT_LOWER_POINTS as readonly string[]).includes(sp.point) : false)
        ? "lower"
        : "birth"
      : isHoverSection(sphere)
        ? sp.group === "readings" || (sp.point ? sp.point !== HOVER_INTRO_POINT && allPointsFor(sphere).includes(sp.point) : false)
          ? "readings"
          : "intro"
        : null;
  const points = visiblePoints(sphere, adminGroup);
  const point = points.includes(sp.point ?? "") ? (sp.point as string) : points[0];
  const contentLocale = sp.locale === "en" || sp.locale === "ar" ? sp.locale : "ru";
  const introMode = adminGroup === "intro";

  const rows = await prisma.interpretation.findMany({
    where: introMode
      ? { sphere, point, locale: contentLocale, arcanaValue: HOVER_INTRO_ARCANA }
      : { sphere, point, locale: contentLocale, NOT: { arcanaValue: HOVER_INTRO_ARCANA } },
    orderBy: { arcanaValue: "asc" }
  });

  const href = (next: { sphere?: string; point?: string; locale?: string; group?: string }) => {
    const nextSphere = (next.sphere ?? sphere) as (typeof CONTENT_SPHERES)[number];
    const nextGroup: AdminGroup | null =
      nextSphere === "spirituality"
        ? next.group === "lower" || next.group === "birth"
          ? next.group
          : next.point && (SPIRIT_LOWER_POINTS as readonly string[]).includes(next.point)
            ? "lower"
            : next.point === "apex"
              ? "birth"
              : (adminGroup === "birth" || adminGroup === "lower" ? adminGroup : "birth")
        : isHoverSection(nextSphere)
          ? next.group === "intro" || next.point === HOVER_INTRO_POINT
            ? "intro"
            : next.group === "readings" || (next.point ? allPointsFor(nextSphere).includes(next.point) : false)
              ? "readings"
              : nextSphere === sphere && (adminGroup === "intro" || adminGroup === "readings")
                ? adminGroup
                : "intro"
          : null;
    const nextPoints = visiblePoints(nextSphere, nextGroup);
    const requested = next.point ?? (nextSphere === sphere ? point : nextPoints[0]);
    const nextPoint = nextPoints.includes(requested) ? requested : nextPoints[0];
    const qs = new URLSearchParams({
      sphere: nextSphere,
      point: nextPoint,
      locale: next.locale ?? contentLocale
    });
    if (nextGroup) qs.set("group", nextGroup);
    return `/admin/content?${qs.toString()}`;
  };

  const pointLabel =
    point === HOVER_INTRO_POINT
      ? t("contentHoverIntro")
      : isAncestralBridgeId(point)
        ? ancestralPointLabel(point)
        : sphere === FATAL_CONTENT_SPHERE || point === FATAL_BRIDGE_ID
          ? t("fatalErrorName")
          : sphere === "spirituality" && point === "apex"
            ? demoPointLabel(sphere, point, uiLocale)
            : sphere === "spirituality" && point === "leftBase"
              ? t("contentPointTriLeft")
              : sphere === "spirituality" && point === "rightBase"
                ? t("contentPointTriRight")
                : point === "leftBase" || point === "rightBase"
                  ? demoPointLabel(sphere, point, uiLocale)
                  : t(POINT_KEYS[point as keyof typeof POINT_KEYS], { arcana });

  function pointPillLabel(id: string) {
    if (isAncestralBridgeId(id)) return ancestralPointLabel(id);
    if (id === FATAL_BRIDGE_ID) return t("fatalErrorName");
    if (sphere === "spirituality" && id === "apex") return demoPointLabel(sphere, id, uiLocale);
    if (sphere === "spirituality" && id === "leftBase") return t("contentPointTriLeft");
    if (sphere === "spirituality" && id === "rightBase") return t("contentPointTriRight");
    if (id === "leftBase" || id === "rightBase" || (sphere === "spirituality" && id === "apex")) {
      return demoPointLabel(sphere, id, uiLocale);
    }
    return t(POINT_KEYS[id as keyof typeof POINT_KEYS], { arcana });
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-[Forum,serif] text-3xl font-normal tracking-[0.02em]">{t("content")}</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted">{t("contentLead", { arcana })}</p>
        {sphere === ANCESTRAL_CONTENT_SPHERE ? (
          <p className="mt-2 max-w-2xl text-sm text-muted">{t("contentLeadAncestral")}</p>
        ) : null}
        {sphere === "spirituality" ? (
          <p className="mt-2 max-w-2xl text-sm text-muted">{t("contentLeadSpirit")}</p>
        ) : null}
        {sphere === FATAL_CONTENT_SPHERE ? (
          <p className="mt-2 max-w-2xl text-sm text-muted">{t("contentLeadFatal")}</p>
        ) : null}
        {introMode ? <p className="mt-2 max-w-2xl text-sm text-muted">{t("contentLeadHoverIntro")}</p> : null}
        <p className="mt-2 max-w-2xl text-sm text-muted">{t("contentAutoNote")}</p>
      </div>

      <div className="flex flex-wrap gap-2">
        {CONTENT_SPHERES.map((id) => (
          <Link
            key={id}
            href={href({
              sphere: id,
              group: id === "spirituality" ? "birth" : isHoverSection(id) ? "intro" : undefined,
              point: undefined
            })}
            className={`rounded-none px-3.5 py-1.5 text-sm no-underline ${sphere === id ? "admin-pill-on" : "admin-pill-off"}`}
          >
            {sphereName(id)}
          </Link>
        ))}
      </div>

      {sphere === "spirituality" ? (
        <div className="flex flex-wrap gap-2">
          <Link
            href={href({ group: "birth", point: "apex" })}
            className={`rounded-none px-3.5 py-1.5 text-sm no-underline ${adminGroup === "birth" ? "admin-pill-on" : "admin-pill-off"}`}
          >
            {t("contentSpiritBirth")}
          </Link>
          <Link
            href={href({ group: "lower", point: "leftBase" })}
            className={`rounded-none px-3.5 py-1.5 text-sm no-underline ${adminGroup === "lower" ? "admin-pill-on" : "admin-pill-off"}`}
          >
            {t("contentSpiritLower")}
          </Link>
        </div>
      ) : null}

      {isHoverSection(sphere) ? (
        <div className="flex flex-wrap gap-2">
          <Link
            href={href({ group: "intro", point: HOVER_INTRO_POINT })}
            className={`rounded-none px-3.5 py-1.5 text-sm no-underline ${adminGroup === "intro" ? "admin-pill-on" : "admin-pill-off"}`}
          >
            {t("contentHoverIntroGroup")}
          </Link>
          <Link
            href={href({ group: "readings", point: undefined })}
            className={`rounded-none px-3.5 py-1.5 text-sm no-underline ${adminGroup === "readings" ? "admin-pill-on" : "admin-pill-off"}`}
          >
            {t("contentReadingsGroup")}
          </Link>
        </div>
      ) : null}

      {points.length > 1 ? (
        <div className="flex flex-wrap gap-2">
          {points.map((id) => (
            <Link
              key={id}
              href={href({ point: id, group: adminGroup ?? undefined })}
              className={`rounded-none px-3.5 py-1.5 text-sm no-underline ${point === id ? "admin-pill-on" : "admin-pill-off"}`}
            >
              {pointPillLabel(id)}
            </Link>
          ))}
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        {(["ru", "en", "ar"] as const).map((l) => (
          <Link
            key={l}
            href={href({ locale: l, group: adminGroup ?? undefined })}
            className={`rounded-none px-3 py-1 text-xs font-semibold no-underline ${
              contentLocale === l ? "admin-pill-on" : "admin-pill-off"
            }`}
          >
            {l.toUpperCase()}
          </Link>
        ))}
        <span className="text-sm text-muted">
          {sphereName(sphere)}
          {adminGroup === "birth" || adminGroup === "lower"
            ? ` · ${adminGroup === "birth" ? t("contentSpiritBirth") : t("contentSpiritLower")}`
            : adminGroup === "intro"
              ? ` · ${t("contentHoverIntroGroup")}`
              : adminGroup === "readings"
                ? ` · ${t("contentReadingsGroup")}`
                : ""}
          {introMode ? "" : ` · ${pointLabel}`} · {t("contentArcanaCount", { n: rows.length })}
        </span>
      </div>

      {!introMode && rows.length > 0 ? (
        <nav className="flex flex-wrap gap-1">
          {rows.map((r) => (
            <a
              key={r.id}
              href={`#arc-${r.arcanaValue}`}
              className="flex h-8 w-8 items-center justify-center rounded-none border border-[rgba(26,26,26,.15)] bg-card text-xs font-semibold no-underline text-ink"
            >
              {r.arcanaValue}
            </a>
          ))}
        </nav>
      ) : null}
      {rows.length === 0 ? <p className="text-sm text-muted">{t("contentEmpty")}</p> : null}

      <div className="flex flex-col gap-4">
        {rows.map((r) => (
          <InterpretationForm
            key={r.id}
            id={r.id}
            arcanaValue={r.arcanaValue}
            contentType={r.contentType}
            initialOrigin={r.origin}
            title={r.title}
            edit={parseEditableBody(r.contentType, r.body)}
            sphereName={sphereName(sphere)}
            arcanaWord={arcana}
            pointLabel={pointLabel}
            variant={introMode ? "intro" : "reading"}
          />
        ))}
      </div>
    </div>
  );
}
