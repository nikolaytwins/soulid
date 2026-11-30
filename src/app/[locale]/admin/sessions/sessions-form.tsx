"use client";

import { useState } from "react";
import { useRouter } from "@/i18n/routing";
import { useTranslations } from "next-intl";
import { au } from "@/lib/admin-ui";

function fmtDate(v: string) {
  const d = v.replace(/\D/g, "").slice(0, 8);
  return [d.slice(0, 2), d.slice(2, 4), d.slice(4)].filter(Boolean).join(".");
}

export function SessionsForm({ locale }: { locale: string }) {
  const t = useTranslations("admin");
  const router = useRouter();
  const [name, setName] = useState("");
  const [date, setDate] = useState("");
  const [lang, setLang] = useState(locale === "en" || locale === "ar" ? locale : "ru");
  const [error, setError] = useState("");

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const dob = fmtDate(date);
    if (!/^\d{2}\.\d{2}\.\d{4}$/.test(dob)) {
      setError(t("sessionsErrDate"));
      return;
    }
    const q = new URLSearchParams({
      dob,
      lang,
      ...(name.trim() ? { name: name.trim() } : {})
    });
    router.push(`/admin/sessions/view?${q.toString()}`);
  }

  return (
    <form onSubmit={onSubmit} className={`${au.panel} flex max-w-xl flex-col gap-4`}>
      <label className="flex flex-col gap-1 text-sm font-semibold text-[#4A4441]">
        {t("sessionsName")}
        <input
          className={au.field}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={t("sessionsNamePlaceholder")}
          maxLength={80}
        />
      </label>
      <label className="flex flex-col gap-1 text-sm font-semibold text-[#4A4441]">
        {t("sessionsDob")}
        <input
          className={au.field}
          value={date}
          onChange={(e) => setDate(fmtDate(e.target.value))}
          placeholder="ДД.ММ.ГГГГ"
          inputMode="numeric"
          required
        />
      </label>
      <label className="flex flex-col gap-1 text-sm font-semibold text-[#4A4441]">
        {t("sessionsLocale")}
        <select className={au.field} value={lang} onChange={(e) => setLang(e.target.value)}>
          <option value="ru">Русский</option>
          <option value="en">English</option>
          <option value="ar">العربية</option>
        </select>
      </label>
      {error ? <p className={au.err}>{error}</p> : null}
      <button type="submit" className={`${au.cta} w-fit`}>
        {t("sessionsGenerate")}
      </button>
    </form>
  );
}
