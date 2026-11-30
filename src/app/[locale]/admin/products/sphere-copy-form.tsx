"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { saveSphereCopyAction } from "../actions";

const LOCALES = ["ru", "en", "ar"] as const;

type Tr = { locale: string; name: string; description: string };

export function SphereCopyForm({
  productId,
  sphereKey,
  title,
  translations
}: {
  productId: string;
  sphereKey: string;
  title: string;
  translations: Tr[];
}) {
  const t = useTranslations("admin");
  const [pending, start] = useTransition();
  const [saved, setSaved] = useState(false);
  const byLocale = Object.fromEntries(LOCALES.map((l) => [l, translations.find((x) => x.locale === l)]));

  return (
    <form
      className="rounded-none border border-[rgba(26,26,26,.10)] bg-[rgba(255,255,255,.55)] p-5"
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        setSaved(false);
        start(async () => {
          await saveSphereCopyAction(data);
          setSaved(true);
        });
      }}
    >
      <input type="hidden" name="productId" value={productId} />
      <input type="hidden" name="sphere" value={sphereKey} />
      <h3 className="font-[Forum,serif] text-xl font-normal">{title}</h3>
      <p className="mt-1 text-xs text-faint">{t("sphereCopyHint")}</p>
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        {LOCALES.map((locale) => (
          <div key={locale} className="flex flex-col gap-2">
            <span className="text-xs font-semibold tracking-wide text-faint uppercase">{locale}</span>
            <label className="flex flex-col gap-1 text-xs font-semibold text-muted">
              {t("sphereCopyName")}
              <input
                name={`name_${locale}`}
                defaultValue={byLocale[locale]?.name ?? ""}
                required={locale === "ru"}
                className="rounded-none border border-[rgba(26,26,26,.12)] bg-[rgba(255,255,255,.72)] px-3 py-2 text-sm font-normal text-ink"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs font-semibold text-muted">
              {t("sphereCopyDesc")}
              <textarea
                name={`description_${locale}`}
                defaultValue={byLocale[locale]?.description ?? ""}
                rows={4}
                className="rounded-none border border-[rgba(26,26,26,.12)] bg-[rgba(255,255,255,.72)] px-3 py-2 text-sm font-normal text-ink"
                placeholder={t("sphereCopyDescPlaceholder")}
              />
            </label>
          </div>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button type="submit" disabled={pending} className="v3-btn-red rounded-none px-4 py-2.5 text-sm font-semibold">
          {pending ? "…" : t("save")}
        </button>
        {saved ? <span className="text-sm text-open-text">{t("sphereCopySaved")}</span> : null}
      </div>
    </form>
  );
}
