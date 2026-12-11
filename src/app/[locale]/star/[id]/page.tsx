import { notFound } from "next/navigation";
import { auth } from "@/lib/auth";
import {
  loadAncestralArcs,
  loadChildTalentArcs,
  loadFatalArcs,
  loadStarPage,
  loadSphereArcs,
  loadUpbringingArcs
} from "@/lib/domain/star-page";
import { loadPatternReadings } from "@/lib/domain/patterns";
import { SHOW_COMBINATIONS } from "@/lib/domain/features";
import { V3StarExperience } from "@/components/v3/StarExperience";
import { V3ChildMatrixExperience } from "@/components/v3/ChildMatrixExperience";
import { getHoverIntro, getInterpretation } from "@/lib/domain/content";
import {
  ANCESTRAL_BRIDGE_IDS,
  ANCESTRAL_CONTENT_SPHERE,
  FATAL_BRIDGE_ID,
  FATAL_CONTENT_SPHERE,
  HOVER_INTRO_POINT,
  SPHERE_IDS,
  type SphereId
} from "@/lib/engine";
import { getTranslations } from "next-intl/server";
import type { ArcReading } from "@/lib/domain/star-page";
import { listNavStars } from "@/lib/domain/nav-stars";

export const dynamic = "force-dynamic";

export default async function StarPage({
  params,
  searchParams
}: {
  params: Promise<{ locale: string; id: string }>;
  searchParams: Promise<{ paid?: string }>;
}) {
  const { locale, id } = await params;
  const { paid } = await searchParams;
  const session = await auth();
  const model = await loadStarPage(id, locale, session?.user?.id ?? null);
  if (!model) notFound();
  const t = await getTranslations("points");
  const terms = await getTranslations("terms");
  const starPage = await getTranslations("starPage");
  const arcana = terms("arcana");
  const stars = session?.user?.id ? await listNavStars(session.user.id, locale) : [];
  const user = session?.user
    ? {
        name: session.user.name,
        email: session.user.email,
        role: session.user.role
      }
    : null;

  if (model.format === "childMatrix") {
    const talentReadings = await loadChildTalentArcs(model.star, locale, {
      apex: t("apex", { arcana }),
      inner: t("inner", { arcana })
    });
    const upbringingReadings = await loadUpbringingArcs(model.star, locale, starPage("childUpbringing"));
    return (
      <V3ChildMatrixExperience
        model={model}
        talentReadings={talentReadings}
        upbringingReadings={upbringingReadings}
        talentName={model.spheres.personality.name}
        talentPurpose={model.spheres.personality.purpose}
        stars={stars}
        user={user}
      />
    );
  }

  const labels = {
    ancestral: t("ancestral"),
    fatal: t("fatal"),
    apex: t("apex", { arcana }),
    birthMonth: t("birthMonth"),
    inner: t("inner", { arcana }),
    triangleLeft: t("triangleLeft"),
    triangleRight: t("triangleRight"),
    mainTalent: t("mainTalent"),
    moneyPotential: t("moneyPotential"),
    healthReading: t("healthReading"),
    talent: t("talent"),
    idealPartner: t("idealPartner"),
    relationshipPrograms: t("relationshipPrograms")
  };
  const unlockedSet = new Set(model.unlocked);
  const readings = {} as Record<SphereId, ArcReading[]>;
  for (const sphere of SPHERE_IDS) {
    readings[sphere] = await loadSphereArcs(model.star, sphere, locale, labels, unlockedSet);
  }
  const ancestralReadings = await loadAncestralArcs(
    model.star,
    locale,
    { ancestral: t("ancestral") },
    model.ancestralUnlocked,
    Object.fromEntries(SPHERE_IDS.map((id) => [id, model.spheres[id].name])) as Record<SphereId, string>
  );
  const fatalReadings = await loadFatalArcs(model.star, locale, { fatal: t("fatal") }, model.fatalUnlocked);
  const INNER_HOVER = ["innerLeft", "innerRight", "innerBottom"] as const;
  const [ancestralIntroEntries, fatalIntro, sphereIntroEntries, innerIntroEntries, missionIntro] = await Promise.all([
    Promise.all(
      ANCESTRAL_BRIDGE_IDS.map(async (bridge) => [bridge, await getHoverIntro(ANCESTRAL_CONTENT_SPHERE, bridge, locale)] as const)
    ),
    getHoverIntro(FATAL_CONTENT_SPHERE, FATAL_BRIDGE_ID, locale),
    Promise.all(SPHERE_IDS.map(async (id) => [id, await getHoverIntro(id, HOVER_INTRO_POINT, locale)] as const)),
    Promise.all(
      SPHERE_IDS.flatMap((id) =>
        INNER_HOVER.map(async (point) => [id, point, await getHoverIntro(id, point, locale)] as const)
      )
    ),
    getHoverIntro("soulMission", HOVER_INTRO_POINT, locale)
  ]);
  const ancestralIntros = Object.fromEntries(ancestralIntroEntries);
  const sphereIntros = Object.fromEntries(sphereIntroEntries);
  const innerIntros = {} as Record<SphereId, Partial<Record<(typeof INNER_HOVER)[number], Awaited<ReturnType<typeof getHoverIntro>>>>>;
  for (const [id, point, block] of innerIntroEntries) {
    innerIntros[id] = innerIntros[id] ?? {};
    innerIntros[id][point] = block;
  }
  const allOpen = model.unlocked.length >= 5;
  const missionContent = allOpen
    ? await getInterpretation({
        sphere: "soulMission",
        point: "apex",
        value: model.star.core.soulMission.value,
        locale
      })
    : null;
  const soulLabel = t("soul");
  const missionReading: ArcReading | null = allOpen
    ? {
        id: "mission",
        point: "apex",
        value: model.star.core.soulMission.value,
        role: soulLabel,
        roleUp: locale === "ar" ? soulLabel : soulLabel.toUpperCase(),
        content: missionContent,
        locked: false
      }
    : null;
  const patterns = SHOW_COMBINATIONS ? await loadPatternReadings(model.star, locale, model.unlocked) : [];

  return (
    <V3StarExperience
      model={model}
      readings={readings}
      ancestralReadings={ancestralReadings}
      ancestralIntros={ancestralIntros}
      sphereIntros={sphereIntros}
      innerIntros={innerIntros}
      fatalReadings={fatalReadings}
      fatalIntro={fatalIntro}
      missionIntro={missionIntro}
      missionReading={missionReading}
      patterns={patterns}
      focusLatest={paid === "1"}
      stars={stars}
      user={user}
    />
  );
}
