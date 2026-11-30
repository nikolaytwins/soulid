import { prisma } from "@/lib/db";
import { Link } from "@/i18n/routing";
import { getTranslations } from "next-intl/server";
import { userHasPassword } from "@/lib/auth-ticket";
import { grantAdminByEmailAction } from "./actions";

export const dynamic = "force-dynamic";

function formatWhen(d: Date, locale: string) {
  return d.toLocaleDateString(locale === "en" ? "en-GB" : locale === "ar" ? "ar" : "ru-RU", {
    day: "numeric",
    month: "short",
    year: "numeric"
  });
}

const LIST_NOTICES: Record<string, "ok" | "err"> = {
  err_email: "err",
  err_not_found: "err",
  err_blocked_admin: "err"
};

export default async function AdminUsers({
  params,
  searchParams
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ q?: string; filter?: string; notice?: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations("admin");
  const sp = await searchParams;
  const q = (sp.q ?? "").trim();
  const filter = sp.filter ?? "all";
  const noticeKind = sp.notice ? LIST_NOTICES[sp.notice] : undefined;

  const users = await prisma.user.findMany({
    where: {
      AND: [
        q
          ? {
              OR: [
                { email: { contains: q, mode: "insensitive" } },
                { name: { contains: q, mode: "insensitive" } }
              ]
            }
          : {},
        filter === "blocked" ? { blockedAt: { not: null } } : {},
        filter === "soft" ? { passwordHash: "" } : {},
        filter === "admins" ? { role: "admin" } : {}
      ]
    },
    orderBy: { createdAt: "desc" },
    take: 120,
    include: {
      _count: {
        select: {
          profiles: true,
          purchases: { where: { status: "paid" } }
        }
      }
    }
  });

  const filters = [
    ["all", t("filterAll")],
    ["blocked", t("filterBlocked")],
    ["soft", t("filterSoft")],
    ["admins", t("filterAdmins")]
  ] as const;

  return (
    <div>
      <h1 className="font-[Forum,serif] text-3xl font-normal tracking-[0.02em]">{t("users")}</h1>
      <p className="mt-2 max-w-2xl text-sm text-muted">{t("usersLead")}</p>

      {noticeKind ? (
        <p
          className={`mt-4 rounded-none px-4 py-3 text-sm ${
            noticeKind === "ok" ? "bg-open-bg text-open-text" : "bg-[#F4D6D0] text-[#8A2F22]"
          }`}
        >
          {t(`notice_${sp.notice}` as "notice_err_not_found")}
        </p>
      ) : null}

      <form action={grantAdminByEmailAction} className="mt-5 flex flex-col gap-2 rounded-none border border-[rgba(26,26,26,.10)] bg-[rgba(255,255,255,.55)] p-4 sm:flex-row sm:items-end">
        <input type="hidden" name="locale" value={locale} />
        <label className="flex min-w-0 flex-1 flex-col gap-1 text-xs font-semibold tracking-wide text-faint">
          {t("grantAdminLead")}
          <input
            name="email"
            type="email"
            required
            placeholder={t("grantAdminEmail")}
            className="rounded-none border border-[rgba(26,26,26,.10)] bg-[rgba(255,255,255,.72)] px-4 py-2.5 text-sm font-normal text-ink"
          />
        </label>
        <button className="v3-btn-red shrink-0 rounded-none px-4 py-2.5 text-sm font-semibold">{t("grantAdmin")}</button>
      </form>

      <form className="mt-5 flex flex-wrap gap-2">
        {filter !== "all" ? <input type="hidden" name="filter" value={filter} /> : null}
        <input
          name="q"
          defaultValue={q}
          placeholder={t("userSearch")}
          className="min-w-[240px] flex-1 rounded-none border border-[rgba(26,26,26,.10)] bg-[rgba(255,255,255,.55)] px-4 py-2.5 text-sm"
        />
        <button className="v3-btn-red rounded-none px-4 py-2.5 text-sm font-semibold">{t("find")}</button>
      </form>

      <div className="mt-4 flex flex-wrap gap-2">
        {filters.map(([id, label]) => (
          <Link
            key={id}
            href={q ? `/admin/users?filter=${id}&q=${encodeURIComponent(q)}` : id === "all" ? "/admin/users" : `/admin/users?filter=${id}`}
            className={`rounded-none px-3.5 py-1.5 text-sm no-underline ${
              filter === id ? "admin-pill-on" : "admin-pill-off"
            }`}
          >
            {label}
          </Link>
        ))}
      </div>

      <div className="mt-5 flex flex-col overflow-hidden rounded-none border border-[rgba(26,26,26,.10)] bg-[rgba(255,255,255,.55)]">
        {users.length === 0 ? <p className="px-5 py-8 text-sm text-muted">{t("emptyUsers")}</p> : null}
        {users.map((u) => {
          const blocked = Boolean(u.blockedAt);
          const soft = !userHasPassword(u.passwordHash);
          return (
            <Link
              key={u.id}
              href={`/admin/users/${u.id}`}
              className="flex flex-col gap-1 border-t border-line px-5 py-4 no-underline text-ink first:border-t-0 hover:bg-[rgba(255,255,255,.72)]"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="font-semibold">{u.email}</span>
                <span className="text-sm text-muted">
                  {t("starsCount", { n: u._count.profiles })} · {t("paidCount", { n: u._count.purchases })}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                {u.name ? <span className="text-muted">{u.name}</span> : null}
                {u.role === "admin" ? (
                  <span className="rounded-none bg-[rgba(185,147,83,.18)] px-2 py-0.5 font-semibold">{t("badgeAdmin")}</span>
                ) : null}
                {blocked ? (
                  <span className="rounded-none bg-[#F4D6D0] px-2 py-0.5 font-semibold text-[#8A2F22]">{t("badgeBlocked")}</span>
                ) : null}
                {soft ? (
                  <span className="rounded-none bg-[rgba(185,147,83,.18)] px-2 py-0.5 font-semibold text-muted">{t("badgeSoft")}</span>
                ) : null}
                <span className="text-faint">{formatWhen(u.createdAt, u.locale)}</span>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
