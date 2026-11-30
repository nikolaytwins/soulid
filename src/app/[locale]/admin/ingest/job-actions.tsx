"use client";

import { useTransition } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/routing";
import { cancelIngestJobAction, deleteIngestJobAction, requeueIngestJobAction } from "./actions";

export function IngestJobActions({ id, status }: { id: string; status: string }) {
  const t = useTranslations("admin");
  const router = useRouter();
  const [pending, start] = useTransition();
  const closed = status === "completed" || status === "cancelled";

  function run(action: (form: FormData) => Promise<{ ok: boolean }>) {
    const data = new FormData();
    data.set("id", id);
    start(async () => {
      await action(data);
      router.refresh();
    });
  }

  return (
    <div className="flex flex-wrap gap-2">
      {!closed ? (
        <button
          type="button"
          disabled={pending}
          onClick={() => run(cancelIngestJobAction)}
          className="rounded-none border border-[rgba(26,26,26,.15)] bg-[rgba(255,255,255,.72)] px-3 py-1.5 text-xs font-semibold"
        >
          {t("ingestCancel")}
        </button>
      ) : null}
      {status === "failed" || status === "cancelled" || status === "completed" ? (
        <button
          type="button"
          disabled={pending}
          onClick={() => run(requeueIngestJobAction)}
          className="rounded-none border border-[rgba(26,26,26,.15)] bg-[rgba(255,255,255,.72)] px-3 py-1.5 text-xs font-semibold"
        >
          {t("ingestRequeue")}
        </button>
      ) : null}
      <button
        type="button"
        disabled={pending}
        onClick={() => {
          if (window.confirm(t("ingestDeleteConfirm"))) run(deleteIngestJobAction);
        }}
        className="rounded-none border border-[#C98478] px-3 py-1.5 text-xs font-semibold text-[#8A2F22]"
      >
        {t("ingestDelete")}
      </button>
    </div>
  );
}
