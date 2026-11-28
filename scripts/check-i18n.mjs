// Checks the French and Arabic strings against English: every key exists, no {{variable}} is
// lost or invented, plurals have their forms (all six in Arabic), every $t() nesting points at a
// real key, and the plural rules the app installs on phones (src/i18n/plural-rules.js) agree with
// the real Intl.PluralRules. Run: npm run check:i18n
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const pluralRules = require('../src/i18n/plural-rules.js');

const dir = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'i18n', 'locales');
const load = (lang) => JSON.parse(readFileSync(join(dir, `${lang}.json`), 'utf8'));
const flat = (obj, prefix = '', out = {}) => {
  for (const [key, value] of Object.entries(obj)) {
    if (value && typeof value === 'object') flat(value, `${prefix}${key}.`, out);
    else out[`${prefix}${key}`] = String(value);
  }
  return out;
};
const PLURAL = /_(zero|one|two|few|many|other)$/;
// The forms i18next looks for: English and French need one and other (French "many" is only for
// a million and up); Arabic needs all six.
const FORMS = {
  en: ['one', 'other'],
  fr: ['one', 'other'],
  ar: ['zero', 'one', 'two', 'few', 'many', 'other'],
};
const vars = (text) => new Set([...text.matchAll(/\{\{\s*([\w.]+)/g)].map((m) => m[1]));

const locales = { en: flat(load('en')), fr: flat(load('fr')), ar: flat(load('ar')) };
const en = locales.en;
const enBases = new Map();
for (const key of Object.keys(en)) {
  const base = key.replace(PLURAL, '');
  if (!enBases.has(base)) enBases.set(base, new Set());
  for (const v of vars(en[key])) enBases.get(base).add(v);
}

const problems = [];
for (const lang of ['fr', 'ar']) {
  const strings = locales[lang];
  const bases = new Set(Object.keys(strings).map((k) => k.replace(PLURAL, '')));
  for (const base of enBases.keys()) {
    if (!bases.has(base)) problems.push(`${lang}: missing ${base}`);
  }
  for (const [key, text] of Object.entries(strings)) {
    const base = key.replace(PLURAL, '');
    const expected = enBases.get(base);
    if (!expected) {
      problems.push(`${lang}: ${key} isn't in English`);
      continue;
    }
    for (const v of vars(text)) {
      if (!expected.has(v)) problems.push(`${lang}: ${key} uses {{${v}}}, which English doesn't pass`);
    }
    // A plural form may leave out {{count}} ("one day"); every other variable must stay.
    for (const v of expected) {
      if (v !== 'count' && !vars(text).has(v)) problems.push(`${lang}: ${key} drops {{${v}}}`);
    }
  }
}

// Plural forms: a string that has any of them needs every form its language uses.
for (const [lang, strings] of Object.entries(locales)) {
  const forms = new Map();
  for (const key of Object.keys(strings)) {
    const m = key.match(PLURAL);
    if (!m) continue;
    const base = key.replace(PLURAL, '');
    if (!forms.has(base)) forms.set(base, new Set());
    forms.get(base).add(m[1]);
  }
  for (const [base, have] of forms) {
    const missing = FORMS[lang].filter((f) => !have.has(f));
    if (missing.length) problems.push(`${lang}: ${base} needs the plural forms ${missing.join(', ')}`);
  }
}

// Nesting, as in $t(units.days, {"count": {{days}} }): the key must exist in the same language,
// the options must be JSON once the variables are filled in, and a plural key needs a count.
// Only pass numbers into these options: escapeValue is off, so a quote in a string could
// change them.
const NESTING = /\$t\((.+?)\)/g;
for (const [lang, strings] of Object.entries(locales)) {
  const bases = new Set(Object.keys(strings).map((k) => k.replace(PLURAL, '')));
  const plurals = new Set(Object.keys(strings).filter((k) => PLURAL.test(k)).map((k) => k.replace(PLURAL, '')));
  for (const [key, text] of Object.entries(strings)) {
    for (const [, inner] of text.matchAll(NESTING)) {
      const comma = inner.search(/,\s*\{/);
      const target = (comma === -1 ? inner : inner.slice(0, comma)).trim();
      if (!bases.has(target)) {
        problems.push(`${lang}: ${key} nests ${target}, which doesn't exist`);
        continue;
      }
      let options = {};
      if (comma !== -1) {
        try {
          options = JSON.parse(inner.slice(comma + 1).replace(/\{\{\s*[\w.]+\s*\}\}/g, '1'));
        } catch {
          problems.push(`${lang}: ${key} has nesting options that aren't JSON: ${inner}`);
          continue;
        }
      }
      if (plurals.has(target) && typeof options.count !== 'number') {
        problems.push(`${lang}: ${key} nests the plural ${target} without a count`);
      }
    }
  }
}

// The plural rules installed where the engine has none (Hermes) must match the real ones.
if (Intl.PluralRules.supportedLocalesOf(['en', 'fr', 'ar']).length === 3) {
  const samples = [];
  for (let n = 0; n <= 2000; n += 1) samples.push(n, n + 0.5);
  samples.push(0.25, 1.25, 2.75, 10.1, 11.01, 1.0004, 1e6, 2e6, 123456789, -1, -2, -11);
  for (const lang of ['en', 'fr', 'ar']) {
    for (const type of ['cardinal', 'ordinal']) {
      const real = new Intl.PluralRules(lang, { type });
      const want = [...real.resolvedOptions().pluralCategories].sort().join(', ');
      const have = pluralRules.categories(lang, type).sort().join(', ');
      if (want !== have) problems.push(`plural-rules.js: ${lang} ${type} has ${have}; Intl has ${want}`);
      const wrong = samples.filter((n) => pluralRules.select(lang, n, type) !== real.select(n));
      if (wrong.length) problems.push(`plural-rules.js: ${lang} ${type} disagrees with Intl for ${wrong.slice(0, 5).join(', ')}`);
    }
  }
} else {
  console.warn('This Node has no French or Arabic plural data (small ICU), so plural-rules.js was not compared.');
}

if (problems.length) {
  console.error(problems.join('\n'));
  console.error(`\n${problems.length} problem(s).`);
  process.exit(1);
}
console.log(`French and Arabic match English: ${Object.keys(en).length} strings checked, with nesting and plural rules.`);
