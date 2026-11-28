import { getLocales } from 'expo-localization';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import ar from './locales/ar.json';
import en from './locales/en.json';
import fr from './locales/fr.json';
import pluralRules from './plural-rules';

// Hermes (iOS and Android) has no Intl.PluralRules, and without it i18next only knows "one" and
// "other", so Arabic would never say "متابعان". This adds CLDR's rules for en/fr/ar where missing.
pluralRules.install();

/**
 * Translations. English is the source of truth: add every new string to en.json first, then
 * to fr.json and ar.json. A key missing in fr/ar falls back to English, so nothing breaks
 * while a translation is pending.
 */
export const LANGUAGES = [
  { code: 'en', label: 'English', dir: 'ltr', locale: 'en-GB' },
  { code: 'fr', label: 'Français', dir: 'ltr', locale: 'fr-TN' },
  { code: 'ar', label: 'العربية', dir: 'rtl', locale: 'ar-TN' },
] as const;

export type Language = (typeof LANGUAGES)[number]['code'];
export type Direction = 'ltr' | 'rtl';

export function isLanguage(value: unknown): value is Language {
  return LANGUAGES.some((language) => language.code === value);
}

export function directionOf(language: Language): Direction {
  return language === 'ar' ? 'rtl' : 'ltr';
}

/** BCP-47 tag for Intl date and number formatting (Tunisian conventions). */
export function localeTagOf(language: Language): string {
  return LANGUAGES.find((l) => l.code === language)?.locale ?? 'en-GB';
}

/** First supported language in the device's preference list, else English. */
export function deviceLanguage(): Language {
  for (const locale of getLocales()) {
    if (isLanguage(locale.languageCode)) return locale.languageCode;
  }
  return 'en';
}

declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'translation';
    resources: { translation: typeof en };
  }
}

i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    fr: { translation: fr },
    ar: { translation: ar },
  },
  lng: 'en',
  fallbackLng: 'en',
  interpolation: { escapeValue: false }, // React already escapes
  returnNull: false,
});

export default i18n;
