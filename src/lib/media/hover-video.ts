import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomBytes } from "node:crypto";

export const HOVER_VIDEO_MAX_BYTES = 64 * 1024 * 1024;
const ALLOWED_EXT = new Set([".mp4", ".webm", ".mov", ".m4v"]);
const MIME_BY_EXT: Record<string, string> = {
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".mov": "video/quicktime",
  ".m4v": "video/mp4"
};

export function hoverVideoRoot() {
  if (process.env.HOVER_VIDEO_DIR) return path.resolve(process.env.HOVER_VIDEO_DIR);
  const cwd = process.cwd();
  if (cwd.includes(`${path.sep}.next${path.sep}standalone`)) {
    return path.resolve(cwd, "..", "..", "uploads", "hover-video");
  }
  return path.join(cwd, "uploads", "hover-video");
}

export function hoverVideoPublicPath(fileName: string) {
  return `/api/media/hover-video/${encodeURIComponent(fileName)}`;
}

export function hoverVideoMime(fileName: string) {
  return MIME_BY_EXT[path.extname(fileName).toLowerCase()] ?? "application/octet-stream";
}

export function isAllowedHoverVideoName(fileName: string) {
  if (fileName !== path.basename(fileName)) return false;
  const ext = path.extname(fileName).toLowerCase();
  if (!ALLOWED_EXT.has(ext)) return false;
  const base = path.basename(fileName, ext);
  return /^[a-zA-Z0-9._-]+$/.test(fileName) && Boolean(base);
}

export function resolveHoverVideoFile(fileName: string): string | null {
  const safe = path.basename(fileName);
  if (!isAllowedHoverVideoName(safe)) return null;
  const absolute = path.resolve(hoverVideoRoot(), safe);
  const root = path.resolve(hoverVideoRoot());
  if (!absolute.startsWith(root + path.sep) && absolute !== root) return null;
  return absolute;
}

export function fileNameFromHoverVideoUrl(url: string): string | null {
  const trimmed = url.trim();
  const prefix = "/api/media/hover-video/";
  if (!trimmed.startsWith(prefix)) return null;
  try {
    return decodeURIComponent(trimmed.slice(prefix.length).split("?")[0] ?? "");
  } catch {
    return null;
  }
}

export async function saveHoverVideoFile(file: File): Promise<{ url: string; fileName: string }> {
  if (file.size <= 0 || file.size > HOVER_VIDEO_MAX_BYTES) {
    throw new Error("video_too_large");
  }
  const ext = path.extname(file.name || "").toLowerCase() || guessExt(file.type);
  if (!ALLOWED_EXT.has(ext)) throw new Error("video_type");
  const token = randomBytes(8).toString("hex");
  const fileName = `${token}${ext}`;
  const root = hoverVideoRoot();
  await mkdir(root, { recursive: true });
  const absolute = path.join(root, fileName);
  const bytes = Buffer.from(await file.arrayBuffer());
  await writeFile(absolute, bytes);
  return { url: hoverVideoPublicPath(fileName), fileName };
}

export async function deleteHoverVideoByUrl(url: string | undefined | null) {
  const fileName = url ? fileNameFromHoverVideoUrl(url) : null;
  if (!fileName) return;
  const absolute = resolveHoverVideoFile(fileName);
  if (!absolute) return;
  try {
    await unlink(absolute);
  } catch {
    /* already gone */
  }
}

export async function nextHoverVideoUrl(form: FormData, currentUrl: string): Promise<string> {
  const remove = String(form.get("removeVideo") ?? "") === "1";
  const raw = form.get("video");
  const file = raw instanceof File && raw.size > 0 ? raw : null;
  if (file) {
    const saved = await saveHoverVideoFile(file);
    if (currentUrl && currentUrl !== saved.url) await deleteHoverVideoByUrl(currentUrl);
    return saved.url;
  }
  if (remove) {
    await deleteHoverVideoByUrl(currentUrl);
    return "";
  }
  return currentUrl;
}

function guessExt(mime: string) {
  if (mime === "video/webm") return ".webm";
  if (mime === "video/quicktime") return ".mov";
  return ".mp4";
}
