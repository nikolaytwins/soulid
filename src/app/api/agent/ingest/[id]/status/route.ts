import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { agentIngestTokenConfigured, authorizeAgentRequest } from "@/lib/ingest/auth";

export const dynamic = "force-dynamic";

const schema = z.object({
  status: z.enum(["processing", "completed", "failed"]),
  message: z.string().max(4000).optional(),
  progress: z.record(z.string(), z.unknown()).optional()
});

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!agentIngestTokenConfigured()) {
    return NextResponse.json({ error: "agent_ingest_disabled" }, { status: 503 });
  }
  if (!authorizeAgentRequest(req)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const { id } = await ctx.params;
  const job = await prisma.contentIngestJob.findUnique({ where: { id } });
  if (!job) return NextResponse.json({ error: "not_found" }, { status: 404 });
  if (job.status === "cancelled") {
    return NextResponse.json({ error: "job_cancelled" }, { status: 409 });
  }

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid" }, { status: 400 });

  const updated = await prisma.contentIngestJob.update({
    where: { id },
    data: {
      status: parsed.data.status,
      agentNotes: parsed.data.message?.slice(0, 4000) ?? job.agentNotes,
      error: parsed.data.status === "failed" ? (parsed.data.message ?? "failed").slice(0, 2000) : "",
      progressJson: parsed.data.progress ? JSON.stringify(parsed.data.progress).slice(0, 8000) : job.progressJson,
      completedAt: parsed.data.status === "completed" || parsed.data.status === "failed" ? new Date() : null
    }
  });

  return NextResponse.json({ ok: true, status: updated.status });
}

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!agentIngestTokenConfigured()) {
    return NextResponse.json({ error: "agent_ingest_disabled" }, { status: 503 });
  }
  if (!authorizeAgentRequest(req)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const { id } = await ctx.params;
  const job = await prisma.contentIngestJob.findUnique({ where: { id } });
  if (!job) return NextResponse.json({ error: "not_found" }, { status: 404 });
  return NextResponse.json({
    id: job.id,
    status: job.status,
    fileName: job.fileName,
    progressJson: job.progressJson,
    agentNotes: job.agentNotes,
    error: job.error,
    claimedBy: job.claimedBy,
    createdAt: job.createdAt,
    completedAt: job.completedAt
  });
}
