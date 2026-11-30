"use server";

import { AuthError } from "next-auth";
import { isRedirectError } from "next/dist/client/components/redirect-error";
import { cookies } from "next/headers";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { signIn } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { ensureFreeEntitlements } from "@/lib/domain/access";
import { safeNextPath } from "@/lib/safe-url";

const schema = z.object({
  email: z.string().email(),
  password: z.string().min(6).max(100),
  name: z.string().max(80).optional(),
  locale: z.enum(["ru", "en", "ar"]).optional(),
  next: z.string().optional()
});

export type RegisterResult =
  | { ok: true }
  | { ok: false; error: "invalid" | "exists" | "login" };

/**
 * Create account, attach guest stars, then Auth.js sign-in with redirect to cabinet.
 * Success ends in a NEXT_REDIRECT (thrown) — the client never sees `{ ok: true }`.
 */
export async function registerAndSignInAction(input: {
  email: string;
  password: string;
  name?: string;
  locale?: string;
  next?: string;
}): Promise<RegisterResult> {
  const parsed = schema.safeParse({
    ...input,
    locale: input.locale === "en" || input.locale === "ar" || input.locale === "ru" ? input.locale : "ru"
  });
  if (!parsed.success) return { ok: false, error: "invalid" };

  const email = parsed.data.email.toLowerCase().trim();
  const locale = parsed.data.locale ?? "ru";
  const next = safeNextPath(parsed.data.next, `/${locale}/account`);

  const exists = await prisma.user.findUnique({ where: { email } });
  if (exists) return { ok: false, error: "exists" };

  const user = await prisma.user.create({
    data: {
      email,
      passwordHash: await bcrypt.hash(parsed.data.password, 10),
      name: (parsed.data.name || "").trim() || email.split("@")[0],
      locale
    }
  });

  const jar = await cookies();
  const guest = jar.get("ss_guest")?.value;
  if (guest) {
    await prisma.birthProfile.updateMany({
      where: { guestKey: guest, userId: null },
      data: { userId: user.id, guestKey: null }
    });
    const profiles = await prisma.birthProfile.findMany({ where: { userId: user.id } });
    for (const p of profiles) {
      await ensureFreeEntitlements({ userId: user.id, profileId: p.id });
    }
  }

  try {
    await signIn("credentials", {
      email,
      password: parsed.data.password,
      redirectTo: next
    });
    return { ok: true };
  } catch (err) {
    if (isRedirectError(err)) throw err;
    if (err instanceof AuthError) return { ok: false, error: "login" };
    throw err;
  }
}
