import { useTranslations } from "next-intl";
import { CornerFrame } from "./CornerFrame";
import type { ArcReading } from "@/lib/domain/star-page";
import { V3_CARD, V3_FONT_DISPLAY, V3_GOLD, V3_RED } from "@/lib/v3";

export function DecodeArcCard({
  ar,
  highlight,
  arcana,
  t
}: {
  ar: ArcReading;
  highlight?: boolean;
  arcana: string;
  t: ReturnType<typeof useTranslations>;
}) {
  return (
    <CornerFrame
      id={ar.id}
      className="relative flex flex-col gap-5 overflow-visible p-[clamp(22px,3vw,36px)]"
      style={{ background: V3_CARD, scrollMarginTop: 90 }}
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
