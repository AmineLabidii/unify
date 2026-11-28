/**
 * Plural rules for the app's languages (English, French, Arabic), for JavaScript engines with no
 * Intl.PluralRules.
 *
 * Hermes, React Native's engine, has Intl.NumberFormat and Intl.DateTimeFormat but not
 * Intl.PluralRules. Without it, i18next only resolves the English-style `_one` and `_other`
 * forms, so on a phone Arabic would never reach `_zero`, `_two`, `_few` or `_many` ("2 متابع"
 * instead of "متابعان"), and French would say "0 jours". `install()` adds this stand-in only when
 * the engine has none; browsers and Node keep their own.
 *
 * The rules are CLDR's ("Language Plural Rules"). `npm run check:i18n` compares them with the
 * real Intl.PluralRules for thousands of numbers, cardinal and ordinal. Plain CommonJS so that
 * Node script can require it without a build step.
 */

/** @typedef {'zero' | 'one' | 'two' | 'few' | 'many' | 'other'} Category */
/** @typedef {'cardinal' | 'ordinal'} PluralType */
/** @typedef {{ n: number, i: number, v: number }} Operands */

/**
 * CLDR operands of a number: n (absolute value), i (its integer digits) and v (how many
 * fraction digits it shows). Like Intl.PluralRules, the number is read as it would be written
 * with at most three decimals, so 1.0004 counts as 1.
 * @param {unknown} value
 * @returns {Operands}
 */
function operands(value) {
  const abs = Math.abs(Number(value));
  if (!Number.isFinite(abs)) return { n: abs, i: abs, v: 0 };
  const n = abs < 1e21 ? Number(abs.toFixed(3)) : abs;
  const text = String(n);
  const dot = text.indexOf('.');
  const v = dot === -1 || text.includes('e') ? 0 : text.length - dot - 1;
  return { n, i: Math.floor(n), v };
}

/** @param {number} x @param {number} from @param {number} to */
const between = (x, from, to) => Number.isInteger(x) && x >= from && x <= to;

/** @type {Record<string, Record<PluralType, { categories: Category[], select: (o: Operands) => Category }>>} */
const RULES = {
  en: {
    cardinal: {
      categories: ['one', 'other'],
      select: ({ i, v }) => (i === 1 && v === 0 ? 'one' : 'other'),
    },
    ordinal: {
      categories: ['one', 'two', 'few', 'other'],
      select: ({ n }) => {
        const n10 = n % 10;
        const n100 = n % 100;
        if (n10 === 1 && n100 !== 11) return 'one';
        if (n10 === 2 && n100 !== 12) return 'two';
        if (n10 === 3 && n100 !== 13) return 'few';
        return 'other';
      },
    },
  },
  fr: {
    cardinal: {
      categories: ['one', 'many', 'other'],
      select: ({ i, v }) => {
        if (i === 0 || i === 1) return 'one';
        if (v === 0 && i % 1000000 === 0) return 'many';
        return 'other';
      },
    },
    ordinal: {
      categories: ['one', 'other'],
      select: ({ n }) => (n === 1 ? 'one' : 'other'),
    },
  },
  ar: {
    cardinal: {
      categories: ['zero', 'one', 'two', 'few', 'many', 'other'],
      select: ({ n }) => {
        if (n === 0) return 'zero';
        if (n === 1) return 'one';
        if (n === 2) return 'two';
        if (between(n % 100, 3, 10)) return 'few';
        if (between(n % 100, 11, 99)) return 'many';
        return 'other';
      },
    },
    ordinal: {
      categories: ['other'],
      select: () => 'other',
    },
  },
};

/**
 * The app language a locale tag belongs to ("ar-TN" → "ar"), or null for any other language.
 * @param {unknown} locale
 */
function languageOf(locale) {
  if (typeof locale !== 'string') return null;
  const language = locale.split(/[-_]/)[0].toLowerCase();
  return Object.prototype.hasOwnProperty.call(RULES, language) ? language : null;
}

/** @param {unknown} locales */
function firstLanguage(locales) {
  const list = Array.isArray(locales) ? locales : [locales];
  for (const locale of list) {
    const language = languageOf(locale);
    if (language) return language;
  }
  return 'en'; // like Intl, an unknown locale gets the default rules
}

/**
 * The CLDR category of a number, as Intl.PluralRules would give it.
 * @param {string} language
 * @param {number} value
 * @param {PluralType} [type]
 * @returns {Category}
 */
function select(language, value, type = 'cardinal') {
  return RULES[firstLanguage(language)][type === 'ordinal' ? 'ordinal' : 'cardinal'].select(operands(value));
}

/**
 * The categories a language uses, in CLDR order.
 * @param {string} language
 * @param {PluralType} [type]
 * @returns {Category[]}
 */
function categories(language, type = 'cardinal') {
  return RULES[firstLanguage(language)][type === 'ordinal' ? 'ordinal' : 'cardinal'].categories.slice();
}

/** The part of Intl.PluralRules that i18next uses: select() and resolvedOptions(). */
class PluralRules {
  /**
   * @param {string | string[]} [locales]
   * @param {{ type?: PluralType }} [options]
   */
  constructor(locales, options = {}) {
    this.language = firstLanguage(locales);
    /** @type {PluralType} */
    this.type = options.type === 'ordinal' ? 'ordinal' : 'cardinal';
  }

  /** @param {number} value */
  select(value) {
    return RULES[this.language][this.type].select(operands(value));
  }

  resolvedOptions() {
    return {
      locale: this.language,
      type: this.type,
      pluralCategories: RULES[this.language][this.type].categories.slice(),
      minimumIntegerDigits: 1,
      minimumFractionDigits: 0,
      maximumFractionDigits: 3,
    };
  }

  /** @param {string | string[]} locales */
  static supportedLocalesOf(locales) {
    const list = Array.isArray(locales) ? locales : [locales];
    return list.filter((locale) => languageOf(locale) !== null);
  }
}

/**
 * Puts PluralRules on Intl when the engine has none. Returns true if it did.
 * @returns {boolean}
 */
function install() {
  if (typeof Intl === 'undefined' || typeof Intl.PluralRules === 'function') return false;
  Object.defineProperty(Intl, 'PluralRules', { value: PluralRules, writable: true, configurable: true });
  return true;
}

module.exports = { select, categories, PluralRules, install };
