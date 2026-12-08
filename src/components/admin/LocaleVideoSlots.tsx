"use client";

import { useEffect, useState, useTransition, type DragEvent } from "react";
import { useTranslations } from "next-intl";
import { loadLocaleVideosAction, saveLocaleVideoAction } from "@/app/[locale]/admin/actions";
import { V3_GOLD, V3_MUTED, V3_RED } from "@/lib/v3";

const LANGS = [
  { id: "ru" as const, labelKey: "uploadForRu" },
  { id: "en" as const, labelKey: "uploadForEn" },
  { id: "ar" as const, labelKey: "uploadForAr" }
];

const ACCEPT = "video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov,.m4v";

type Urls = { ru: string; en: string; ar: string };

function isVideoFile(file: File) {
  const name = file.name.toLowerCase();
  return file.type.startsWith("video/") || /\.(mp4|webm|mov|m4v)$/.test(name);
}

export function LocaleVideoSlots({
  sphere,
  point,
  initialUrls,
  onChange,
  compact
}: {
  sphere: string;
  point: string;
  initialUrls?: Urls;
  onChange?: (urls: Urls) => void;
  compact?: boolean;
}) {
  const t = useTranslations("admin");
  const [urls, setUrls] = useState<Urls>(initialUrls ?? { ru: "", en: "", ar: "" });
  const [over, setOver] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [, start] = useTransition();

  useEffect(() => {
    if (initialUrls) {
      setUrls(initialUrls);
      return;
    }
    const data = new FormData();
    data.set("sphere", sphere);
    data.set("point", point);
    start(async () => {
      const next = await loadLocaleVideosAction(data);
      setUrls(next);
      onChange?.(next);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- load once per slot
  }, [sphere, point]);

  function upload(locale: "ru" | "en" | "ar", file: File | null, remove = false) {
    if (file && !isVideoFile(file)) {
      setError(t("videoBadType"));
      return;
    }
    const data = new FormData();
    data.set("sphere", sphere);
    data.set("point", point);
    data.set("locale", locale);
    if (remove) data.set("removeVideo", "1");
    if (file) data.set("video", file);
    setError(null);
    setBusy(locale);
    start(async () => {
      const res = await saveLocaleVideoAction(data);
      setBusy(null);
      if (!res?.ok) {
        setError(t("videoSaveFailed"));
        return;
      }
      setUrls((prev) => {
        const next = { ...prev, [locale]: res.videoUrl };
        onChange?.(next);
        return next;
      });
    });
  }

  function onDrop(locale: "ru" | "en" | "ar", e: DragEvent) {
    e.preventDefault();
    e.stopPropagation();
    setOver(null);
    const file = e.dataTransfer.files?.[0];
    if (file) upload(locale, file);
  }

  return (
    <div
      className="flex w-full flex-col gap-2"
      onClick={(e) => e.stopPropagation()}
      onDragOver={(e) => e.preventDefault()}
    >
      {LANGS.map((lang) => {
        const url = urls[lang.id];
        const dragging = over === lang.id;
        return (
          <div key={lang.id} className="flex flex-col gap-1.5">
            <label
              onDragEnter={(e) => {
                e.preventDefault();
                setOver(lang.id);
              }}
              onDragOver={(e) => {
                e.preventDefault();
                setOver(lang.id);
              }}
              onDragLeave={() => setOver(null)}
              onDrop={(e) => onDrop(lang.id, e)}
              className="flex min-h-12 cursor-pointer flex-col items-center justify-center gap-0.5 px-3 py-2 text-center"
              style={{
                border: `1px dashed ${dragging ? V3_RED : V3_GOLD}`,
                background: dragging ? "rgba(225,32,32,.06)" : "rgba(255,255,255,.72)",
                color: V3_MUTED
              }}
            >
              <span className="text-[13px] font-semibold" style={{ color: "#1A1A1A" }}>
                {t(lang.labelKey)}
              </span>
              <span className="text-[11px]">{t("videoDropHint")}</span>
              <input
                type="file"
                accept={ACCEPT}
                form=""
                className="sr-only"
                disabled={busy === lang.id}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (file) upload(lang.id, file);
                }}
              />
            </label>
            {busy === lang.id ? (
              <span className="text-[11px]" style={{ color: V3_MUTED }}>
                …
              </span>
            ) : url ? (
              <div className="flex flex-col gap-1">
                <video
                  src={url}
                  controls
                  playsInline
                  preload="metadata"
                  className={`w-full bg-black ${compact ? "max-h-28" : "max-h-36"}`}
                />
                <div className="flex items-center justify-between gap-2 text-[11px]" style={{ color: V3_MUTED }}>
                  <span>{t("videoUploaded")}</span>
                  <button
                    type="button"
                    onClick={() => upload(lang.id, null, true)}
                    className="bg-transparent p-0 text-[11px] underline"
                    style={{ color: V3_RED, cursor: "pointer", border: "none" }}
                  >
                    {t("videoRemove")}
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        );
      })}
      {error ? (
        <span className="text-[11px]" style={{ color: V3_RED }}>
          {error}
        </span>
      ) : null}
    </div>
  );
}
