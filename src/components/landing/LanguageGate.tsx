"use client";

import { writeLangChosenCookies } from "@/lib/i18n/lang-chosen";
import { CornerFrame } from "@/components/v3/CornerFrame";
import { V3_CARD, V3_FONT_DISPLAY, V3_GOLD, V3_INK, V3_MUTED, V3_RED } from "@/lib/v3";
import { useEffect } from "react";

const OPTIONS = [
  { id: "ru", label: "Русский", hint: "Выберите язык", dir: "ltr" as const, font: V3_FONT_DISPLAY },
  { id: "en", label: "English", hint: "Choose your language", dir: "ltr" as const, font: V3_FONT_DISPLAY },
  {
    id: "ar",
    label: "العربية",
    hint: "اختر اللغة",
    dir: "rtl" as const,
    font: "'IBM Plex Sans Arabic', 'Noto Sans', sans-serif"
  }
] as const;

export function LanguageGate() {
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  function pick(locale: string) {
    writeLangChosenCookies(locale);
    window.location.assign(`/${locale}`);
  }

  return (
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center px-5 py-[max(24px,env(safe-area-inset-top))]"
      style={{ background: "#F6F3F3" }}
      role="dialog"
      aria-modal="true"
      aria-label="Language"
    >
      <CornerFrame
        className="flex w-full max-w-[520px] flex-col gap-6 p-7 sm:p-10"
        style={{ background: V3_CARD }}
        arm={48}
      >
        <div className="flex flex-col gap-2 text-center">
          <span className="text-xs uppercase tracking-[0.2em]" style={{ color: V3_RED, fontFamily: V3_FONT_DISPLAY }}>
            Soul ID
          </span>
          <div className="flex flex-col gap-1">
            {OPTIONS.map((opt) => (
              <span
                key={opt.id}
                dir={opt.dir}
                className="text-[clamp(22px,4vw,30px)] leading-tight"
                style={{ color: V3_INK, fontFamily: opt.font }}
              >
                {opt.hint}
              </span>
            ))}
          </div>
        </div>
        <div className="flex flex-col gap-3">
          {OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              dir={opt.dir}
              onClick={() => pick(opt.id)}
              className="flex min-h-14 w-full items-center justify-center px-4 text-[22px] leading-none"
              style={{
                background: "rgba(255,255,255,.72)",
                color: V3_INK,
                border: `1px solid ${V3_GOLD}`,
                fontFamily: opt.font,
                cursor: "pointer"
              }}
            >
              {opt.label}
            </button>
          ))}
        </div>
        <p className="text-center text-[12px] leading-relaxed" style={{ color: V3_MUTED }}>
          Русский · English · العربية
        </p>
      </CornerFrame>
    </div>
  );
}
