"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { deleteIngestFile, isAllowedIngestFile, saveIngestFile } from "@/lib/ingest/storage";

function touch() {
  for (const locale of ["ru", "en", "ar"] as const) {
    revalidatePath(`/${locale}/admin/ingest`);
  }
}

const MAX_BYTES = 40 * 1024 * 1024;

export async function uploadIngestBookAction(form: FormData) {
  const admin = await requireAdmin();
  if (!admin) return { ok: false as const, error: "auth" };

  const file = form.get("file");
  if (!(file instanceof File) || file.size <= 0) return { ok: false as const, error: "file" };
  if (file.size > MAX_BYTES) return { ok: false as const, error: "too_large" };
  if (!isAllowedIngestFile(file.name)) return { ok: false as const, error: "type" };

  const localeHint = String(form.get("localeHint") ?? "ru");
  const fillMode = String(form.get("fillMode") ?? "empty_or_demo");
  const notes = String(form.get("notes") ?? "").trim().slice(0, 4000);
  const locales = ["ru", "en", "ar"].filter((l) => form.get(`locale_${l}`) === "1");
  const targetLocales = JSON.stringify(locales.length ? locales : [localeHint === "en" || localeHint === "ar" ? localeHint : "ru"]);

  const job = await prisma.contentIngestJob.create({
    data: {
      status: "queued",
      fileName: file.name.slice(0, 180),
      mimeType: (file.type || "application/octet-stream").slice(0, 120),
      filePath: "pending",
      fileSize: file.size,
      localeHint: localeHint === "en" || localeHint === "ar" ? localeHint : "ru",
      targetLocales,
      fillMode: fillMode === "empty" || fillMode === "all" ? fillMode : "empty_or_demo",
      notes,
      createdById: admin.id
    }
  });

  try {
    const bytes = Buffer.from(await file.arrayBuffer());
    const saved = await saveIngestFile({ jobId: job.id, fileName: file.name, bytes });
    await prisma.contentIngestJob.update({
      where: { id: job.id },
      data: { filePath: saved.relativePath }
    });
  } catch {
    await prisma.contentIngestJob.delete({ where: { id: job.id } }).catch(() => null);
    return { ok: false as const, error: "save" };
  }

  touch();
  return { ok: true as const, id: job.id };
}

export async function cancelIngestJobAction(form: FormData) {
  const admin = await requireAdmin();
  if (!admin) return { ok: false as const, error: "auth" };
  const id = String(form.get("id") ?? "");
  const job = await prisma.contentIngestJob.findUnique({ where: { id } });
  if (!job) return { ok: false as const, error: "missing" };
  if (job.status === "completed") return { ok: false as const, error: "closed" };
  await prisma.contentIngestJob.update({
    where: { id },
    data: { status: "cancelled", completedAt: new Date(), error: "cancelled_by_admin" }
  });
  touch();
  return { ok: true as const };
}

export async function requeueIngestJobAction(form: FormData) {
  const admin = await requireAdmin();
  if (!admin) return { ok: false as const, error: "auth" };
  const id = String(form.get("id") ?? "");
  const job = await prisma.contentIngestJob.findUnique({ where: { id } });
  if (!job) return { ok: false as const, error: "missing" };
  await prisma.contentIngestJob.update({
    where: { id },
    data: {
      status: "queued",
      claimedAt: null,
      claimedBy: null,
      error: "",
      completedAt: null,
      agentNotes: "Re-queued by admin"
    }
  });
  touch();
  return { ok: true as const };
}

export async function deleteIngestJobAction(form: FormData) {
  const admin = await requireAdmin();
  if (!admin) return { ok: false as const, error: "auth" };
  const id = String(form.get("id") ?? "");
  const job = await prisma.contentIngestJob.findUnique({ where: { id } });
  if (!job) return { ok: false as const, error: "missing" };
  await deleteIngestFile(job.filePath).catch(() => null);
  await prisma.contentIngestJob.delete({ where: { id } });
  touch();
  return { ok: true as const };
}
