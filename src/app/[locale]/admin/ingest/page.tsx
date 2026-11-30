import { prisma } from "@/lib/db";
import { getTranslations } from "next-intl/server";
import { agentIngestTokenConfigured } from "@/lib/ingest/auth";
import { IngestUploadForm } from "./upload-form";
import { IngestJobActions } from "./job-actions";

export const dynamic = "force-dynamic";

function formatWhen(d: Date, locale: string) {
  return d.toLocaleString(locale === "en" ? "en-GB" : locale === "ar" ? "ar" : "ru-RU", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
}

const STATUS_CLASS: Record<string, string> = {
  queued: "bg-[rgba(185,147,83,.18)]",
  claimed: "bg-sand text-gold-text",
  processing: "bg-sand text-gold-text",
  completed: "bg-open-bg text-open-text",
  failed: "bg-[#F4D6D0] text-[#8A2F22]",
  cancelled: "bg-[#F1EBE4] text-muted"
};

export default async function AdminIngestPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations("admin");
  const jobs = await prisma.contentIngestJob.findMany({ orderBy: { createdAt: "desc" }, take: 40 });
  const tokenReady = agentIngestTokenConfigured();

  return (
    <div className="flex flex-col gap-10">
      <div>
        <h1 className="font-[Forum,serif] text-3xl font-normal tracking-[0.02em]">{t("ingest")}</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted">{t("ingestLead")}</p>
      </div>

      <section
        className={`rounded-none border px-4 py-3 text-sm ${
          tokenReady ? "border-[rgba(75,107,67,.25)] bg-open-bg text-open-text" : "border-[rgba(26,26,26,.10)] bg-[rgba(255,255,255,.55)] text-muted"
        }`}
      >
        {tokenReady ? t("ingestTokenOk") : t("ingestTokenMissing")}
      </section>

      <IngestUploadForm />

      <section className="rounded-none border border-[rgba(26,26,26,.10)] bg-[rgba(255,255,255,.55)] p-5">
        <h2 className="font-[Forum,serif] text-2xl font-normal">{t("ingestWireTitle")}</h2>
        <p className="mt-2 text-sm text-muted">{t("ingestWireLead")}</p>
        <ol className="mt-3 list-decimal space-y-2 ps-5 text-sm text-ink">
          <li>{t("ingestWire1")}</li>
          <li>{t("ingestWire2")}</li>
          <li>{t("ingestWire3")}</li>
          <li>{t("ingestWire4")}</li>
        </ol>
        <pre className="mt-4 overflow-x-auto rounded-none bg-[#1A1A1A] p-4 text-xs leading-relaxed text-[#F6F3F3]">
{`# OpenClaw agent (later, on the new server)
# 1) POST /api/agent/ingest/claim
#    Authorization: Bearer $AGENT_INGEST_TOKEN
# 2) GET  {fileUrl}     → book bytes
# 3) GET  {slotsUrl}    → slots to fill (paginated)
# 4) POST {itemsUrl}    → { items: [{ sphere, point, arcanaValue, locale, title, body }] }
# 5) POST {statusUrl}   → { status: "completed" | "failed", message }`}
        </pre>
      </section>

      <section>
        <h2 className="font-[Forum,serif] text-2xl font-normal">{t("ingestJobs")}</h2>
        {jobs.length === 0 ? <p className="mt-3 text-sm text-muted">{t("ingestEmpty")}</p> : null}
        <div className="mt-4 flex flex-col gap-3">
          {jobs.map((job) => {
            let progress = "";
            try {
              const p = JSON.parse(job.progressJson || "{}") as { written?: number; skipped?: number };
              if (p.written != null) progress = t("ingestProgress", { written: p.written, skipped: p.skipped ?? 0 });
            } catch {
              progress = "";
            }
            return (
              <article key={job.id} className="rounded-none border border-[rgba(26,26,26,.10)] bg-[rgba(255,255,255,.55)] p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold">{job.fileName}</span>
                      <span className={`rounded-none px-2 py-0.5 text-[11px] font-semibold ${STATUS_CLASS[job.status] ?? "bg-[#F1EBE4]"}`}>
                        {t(`ingestStatus_${job.status}` as "ingestStatus_queued")}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-faint">
                      {formatWhen(job.createdAt, locale)}
                      {job.claimedBy ? ` · ${job.claimedBy}` : ""}
                      {progress ? ` · ${progress}` : ""}
                    </p>
                    {job.notes ? <p className="mt-2 text-sm text-muted">{job.notes}</p> : null}
                    {job.agentNotes ? <p className="mt-1 text-xs text-faint">{job.agentNotes}</p> : null}
                    {job.error && job.status === "failed" ? (
                      <p className="mt-1 text-xs font-semibold text-[#8A2F22]">{job.error}</p>
                    ) : null}
                  </div>
                  <IngestJobActions id={job.id} status={job.status} />
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
