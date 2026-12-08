export const LANG_CHOSEN_COOKIE = "soul_lang_chosen";
export const LANG_CHOSEN_MAX_AGE = 60 * 60 * 24 * 365;

export function writeLangChosenCookies(locale: string) {
  const secure = typeof window !== "undefined" && window.location.protocol === "https:" ? "; Secure" : "";
  const base = `Path=/; Max-Age=${LANG_CHOSEN_MAX_AGE}; SameSite=Lax${secure}`;
  document.cookie = `${LANG_CHOSEN_COOKIE}=1; ${base}`;
  document.cookie = `NEXT_LOCALE=${locale}; ${base}`;
}
