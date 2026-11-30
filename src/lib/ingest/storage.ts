import { mkdir, writeFile, readFile, unlink } from "node:fs/promises";
import path from "node:path";
import { randomBytes } from "node:crypto";

const ROOT = process.env.INGEST_UPLOAD_DIR || path.join(process.cwd(), "uploads", "ingest");

const ALLOWED_EXT = new Set([".pdf", ".txt", ".md", ".docx", ".doc", ".rtf", ".epub"]);

export function ingestRootDir() {
  return ROOT;
}

export function isAllowedIngestFile(fileName: string) {
  const ext = path.extname(fileName).toLowerCase();
  return ALLOWED_EXT.has(ext);
}

export async function saveIngestFile(params: {
  jobId: string;
  fileName: string;
  bytes: Buffer;
}): Promise<{ relativePath: string; absolutePath: string }> {
  await mkdir(ROOT, { recursive: true });
  const safe = params.fileName.replace(/[^\w.\-()+ ]+/g, "_").slice(0, 120) || "book.bin";
  const token = randomBytes(6).toString("hex");
  const relativePath = path.join(params.jobId, `${token}-${safe}`);
  const absolutePath = path.join(ROOT, relativePath);
  await mkdir(path.dirname(absolutePath), { recursive: true });
  await writeFile(absolutePath, params.bytes);
  return { relativePath, absolutePath };
}

export function resolveIngestPath(relativePath: string): string {
  const absolute = path.resolve(ROOT, relativePath);
  const root = path.resolve(ROOT);
  if (!absolute.startsWith(root + path.sep) && absolute !== root) {
    throw new Error("invalid_path");
  }
  return absolute;
}

export async function readIngestFile(relativePath: string): Promise<Buffer> {
  return readFile(resolveIngestPath(relativePath));
}

export async function deleteIngestFile(relativePath: string): Promise<void> {
  try {
    await unlink(resolveIngestPath(relativePath));
  } catch {
    /* already gone */
  }
}
