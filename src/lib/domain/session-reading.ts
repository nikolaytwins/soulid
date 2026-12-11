import { prisma } from "@/lib/db";
import {
  calculateStar,
  SPHERE_IDS,
  type SphereId,
  type StarResult
} from "@/lib/engine";
import { isValidCalendarDate } from "@/lib/engine/reduce";
import { loadStarFormula } from "@/lib/domain/formula";
import { getUnlockOrder } from "@/lib/domain/access";
import { loadAncestralArcs, loadFatalArcs, loadSphereArcs, type ArcReading, type SphereCopy } from "@/lib/domain/star-page";
import { formatDob } from "@/lib/domain/dob";
import { getInterpretation } from "@/lib/domain/content";
import { productName } from "@/lib/domain/catalog";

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

export function parseSessionDob(raw: string): { year: number; month: number; day: number } | null {
  const m = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(raw.trim());
  if (!m) return null;
  const day = Number(m[1]);
  const month = Number(m[2]);
  const year = Number(m[3]);
  if (!isValidCalendarDate(year, month, day)) return null;
  if (year < 1900) return null;
  const dt = new Date(year, month - 1, day);
  if (dt > new Date()) return null;
  return { year, month, day };
}

export type SessionReadingModel = {
  name: string;
  displayDate: string;
  isoDate: string;
  locale: string;
  star: StarResult;
  order: SphereId[];
  spheres: Record<SphereId, SphereCopy>;
  readings: Record<SphereId, ArcReading[]>;
  ancestral: ArcReading[];
  fatal: ArcReading[];
  mission: ArcReading;
};

export async function loadSessionReading(params: {
  dob: string;
  locale: string;
  name?: string;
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
    soul: string;
  };
}): Promise<SessionReadingModel | null> {
  const parsed = parseSessionDob(params.dob);
  if (!parsed) return null;
  const locale = params.locale === "en" || params.locale === "ar" ? params.locale : "ru";
  const star = calculateStar(parsed, { formula: await loadStarFormula() });
  const order = await getUnlockOrder();
  const allOpen = new Set<string>(SPHERE_IDS);
  const products = await prisma.product.findMany({
    where: { kind: "sphere" },
    include: { translations: true }
  });

  const spheres = {} as Record<SphereId, SphereCopy>;
  for (const id of SPHERE_IDS) {
    const product = products.find((p) => p.sphere === id);
    const tr = product ? productName(product, locale) : null;
    spheres[id] = {
      id,
      name: tr?.name ?? id,
      purpose: tr?.description ?? "",
      part: loc(PARTS[id], locale),
      zone: PARTS[id].zone
    };
  }

  const readings = {} as Record<SphereId, ArcReading[]>;
  for (const sphere of SPHERE_IDS) {
    readings[sphere] = await loadSphereArcs(star, sphere, locale, params.labels, allOpen);
  }
  const ancestral = await loadAncestralArcs(
    star,
    locale,
    { ancestral: params.labels.ancestral },
    true,
    Object.fromEntries(SPHERE_IDS.map((id) => [id, spheres[id].name])) as Record<SphereId, string>
  );
  const fatal = await loadFatalArcs(star, locale, { fatal: params.labels.fatal }, true);

  const missionContent = await getInterpretation({
    sphere: "soulMission",
    point: "apex",
    value: star.core.soulMission.value,
    locale
  });
  const soul = params.labels.soul;

  return {
    name: (params.name ?? "").trim(),
    displayDate: formatDob(star.isoDate, locale),
    isoDate: star.isoDate,
    locale,
    star,
    order,
    spheres,
    readings,
    ancestral,
    fatal,
    mission: {
      id: "mission",
      point: "apex",
      value: star.core.soulMission.value,
      role: soul,
      roleUp: locale === "ar" ? soul : soul.toUpperCase(),
      content: missionContent,
      locked: false
    }
  };
}
