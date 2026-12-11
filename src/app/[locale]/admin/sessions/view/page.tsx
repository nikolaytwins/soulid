import { redirect } from "next/navigation";
import { NextIntlClientProvider } from "next-intl";
import { getMessages, getTranslations } from "next-intl/server";
import { loadSessionReading } from "@/lib/domain/session-reading";
import { SessionReadingPrint } from "@/components/v3/SessionReadingPrint";
import { au } from "@/lib/admin-ui";

export const dynamic = "force-dynamic";

export default async function AdminSessionViewPage({
  params,
  searchParams
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ dob?: string; name?: string; lang?: string }>;
}) {
  const { locale: adminLocale } = await params;
  const sp = await searchParams;
  const dob = (sp.dob ?? "").trim();
  const name = (sp.name ?? "").trim();
  const readingLocale = sp.lang === "en" || sp.lang === "ar" ? sp.lang : "ru";

  if (!dob) {
    redirect(`/${adminLocale}/admin/sessions`);
  }

  const tPoints = await getTranslations({ locale: readingLocale, namespace: "points" });
  const tTerms = await getTranslations({ locale: readingLocale, namespace: "terms" });
  const tAdmin = await getTranslations("admin");
  const arcana = tTerms("arcana");

  const model = await loadSessionReading({
    dob,
    locale: readingLocale,
    name,
    labels: {
      ancestral: tPoints("ancestral"),
      fatal: tPoints("fatal"),
      apex: tPoints("apex", { arcana }),
      birthMonth: tPoints("birthMonth"),
      inner: tPoints("inner", { arcana }),
      triangleLeft: tPoints("triangleLeft"),
      triangleRight: tPoints("triangleRight"),
      mainTalent: tPoints("mainTalent"),
      moneyPotential: tPoints("moneyPotential"),
      healthReading: tPoints("healthReading"),
      talent: tPoints("talent"),
      idealPartner: tPoints("idealPartner"),
      relationshipPrograms: tPoints("relationshipPrograms"),
      soul: tPoints("soul")
    }
  });

  if (!model) {
    return (
      <div className="flex flex-col gap-4">
        <h1 className={au.h1}>{tAdmin("sessions")}</h1>
        <p className={au.err}>{tAdmin("sessionsErrDate")}</p>
        <a href={`/${adminLocale}/admin/sessions`} className={au.link}>
          ← {tAdmin("sessionsBack")}
        </a>
      </div>
    );
  }

  const messages = await getMessages({ locale: readingLocale });

  return (
    <NextIntlClientProvider locale={readingLocale} messages={messages}>
      <SessionReadingPrint model={model} backHref={`/${adminLocale}/admin/sessions`} />
    </NextIntlClientProvider>
  );
}
