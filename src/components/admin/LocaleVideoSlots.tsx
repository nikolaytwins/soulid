"use client";

import { useEffect, useState, useTransition, type DragEvent } from "react";
import { useTranslations } from "next-intl";
import { loadLocaleVideosAction } from "@/app/[locale]/admin/actions";
import { CoverVideo } from "@/components/media/CoverVideo";
import { V3_GOLD, V3_MUTED, V3_RED } from "@/lib/v3";

const LANGS = [
  { id: "ru" as const, labelKey: "uploadForRu" },
  { id: "en" as const, labelKey: "uploadForEn" },
  { id: "ar" as const, labelKey: "uploadForAr" }
];

const ACCEPT = "video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov,.m4v";
const MAX_BYTES = 64 * 1024 * 1024;

type Urls = { ru: string; en: string; ar: string };
type Lang = "ru" | "en" | "ar";
type Progress = { locale: Lang; percent: number; phase: "upload" | "save" | "remove"; name?: string };

function isVideoFile(file: File) {
  const name = file.name.toLowerCase();
  return file.type.startsWith("video/") || /\.(mp4|webm|mov|m4v)$/.test(name);
}

function postLocaleVideo(
  data: FormData,
  onProgress: (percent: number) => void,
  onUploaded: () => void
): Promise<{ ok: boolean; videoUrl: string; locale: Lang }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/admin/locale-video");
    xhr.responseType = "json";
    xhr.upload.onprogress = (event) => {
      if (!event.lengthComputable) return;
      onProgress(Math.min(99, Math.round((event.loaded / event.total) * 100)));
    };
    xhr.upload.onload = () => onUploaded();
    xhr.onload = () => {
      if (xhr.status === 413) {
        reject(new Error("too_large"));
        return;
      }
      const body = xhr.response as {
        ok?: boolean;
        videoUrl?: string;
        locale?: string;
        error?: string;
      } | null;
      const locale = body?.locale === "en" || body?.locale === "ar" || body?.locale === "ru" ? body.locale : null;
      if (xhr.status >= 200 && xhr.status < 300 && body?.ok && locale) {
        resolve({ ok: true, videoUrl: body.videoUrl ?? "", locale });
        return;
      }
      if (body?.error === "too_large" || body?.error === "bad_type") {
        reject(new Error(body.error));
        return;
      }
      if (xhr.status === 401) {
        reject(new Error("forbidden"));
        return;
      }
      reject(new Error("save_failed"));
    };
    xhr.onerror = () => reject(new Error("network"));
    xhr.onabort = () => reject(new Error("aborted"));
    xhr.send(data);
  });
}

