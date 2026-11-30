import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { agentIngestTokenConfigured, authorizeAgentRequest } from "@/lib/ingest/auth";
import { ingestCatalogMeta, parseFillMode, parseTargetLocales } from "@/lib/ingest/schema";

export const dynamic = "force-dynamic";

/** OpenClaw: claim the next queued book job. */
export async function POST(req: Request) {
  if (!agentIngestTokenConfigured()) {
    return NextResponse.json({ error: "agent_ingest_disabled", hint: "Set AGENT_INGEST_TOKEN on the server" }, { status: 503 });
  }
  if (!authorizeAgentRequest(req)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const body = (await req.json().catch(() => ({}))) as { agentId?: string };
  const agentId = String(body.agentId ?? "openclaw").slice(0, 80);

  const job = await prisma.$transaction(async (tx) => {
    const next = await tx.contentIngestJob.findFirst({
      where: { status: "queued" },
      orderBy: { createdAt: "asc" }
    });
    if (!next) return null;
    return tx.contentIngestJob.update({
      where: { id: next.id },
      data: {
        status: "claimed",
        claimedAt: new Date(),
        claimedBy: agentId,
        agentNotes: `Claimed by ${agentId}`
      }
    });
  });

  if (!job) return NextResponse.json({ job: null });

  return NextResponse.json({
    job: {
      id: job.id,
      status: job.status,
      fileName: job.fileName,
      mimeType: job.mimeType,
      fileSize: job.fileSize,
      localeHint: job.localeHint,
      targetLocales: parseTargetLocales(job.targetLocales),
      fillMode: parseFillMode(job.fillMode),
      notes: job.notes,
      fileUrl: `/api/agent/ingest/${job.id}/file`,
      slotsUrl: `/api/agent/ingest/${job.id}/slots`,
      itemsUrl: `/api/agent/ingest/${job.id}/items`,
      statusUrl: `/api/agent/ingest/${job.id}/status`
    },
    catalog: ingestCatalogMeta()
  });
}
