import palette from '@/theme/palette';

import type { LostItem, LostKind, Report, ReportCategory, ReportStatus } from './campus';

/** In-memory stand-in for the campus tables in the dev preview. Never ships (dev builds only). */

const wait = (ms = 200) => new Promise((resolve) => setTimeout(resolve, ms));
const ago = (days: number, hour = 10) => {
  const date = new Date();
  date.setDate(date.getDate() - days);
  date.setHours(hour, 0, 0, 0);
  return date.toISOString();
};
const me = 'preview-user';

// The preview's one lost-and-found "photo": a plain drawing of a bottle (an SVG data address), so
// the photo screens and moderation can be looked at without a backend. Never real photos.
const [, low, okay, good] = palette.mood.light.fill;
const PREVIEW_BOTTLE = `data:image/svg+xml;utf8,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><rect width="400" height="300" fill="${okay}"/>` +
    `<rect x="168" y="40" width="64" height="30" rx="8" fill="${palette.light.sea}"/><rect x="140" y="66" width="120" height="200" rx="34" fill="${low}"/>` +
    `<circle cx="182" cy="140" r="14" fill="${palette.light.accent}"/><rect x="198" y="176" width="34" height="34" rx="9" fill="${good}"/></svg>`,
)}`;

let items: LostItem[] = [
  { id: 'l1', reporterId: 'other', kind: 'found', title: 'Blue water bottle with stickers', description: 'Found after the 10:00 lecture.', place: 'Amphi A, third row', contact: 'Left at the library desk', status: 'open', photoPath: PREVIEW_BOTTLE, createdAt: ago(0, 11) },
  { id: 'l2', reporterId: 'other', kind: 'found', title: 'Student card, Sami T.', description: null, place: 'Cafeteria', contact: 'At the student affairs office', status: 'open', photoPath: null, createdAt: ago(1, 13) },
  { id: 'l3', reporterId: me, kind: 'lost', title: 'Black umbrella', description: 'Wooden handle, a bit bent.', place: 'Block B, room 12', contact: 'Message me: yasmine@preview.tn', status: 'open', photoPath: null, createdAt: ago(2, 9) },
  { id: 'l4', reporterId: 'other', kind: 'lost', title: 'USB stick with my project', description: 'Grey, 32 GB. Please, it has my final project on it.', place: 'Lab 3', contact: 'Reply at the IT office', status: 'open', photoPath: null, createdAt: ago(3, 16) },
];

let reports: Report[] = [
  { id: 'r1', reporterId: me, category: 'plumbing', place: 'Block B, first floor toilets', description: "The tap in the second sink won't stop running.", status: 'in_progress', staffNote: 'A plumber comes on Tuesday morning.', createdAt: ago(2), updatedAt: ago(1) },
  { id: 'r2', reporterId: me, category: 'it', place: 'Lab 2', description: 'The projector flickers and turns off after a few minutes.', status: 'open', staffNote: null, createdAt: ago(0, 9), updatedAt: ago(0, 9) },
  { id: 'r3', reporterId: me, category: 'electricity', place: 'Library, reading room', description: 'Three lights out above the long tables.', status: 'resolved', staffNote: 'Replaced on Monday.', createdAt: ago(9), updatedAt: ago(6) },
];

export const previewCampus = {
  async items(kind: LostKind) {
    await wait();
    return items.filter((i) => i.kind === kind && i.status === 'open');
  },
  async item(id: string) {
    await wait();
    return items.find((i) => i.id === id) ?? null;
  },
  async post(item: { kind: LostKind; title: string; description: string | null; place: string | null; contact: string | null }, photoUri: string | null) {
    await wait(350);
    if (item.title.trim().length < 2) throw new Error('invalid_input');
    const id = `l-${Date.now()}`;
    items = [{ ...item, id, reporterId: me, status: 'open', photoPath: photoUri, createdAt: new Date().toISOString() }, ...items];
    return { id, photoFailed: false };
  },
  /** In the preview a photo's "path" is the picked image's own address, shown as is. */
  async setPhoto(id: string, photoUri: string | null) {
    await wait(300);
    items = items.map((i) => (i.id === id ? { ...i, photoPath: photoUri } : i));
  },
  async resolve(id: string) {
    await wait(300);
    items = items.map((i) => (i.id === id ? { ...i, status: 'resolved' } : i));
  },
  async remove(id: string) {
    await wait(300);
    items = items.filter((i) => i.id !== id);
  },
  async reports(statuses: ReportStatus[] | null) {
    await wait();
    return reports.filter((r) => !statuses || statuses.includes(r.status));
  },
  async report(id: string) {
    await wait();
    return reports.find((r) => r.id === id) ?? null;
  },
  async submit(report: { category: ReportCategory; place: string; description: string }) {
    await wait(350);
    if (report.place.trim().length < 2 || !report.description.trim()) throw new Error('invalid_input');
    const now = new Date().toISOString();
    reports = [{ ...report, id: `r-${Date.now()}`, reporterId: me, status: 'open', staffNote: null, createdAt: now, updatedAt: now }, ...reports];
  },
  async withdraw(id: string) {
    await wait(300);
    reports = reports.filter((r) => r.id !== id);
  },
  async setStatus(id: string, status: ReportStatus, note: string | null) {
    await wait(300);
    reports = reports.map((r) => (r.id === id ? { ...r, status, staffNote: note?.trim() || r.staffNote, updatedAt: new Date().toISOString() } : r));
  },
};
