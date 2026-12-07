"use client";

import { useEffect, useLayoutEffect, useRef, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { useTranslations } from "next-intl";
import { saveHoverIntroAction } from "@/app/[locale]/admin/actions";
import { V3_FONT_DISPLAY, V3_INK, V3_MUTED, V3_RED } from "@/lib/v3";
import type { Pt } from "@/components/star/geometry";

export const STAR_VIEWBOX = { x: -172, y: -170, w: 344, h: 328 };

export function StarHoverPopup({
  starBox,
  at,
  eyebrow,
  value,
  introTitle,
  introParas,
  admin,
  locale,
  slot,
  pinned,
  onPopupEnter,
  onPopupLeave,
  onUnpin,
  onSaved
}: {
  starBox: HTMLElement | null;
  at: Pt;
  eyebrow: string;
  value: string;
  introTitle: string;
  introParas: string[];
  admin: boolean;
  locale: string;
  slot: { sphere: string; point: string };
  pinned: boolean;
  onPopupEnter: () => void;
  onPopupLeave: () => void;
  onUnpin: () => void;
  onSaved: (next: { title: string; paragraphs: string[] }) => void;
}) {
  const t = useTranslations("points");
  const boxRef = useRef<HTMLDivElement>(null);

  function place() {
    if (typeof window === "undefined" || !starBox) return null;
    const rect = starBox.getBoundingClientRect();
    const x = rect.left + ((at[0] - STAR_VIEWBOX.x) / STAR_VIEWBOX.w) * rect.width;
    const y = rect.top + ((at[1] - STAR_VIEWBOX.y) / STAR_VIEWBOX.h) * rect.height;
    const pad = 12;
    const below = y < 220;
    const maxH = Math.max(160, Math.min(window.innerHeight * 0.7, below ? window.innerHeight - y - 28 : y - pad));
    const half = Math.min(190, (window.innerWidth - 24) / 2);
    const left = Math.min(window.innerWidth - pad - half, Math.max(pad + half, x));
    return { left, top: y, maxH, below };
  }

  const [pos, setPos] = useState(place);
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(introTitle);
  const [text, setText] = useState(introParas.join("\n\n"));
  const [status, setStatus] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const titleShown = introTitle.trim();
  const bodyShown = introParas.join("\n\n").trim();
  const rich = Boolean(titleShown || bodyShown || admin);
  const paraKey = introParas.join("\n\n");

  function startEdit() {
    setTitle(titleShown || eyebrow);
    setText(paraKey);
    setEditing(true);
  }

  useEffect(() => {
    setTitle(introTitle);
    setText(paraKey);
    setEditing(false);
    setStatus(null);
  }, [slot.sphere, slot.point, introTitle, paraKey]);

  useLayoutEffect(() => {
    setPos(place());
  }, [starBox, at[0], at[1], introParas.length, introTitle, editing]);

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

  if (!pos || typeof document === "undefined") return null;

  function save() {
    const data = new FormData();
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
      onSaved({ title: res.title, paragraphs: res.paragraphs });
      setEditing(false);
      setStatus(t("hoverSaved"));
    });
  }

  const width = rich ? "min(380px, calc(100vw - 24px))" : "min(240px, calc(100vw - 24px))";

  return createPortal(
    <div
      ref={boxRef}
      className="z-[80] flex flex-col gap-1 px-4 py-3 shadow-[0_12px_30px_rgba(90,60,30,.15)]"
      style={{
        position: "fixed",
        left: pos.left,
        top: pos.top,
        width,
        maxHeight: pos.maxH,
        overflowY: "auto",
        overscrollBehavior: "contain",
        background: "rgba(255,255,255,.98)",
        color: V3_INK,
        borderTop: `1px solid ${V3_RED}`,
        transform: pos.below ? "translate(-50%, 16px)" : "translate(-50%, calc(-100% - 16px))",
        pointerEvents: pinned || editing ? "auto" : "none"
      }}
      onMouseEnter={onPopupEnter}
      onMouseLeave={onPopupLeave}
    >
      {admin ? (
        <span className="shrink-0 text-[11px] leading-snug" style={{ color: V3_MUTED }}>
          {t("hoverEditHint")}
        </span>
      ) : null}
      {editing && admin ? (
        <>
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
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={pending}
              onClick={save}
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
        </>
      ) : rich ? (
        <>
          {titleShown ? (
            <span
              className={`text-[20px] leading-tight ${admin ? "cursor-text rounded-sm hover:bg-[rgba(185,147,83,.12)]" : ""}`}
              style={{ fontFamily: V3_FONT_DISPLAY }}
              onClick={admin ? startEdit : undefined}
            >
              {titleShown}
            </span>
          ) : admin && eyebrow ? (
            <span
              className="cursor-text text-[20px] leading-tight hover:bg-[rgba(185,147,83,.12)]"
              style={{ fontFamily: V3_FONT_DISPLAY }}
              onClick={startEdit}
            >
              {eyebrow}
            </span>
          ) : admin ? (
            <span
              className="cursor-text text-[15px] leading-tight hover:bg-[rgba(185,147,83,.12)]"
              style={{ fontFamily: V3_FONT_DISPLAY, color: V3_MUTED }}
              onClick={startEdit}
            >
              {t("hoverTitlePlaceholder")}
            </span>
          ) : null}
          {bodyShown ? (
            <span
              className={`whitespace-pre-line text-[13px] leading-snug ${admin ? "cursor-text rounded-sm hover:bg-[rgba(185,147,83,.12)]" : ""}`}
              style={{ color: "#3A3532" }}
              onClick={admin ? startEdit : undefined}
            >
              {bodyShown}
            </span>
          ) : admin ? (
            <span
              className="cursor-text whitespace-pre-line text-[13px] leading-snug hover:bg-[rgba(185,147,83,.12)]"
              style={{ color: V3_MUTED }}
              onClick={startEdit}
            >
              {t("hoverTextPlaceholder")}
            </span>
          ) : null}
          {!titleShown && !bodyShown && !admin ? (
            <span className="text-[20px]" style={{ fontFamily: V3_FONT_DISPLAY }}>
              {value}
            </span>
          ) : null}
          {status ? (
            <span className="text-xs" style={{ color: V3_MUTED }}>
              {status}
            </span>
          ) : null}
        </>
      ) : (
        <span className="text-[20px]" style={{ fontFamily: V3_FONT_DISPLAY }}>
          {value}
        </span>
      )}
    </div>,
    document.body
  );
}
