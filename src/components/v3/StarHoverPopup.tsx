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
  hint,
  introTitle,
  introParas,
  hasCustom,
  admin,
  locale,
  slot,
  pinned,
  startInEdit,
  onPopupEnter,
  onPopupLeave,
  onUnpin,
  onEditStart,
  onSaved
}: {
  starBox: HTMLElement | null;
  at: Pt;
  eyebrow: string;
  value: string;
  hint: string;
  introTitle: string;
  introParas: string[];
  hasCustom: boolean;
  admin: boolean;
  locale: string;
  slot: { sphere: string; point: string };
  pinned: boolean;
  startInEdit: boolean;
  onPopupEnter: () => void;
  onPopupLeave: () => void;
  onUnpin: () => void;
  onEditStart: () => void;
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
    const spaceAbove = Math.max(0, y - pad);
    const spaceBelow = Math.max(0, window.innerHeight - y - pad);
    const below = spaceBelow > spaceAbove;
    const room = (below ? spaceBelow : spaceAbove) - 8;
    const maxH = Math.max(140, Math.min(window.innerHeight * 0.5, 360, room));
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
  const heading = titleShown || eyebrow;
  const savedBody = introParas.join("\n\n").trim();
  const bodyShown = savedBody || (hasCustom ? "" : hint.trim());
  const editText = savedBody || hint.trim();

  function startEdit() {
    if (!admin) return;
    onEditStart();
    setTitle(heading);
    setText(editText);
    setEditing(true);
  }

  useEffect(() => {
    setTitle(heading);
    setText(editText);
    setStatus(null);
  }, [slot.sphere, slot.point, heading, editText]);

  useEffect(() => {
    setEditing(Boolean(admin && startInEdit));
  }, [slot.sphere, slot.point, admin, startInEdit]);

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

  useEffect(() => {
    function onScroll(e: Event) {
      const node = e.target;
      if (node instanceof Node && boxRef.current?.contains(node)) return;
      if (editing) return;
      onUnpin();
    }
    window.addEventListener("scroll", onScroll, true);
    return () => window.removeEventListener("scroll", onScroll, true);
  }, [editing, onUnpin]);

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

  const width = editing || heading || bodyShown ? "min(380px, calc(100vw - 24px))" : "min(260px, calc(100vw - 24px))";
  const bridge = 22;

  return createPortal(
    <div
      ref={boxRef}
      className="z-[80]"
      style={{
        position: "fixed",
        left: pos.left,
        top: pos.top,
        width,
        maxHeight: pos.maxH + bridge,
        overflow: "hidden",
        display: "flex",
        flexDirection: "column",
        transform: pos.below ? "translate(-50%, 0)" : "translate(-50%, -100%)",
        pointerEvents: "auto",
        paddingTop: pos.below ? bridge : 0,
        paddingBottom: pos.below ? 0 : bridge
      }}
      onMouseEnter={onPopupEnter}
      onMouseLeave={onPopupLeave}
    >
    <div
      className={`flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto px-4 py-3 shadow-[0_12px_30px_rgba(90,60,30,.15)] ${admin && !editing ? "cursor-text" : ""}`}
      style={{
        maxHeight: pos.maxH,
        overscrollBehavior: "contain",
        background: "rgba(255,255,255,.98)",
        color: V3_INK,
        borderTop: `1px solid ${V3_RED}`
      }}
      onClick={admin && !editing ? startEdit : undefined}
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
      ) : (
        <>
          {heading ? (
            <span className="text-[20px] leading-tight" style={{ fontFamily: V3_FONT_DISPLAY }}>
              {heading}
            </span>
          ) : admin ? (
            <span className="text-[15px] leading-tight" style={{ fontFamily: V3_FONT_DISPLAY, color: V3_MUTED }}>
              {t("hoverTitlePlaceholder")}
            </span>
          ) : null}
          {value && value.trim().toUpperCase() !== heading.trim().toUpperCase() ? (
            <span className="text-[16px] leading-tight" style={{ fontFamily: V3_FONT_DISPLAY }}>
              {value}
            </span>
          ) : null}
          {bodyShown ? (
            <span className="whitespace-pre-line text-[13px] leading-snug" style={{ color: "#3A3532" }}>
              {bodyShown}
            </span>
          ) : admin ? (
            <span className="whitespace-pre-line text-[13px] leading-snug" style={{ color: V3_MUTED }}>
              {t("hoverTextPlaceholder")}
            </span>
          ) : null}
          {status ? (
            <span className="text-xs" style={{ color: V3_MUTED }}>
              {status}
            </span>
          ) : null}
        </>
      )}
    </div>
    </div>,
    document.body
  );
}
