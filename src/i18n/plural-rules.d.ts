type Category = 'zero' | 'one' | 'two' | 'few' | 'many' | 'other';
type PluralType = 'cardinal' | 'ordinal';

declare class PluralRules {
  constructor(locales?: string | string[], options?: { type?: PluralType });
  readonly language: 'en' | 'fr' | 'ar';
  readonly type: PluralType;
  select(value: number): Category;
  resolvedOptions(): {
    locale: string;
    type: PluralType;
    pluralCategories: Category[];
    minimumIntegerDigits: number;
    minimumFractionDigits: number;
    maximumFractionDigits: number;
  };
  static supportedLocalesOf(locales: string | string[]): string[];
}

declare const pluralRules: {
  /** The CLDR category of a number in English, French or Arabic, as Intl.PluralRules gives it. */
  select(language: string, value: number, type?: PluralType): Category;
  /** The categories a language uses, in CLDR order. */
  categories(language: string, type?: PluralType): Category[];
  PluralRules: typeof PluralRules;
  /** Puts PluralRules on Intl when the engine has none (Hermes). Returns true if it did. */
  install(): boolean;
};

export = pluralRules;
