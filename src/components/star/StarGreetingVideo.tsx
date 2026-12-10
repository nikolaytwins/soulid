"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { LocaleVideoSlots } from "@/components/admin/LocaleVideoSlots";
import { CoverVideo } from "@/components/media/CoverVideo";
import { GREETING_VIDEO_POINT, GREETING_VIDEO_SPHERE } from "@/lib/engine";
import { V3_FONT_DISPLAY, V3_INK, V3_MUTED } from "@/lib/v3";

type Urls = { ru: string; en: string; ar: string };

function urlForLocale(urls: Urls, locale: string) {
  if (locale === "en") return urls.en;
  if (locale === "ar") return urls.ar;
  return urls.ru;
}

function localeLabel(locale: string) {
  if (locale === "en") return "EN";
  if (locale === "ar") return "AR";
  return "RU";
}

export function StarGreetingVideo({
  locale,
  urls,
  admin,
  fallbackSrc
}: {
  locale: string;
  urls: Urls;
  admin: boolean;
  fallbackSrc?: string;
}) {
  const t = useTranslations();
  const [all, setAll] = useState<Urls>(urls);

  useEffect(() => {
    setAll(urls);
  }, [urls.ru, urls.en, urls.ar]);

  const url = urlForLocale(all, locale);
  const showFallback = Boolean(fallbackSrc) && !url;
  if (!admin && !url && !fallbackSrc) return null;

  return (
    <div className="flex w-full flex-col items-center gap-3">
      {url || admin ? (
        <span
          className="text-center text-[clamp(18px,2vw,22px)] leading-tight"
          style={{ fontFamily: V3_FONT_DISPLAY, color: V3_INK }}
        >
          {t("starPage.greetingTitle")}
        </span>
      ) : null}
      {url ? (
        <div className="flex w-full flex-col items-center gap-1.5">
          {admin ? (
            <span className="text-[11px] uppercase tracking-[0.14em]" style={{ color: V3_MUTED }}>
              {localeLabel(locale)}
            </span>
          ) : null}
          <CoverVideo key={`greeting-${locale}-${url}`} src={url} maxHeight="min(52vh, 380px)" />
        </div>
      ) : null}
      {showFallback ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={fallbackSrc} alt="" className="mx-auto block w-full max-w-[280px]" />
      ) : null}
      {admin ? (
        <div className="flex w-full flex-col items-center gap-2">
          <p className="max-w-sm text-center text-[12px] leading-snug" style={{ color: V3_MUTED }}>
            {t("starPage.greetingVideoHint")}
          </p>
          <LocaleVideoSlots
            sphere={GREETING_VIDEO_SPHERE}
            point={GREETING_VIDEO_POINT}
            initialUrls={all}
            compact
            onChange={setAll}
          />
        </div>
      ) : null}
    </div>
  );
}
