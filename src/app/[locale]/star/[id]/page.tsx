import { notFound } from "next/navigation";
import { auth } from "@/lib/auth";
import { loadAncestralArcs, loadFatalArcs, loadStarPage, loadSphereArcs } from "@/lib/domain/star-page";
import { loadPatternReadings } from "@/lib/domain/patterns";
import { SHOW_COMBINATIONS } from "@/lib/domain/features";
import { V3StarExperience } from "@/components/v3/StarExperience";
import { getHoverIntro, getInterpretation } from "@/lib/domain/content";
import {
  ANCESTRAL_BRIDGE_IDS,
  ANCESTRAL_CONTENT_SPHERE,
  FATAL_BRIDGE_ID,
  FATAL_CONTENT_SPHERE,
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
  const arcana = terms("arcana");
  const labels = {
    ancestral: t("ancestral"),
    fatal: t("fatal"),
    apex: t("apex", { arcana }),
    birthMonth: t("birthMonth"),
    inner: t("inner", { arcana }),
    triangleLeft: t("triangleLeft"),
    triangleRight: t("triangleRight")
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
    unlockedSet,
    Object.fromEntries(SPHERE_IDS.map((id) => [id, model.spheres[id].name])) as Record<SphereId, string>
  );
  const fatalReadings = await loadFatalArcs(model.star, locale, { fatal: t("fatal") }, model.fatalUnlocked);
  const [ancestralIntroEntries, fatalIntro] = await Promise.all([
    Promise.all(
      ANCESTRAL_BRIDGE_IDS.map(async (bridge) => [bridge, await getHoverIntro(ANCESTRAL_CONTENT_SPHERE, bridge, locale)] as const)
    ),
    getHoverIntro(FATAL_CONTENT_SPHERE, FATAL_BRIDGE_ID, locale)
  ]);
  const ancestralIntros = Object.fromEntries(ancestralIntroEntries);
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
  const stars = session?.user?.id ? await listNavStars(session.user.id, locale) : [];

  return (
    <V3StarExperience
      model={model}
      readings={readings}
      ancestralReadings={ancestralReadings}
      ancestralIntros={ancestralIntros}
      fatalReadings={fatalReadings}
      fatalIntro={fatalIntro}
      missionReading={missionReading}
      patterns={patterns}
      focusLatest={paid === "1"}
      stars={stars}
      user={
        session?.user
          ? {
              name: session.user.name,
              email: session.user.email,
              role: session.user.role
            }
          : null
      }
    />
  );
}
