"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { DecodeArcCard } from "./DecodeArcCard";
import { V3Logo } from "./Logo";
import { V3UserCluster } from "./UserCluster";
import { CornerFrame } from "./CornerFrame";
import { LtrText } from "@/components/ui/LtrText";
import type { ArcReading, StarPageModel } from "@/lib/domain/star-page";
import type { NavStar } from "@/lib/domain/nav-stars";
import { V3_BTN_RED, V3_CARD, V3_FONT_BODY, V3_FONT_DISPLAY, V3_GOLD, V3_INK, V3_MUTED, V3_RED } from "@/lib/v3";

function readingParagraphs(ar: ArcReading): string[] {
  const c = ar.content;
  if (!c) return [];
  if (c.type === "structured") {
    return c.blocks
      .map((b) => [b.label, b.text].filter((s) => s.trim()).join(" — "))
      .filter((p) => p.trim());
  }
  return [c.lead, ...c.paragraphs].filter((p): p is string => Boolean(p?.trim()));
}

export function V3ChildMatrixExperience({
  model,
  talentReadings,
  upbringingReadings,
  talentName,
  talentPurpose,
  user,
  stars = []
}: {
  model: StarPageModel;
  talentReadings: ArcReading[];
  upbringingReadings: ArcReading[];
  talentName: string;
  talentPurpose: string;
  user: { name?: string | null; email?: string | null; role?: string } | null;
  stars?: NavStar[];
}) {
  const t = useTranslations();
  const arcana = t("terms.arcana");
  const titleName = model.displayName || model.displayDate;
  const upbringingText = upbringingReadings.flatMap(readingParagraphs);

  function scrollTo(id: string) {
    const el = document.getElementById(id);
    if (!el) return;
    window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 90, behavior: "smooth" });
  }

  return (
    <div className="v3-root min-h-dvh overflow-x-hidden" style={{ color: V3_INK, fontFamily: V3_FONT_BODY, fontWeight: 300 }}>
      <div className="mx-auto flex max-w-[1360px] items-center gap-2 px-[clamp(12px,3vw,40px)] pb-3 pt-[max(12px,env(safe-area-inset-top))] sm:gap-3 sm:pb-5 sm:pt-[max(20px,env(safe-area-inset-top))]">
        <Link href={"/"} className="flex min-w-0 flex-1 items-center no-underline">
          <V3Logo />
        </Link>
        <Link
          href={"/"}
          className="hidden items-center gap-3.5 py-2 pe-2 ps-[18px] text-sm no-underline md:flex"
          style={{ color: V3_INK, background: "rgba(255,255,255,.55)" }}
        >
          <span className="text-[#6B6461]">{t("starPage.dob")}</span>
          <b style={{ fontFamily: V3_FONT_DISPLAY, fontSize: 20, color: V3_RED, letterSpacing: "0.04em", fontWeight: 400 }}>
            <LtrText>{model.displayDate}</LtrText>
          </b>
          <span className="border border-[#1A1A1A] px-3 py-[7px] text-[12px] uppercase tracking-[0.08em]">{t("starPage.change")}</span>
        </Link>
        <V3UserCluster locale={model.locale} user={user} stars={stars} />
      </div>

      <div className="mx-auto flex max-w-[1360px] flex-col gap-4 px-[clamp(16px,3vw,40px)] pt-1 pb-[max(6rem,env(safe-area-inset-bottom))]">
        <div className="flex flex-col gap-4 lg:flex-row-reverse">
          <div className="flex min-w-0 flex-[1_1_380px] flex-col gap-4">
            <div className="flex flex-col gap-2.5 px-1 pt-2">
              <span className="text-xs uppercase tracking-[0.2em]" style={{ color: V3_RED }}>
                {t("starPage.childEyebrow")}
              </span>
              <span
                className="text-balance text-[clamp(34px,4vw,54px)] uppercase leading-[1.02] tracking-[0.02em]"
                style={{ fontFamily: V3_FONT_DISPLAY }}
              >
                {t("v3.childTitle")}
              </span>
              <span className="max-w-[440px] text-[15px] leading-[1.7]" style={{ color: "#3A3532" }}>
                {t("v3.childLead")}
              </span>
              <Link href={"/"} className="flex items-center gap-2 text-sm no-underline md:hidden" style={{ color: V3_INK }}>
                <span className="text-[#6B6461]">{t("starPage.dob")}</span>
                <b>
                  <LtrText>{model.displayDate}</LtrText>
                </b>
              </Link>
            </div>
            <CornerFrame
              className="relative flex flex-1 flex-col gap-5 overflow-visible p-[clamp(24px,2.6vw,36px)]"
              style={{ background: V3_CARD }}
              arm={55}
            >
              <div className="relative flex items-center justify-between gap-3">
                <span className="text-xs tracking-[0.2em]" style={{ color: V3_RED }}>
                  {t("starPage.childTalents")}
                </span>
              </div>
              <div className="relative flex flex-col gap-3">
                {titleName ? (
                  <span className="text-[clamp(28px,3vw,40px)] uppercase leading-none tracking-[0.03em]" style={{ fontFamily: V3_FONT_DISPLAY }}>
                    {titleName}
                  </span>
                ) : null}
                <span className="text-[clamp(36px,3.6vw,50px)] uppercase leading-none tracking-[0.03em]" style={{ fontFamily: V3_FONT_DISPLAY }}>
                  {talentName}
                </span>
                <span className="text-[15px] leading-[1.7] text-pretty" style={{ color: "#3A3532" }}>
                  {talentPurpose}
                </span>
              </div>
              <div className="relative flex flex-col gap-3">
                <span className="text-xs uppercase tracking-[0.14em]" style={{ color: V3_MUTED }}>
                  {t("starPage.childNumbers")}
                </span>
                <div className="flex flex-wrap gap-2">
                  {talentReadings.map((ar, i) => (
                    <button
                      key={ar.id}
                      type="button"
                      title={ar.role}
                      onClick={() => scrollTo(ar.id)}
                      style={{
                        width: 48,
                        height: 48,
                        borderRadius: "50%",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontFamily: V3_FONT_DISPLAY,
                        fontWeight: 400,
                        boxSizing: "border-box",
                        padding: 0,
                        fontSize: i === 0 ? 24 : 22,
                        lineHeight: 1,
                        cursor: "pointer",
                        background: i === 0 ? V3_RED : "rgba(255,255,255,.7)",
                        color: i === 0 ? "#FFFFFF" : V3_RED,
                        border: i === 0 ? "none" : `1.5px solid ${V3_GOLD}`
                      }}
                    >
                      {ar.value}
                    </button>
                  ))}
                </div>
              </div>
              <button
                type="button"
                onClick={() => scrollTo("decode")}
                className={`${V3_BTN_RED} relative flex min-h-14 w-full items-center justify-between px-[22px] text-[18px] uppercase tracking-[0.12em]`}
                style={{ fontFamily: V3_FONT_DISPLAY }}
              >
                {t("v2.readDecode")}
                <span aria-hidden className="text-xl">
                  ↓
                </span>
              </button>
            </CornerFrame>
          </div>
        </div>

        <section id="decode" className="flex flex-col gap-6 pt-10 lg:gap-6 lg:pt-14">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <span
              className="text-[clamp(34px,4.4vw,56px)] uppercase leading-none tracking-[0.03em]"
              style={{ fontFamily: V3_FONT_DISPLAY }}
            >
              {t("starPage.decodeTitle")}
            </span>
          </div>
          <div className="flex flex-col gap-5">
            {talentReadings.map((ar, i) => (
              <DecodeArcCard key={ar.id} ar={ar} highlight={i === 0} arcana={arcana} t={t} />
            ))}
          </div>
        </section>

        <section id="upbringing" className="flex flex-col gap-6 pt-6 lg:pt-10">
          <CornerFrame
            className="relative flex flex-col gap-5 overflow-visible p-[clamp(22px,3vw,36px)]"
            style={{ background: V3_CARD }}
            arm={40}
          >
            <div className="relative flex flex-col gap-2">
              <span
                className="text-[clamp(28px,2.8vw,38px)] uppercase leading-none tracking-[0.03em]"
                style={{ fontFamily: V3_FONT_DISPLAY }}
              >
                {t("starPage.childUpbringing")}
              </span>
              <span className="max-w-[720px] text-[15px] leading-[1.7]" style={{ color: "#3A3532" }}>
                {t("starPage.childUpbringingLead")}
              </span>
            </div>
            {upbringingText.length > 0 ? (
              <div className="relative flex max-w-[720px] flex-col gap-3.5">
                {upbringingText.map((pp, i) => (
                  <div key={`${i}-${pp.slice(0, 24)}`} className="whitespace-pre-line text-[17px] leading-[1.8] text-pretty" style={{ color: "#2E2A28" }}>
                    {pp}
                  </div>
                ))}
              </div>
            ) : null}
          </CornerFrame>
        </section>
      </div>
    </div>
  );
}
