import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { agentIngestTokenConfigured, authorizeAgentRequest } from "@/lib/ingest/auth";
import { readIngestFile } from "@/lib/ingest/storage";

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

  try {
    const buf = await readIngestFile(job.filePath);
    return new NextResponse(new Uint8Array(buf), {
      headers: {
        "Content-Type": job.mimeType || "application/octet-stream",
        "Content-Disposition": `attachment; filename="${encodeURIComponent(job.fileName)}"`,
        "Content-Length": String(buf.length)
      }
    });
  } catch {
    return NextResponse.json({ error: "file_missing" }, { status: 404 });
  }
}
