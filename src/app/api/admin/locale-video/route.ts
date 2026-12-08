import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { persistLocaleVideo } from "@/lib/media/persist-locale-video";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

export async function POST(req: Request) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ ok: false, videoUrl: "", locale: "ru" }, { status: 401 });
  const form = await req.formData();
  const result = await persistLocaleVideo(form);
  return NextResponse.json(result, { status: result.ok ? 200 : 400 });
}
