import { getTranslations } from "next-intl/server";
import { au } from "@/lib/admin-ui";
import { SessionsForm } from "./sessions-form";

export const dynamic = "force-dynamic";

export default async function AdminSessionsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations("admin");

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className={au.h1}>{t("sessions")}</h1>
        <p className={au.lead}>{t("sessionsLead")}</p>
      </div>
      <SessionsForm locale={locale} />
    </div>
  );
}
