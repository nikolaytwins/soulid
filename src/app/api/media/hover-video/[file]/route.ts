import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { Readable } from "node:stream";
import { NextResponse } from "next/server";
import { hoverVideoMime, resolveHoverVideoFile } from "@/lib/media/hover-video";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(req: Request, ctx: { params: Promise<{ file: string }> }) {
  const { file } = await ctx.params;
  const absolute = resolveHoverVideoFile(file);
  if (!absolute) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const info = await stat(absolute).catch(() => null);
  if (!info?.isFile()) return NextResponse.json({ error: "not_found" }, { status: 404 });

  const mime = hoverVideoMime(file);
  const range = req.headers.get("range");
  const match = range ? /bytes=(\d+)-(\d*)/.exec(range) : null;
  if (match) {
    const start = Number(match[1]);
    if (!Number.isFinite(start) || start >= info.size) {
      return new NextResponse(null, {
        status: 416,
        headers: { "Content-Range": `bytes */${info.size}` }
      });
    }
    const end = match[2] ? Math.min(Number(match[2]), info.size - 1) : Math.min(start + 1024 * 1024 - 1, info.size - 1);
    const stream = createReadStream(absolute, { start, end });
    return new NextResponse(Readable.toWeb(stream) as ReadableStream, {
      status: 206,
      headers: {
        "Content-Type": mime,
        "Content-Range": `bytes ${start}-${end}/${info.size}`,
        "Accept-Ranges": "bytes",
        "Content-Length": String(end - start + 1),
        "Cache-Control": "public, max-age=31536000, immutable"
      }
    });
  }

  const stream = createReadStream(absolute);
  return new NextResponse(Readable.toWeb(stream) as ReadableStream, {
    headers: {
      "Content-Type": mime,
      "Content-Length": String(info.size),
      "Accept-Ranges": "bytes",
      "Cache-Control": "public, max-age=31536000, immutable"
    }
  });
}