function VideoProgress({ percent, label }: { percent: number; label: string }) {
  return (
    <div className="flex w-full flex-col items-center gap-1.5">
      <span className="text-[12px] font-semibold" style={{ color: V3_RED }}>
        {label}
      </span>
      <div className="relative h-1.5 w-full overflow-hidden" style={{ background: "rgba(185,147,83,.28)" }}>
        <div
          style={{
            width: `${Math.max(percent, 4)}%`,
            height: "100%",
            background: V3_RED,
            transition: "width 120ms linear"
          }}
        />
      </div>
    </div>
  );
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
  const [progress, setProgress] = useState<Progress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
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

  useEffect(() => {
    if (!initialUrls) return;
    setUrls(initialUrls);
  }, [initialUrls?.ru, initialUrls?.en, initialUrls?.ar]);

  async function upload(locale: Lang, file: File | null, remove = false) {
    if (progress) return;
    if (file && !isVideoFile(file)) {
      setError(t("videoBadType"));
      return;
    }
    if (file && file.size > MAX_BYTES) {
      setError(t("videoTooLarge"));
      return;
    }
    const data = new FormData();
    data.set("sphere", sphere);
    data.set("point", point);
    data.set("locale", locale);
    if (remove) data.set("removeVideo", "1");
    if (file) data.set("video", file);
    setError(null);
    setNotice(null);
    setProgress({
      locale,
      percent: file ? 1 : 100,
      phase: file ? "upload" : "remove",
      name: file?.name
    });
    try {
      const res = await postLocaleVideo(
        data,
        (percent) => {
          setProgress((prev) => (prev?.locale === locale && prev.phase === "upload" ? { ...prev, percent } : prev));
        },
        () => {
          setProgress((prev) =>
            prev?.locale === locale && prev.phase === "upload" ? { ...prev, percent: 100, phase: "save" } : prev
          );
        }
      );
      if (!res.ok || res.locale !== locale) {
        setError(t("videoSaveFailed"));
        return;
      }
      setUrls((prev) => {
        const next = { ...prev, [res.locale]: res.videoUrl };
        onChange?.(next);
        return next;
      });
      setNotice(remove ? t("videoRemoved") : t("videoUploaded"));
    } catch (err) {
      const code = err instanceof Error ? err.message : "";
      if (code === "too_large") setError(t("videoTooLarge"));
      else if (code === "bad_type") setError(t("videoBadType"));
      else if (code === "forbidden") setError(t("videoAuthFailed"));
      else setError(t("videoSaveFailed"));
    } finally {
      setProgress(null);
    }
  }

  function onDrop(locale: Lang, e: DragEvent) {
    e.preventDefault();
    e.stopPropagation();
    setOver(null);
    const file = e.dataTransfer.files?.[0];
    if (file) void upload(locale, file);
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
        const current = progress?.locale === lang.id ? progress : null;
        const busy = Boolean(progress);
        const label =
          current?.phase === "upload"
            ? t("videoUploading", { percent: current.percent, name: current.name ?? "" })
            : current?.phase === "save"
              ? t("videoSaving")
              : current?.phase === "remove"
                ? t("videoRemoving")
                : t("videoDropHint");
        return (
          <div key={lang.id} className="flex flex-col gap-1.5">
            <label
              htmlFor={`locale-video-${sphere}-${point}-${lang.id}`}
              onDragEnter={(e) => {
                e.preventDefault();
                if (!busy) setOver(lang.id);
              }}
              onDragOver={(e) => {
                e.preventDefault();
                if (!busy) setOver(lang.id);
              }}
              onDragLeave={() => setOver(null)}
              onDrop={(e) => onDrop(lang.id, e)}
              className="flex min-h-12 cursor-pointer flex-col items-center justify-center gap-0.5 px-3 py-2 text-center"
              style={{
                border: `1px dashed ${current ? V3_RED : dragging ? V3_RED : V3_GOLD}`,
                background: current || dragging ? "rgba(225,32,32,.06)" : "rgba(255,255,255,.72)",
                color: V3_MUTED,
                pointerEvents: busy ? "none" : undefined,
                opacity: busy && !current ? 0.55 : 1
              }}
            >
              <span className="text-[13px] font-semibold" style={{ color: "#1A1A1A" }}>
                {t(lang.labelKey)}
              </span>
              {current ? (
                <VideoProgress
                  percent={current.phase === "upload" ? current.percent : 100}
                  label={label}
                />
              ) : (
                <span className="text-[11px]">{t("videoDropHint")}</span>
              )}
              <input
                id={`locale-video-${sphere}-${point}-${lang.id}`}
                type="file"
                accept={ACCEPT}
                form=""
                className="sr-only"
                disabled={busy}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (file) void upload(lang.id, file);
                }}
              />
            </label>
            {url && !current ? (
              <div className="flex flex-col gap-1">
                <CoverVideo key={`${lang.id}-${url}`} src={url} maxHeight={compact ? "7rem" : "9rem"} />
                <div className="flex items-center justify-between gap-2 text-[11px]" style={{ color: V3_MUTED }}>
                  <span>
                    {t("videoUploaded")} · {lang.id.toUpperCase()}
                  </span>
                  <button
                    type="button"
                    onClick={() => void upload(lang.id, null, true)}
                    disabled={busy}
                    className="bg-transparent p-0 text-[11px] underline disabled:opacity-50"
                    style={{ color: V3_RED, cursor: busy ? "default" : "pointer", border: "none" }}
                  >
                    {t("videoRemove")}
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        );
      })}
      {notice && !error ? (
        <span className="text-[12px] font-semibold" style={{ color: "#4B6B43" }}>
          {notice}
        </span>
      ) : null}
      {error ? (
        <span className="text-[12px] font-semibold" style={{ color: V3_RED }}>
          {error}
        </span>
      ) : null}
    </div>
  );
}
