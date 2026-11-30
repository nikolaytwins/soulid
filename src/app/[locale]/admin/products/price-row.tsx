"use client";

import { useRef, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { saveProductPriceAction } from "../actions";

export type SphereAccess = "free" | "paid" | "locked";

export function accessFromProduct(p: {
  isFree: boolean;
  isActive: boolean;
  priceAmount: number;
  priceAmountUsd?: number | null;
  kind: string;
}): SphereAccess {
  if (p.isFree) return "free";
  const priced = (p.priceAmount ?? 0) > 0 || (p.priceAmountUsd ?? 0) > 0;
  if (p.kind === "sphere" && (!p.isActive || !priced)) return "locked";
  return "paid";
}

export function PriceRow({
  id,
  name,
  hint,
  amountRub,
  amountUsd,
  access,
  kind
}: {
  id: string;
  name: string;
  hint?: string;
  amountRub: number;
  amountUsd: number;
  access: SphereAccess;
  kind: string;
}) {
  const t = useTranslations("admin");
  const formRef = useRef<HTMLFormElement>(null);
  const [pending, start] = useTransition();
  const [mode, setMode] = useState<SphereAccess>(access);
  const isSphere = kind === "sphere";

  function submit(nextMode?: SphereAccess) {
    const form = formRef.current;
    if (!form) return;
    const data = new FormData(form);
    data.set("access", nextMode ?? mode);
    start(() => saveProductPriceAction(data));
  }

  return (
    <form
      ref={formRef}
      className={`flex flex-wrap items-center gap-3 rounded-none border border-[rgba(26,26,26,.10)] bg-[rgba(255,255,255,.55)] px-4 py-3 ${pending ? "opacity-70" : ""}`}
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <input type="hidden" name="id" value={id} />
      <div className="min-w-[160px] flex-1">
        <p className="font-semibold">{name}</p>
        {hint ? <p className="text-xs text-faint">{hint}</p> : null}
        {isSphere ? (
          <p className="mt-1 text-xs text-faint">
            {mode === "free" ? t("accessFreeHint") : mode === "locked" ? t("accessLockedHint") : t("accessPaidHint")}
          </p>
        ) : null}
      </div>
      {isSphere ? (
        <label className="flex flex-col gap-1 text-xs font-semibold text-muted">
          {t("accessLabel")}
          <select
            value={mode}
            onChange={(e) => {
              const next = e.target.value as SphereAccess;
              setMode(next);
              submit(next);
            }}
            className="min-w-[180px] rounded-none border border-[rgba(26,26,26,.15)] bg-[rgba(255,255,255,.72)] px-3 py-2 text-sm font-normal text-ink"
          >
            <option value="free">{t("accessFree")}</option>
            <option value="paid">{t("accessPaid")}</option>
            <option value="locked">{t("accessLocked")}</option>
          </select>
        </label>
      ) : null}
      {mode === "paid" || !isSphere ? (
        <>
          <label className="flex items-center gap-1.5 text-sm">
            <span className="text-muted">₽</span>
            <input
              name="amountRub"
              type="number"
              min={0}
              step={1}
              defaultValue={Math.max(amountRub, 0)}
              onBlur={() => submit()}
              className="w-24 rounded-none border border-[rgba(26,26,26,.15)] bg-[rgba(255,255,255,.72)] px-3 py-2 text-right"
              aria-label={t("priceRub")}
            />
          </label>
          <label className="flex items-center gap-1.5 text-sm">
            <span className="text-muted">$</span>
            <input
              name="amountUsd"
              type="number"
              min={0}
              step={1}
              defaultValue={Math.max(amountUsd, 0)}
              onBlur={() => submit()}
              className="w-24 rounded-none border border-[rgba(26,26,26,.15)] bg-[rgba(255,255,255,.72)] px-3 py-2 text-right"
              aria-label={t("priceUsd")}
            />
          </label>
        </>
      ) : (
        <>
          <input type="hidden" name="amountRub" value={amountRub || 0} />
          <input type="hidden" name="amountUsd" value={amountUsd || 0} />
        </>
      )}
      {!isSphere ? (
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={mode === "free"}
            onChange={(e) => {
              const next: SphereAccess = e.target.checked ? "free" : "paid";
              setMode(next);
              submit(next);
            }}
          />
          {t("accessFree")}
        </label>
      ) : null}
    </form>
  );
}
