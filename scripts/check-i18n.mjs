// Checks the French and Arabic strings against English: every key exists, no {{variable}} is
// lost or invented, and Arabic plurals have all six forms. Run: npm run check:i18n
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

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
const ARABIC_FORMS = ['zero', 'one', 'two', 'few', 'many', 'other'];
const vars = (text) => new Set([...text.matchAll(/\{\{\s*([\w.]+)/g)].map((m) => m[1]));

const en = flat(load('en'));
const enBases = new Map();
for (const key of Object.keys(en)) {
  const base = key.replace(PLURAL, '');
  if (!enBases.has(base)) enBases.set(base, new Set());
  for (const v of vars(en[key])) enBases.get(base).add(v);
}

const problems = [];
for (const lang of ['fr', 'ar']) {
  const strings = flat(load(lang));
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
  if (lang === 'ar') {
    const forms = new Map();
    for (const key of Object.keys(strings)) {
      const m = key.match(PLURAL);
      if (!m) continue;
      const base = key.replace(PLURAL, '');
      if (!forms.has(base)) forms.set(base, new Set());
      forms.get(base).add(m[1]);
    }
    for (const [base, have] of forms) {
      const missing = ARABIC_FORMS.filter((f) => !have.has(f));
      if (missing.length) problems.push(`ar: ${base} needs the plural forms ${missing.join(', ')}`);
    }
  }
}

if (problems.length) {
  console.error(problems.join('\n'));
  console.error(`\n${problems.length} problem(s).`);
  process.exit(1);
}
console.log(`French and Arabic match English: ${Object.keys(en).length} strings checked.`);
