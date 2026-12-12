import { prisma } from "@/lib/db";
import { Link } from "@/i18n/routing";
import { getTranslations } from "next-intl/server";
import {
  ANCESTRAL_CONTENT_SPHERE,
  ANCESTRAL_SHARED_POINT,
  CHILD_MATRIX_SPHERE,
  CHILD_TALENT_POINTS,
  CHILD_UPBRINGING_POINT,
  FATAL_BRIDGE_ID,
  FATAL_CONTENT_SPHERE,
  HOVER_INTRO_ARCANA,
  HOVER_INTRO_POINT,
  SPHERE_IDS,
  SPIRIT_LOWER_POINTS,
  SPIRIT_LOWER_SHARED_POINT,
  isAncestralBridgeId,
  RELATIONSHIP_SPHERE,
  editedPointsFor,
  sharesApexReadings,
  sphereContentPoints,
} from "@/lib/engine";
import { productName } from "@/lib/domain/catalog";
import {
  ensureAncestralCatalog,
  ensureFatalCatalog,
  ensureHoverIntroCatalog,
  ensureSphereCatalog,
  arcanaTitle,
  hasOwnTitle,
  isTemplateText,
  parseEditableBody
} from "@/lib/domain/content";
import { demoPointLabel } from "@/lib/domain/demo-content";
import { InterpretationForm } from "./interpretation-form";
import { TranslateAllButton } from "./translate-all";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const CONTENT_SPHERES = [
  ...SPHERE_IDS,
  ANCESTRAL_CONTENT_SPHERE,
  FATAL_CONTENT_SPHERE,
  CHILD_MATRIX_SPHERE,
  "soulMission"
] as const;
const POINT_KEYS = {
  apex: "contentPointApex",
  leftBase: "contentPointLeft",
  rightBase: "contentPointRight",
  innerLeft: "contentPointInnerL",
  innerRight: "contentPointInnerR",
  innerBottom: "contentPointInnerB"
} as const;

type ContentGroup = "birth" | "lower" | "talents" | "upbringing";

function isGoldDotSection(sphere: string): boolean {
  return sphere === ANCESTRAL_CONTENT_SPHERE || sphere === FATAL_CONTENT_SPHERE;
}

function allPointsFor(sphere: (typeof CONTENT_SPHERES)[number]): readonly string[] {
  if (sphere === "soulMission") return ["apex"];
  // All four ancestral points share one set of texts, edited here once.
  if (sphere === ANCESTRAL_CONTENT_SPHERE) return [ANCESTRAL_SHARED_POINT];
  if (sphere === FATAL_CONTENT_SPHERE) return [FATAL_BRIDGE_ID];
  if (sphere === CHILD_MATRIX_SPHERE) return [...CHILD_TALENT_POINTS, CHILD_UPBRINGING_POINT];
  // Spheres with shared readings: only the stored sets are edited here.
  const edited = editedPointsFor(sphere);
  if (edited) return edited;
  return sphereContentPoints(sphere);
}

function visiblePoints(sphere: (typeof CONTENT_SPHERES)[number], group: ContentGroup | null): readonly string[] {
  // The five lower points share one set of texts, edited here once.
  if (sphere === "spirituality") return group === "lower" ? [SPIRIT_LOWER_SHARED_POINT] : ["apex"];
  if (sphere === CHILD_MATRIX_SPHERE) {
    return group === "upbringing" ? [CHILD_UPBRINGING_POINT] : [...CHILD_TALENT_POINTS];
  }
  return allPointsFor(sphere);
}

