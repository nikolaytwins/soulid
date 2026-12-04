"use client";

import { useTranslations } from "next-intl";
import type { SessionReadingModel } from "@/lib/domain/session-reading";
import type { SphereId } from "@/lib/engine";
import { CornerFrame } from "./CornerFrame";
import { SphereArt } from "./SphereArt";
import { V2StarSvg } from "./StarSvg";
import { V2TriangleSvg } from "./TriangleSvg";
import { LtrText } from "@/components/ui/LtrText";
import {
  V3_BOOK_BG,
  V3_BTN_RED,
  V3_CARD,
  V3_FONT_DISPLAY,
  V3_GOLD,
  V3_INK,
  V3_MISSION,
  V3_MUTED,
  V3_RED
} from "@/lib/v3";

function ArcBlock({
  ar,
  arcana,
  highlight
}: {
  ar: SessionReadingModel["readings"][SphereId][number];
  arcana: string;
  highlight?: boolean;
}) {
  const t = useTranslations();
  return (
    <CornerFrame
      className="session-print-block relative flex flex-col gap-5 overflow-visible p-[clamp(22px,3vw,36px)]"
      style={{ background: V3_CARD }}
      arm={40}
    >
      <div className="relative flex items-center gap-5">
        <span
          className="flex shrink-0 items-center justify-center"
          style={{
            width: highlight ? 84 : 66,
            height: highlight ? 84 : 66,
            borderRadius: "50%",
            fontSize: highlight ? 44 : 32,
            color: V3_RED,
            border: `${highlight ? 1.5 : 1}px solid ${V3_GOLD}`,
            background: "rgba(255,255,255,.6)",
            fontFamily: V3_FONT_DISPLAY,
            lineHeight: 1
          }}
        >
          {ar.value}
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <span className="text-xs tracking-[0.18em]" style={{ color: V3_RED }}>
            {ar.roleUp}
          </span>
          <span
            className="text-[clamp(28px,2.8vw,38px)] uppercase leading-none tracking-[0.03em]"
            style={{ fontFamily: V3_FONT_DISPLAY }}
          >
            {ar.content?.title ?? t("points.arcana", { arcana, value: ar.value })}
          </span>
        </div>
      </div>
      {ar.content?.type === "structured" ? (
        <div className="relative grid grid-cols-[repeat(auto-fit,minmax(min(100%,260px),1fr))] gap-3.5">
          {ar.content.blocks.map((sb) => (
            <div
              key={sb.label}
              className="flex flex-col gap-2.5 px-5 py-5"
              style={{ background: "rgba(255,255,255,.55)", border: "1px solid rgba(185,147,83,.35)" }}
            >
              <div className="flex items-center gap-2.5">
                <span className="w-5 text-[22px]" style={{ color: V3_RED, fontFamily: V3_FONT_DISPLAY }}>
                  {sb.mark}
                </span>
                <span className="text-[19px] uppercase tracking-[0.06em]" style={{ fontFamily: V3_FONT_DISPLAY }}>
                  {sb.label}
                </span>
              </div>
              <div className="whitespace-pre-line text-base leading-[1.7] text-pretty" style={{ color: "#2E2A28" }}>
                {sb.text}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="relative flex max-w-[720px] flex-col gap-3.5">
          {ar.content?.type === "plain" && ar.content.lead ? (
            <div className="whitespace-pre-line text-[17px] leading-[1.8] text-pretty" style={{ color: "#2E2A28" }}>
              {ar.content.lead}
            </div>
          ) : null}
          {(ar.content?.type === "plain" ? ar.content.paragraphs : []).map((pp) => (
            <div key={pp.slice(0, 32)} className="whitespace-pre-line text-[17px] leading-[1.8] text-pretty" style={{ color: "#2E2A28" }}>
              {pp}
            </div>
          ))}
        </div>
      )}
    </CornerFrame>
  );
}

export function SessionReadingPrint({
  model,
  backHref
}: {
  model: SessionReadingModel;
  backHref: string;
}) {
  const t = useTranslations();
  const arcana = t("terms.arcana");
  const labels = Object.fromEntries(model.order.map((id) => [id, model.spheres[id].name])) as Record<
    SphereId,
    string
  >;
  const missionWords = t("starPage.soulMission").split(" ");
  const missionLabel: [string, string] = [missionWords[0] ?? "Миссия", missionWords.slice(1).join(" ") || "души"];

  return (
    <div className="session-print-root" style={{ background: V3_BOOK_BG, color: V3_INK }}>
      <div className="session-print-toolbar no-print mx-auto flex max-w-[1360px] flex-wrap items-center justify-between gap-3 px-[clamp(16px,3vw,40px)] py-4">
        <a href={backHref} className="text-sm font-semibold no-underline" style={{ color: V3_RED }}>
          ← {t("admin.sessionsBack")}
        </a>
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-sm" style={{ color: V3_MUTED }}>
            {t("admin.sessionsPrintHint")}
          </span>
          <button
            type="button"
            onClick={() => window.print()}
            className={`${V3_BTN_RED} min-h-11 px-5 py-2.5 text-sm font-bold uppercase tracking-[0.08em]`}
          >
            {t("admin.sessionsDownloadPdf")}
          </button>
        </div>
      </div>

      <div className="session-print-doc mx-auto flex max-w-[960px] flex-col gap-10 px-[clamp(16px,3vw,40px)] pb-24 pt-2">
        <header className="session-print-block flex flex-col gap-3 border-b border-[rgba(26,26,26,.12)] pb-8">
          <span className="text-xs uppercase tracking-[0.2em]" style={{ color: V3_RED }}>
            {t("starPage.eyebrow")}
          </span>
          <h1
            className="text-[clamp(34px,4vw,54px)] uppercase leading-[1.02] tracking-[0.02em]"
            style={{ fontFamily: V3_FONT_DISPLAY }}
          >
            {model.name || t("admin.sessionsUntitled")}
          </h1>
          <p className="text-lg" style={{ color: "#2E2A28" }}>
            {t("starPage.dob")}:{" "}
            <b style={{ fontFamily: V3_FONT_DISPLAY, color: V3_RED, fontWeight: 400 }}>
              <LtrText>{model.displayDate}</LtrText>
            </b>
          </p>
        </header>

        <CornerFrame
          className="session-print-block flex flex-col gap-4 overflow-visible p-[clamp(24px,3vw,44px)]"
          style={{ background: V3_CARD }}
          arm={52}
        >
          <div className="relative flex justify-center">
            <div className="star-ltr relative w-full max-w-[560px]" dir="ltr">
              <V2StarSvg
                star={model.star}
                lockStyle="blur"
                activeSphere={model.order[0] ?? null}
                missionActive={false}
                unlocked={model.order}
                nextSphere={null}
                hoverPt={null}
                hoverZone={null}
                hoverTip={null}
                selectedPt={null}
                labels={labels}
                missionLabel={missionLabel}
                onSphere={() => undefined}
                onPoint={() => undefined}
                onMission={() => undefined}
                onHoverPt={() => undefined}
                onHoverZone={() => undefined}
                onHoverTip={() => undefined}
              />
            </div>
          </div>
        </CornerFrame>

        {model.order.map((sphereId) => {
          const copy = model.spheres[sphereId];
          const arcs = model.readings[sphereId] ?? [];
          return (
            <section key={sphereId} className="session-print-sphere flex flex-col gap-5">
              <CornerFrame
                className="session-print-block flex flex-col gap-4 p-[clamp(24px,3vw,40px)] lg:flex-row lg:flex-wrap lg:items-center lg:gap-6"
                style={{ background: V3_CARD }}
                arm={50}
              >
                <div className="relative aspect-[2/1] w-full overflow-hidden lg:order-last lg:aspect-auto lg:flex lg:min-h-[200px] lg:w-auto lg:flex-[1_1_220px] lg:justify-center">
                  <div className="relative h-full min-h-[180px] w-full max-w-[260px]">
                    <SphereArt sphere={sphereId} />
                  </div>
                </div>
                <div className="relative z-[1] flex min-w-0 flex-col items-start gap-3 lg:flex-[1_1_300px]">
                  <span className="text-xs tracking-[0.2em]" style={{ color: V3_RED }}>
                    {`${t("v2.sphereOf", { n: model.order.indexOf(sphereId) + 1 })} · ${copy.part.toUpperCase()}`}
                  </span>
                  <span
                    className="text-[clamp(36px,4vw,56px)] uppercase leading-none tracking-[0.03em]"
                    style={{ fontFamily: V3_FONT_DISPLAY }}
                  >
                    {copy.name}
                  </span>
                  {copy.purpose ? (
                    <span className="text-[17px] leading-[1.75] text-pretty" style={{ color: "#2E2A28" }}>
                      {copy.purpose}
                    </span>
                  ) : null}
                  <span className="px-3 py-1.5 text-[12px] tracking-[0.14em]" style={{ color: "#8A6A33", border: `1px solid ${V3_GOLD}` }}>
                    ✓ {t("starPage.openedBadge")}
                  </span>
                </div>
              </CornerFrame>

              <div className="session-print-block flex items-center gap-4 px-1">
                <V2TriangleSvg width={140} sphere={sphereId} star={model.star} onPoint={() => undefined} />
                <div className="flex min-w-0 flex-col gap-1">
                  <span className="text-sm font-bold">{t("starPage.fragment")}</span>
                  <span className="text-xs leading-snug text-[#6B6461]">{copy.part}</span>
                </div>
              </div>

              {sphereId === "spirituality" ? (
                <>
                  <p className="px-1 text-[12px] tracking-[0.18em]" style={{ color: V3_RED, fontFamily: V3_FONT_DISPLAY }}>
                    {t("starPage.spiritGroupBirth")}
                  </p>
                  {arcs
                    .filter((ar) => ar.point === "apex")
                    .map((ar) => (
                      <ArcBlock key={ar.id} ar={ar} arcana={arcana} highlight />
                    ))}
                  <p className="px-1 pt-2 text-[12px] tracking-[0.18em]" style={{ color: V3_RED, fontFamily: V3_FONT_DISPLAY }}>
                    {t("starPage.spiritGroupLower")}
                  </p>
                  {arcs
                    .filter((ar) => ar.point !== "apex")
                    .map((ar) => (
                      <ArcBlock key={ar.id} ar={ar} arcana={arcana} />
                    ))}
                </>
              ) : (
                arcs.map((ar, i) => <ArcBlock key={ar.id} ar={ar} arcana={arcana} highlight={i === 0} />)
              )}
            </section>
          );
        })}

        {model.ancestral.length > 0 ? (
          <section className="session-print-sphere flex flex-col gap-5">
            <CornerFrame
              className="session-print-block flex flex-col gap-4 p-[clamp(24px,3vw,40px)]"
              style={{ background: "rgba(185,147,83,.14)", border: `1.5px solid ${V3_GOLD}` }}
              arm={50}
            >
              <span className="text-xs tracking-[0.2em]" style={{ color: V3_RED }}>
                {t("starPage.ancestralProgramsPart")}
              </span>
              <span
                className="text-[clamp(36px,4vw,56px)] uppercase leading-none tracking-[0.03em]"
                style={{ fontFamily: V3_FONT_DISPLAY }}
              >
                {t("starPage.ancestralPrograms")}
              </span>
              <span className="text-[17px] leading-[1.75] text-pretty" style={{ color: "#2E2A28" }}>
                {t("starPage.ancestralProgramsPurpose")}
              </span>
            </CornerFrame>
            {model.ancestral.map((ar) => (
              <ArcBlock key={ar.id} ar={ar} arcana={arcana} />
            ))}
          </section>
        ) : null}

        {model.fatal.length > 0 ? (
          <section className="session-print-sphere flex flex-col gap-5">
            <CornerFrame
              className="session-print-block flex flex-col gap-4 p-[clamp(24px,3vw,40px)]"
              style={{ background: "rgba(225,32,32,.06)", border: `1.5px solid ${V3_RED}` }}
              arm={50}
            >
              <span className="text-xs tracking-[0.2em]" style={{ color: V3_RED }}>
                {t("starPage.fatalErrorPart")}
              </span>
              <span
                className="text-[clamp(36px,4vw,56px)] uppercase leading-none tracking-[0.03em]"
                style={{ fontFamily: V3_FONT_DISPLAY }}
              >
                {t("starPage.fatalError")}
              </span>
              <span className="text-[17px] leading-[1.75] text-pretty" style={{ color: "#2E2A28" }}>
                {t("starPage.fatalErrorPurpose")}
              </span>
            </CornerFrame>
            {model.fatal.map((ar) => (
              <ArcBlock key={ar.id} ar={ar} arcana={arcana} highlight />
            ))}
          </section>
        ) : null}

        <section className="session-print-sphere flex flex-col gap-5">
          <CornerFrame
            className="session-print-block flex flex-col gap-4 p-[clamp(24px,3vw,40px)]"
            style={{ background: V3_MISSION.t, border: `1.5px solid ${V3_MISSION.a2}` }}
            arm={50}
          >
            <span className="text-xs tracking-[0.2em]" style={{ color: V3_MISSION.ink }}>
              {t("offer.center")}
            </span>
            <span
              className="text-[clamp(36px,4vw,56px)] uppercase leading-none tracking-[0.03em]"
              style={{ fontFamily: V3_FONT_DISPLAY, color: V3_MISSION.ink }}
            >
              {t("starPage.soulMission")}
            </span>
            <span className="text-[17px] leading-[1.75]" style={{ color: V3_MISSION.ink, opacity: 0.9 }}>
              {t("starPage.soulMissionPurpose")}
            </span>
          </CornerFrame>
          <ArcBlock ar={model.mission} arcana={arcana} highlight />
        </section>
      </div>

    </div>
  );
}
