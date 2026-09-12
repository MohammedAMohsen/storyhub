import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import LanguageDetector from "i18next-browser-languagedetector";
import en from "./locales/en.json";
import ar from "./locales/ar.json";

export const SUPPORTED_LANGUAGES = ["en", "ar"] as const;
export type Language = (typeof SUPPORTED_LANGUAGES)[number];

const RTL_LANGUAGES = new Set<Language>(["ar"]);

export function isRtl(language: string): boolean {
  return RTL_LANGUAGES.has(language as Language);
}

/** Keep <html lang> and <html dir> in step with the active language. */
export function applyDocumentLanguage(language: string) {
  const root = document.documentElement;
  root.lang = language;
  root.dir = isRtl(language) ? "rtl" : "ltr";
}

void i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: { en: { translation: en }, ar: { translation: ar } },
    fallbackLng: "en",
    supportedLngs: SUPPORTED_LANGUAGES,
    // Treat "en-GB" and friends as "en" rather than falling through to the fallback.
    load: "languageOnly",
    detection: {
      order: ["localStorage", "navigator"],
      lookupLocalStorage: "storyhub-language",
      caches: ["localStorage"],
    },
    interpolation: { escapeValue: false },
  });

applyDocumentLanguage(i18n.resolvedLanguage ?? "en");
i18n.on("languageChanged", applyDocumentLanguage);

export default i18n;
