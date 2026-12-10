"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { saveHoverIntroAction } from "@/app/[locale]/admin/actions";
import { LocaleVideoSlots } from "@/components/admin/LocaleVideoSlots";
import { CoverVideo } from "@/components/media/CoverVideo";
import { V3_FONT_DISPLAY, V3_INK, V3_MUTED, V3_RED } from "@/lib/v3";

export function StarHoverPopup({
  idle,
  eyebrow,
  value,
  hint,
  introTitle,
  introParas,
  introVideoUrl,
  hasCustom,
  admin,
  locale,
  slot,
  pinned,
  startInEdit,
  onUnpin,
  onEditStart,
  onSaved
}: {
  idle: boolean;
  eyebrow: string;
  value: string;
  hint: string;
  introTitle: string;
  introParas: string[];
  introVideoUrl: string;
  hasCustom: boolean;
  admin: boolean;
  locale: string;
  slot: { sphere: string; point: string };
  pinned: boolean;
  startInEdit: boolean;
  onUnpin: () => void;
  onEditStart: () => void;
  onSaved: (next: { title: string; paragraphs: string[]; videoUrl: string }) => void;
}) {
  const t = useTranslations("points");
  const boxRef = useRef<HTMLDivElement>(null);
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(introTitle);
  const [text, setText] = useState(introParas.join("\n\n"));
  const [status, setStatus] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const titleShown = introTitle.trim();
  const heading = titleShown || eyebrow;
  const savedBody = introParas.join("\n\n").trim();
  const bodyShown = savedBody || (hasCustom ? "" : hint.trim());
  const editText = savedBody || hint.trim();
  const videoShown = introVideoUrl.trim();

  function startEdit() {
    if (!admin || idle) return;
    onEditStart();
    setTitle(heading);
    setText(editText);
    setEditing(true);
  }

  useEffect(() => {
    setTitle(heading);
    setText(editText);
    setStatus(null);
    if (idle) setEditing(false);
  }, [slot.sphere, slot.point, heading, editText, idle]);

  useEffect(() => {
    setEditing(Boolean(admin && startInEdit && !idle));
  }, [slot.sphere, slot.point, admin, startInEdit, idle]);

  useEffect(() => {
    if (!pinned && !editing) return;
    function onDoc(e: MouseEvent) {
      if (boxRef.current?.contains(e.target as Node)) return;
      if (editing) return;
      onUnpin();
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setEditing(false);
        onUnpin();
      }
    }
    document.addEventListener("mousedown", onDoc);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      window.removeEventListener("keydown", onKey);
    };
  }, [pinned, editing, onUnpin]);

  function save(data: FormData) {
    data.set("sphere", slot.sphere);
    data.set("point", slot.point);
    data.set("locale", locale);
    data.set("title", title);
    data.set("text", text);
    start(async () => {
      setStatus(null);
      const res = await saveHoverIntroAction(data);
      if (!res?.ok) {
        setStatus(t("hoverSaveFailed"));
        return;
      }
      onSaved({ title: res.title, paragraphs: res.paragraphs, videoUrl: res.videoUrl });
      setEditing(false);
      setStatus(t("hoverSaved"));
    });
  }

  return (
    <aside
      ref={boxRef}
      className="flex w-full min-w-0 flex-col"
    >
      <div
        className={`flex max-h-[min(42vh,380px)] flex-col gap-3 overflow-y-auto px-5 py-5 ${admin && !editing && !idle ? "cursor-text" : ""}`}
        style={{
          overscrollBehavior: "contain",
          background: "rgba(255,255,255,.72)",
          color: V3_INK,
          borderTop: `1px solid ${V3_RED}`
        }}
        onClick={(e) => {
          if (!admin || editing || idle) return;
          if ((e.target as HTMLElement).closest("video, input, button, a, label, form")) return;
          startEdit();
        }}
      >
        {admin ? (
          <span className="shrink-0 text-[11px] leading-snug" style={{ color: V3_MUTED }}>
            {t("hoverEditHint")}
          </span>
        ) : null}
        {idle ? (
          <span className="text-[16px] leading-snug" style={{ fontFamily: V3_FONT_DISPLAY, color: V3_MUTED }}>
            {t("hoverIdle")}
          </span>
        ) : editing && admin ? (
          <form
            className="flex flex-col gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              save(new FormData(e.currentTarget));
            }}
          >
            {value ? (
              <span className="text-[13px] uppercase tracking-[0.16em]" style={{ color: V3_RED, fontFamily: V3_FONT_DISPLAY }}>
                {value}
              </span>
            ) : null}
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t("hoverTitlePlaceholder")}
              className="w-full border border-[rgba(26,26,26,.15)] bg-white px-2 py-1.5 text-[16px] leading-tight"
              style={{ fontFamily: V3_FONT_DISPLAY, color: V3_INK }}
            />
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={t("hoverTextPlaceholder")}
              rows={10}
              className="min-h-[160px] w-full resize-y border border-[rgba(26,26,26,.15)] bg-white px-2 py-1.5 text-[13px] leading-snug"
              style={{ color: "#3A3532" }}
            />
            <LocaleVideoSlots
              sphere={slot.sphere}
              point={slot.point}
              compact
              onChange={(next) => {
                const current = locale === "en" || locale === "ar" ? next[locale] : next.ru;
                onSaved({ title: introTitle, paragraphs: introParas, videoUrl: current });
              }}
            />
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="submit"
                disabled={pending}
                className="min-h-9 px-3 text-xs font-semibold uppercase tracking-[0.08em] text-white disabled:opacity-60"
                style={{ background: V3_RED, border: "none", cursor: "pointer" }}
              >
                {pending ? "…" : t("hoverSave")}
              </button>
              <button
                type="button"
                onClick={() => {
                  setTitle(introTitle);
                  setText(introParas.join("\n\n"));
                  setEditing(false);
                }}
                className="min-h-9 bg-transparent px-2 text-xs"
                style={{ color: V3_MUTED }}
              >
                {t("close")}
              </button>
            </div>
            {status ? (
              <span className="text-xs" style={{ color: V3_MUTED }}>
                {status}
              </span>
            ) : null}
          </form>
        ) : (
          <>
            {value ? (
              <span className="text-[13px] uppercase tracking-[0.16em]" style={{ color: V3_RED, fontFamily: V3_FONT_DISPLAY }}>
                {value}
              </span>
            ) : null}
            {heading ? (
              <span className="text-[clamp(26px,2.4vw,34px)] leading-[1.1]" style={{ fontFamily: V3_FONT_DISPLAY }}>
                {heading}
              </span>
            ) : admin ? (
              <span className="text-[20px] leading-tight" style={{ fontFamily: V3_FONT_DISPLAY, color: V3_MUTED }}>
                {t("hoverTitlePlaceholder")}
              </span>
            ) : null}
            {bodyShown ? (
              <span className="whitespace-pre-line text-[14px] leading-snug" style={{ color: "#3A3532" }}>
                {bodyShown}
              </span>
            ) : admin ? (
              <span className="whitespace-pre-line text-[13px] leading-snug" style={{ color: V3_MUTED }}>
                {t("hoverTextPlaceholder")}
              </span>
            ) : null}
            {videoShown ? (
              <CoverVideo
                key={`hover-${slot.sphere}-${slot.point}-${videoShown}`}
                src={videoShown}
                maxHeight="min(42vh, 280px)"
                onClick={(e) => e.stopPropagation()}
              />
            ) : null}
            {status ? (
              <span className="text-xs" style={{ color: V3_MUTED }}>
                {status}
              </span>
            ) : null}
          </>
        )}
      </div>
    </aside>
  );
}
