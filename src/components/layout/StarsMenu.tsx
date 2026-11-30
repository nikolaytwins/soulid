"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Link, usePathname, useRouter } from "@/i18n/routing";
import { LtrText } from "@/components/ui/LtrText";
import { NewStarDialog } from "./NewStarDialog";
import { deleteStarAction } from "@/app/[locale]/account/actions";
import type { NavStar } from "@/lib/domain/nav-stars";
import { V3_FAINT, V3_INK, V3_GOLD } from "@/lib/v3";

export function StarsMenu({ stars }: { stars: NavStar[] }) {
  const t = useTranslations("nav");
  const ta = useTranslations("account");
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [create, setCreate] = useState(false);
  const [pending, start] = useTransition();
  const [items, setItems] = useState(stars);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setItems(stars);
  }, [stars]);

  useEffect(() => {
    function onDoc(e: PointerEvent) {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", onDoc);
    return () => document.removeEventListener("pointerdown", onDoc);
  }, []);

  function removeStar(star: NavStar) {
    if (!window.confirm(ta("confirmDeleteStar", { name: star.label }))) return;
    const data = new FormData();
    data.set("id", star.id);
    start(async () => {
      const res = await deleteStarAction(data);
      if (!res.ok) return;
      setItems((prev) => prev.filter((s) => s.id !== star.id));
      const onDeleted = pathname.includes(`/star/${star.id}`);
      setOpen(false);
      if (onDeleted) {
        router.replace("/account");
        router.refresh();
        return;
      }
      router.refresh();
    });
  }

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((v) => !v)}
        className="flex h-10 shrink-0 items-center gap-1 whitespace-nowrap border border-[rgba(26,26,26,0.15)] bg-[rgba(255,255,255,.55)] px-2.5 text-xs font-semibold sm:h-11 sm:gap-1.5 sm:px-4 sm:text-sm"
        style={{ color: V3_INK }}
      >
        <span className="hidden min-[640px]:inline">{t("myStars")}</span>
        <span className="min-[640px]:hidden" aria-hidden>
          ★
        </span>
        <span className="sr-only min-[640px]:hidden">{t("myStars")}</span>
        <svg width="10" height="6" viewBox="0 0 10 6" aria-hidden className={open ? "rotate-180" : undefined}>
          <path d="M1 1l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      </button>
      {open ? (
        <div
          role="menu"
          className="absolute end-0 z-30 mt-2 w-[min(280px,calc(100vw-16px))] bg-white p-2 shadow-[0_20px_50px_rgba(26,26,26,.12)]"
        >
          {items.length ? (
            <div className="mb-1.5 max-h-[280px] overflow-y-auto">
              {items.map((s) => {
                const href = `/star/${s.id}`;
                const on = pathname === href || pathname.endsWith(`/star/${s.id}`);
                return (
                  <div
                    key={s.id}
                    className="flex items-stretch gap-0.5"
                    style={{ background: on ? V3_INK : "transparent" }}
                  >
                    <Link
                      href={href}
                      role="menuitem"
                      onClick={() => setOpen(false)}
                      className="flex min-w-0 flex-1 items-center justify-between gap-2 px-3 py-2.5 text-sm no-underline"
                      style={{
                        color: on ? "#FFFFFF" : V3_INK,
                        fontWeight: on ? 600 : 400
                      }}
                    >
                      <span className="truncate">{s.label}</span>
                      {s.label !== s.date ? (
                        <LtrText className={`shrink-0 text-[11px] ${on ? "text-white/70" : "text-[#6B6461]"}`}>
                          {s.date}
                        </LtrText>
                      ) : null}
                    </Link>
                    <button
                      type="button"
                      aria-label={ta("deleteStar")}
                      title={ta("deleteStar")}
                      disabled={pending}
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        removeStar(s);
                      }}
                      className="flex w-10 shrink-0 items-center justify-center text-lg leading-none"
                      style={{
                        color: on ? "rgba(255,255,255,.72)" : "#A4472F",
                        background: "transparent",
                        border: "none",
                        cursor: pending ? "wait" : "pointer"
                      }}
                    >
                      ×
                    </button>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="px-3 py-2.5 text-sm" style={{ color: V3_FAINT }}>
              {t("noStars")}
            </p>
          )}
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              setCreate(true);
            }}
            className="flex w-full items-center px-3 py-2.5 text-left text-sm font-semibold"
            style={{ color: V3_GOLD }}
          >
            + {t("newStar")}
          </button>
          <Link
            href="/account"
            role="menuitem"
            onClick={() => setOpen(false)}
            className="flex w-full items-center px-3 py-2.5 text-sm no-underline"
            style={{ color: V3_FAINT }}
          >
            {t("allStars")}
          </Link>
        </div>
      ) : null}
      <NewStarDialog open={create} onClose={() => setCreate(false)} />
    </div>
  );
}
