"use client";

import { useRouter } from "@/i18n/routing";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";
import { V3_BTN_RED, V3_INK } from "@/lib/v3";
import { parseProfileFormat, type ProfileFormat } from "@/lib/engine";

function daysInMonth(year: number, month: number) {
  return new Date(year, month, 0).getDate();
}

export function DobForm({
  defaultDate,
  compact
}: {
  defaultDate?: { day: number; month: number; year: number };
  compact?: boolean;
}) {
  const t = useTranslations("landing");
  const months = useTranslations();
  const router = useRouter();
  const now = new Date();
  const [day, setDay] = useState(defaultDate?.day ?? 5);
  const [month, setMonth] = useState(defaultDate?.month ?? 3);
  const [year, setYear] = useState(defaultDate?.year ?? 1992);
  const [format, setFormat] = useState<ProfileFormat>("star");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const maxDay = useMemo(() => daysInMonth(year, month), [year, month]);

  useEffect(() => {
    if (day > maxDay) setDay(maxDay);
  }, [day, maxDay]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setError("");
    const res = await fetch("/api/calculate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ day, month, year, format })
    });
    const raw = await res.text();
    let json: { id?: string; error?: string } = {};
    try {
      json = raw ? (JSON.parse(raw) as { id?: string; error?: string }) : {};
    } catch {
      json = {};
    }
    setPending(false);
    if (!res.ok || !json.id) {
      setError(json.error || t("invalid"));
      return;
    }
    router.push(`/star/${json.id}`);
  }

  const selectCls =
    "v3-field min-h-12 px-3 py-3 font-semibold";

  return (
    <form onSubmit={onSubmit} className={compact ? "flex flex-col gap-3" : "flex w-full flex-col gap-4"}>
      <div className="flex flex-col gap-2">
        <span className="text-xs text-[#6B6461]">{t("format")}</span>
        <div className="grid grid-cols-2 gap-2">
          {(["star", "childMatrix"] as const).map((id) => {
            const on = format === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setFormat(parseProfileFormat(id))}
                className="min-h-11 rounded-none px-3 py-2 text-sm font-semibold"
                style={{
                  background: on ? V3_INK : "transparent",
                  color: on ? "#FFFFFF" : "#4A4441",
                  border: on ? "none" : "1px solid rgba(43,26,51,.16)"
                }}
              >
                {id === "star" ? t("formatStar") : t("formatChild")}
              </button>
            );
          })}
        </div>
      </div>
      <div className="grid grid-cols-3 gap-2">
        <label className="flex flex-col gap-1 text-xs text-[#6B6461]">
          {t("day")}
          <select className={selectCls} value={day} onChange={(e) => setDay(Number(e.target.value))}>
            {Array.from({ length: maxDay }, (_, i) => i + 1).map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs text-[#6B6461]">
          {t("month")}
          <select className={selectCls} value={month} onChange={(e) => setMonth(Number(e.target.value))}>
            {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
              <option key={m} value={m}>
                {months(`months.${m - 1}`)}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs text-[#6B6461]">
          {t("year")}
          <select className={selectCls} value={year} onChange={(e) => setYear(Number(e.target.value))}>
            {Array.from({ length: 120 }, (_, i) => now.getFullYear() - i).map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </label>
      </div>
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      <button
        type="submit"
        disabled={pending}
        className={`${V3_BTN_RED} min-h-12 px-4 py-4 text-[15px] font-semibold uppercase tracking-[0.1em]`}
      >
        {pending ? "…" : format === "childMatrix" ? t("ctaChild") : t("cta")}
      </button>
    </form>
  );
}
