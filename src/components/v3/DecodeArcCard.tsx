import { useTranslations } from "next-intl";
import { CornerFrame } from "./CornerFrame";
import { readingText } from "@/lib/domain/content";
import type { ArcReading } from "@/lib/domain/star-page";
import { V3_CARD, V3_FONT_DISPLAY, V3_GOLD, V3_RED } from "@/lib/v3";

export function DecodeArcCard({
  ar,
  highlight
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
          {ar.content?.title.trim() ? (
            <span
              className="text-[clamp(28px,2.8vw,38px)] uppercase leading-none tracking-[0.03em]"
              style={{ fontFamily: V3_FONT_DISPLAY }}
            >
              {ar.content.title.trim()}
            </span>
          ) : null}
        </div>
      </div>
      {readingText(ar.content) ? (
        <div className="relative max-w-[720px] whitespace-pre-line text-[17px] leading-[1.8] text-pretty" style={{ color: "#2E2A28" }}>
          {readingText(ar.content)}
        </div>
      ) : null}
    </CornerFrame>
  );
}
