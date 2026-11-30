import { NextResponse } from "next/server";
import { z } from "zod";
import { cookies } from "next/headers";
import { prisma } from "@/lib/db";
import { auth } from "@/lib/auth";
import { createAuthTicket } from "@/lib/auth-ticket";
import { decideIdentify } from "@/lib/auth-identify";
import { isBlocked } from "@/lib/auth-password";
import { ensureFreeEntitlements } from "@/lib/domain/access";
import { rateLimit, clientIp } from "@/lib/rate-limit";
import { analyticsFromCookies, trackEvent } from "@/lib/analytics";

const schema = z.object({
  email: z.string().email(),
  profileId: z.string().min(1),
  locale: z.enum(["ru", "en", "ar"]).optional()
});

export async function POST(req: Request) {
  if (!rateLimit(clientIp(req.headers) + ":identify", 12, 60_000)) {
    return NextResponse.json({ error: "rate" }, { status: 429 });
  }
  const session = await auth();
  if (session?.user?.id) {
    return NextResponse.json({ status: "ready" as const });
  }
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid" }, { status: 400 });

  const email = parsed.data.email.toLowerCase().trim();
  const profile = await prisma.birthProfile.findUnique({ where: { id: parsed.data.profileId } });
  if (!profile) return NextResponse.json({ error: "profile" }, { status: 404 });

  const jar = await cookies();
  const guest = jar.get("ss_guest")?.value ?? null;
  const guestOwnsProfile = !profile.userId && !!guest && profile.guestKey === guest;

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing && isBlocked(existing)) {
    return NextResponse.json({ error: "blocked" }, { status: 403 });
  }

  const decision = decideIdentify({
    userExists: Boolean(existing),
    guestOwnsProfile
  });

  if (decision === "needs_password") {
    return NextResponse.json({ status: "needs_password" as const, email });
  }
  if (decision === "forbidden") {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  // New email + this browser owns the guest star → create user and soft-login once.
  const user = await prisma.user.create({
    data: {
      email,
      passwordHash: "",
      name: email.split("@")[0],
      locale: parsed.data.locale ?? profile.locale ?? "ru"
    }
  });

  await prisma.birthProfile.update({
    where: { id: profile.id },
    data: { userId: user.id, guestKey: null }
  });
  if (guest) {
    await prisma.birthProfile.updateMany({
      where: { guestKey: guest, userId: null },
      data: { userId: user.id, guestKey: null }
    });
  }
  await ensureFreeEntitlements({ userId: user.id, profileId: profile.id });

  const analytics = await analyticsFromCookies();
  await trackEvent({
    name: "email_captured",
    userId: user.id,
    profileId: profile.id,
    ...analytics,
    payload: { newUser: true }
  }).catch((err) => console.error("identify analytics failed", err));

  return NextResponse.json({
    status: "ticket" as const,
    email: user.email,
    ticket: createAuthTicket(user.id)
  });
}
