"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/routing";
import { uploadIngestBookAction } from "./actions";

export function IngestUploadForm() {
  const t = useTranslations("admin");
  const router = useRouter();
  const [pending, start] = useTransition();
  const [err, setErr] = useState("");

  return (
    <form
      className="rounded-none border border-[rgba(26,26,26,.10)] bg-[rgba(255,255,255,.55)] p-5"
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        setErr("");
        start(async () => {
          const res = await uploadIngestBookAction(data);
          if (!res.ok) {
            setErr(
              res.error === "type"
                ? t("ingestErrType")
                : res.error === "too_large"
                  ? t("ingestErrLarge")
                  : res.error === "file"
                    ? t("ingestErrFile")
                    : t("ingestErrSave")
            );
            return;
          }
          (e.target as HTMLFormElement).reset();
          router.refresh();
        });
      }}
    >
      <h2 className="font-[Forum,serif] text-2xl font-normal">{t("ingestUploadTitle")}</h2>
      <p className="mt-1 text-sm text-muted">{t("ingestUploadLead")}</p>

      <label className="mt-4 block text-xs font-semibold tracking-wide text-faint">
        {t("ingestFile")}
        <input
          name="file"
          type="file"
          required
          accept=".pdf,.txt,.md,.docx,.doc,.rtf,.epub,application/pdf,text/plain"
          className="mt-1 block w-full text-sm"
        />
      </label>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="text-xs font-semibold tracking-wide text-faint">
          {t("ingestLocaleHint")}
          <select
            name="localeHint"
            defaultValue="ru"
            className="mt-1 w-full rounded-none border border-[rgba(26,26,26,.12)] bg-[rgba(255,255,255,.72)] px-3 py-2 text-sm font-normal text-ink"
          >
            <option value="ru">RU</option>
            <option value="en">EN</option>
            <option value="ar">AR</option>
          </select>
        </label>
        <label className="text-xs font-semibold tracking-wide text-faint">
          {t("ingestFillMode")}
          <select
            name="fillMode"
            defaultValue="empty_or_demo"
            className="mt-1 w-full rounded-none border border-[rgba(26,26,26,.12)] bg-[rgba(255,255,255,.72)] px-3 py-2 text-sm font-normal text-ink"
          >
            <option value="empty_or_demo">{t("ingestFillEmptyOrDemo")}</option>
            <option value="empty">{t("ingestFillEmpty")}</option>
            <option value="all">{t("ingestFillAll")}</option>
          </select>
        </label>
      </div>

      <fieldset className="mt-4">
        <legend className="text-xs font-semibold tracking-wide text-faint">{t("ingestTargetLocales")}</legend>
        <div className="mt-2 flex flex-wrap gap-4 text-sm">
          {(["ru", "en", "ar"] as const).map((l) => (
            <label key={l} className="flex items-center gap-2">
              <input type="checkbox" name={`locale_${l}`} value="1" defaultChecked={l === "ru"} />
              {l.toUpperCase()}
            </label>
          ))}
        </div>
      </fieldset>

      <label className="mt-4 block text-xs font-semibold tracking-wide text-faint">
        {t("ingestNotes")}
        <textarea
          name="notes"
          rows={3}
          placeholder={t("ingestNotesPlaceholder")}
          className="mt-1 w-full rounded-none border border-[rgba(26,26,26,.12)] bg-[rgba(255,255,255,.72)] px-3 py-2 text-sm font-normal text-ink"
        />
      </label>

      {err ? <p className="mt-3 text-sm font-semibold text-[#A4472F]">{err}</p> : null}

      <button type="submit" disabled={pending} className="v3-btn-red mt-4 rounded-none px-4 py-2.5 text-sm font-semibold disabled:opacity-60">
        {pending ? "…" : t("ingestUpload")}
      </button>
    </form>
  );
}
