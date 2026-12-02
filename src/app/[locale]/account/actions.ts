"use server";

import { revalidatePath } from "next/cache";
import bcrypt from "bcryptjs";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { calculateStar, parseProfileFormat } from "@/lib/engine";
import { isValidCalendarDate } from "@/lib/engine/reduce";
import { loadStarFormula } from "@/lib/domain/formula";
import { ensureFreeEntitlements } from "@/lib/domain/access";
import { parseRelation, STAR_RELATIONS } from "@/lib/domain/relations";

const LOCALES = ["ru", "en", "ar"] as const;

function touch(profileId?: string) {
  for (const locale of LOCALES) {
    revalidatePath(`/${locale}/account`);
    if (profileId) revalidatePath(`/${locale}/star/${profileId}`);
  }
  revalidatePath("/", "layout");
  revalidatePath("/account");
}

function parseDob(raw: string): { year: number; month: number; day: number } | null {
  const m = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(raw.trim());
  if (!m) return null;
  const day = Number(m[1]);
  const month = Number(m[2]);
  const year = Number(m[3]);
  if (!isValidCalendarDate(year, month, day)) return null;
  const dt = new Date(year, month - 1, day);
  if (dt > new Date()) return null;
  if (year < 1900) return null;
  return { year, month, day };
}

export async function createStarAction(form: FormData) {
  const user = await requireUser();
  if (!user) return { ok: false as const, error: "auth" };
  const name = String(form.get("name") ?? "").trim();
  const date = String(form.get("date") ?? "");
  const relation = parseRelation(String(form.get("relation") ?? "partner"));
  const format = parseProfileFormat(String(form.get("format") ?? "star"));
  if (!name) return { ok: false as const, error: "name" };
  const dob = parseDob(date);
  if (!dob) return { ok: false as const, error: "date" };
  const result = calculateStar(dob, { formula: await loadStarFormula() });
  const profile = await prisma.birthProfile.create({
    data: {
      userId: user.id,
      dateOfBirth: result.isoDate,
      displayName: name.slice(0, 80),
      relation,
      format,
      calculationJson: JSON.stringify(result),
      locale: user.locale ?? "ru"
    }
  });
  await ensureFreeEntitlements({ userId: user.id, profileId: profile.id });
  touch();
  return { ok: true as const, id: profile.id };
}

export async function updateStarAction(form: FormData) {
  const user = await requireUser();
  if (!user) return { ok: false as const, error: "auth" };
  const id = String(form.get("id") ?? "");
  const name = String(form.get("name") ?? "").trim();
  const date = String(form.get("date") ?? "");
  const relation = parseRelation(String(form.get("relation") ?? "self"));
  const format = parseProfileFormat(String(form.get("format") ?? "star"));
  if (!name) return { ok: false as const, error: "name" };
  const dob = parseDob(date);
  if (!dob) return { ok: false as const, error: "date" };
  const profile = await prisma.birthProfile.findFirst({ where: { id, userId: user.id } });
  if (!profile) return { ok: false as const, error: "missing" };
  const iso = `${dob.year}-${String(dob.month).padStart(2, "0")}-${String(dob.day).padStart(2, "0")}`;
  const dateChanged = profile.dateOfBirth !== iso;
  const data: {
    displayName: string;
    relation: (typeof STAR_RELATIONS)[number];
    format: ReturnType<typeof parseProfileFormat>;
    dateOfBirth?: string;
    calculationJson?: string;
  } = { displayName: name.slice(0, 80), relation, format };
  if (dateChanged) {
    const result = calculateStar(dob, { formula: await loadStarFormula() });
    data.dateOfBirth = result.isoDate;
    data.calculationJson = JSON.stringify(result);
  }
  await prisma.birthProfile.update({ where: { id: profile.id }, data });
  touch();
  return { ok: true as const, dateChanged };
}

export async function deleteStarAction(form: FormData) {
  const user = await requireUser();
  if (!user) return { ok: false as const, error: "auth" };
  const id = String(form.get("id") ?? "");
  const profile = await prisma.birthProfile.findFirst({ where: { id, userId: user.id } });
  if (!profile) return { ok: false as const, error: "missing" };
  await prisma.birthProfile.delete({ where: { id: profile.id } });
  touch(profile.id);
  return { ok: true as const };
}

export async function deleteAccountAction(form: FormData) {
  const user = await requireUser();
  if (!user) return { ok: false as const, error: "auth" };
  const confirm = String(form.get("confirm") ?? "").trim().toLowerCase();
  if (confirm !== user.email.toLowerCase()) return { ok: false as const, error: "confirm" };
  const { deleteUserData } = await import("@/lib/privacy");
  const res = await deleteUserData(user.id);
  if (!res.ok) return { ok: false as const, error: res.error };
  try {
    const { signOut } = await import("@/lib/auth");
    await signOut({ redirect: false });
  } catch {
    /* session cookie may already be invalid */
  }
  return { ok: true as const };
}

export async function saveProfileNameAction(form: FormData) {
  const user = await requireUser();
  if (!user) return { ok: false as const, error: "auth" };
  const name = String(form.get("name") ?? "").trim().slice(0, 80);
  if (!name) return { ok: false as const, error: "name" };
  await prisma.user.update({ where: { id: user.id }, data: { name } });
  touch();
  return { ok: true as const };
}

export async function changeEmailAction(form: FormData) {
  const sessionUser = await requireUser();
  if (!sessionUser) return { ok: false as const, error: "auth" };
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const currentPassword = String(form.get("currentPassword") ?? "");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false as const, error: "email" };
  if (email === sessionUser.email.toLowerCase()) return { ok: true as const, email };

  const row = await prisma.user.findUnique({ where: { id: sessionUser.id } });
  if (!row) return { ok: false as const, error: "auth" };

  const hasPassword = row.passwordHash.length >= 20;
  if (hasPassword) {
    if (currentPassword.length < 6) return { ok: false as const, error: "password" };
    const ok = await bcrypt.compare(currentPassword, row.passwordHash);
    if (!ok) return { ok: false as const, error: "password" };
  }

  const taken = await prisma.user.findUnique({ where: { email } });
  if (taken && taken.id !== row.id) return { ok: false as const, error: "taken" };

  await prisma.user.update({ where: { id: row.id }, data: { email } });
  touch();
  return { ok: true as const, email, needRelogin: hasPassword };
}

export async function changePasswordAction(form: FormData) {
  const sessionUser = await requireUser();
  if (!sessionUser) return { ok: false as const, error: "auth" };
  const currentPassword = String(form.get("currentPassword") ?? "");
  const password = String(form.get("password") ?? "");
  const confirm = String(form.get("confirm") ?? "");
  if (password.length < 6 || password.length > 100) return { ok: false as const, error: "weak" };
  if (password !== confirm) return { ok: false as const, error: "mismatch" };

  const row = await prisma.user.findUnique({ where: { id: sessionUser.id } });
  if (!row) return { ok: false as const, error: "auth" };

  const hasPassword = row.passwordHash.length >= 20;
  if (hasPassword) {
    if (currentPassword.length < 6) return { ok: false as const, error: "password" };
    const ok = await bcrypt.compare(currentPassword, row.passwordHash);
    if (!ok) return { ok: false as const, error: "password" };
  }

  await prisma.user.update({
    where: { id: row.id },
    data: { passwordHash: await bcrypt.hash(password, 10) }
  });
  await prisma.passwordResetToken.deleteMany({ where: { userId: row.id } });
  touch();
  return { ok: true as const };
}
