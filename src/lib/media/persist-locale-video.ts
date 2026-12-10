import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { serializePlainBody, parseEditableBody, videoUrlFromBody } from "@/lib/domain/content";
import { GREETING_VIDEO_POINT, GREETING_VIDEO_SPHERE, HOVER_INTRO_ARCANA } from "@/lib/engine";
import { nextHoverVideoUrl } from "@/lib/media/hover-video";

export type PersistLocaleVideoResult = {
  ok: boolean;
  videoUrl: string;
  locale: string;
  error?: "too_large" | "bad_type" | "save_failed";
};

export async function persistLocaleVideo(form: FormData): Promise<PersistLocaleVideoResult> {
  const localeRaw = String(form.get("locale") ?? "ru");
  const locale = localeRaw === "en" || localeRaw === "ar" ? localeRaw : "ru";
  const empty = (error: PersistLocaleVideoResult["error"] = "save_failed"): PersistLocaleVideoResult => ({
    ok: false,
    videoUrl: "",
    locale,
    error
  });
  const sphere = String(form.get("sphere") ?? "").trim() || GREETING_VIDEO_SPHERE;
  const point = String(form.get("point") ?? "").trim() || GREETING_VIDEO_POINT;
  const existing = await prisma.interpretation.findUnique({
    where: {
      sphere_point_arcanaValue_locale: { sphere, point, arcanaValue: HOVER_INTRO_ARCANA, locale }
    }
  });
  let videoUrl = "";
  try {
    videoUrl = await nextHoverVideoUrl(form, existing ? videoUrlFromBody(existing.body) : "");
  } catch (err) {
    const message = err instanceof Error ? err.message : "";
    if (message === "video_too_large") return empty("too_large");
    if (message === "video_type") return empty("bad_type");
    return empty("save_failed");
  }
  const text = existing ? parseEditableBody(existing.contentType, existing.body).text : "";
  const title = existing?.title ?? "";
  const body = serializePlainBody(text, { videoUrl });
  try {
    await prisma.interpretation.upsert({
      where: {
        sphere_point_arcanaValue_locale: { sphere, point, arcanaValue: HOVER_INTRO_ARCANA, locale }
      },
      create: {
        sphere,
        point,
        arcanaValue: HOVER_INTRO_ARCANA,
        locale,
        title,
        body,
        contentType: "plain",
        isDemo: false,
        origin: "manual"
      },
      update: {
        body,
        contentType: "plain",
        isDemo: false,
        origin: "manual"
      }
    });
  } catch {
    return empty("save_failed");
  }
  for (const loc of ["ru", "en", "ar"] as const) {
    revalidatePath(`/${loc}`);
    revalidatePath(`/${loc}/star`, "layout");
  }
  return { ok: true, videoUrl, locale };
}
