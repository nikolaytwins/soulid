import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { agentIngestTokenConfigured, authorizeAgentRequest } from "@/lib/ingest/auth";
import { listIngestSlots, parseFillMode, parseTargetLocales } from "@/lib/ingest/schema";

export const dynamic = "force-dynamic";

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

  const url = new URL(req.url);
  const offset = Number(url.searchParams.get("offset") ?? 0) || 0;
  const limit = Number(url.searchParams.get("limit") ?? 100) || 100;
  const onlyNeeds = url.searchParams.get("all") !== "1";

  const result = await listIngestSlots({
    locales: parseTargetLocales(job.targetLocales),
    fillMode: parseFillMode(job.fillMode),
    onlyNeedsFill: onlyNeeds,
    offset,
    limit
  });

  return NextResponse.json({
    jobId: job.id,
    fillMode: parseFillMode(job.fillMode),
    locales: parseTargetLocales(job.targetLocales),
    ...result,
    nextOffset: offset + result.slots.length < result.total ? offset + result.slots.length : null
  });
}
