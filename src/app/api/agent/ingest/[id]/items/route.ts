import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { agentIngestTokenConfigured, authorizeAgentRequest } from "@/lib/ingest/auth";
import { applyIngestItems } from "@/lib/ingest/apply";

export const dynamic = "force-dynamic";

const schema = z.object({
  items: z
    .array(
      z.object({
        sphere: z.string(),
        point: z.string(),
        arcanaValue: z.number().int(),
        locale: z.string(),
        title: z.string().optional(),
        body: z.string(),
        contentType: z.string().optional()
      })
    )
    .min(1)
    .max(100)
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
  if (job.status === "cancelled" || job.status === "completed") {
    return NextResponse.json({ error: "job_closed" }, { status: 409 });
  }

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid" }, { status: 400 });

  if (job.status === "claimed") {
    await prisma.contentIngestJob.update({
      where: { id },
      data: { status: "processing" }
    });
  }

  const result = await applyIngestItems(parsed.data.items);

  let progress: { written?: number; skipped?: number } = {};
  try {
    progress = JSON.parse(job.progressJson || "{}") as { written?: number; skipped?: number };
  } catch {
    progress = {};
  }
  const written = (progress.written ?? 0) + result.written;
  const skipped = (progress.skipped ?? 0) + result.skipped;

  await prisma.contentIngestJob.update({
    where: { id },
    data: {
      status: "processing",
      progressJson: JSON.stringify({ written, skipped, lastBatch: result.written }),
      agentNotes: `Wrote ${written} slots (last batch +${result.written})`
    }
  });

  for (const locale of ["ru", "en", "ar"] as const) {
    const { revalidatePath } = await import("next/cache");
    revalidatePath(`/${locale}/admin/content`);
    revalidatePath(`/${locale}/star`, "layout");
  }

  return NextResponse.json({ ok: true, ...result, totals: { written, skipped } });
}
