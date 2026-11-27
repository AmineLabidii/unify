import * as Updates from 'expo-updates';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { DevSettings, I18nManager, Platform } from 'react-native';

import { storage } from '@/lib/storage';

import i18n, { deviceLanguage, directionOf, isLanguage, localeTagOf, type Language } from './index';

type LanguageValue = {
  language: Language;
  isRTL: boolean;
  /** BCP-47 tag for Intl formatting, e.g. "fr-TN". */
  localeTag: string;
  setLanguage: (language: Language) => void;
};

const STORAGE_KEY = 'unify.language';
const RELOAD_GUARD_KEY = 'unify.rtl-reload-at';
const LanguageContext = createContext<LanguageValue | null>(null);

function initialLanguage(): Language {
  const saved = storage.getSync(STORAGE_KEY); // web only; native restores below
  return isLanguage(saved) ? saved : deviceLanguage();
}

/**
 * Native layout direction is fixed at startup, so switching between Arabic and a left-to-right
 * language needs one reload. A timestamp guard stops a reload loop if a platform ignores
 * forceRTL (Expo Go on some Android versions needs a full restart instead).
 */
async function applyNativeDirection(language: Language): Promise<void> {
  const wantRTL = directionOf(language) === 'rtl';
  if (I18nManager.isRTL === wantRTL) return;
  I18nManager.allowRTL(wantRTL);
  I18nManager.forceRTL(wantRTL);

  const last = Number((await storage.get(RELOAD_GUARD_KEY)) ?? 0);
  if (Date.now() - last < 30_000) return;
  await storage.set(RELOAD_GUARD_KEY, String(Date.now()));
  try {
    await Updates.reloadAsync();
  } catch {
    if (__DEV__) DevSettings.reload();
  }
}

function applyWebDirection(language: Language): void {
  if (typeof document === 'undefined') return;
  document.documentElement.lang = language;
  document.documentElement.dir = directionOf(language);
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>(() => {
    const first = initialLanguage();
    i18n.changeLanguage(first);
    return first;
  });

  // Native: restore the saved choice, then make sure the layout direction matches.
  useEffect(() => {
    if (Platform.OS === 'web') return;
    storage.get(STORAGE_KEY).then((saved) => {
      const chosen = isLanguage(saved) ? saved : language;
      if (chosen !== language) {
        i18n.changeLanguage(chosen);
        setLanguageState(chosen);
      }
      applyNativeDirection(chosen);
    });
    // Run once on mount; later changes go through setLanguage.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (Platform.OS === 'web') applyWebDirection(language);
  }, [language]);

  const setLanguage = useCallback((next: Language) => {
    storage.set(STORAGE_KEY, next);
    i18n.changeLanguage(next);
    setLanguageState(next);
    if (Platform.OS !== 'web') applyNativeDirection(next);
  }, []);

  const value = useMemo<LanguageValue>(() => {
    // On native, trust the engine's actual direction (it changes only after a reload).
    const isRTL = Platform.OS === 'web' ? directionOf(language) === 'rtl' : I18nManager.isRTL;
    return { language, isRTL, localeTag: localeTagOf(language), setLanguage };
  }, [language, setLanguage]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage(): LanguageValue {
  const value = useContext(LanguageContext);
  if (!value) throw new Error('useLanguage must be used inside <LanguageProvider>.');
  return value;
}
