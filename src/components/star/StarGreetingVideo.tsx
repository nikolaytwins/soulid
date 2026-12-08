"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { saveGreetingVideoAction } from "@/app/[locale]/admin/actions";
import { HoverVideoField } from "@/components/admin/HoverVideoField";
import { V3_FONT_DISPLAY, V3_INK, V3_MUTED, V3_RED } from "@/lib/v3";

export function StarGreetingVideo({
  locale,
  videoUrl,
  admin
}: {
  locale: string;
  videoUrl: string;
  admin: boolean;
}) {
  const t = useTranslations();
  const [url, setUrl] = useState(videoUrl);
  const [status, setStatus] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const localeLabel = locale === "en" ? "English" : locale === "ar" ? "العربية" : "русский";

  if (!admin && !url) return null;

  function save(data: FormData) {
    data.set("locale", locale);
    start(async () => {
      setStatus(null);
      const res = await saveGreetingVideoAction(data);
      if (!res?.ok) {
        setStatus(t("starPage.greetingSaveFailed"));
        return;
      }
      setUrl(res.videoUrl);
      setStatus(t("starPage.greetingSaved"));
    });
  }

  return (
    <div className="flex w-full flex-col gap-3">
      <span className="text-[clamp(18px,2vw,22px)] leading-tight" style={{ fontFamily: V3_FONT_DISPLAY, color: V3_INK }}>
        {t("starPage.greetingTitle")}
      </span>
      {!admin && url ? (
        <video
          src={url}
          controls
          playsInline
          preload="metadata"
          className="w-full bg-black"
          style={{ maxHeight: "min(56vh, 420px)" }}
        />
      ) : null}
      {admin ? (
        <form
          className="flex flex-col gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            save(new FormData(e.currentTarget));
          }}
        >
          <HoverVideoField
            currentUrl={url}
            videoClassName="w-full bg-black max-h-[min(56vh,420px)]"
            labels={{
              video: t("starPage.greetingVideo"),
              choose: t("points.hoverVideoChoose"),
              replace: t("points.hoverVideoReplace"),
              remove: t("points.hoverVideoRemove"),
              hint: t("starPage.greetingVideoHint", { locale: localeLabel })
            }}
          />
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="submit"
              disabled={pending}
              className="min-h-9 px-3 text-xs font-semibold uppercase tracking-[0.08em] text-white disabled:opacity-60"
              style={{ background: V3_RED, border: "none", cursor: "pointer" }}
            >
              {pending ? "…" : t("points.hoverSave")}
            </button>
            {status ? (
              <span className="text-xs" style={{ color: V3_MUTED }}>
                {status}
              </span>
            ) : null}
          </div>
        </form>
      ) : null}
    </div>
  );
}
