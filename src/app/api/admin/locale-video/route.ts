import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { persistLocaleVideo } from "@/lib/media/persist-locale-video";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

export async function POST(req: Request) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ ok: false, videoUrl: "", locale: "ru", error: "forbidden" }, { status: 401 });
  }
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ ok: false, videoUrl: "", locale: "ru", error: "too_large" }, { status: 413 });
  }
  const result = await persistLocaleVideo(form);
  const status = result.ok ? 200 : result.error === "too_large" ? 413 : result.error === "bad_type" ? 400 : 400;
  return NextResponse.json(result, { status });
}