function defaultGroup(sphere: (typeof CONTENT_SPHERES)[number]): ContentGroup | null {
  if (sphere === "spirituality") return "birth";
  if (sphere === CHILD_MATRIX_SPHERE) return "talents";
  return null;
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
          : id === CHILD_MATRIX_SPHERE
            ? t("childMatrixName")
          : (productName(products.find((p) => p.sphere === id) ?? { translations: [] }, uiLocale)?.name ?? id);

  const sphere = CONTENT_SPHERES.includes(sp.sphere as (typeof CONTENT_SPHERES)[number])
    ? (sp.sphere as (typeof CONTENT_SPHERES)[number])
    : "personality";

  if (sphere === ANCESTRAL_CONTENT_SPHERE) {
    await ensureAncestralCatalog();
  } else if (sphere === FATAL_CONTENT_SPHERE) {
    await ensureFatalCatalog();
  } else await ensureSphereCatalog(sphere, allPointsFor(sphere));
  await ensureHoverIntroCatalog();

  const contentGroup: ContentGroup | null =
    sphere === "spirituality"
      ? sp.group === "lower" || (sp.point ? (SPIRIT_LOWER_POINTS as readonly string[]).includes(sp.point) : false)
        ? "lower"
        : "birth"
      : sphere === CHILD_MATRIX_SPHERE
        ? sp.group === "upbringing" || sp.point === CHILD_UPBRINGING_POINT
          ? "upbringing"
          : "talents"
        : null;
  const points = visiblePoints(sphere, contentGroup);
  const point = points.includes(sp.point ?? "") ? (sp.point as string) : points[0];
  const contentLocale = sp.locale === "en" || sp.locale === "ar" ? sp.locale : "ru";
  const goldHover = isGoldDotSection(sphere);
  const introPoint = goldHover ? point : HOVER_INTRO_POINT;

  const rows = await prisma.interpretation.findMany({
    where: { sphere, point, locale: contentLocale, NOT: { arcanaValue: HOVER_INTRO_ARCANA } },
    orderBy: { arcanaValue: "asc" }
  });
  const introRow = await prisma.interpretation.findUnique({
    where: {
      sphere_point_arcanaValue_locale: {
        sphere,
        point: introPoint,
        arcanaValue: HOVER_INTRO_ARCANA,
        locale: contentLocale
      }
    }
  });

  const href = (next: { sphere?: string; point?: string; locale?: string; group?: string }) => {
    const nextSphere = (next.sphere ?? sphere) as (typeof CONTENT_SPHERES)[number];
    let nextGroup: ContentGroup | null = null;
    if (nextSphere === "spirituality") {
      nextGroup =
        next.group === "lower" || next.group === "birth"
          ? next.group
          : next.point && (SPIRIT_LOWER_POINTS as readonly string[]).includes(next.point)
            ? "lower"
            : next.point === "apex"
              ? "birth"
              : (contentGroup === "lower" || contentGroup === "birth" ? contentGroup : "birth");
    } else if (nextSphere === CHILD_MATRIX_SPHERE) {
      nextGroup =
        next.group === "upbringing" || next.point === CHILD_UPBRINGING_POINT
          ? "upbringing"
          : next.group === "talents"
            ? "talents"
            : contentGroup === "upbringing" && nextSphere === sphere
              ? "upbringing"
              : "talents";
    }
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
    point === CHILD_UPBRINGING_POINT
      ? t("contentUpbringing")
      : isAncestralBridgeId(point)
        ? t("contentPointAncestral")
        : sphere === FATAL_CONTENT_SPHERE || point === FATAL_BRIDGE_ID
          ? t("fatalErrorName")
          : sphere === RELATIONSHIP_SPHERE
            ? t(point === "apex" ? "contentPointPartner" : "contentPointRelPrograms")
          : sharesApexReadings(sphere) && point === "apex"
            ? t(sphere === "money" ? "contentPointMoney" : sphere === "health" ? "contentPointHealth" : "contentPointTalent")
            : sphere === "spirituality" && point === "apex"
            ? demoPointLabel(sphere, point, uiLocale)
            : sphere === "spirituality" && point === "leftBase"
              ? t("contentSpiritLower")
              : sphere === "spirituality" && point === "rightBase"
                ? t("contentPointTriRight")
                : point === "leftBase" || point === "rightBase"
                  ? demoPointLabel(sphere, point, uiLocale)
                  : t(POINT_KEYS[point as keyof typeof POINT_KEYS], { arcana });

  function pointPillLabel(id: string) {
    if (id === CHILD_UPBRINGING_POINT) return t("contentUpbringing");
    if (isAncestralBridgeId(id)) return t("contentPointAncestral");
    if (id === FATAL_BRIDGE_ID) return t("fatalErrorName");
    if (sphere === RELATIONSHIP_SPHERE) return t(id === "apex" ? "contentPointPartner" : "contentPointRelPrograms");
    if (sharesApexReadings(sphere) && id === "apex") return t(sphere === "money" ? "contentPointMoney" : sphere === "health" ? "contentPointHealth" : "contentPointTalent");
    if (sphere === "spirituality" && id === "apex") return demoPointLabel(sphere, id, uiLocale);
    if (sphere === "spirituality" && id === "leftBase") return t("contentSpiritLower");
    if (sphere === "spirituality" && id === "rightBase") return t("contentPointTriRight");
    if (id === "leftBase" || id === "rightBase" || (sphere === "spirituality" && id === "apex")) {
      return demoPointLabel(sphere, id, uiLocale);
    }
    return t(POINT_KEYS[id as keyof typeof POINT_KEYS], { arcana });
  }

  const hoverIntroForm = introRow ? (
    <section className="flex flex-col gap-3 rounded-none border border-[#B99353] bg-[rgba(185,147,83,.08)] p-5">
      <div>
        <h2 className="font-[Forum,serif] text-2xl font-normal tracking-[0.02em]">
          {goldHover ? t("contentHoverIntroOnPoint") : t("contentHoverIntroOnSphere")}
        </h2>
        <p className="mt-1 max-w-2xl text-sm text-muted">
          {goldHover
            ? t("contentHoverIntroOnPointLead")
            : t("contentHoverIntroOnSphereLead", { name: sphereName(sphere) })}
        </p>
      </div>
      <InterpretationForm
        id={introRow.id}
        arcanaValue={introRow.arcanaValue}
        initialOrigin={introRow.origin}
        title={introRow.title}
        edit={parseEditableBody(introRow.contentType, introRow.body)}
        sphereName={sphereName(sphere)}
        arcanaWord={arcana}
        pointLabel={goldHover ? pointLabel : sphereName(sphere)}
        variant="intro"
        sphere={sphere}
        point={introPoint}
      />
    </section>
  ) : null;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-[Forum,serif] text-3xl font-normal tracking-[0.02em]">{t("content")}</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted">{t("contentLead", { arcana })}</p>
        <TranslateAllButton
          labels={{
            button: t("contentTranslateAll"),
            hint: t("contentTranslateHint"),
            running: t.raw("contentTranslateRunning") as string,
            done: t.raw("contentTranslateDone") as string,
            failed: t.raw("contentTranslateFailed") as string,
            stopped: t.raw("contentTranslateStopped") as string
          }}
        />
        {sphere === ANCESTRAL_CONTENT_SPHERE ? (
          <p className="mt-2 max-w-2xl text-sm text-muted">{t("contentLeadAncestral")}</p>
        ) : null}
        {sharesApexReadings(sphere) ? (
          <p className="mt-2 max-w-2xl text-sm text-muted">{t(sphere === "money" ? "contentLeadMoney" : sphere === "health" ? "contentLeadHealth" : "contentLeadTalent")}</p>
        ) : null}
        {sphere === RELATIONSHIP_SPHERE ? (
          <p className="mt-2 max-w-2xl text-sm text-muted">{t("contentLeadRelationships")}</p>
        ) : null}
        {sphere === "spirituality" ? (
          <p className="mt-2 max-w-2xl text-sm text-muted">{t("contentLeadSpirit")}</p>
        ) : null}
        {sphere === FATAL_CONTENT_SPHERE ? (
          <p className="mt-2 max-w-2xl text-sm text-muted">{t("contentLeadFatal")}</p>
        ) : null}
        {sphere === CHILD_MATRIX_SPHERE ? (
          <p className="mt-2 max-w-2xl text-sm text-muted">{t("contentLeadChild")}</p>
        ) : null}
        {sphere !== CHILD_MATRIX_SPHERE ? (
          <p className="mt-2 max-w-2xl text-sm text-muted">{t("contentLeadHoverIntro")}</p>
        ) : null}
        <p className="mt-2 max-w-2xl text-sm text-muted">{t("contentAutoNote")}</p>
      </div>

      <div className="flex flex-wrap gap-2">
        {CONTENT_SPHERES.map((id) => (
          <Link
            key={id}
            href={href({
              sphere: id,
              group: defaultGroup(id) ?? undefined,
              point: undefined
            })}
            className={`rounded-none px-3.5 py-1.5 text-sm no-underline ${sphere === id ? "admin-pill-on" : "admin-pill-off"}`}
          >
            {sphereName(id)}
          </Link>
        ))}
      </div>

      {!goldHover && sphere !== CHILD_MATRIX_SPHERE ? hoverIntroForm : null}

      {sphere === "spirituality" ? (
        <div className="flex flex-wrap gap-2">
          <Link
            href={href({ group: "birth", point: "apex" })}
            className={`rounded-none px-3.5 py-1.5 text-sm no-underline ${contentGroup === "birth" ? "admin-pill-on" : "admin-pill-off"}`}
          >
            {t("contentSpiritBirth")}
          </Link>
          <Link
            href={href({ group: "lower", point: "leftBase" })}
            className={`rounded-none px-3.5 py-1.5 text-sm no-underline ${contentGroup === "lower" ? "admin-pill-on" : "admin-pill-off"}`}
          >
            {t("contentSpiritLower")}
          </Link>
        </div>
      ) : null}

      {sphere === CHILD_MATRIX_SPHERE ? (
        <div className="flex flex-wrap gap-2">
          <Link
            href={href({ group: "talents", point: "apex" })}
            className={`rounded-none px-3.5 py-1.5 text-sm no-underline ${contentGroup === "talents" ? "admin-pill-on" : "admin-pill-off"}`}
          >
            {t("contentChildTalents")}
          </Link>
          <Link
            href={href({ group: "upbringing", point: CHILD_UPBRINGING_POINT })}
            className={`rounded-none px-3.5 py-1.5 text-sm no-underline ${contentGroup === "upbringing" ? "admin-pill-on" : "admin-pill-off"}`}
          >
            {t("contentChildUpbringing")}
          </Link>
        </div>
      ) : null}

      {points.length > 1 || sharesApexReadings(sphere) ? (
        <div className="flex flex-wrap gap-2">
          {points.map((id) => (
            <Link
              key={id}
              href={href({ point: id, group: contentGroup ?? undefined })}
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
            href={href({ locale: l, group: contentGroup ?? undefined })}
            className={`rounded-none px-3 py-1 text-xs font-semibold no-underline ${
              contentLocale === l ? "admin-pill-on" : "admin-pill-off"
            }`}
          >
            {l.toUpperCase()}
          </Link>
        ))}
        <span className="text-sm text-muted">
          {sphereName(sphere)}
          {contentGroup
            ? ` · ${
                contentGroup === "birth"
                  ? t("contentSpiritBirth")
                  : contentGroup === "lower"
                    ? t("contentSpiritLower")
                    : contentGroup === "upbringing"
                      ? t("contentChildUpbringing")
                      : t("contentChildTalents")
              }`
            : ""} ·{" "}
          {pointLabel} · {t("contentArcanaCount", { n: rows.length })}
        </span>
      </div>

      {goldHover ? hoverIntroForm : null}

      <section className="flex flex-col gap-4">
        {goldHover ? (
          <div>
            <h2 className="font-[Forum,serif] text-2xl font-normal tracking-[0.02em]">{t("contentReadingsOnPoint")}</h2>
            <p className="mt-1 max-w-2xl text-sm text-muted">{t("contentReadingsOnPointLead", { arcana })}</p>
          </div>
        ) : null}

        {rows.length > 0 ? (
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
        ) : (
          <p className="text-sm text-muted">{t("contentEmpty")}</p>
        )}

        {rows.map((r) => (
          <InterpretationForm
            key={r.id}
            id={r.id}
            arcanaValue={r.arcanaValue}
            initialOrigin={r.origin}
            title={r.title}
            edit={parseEditableBody(r.contentType, r.body)}
            sphereName={sphereName(sphere)}
            arcanaWord={arcana}
            pointLabel={pointLabel}
            fixedTitle={hasOwnTitle(sphere, point) ? undefined : arcanaTitle(r.arcanaValue, contentLocale)}
            isTemplate={isTemplateText(r.body)}
          />
        ))}
      </section>
    </div>
  );
}
