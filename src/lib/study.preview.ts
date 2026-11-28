import type { FocusPrefs, Folder, PickedFile, Resource, StudyGroup } from './study';

/** In-memory stand-in for the study tables in the dev preview. Never ships (dev builds only). */

const wait = (ms = 200) => new Promise((resolve) => setTimeout(resolve, ms));
const ago = (days: number) => new Date(Date.now() - days * 86400e3).toISOString();
const me = 'preview-user';

let folders: Folder[] = [
  { id: 'f1', ownerId: 'other', name: 'Algorithms: past exams', subject: 'Algorithms', visibility: 'public', updatedAt: ago(1) },
  { id: 'f2', ownerId: me, name: 'Databases notes', subject: 'Databases', visibility: 'public', updatedAt: ago(2) },
  { id: 'f3', ownerId: me, name: 'My drafts', subject: null, visibility: 'private', updatedAt: ago(4) },
  { id: 'f4', ownerId: 'other', name: 'Networks lab handouts', subject: 'Networks', visibility: 'public', updatedAt: ago(6) },
];

let files: Resource[] = [
  { id: 'r1', folderId: 'f1', name: 'Exam January 2025.pdf', storagePath: 'u/f1/a.pdf', mimeType: 'application/pdf', sizeBytes: 482_000, createdAt: ago(1) },
  { id: 'r2', folderId: 'f1', name: 'Exam June 2025 with solutions.pdf', storagePath: 'u/f1/b.pdf', mimeType: 'application/pdf', sizeBytes: 1_240_000, createdAt: ago(3) },
  { id: 'r3', folderId: 'f2', name: 'Normal forms cheat sheet.png', storagePath: 'u/f2/c.png', mimeType: 'image/png', sizeBytes: 210_000, createdAt: ago(2) },
  { id: 'r4', folderId: 'f2', name: 'SQL joins exercises.docx', storagePath: 'u/f2/d.docx', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', sizeBytes: 36_000, createdAt: ago(5) },
];

let groups: StudyGroup[] = [
  { id: 'g1', subject: 'Databases', title: 'SQL before the exam', description: 'We go through past exams together. Bring questions.', meets: 'Wednesdays 16:00, library room 2', mode: 'in_person', capacity: 8, members: 5, joined: true, mine: false, contact: 'Group chat: https://chat.example/sql' },
  { id: 'g2', subject: 'Algorithms', title: 'Dynamic programming, slowly', description: 'One problem a session, explained until it clicks.', meets: 'Saturdays 10:00, online', mode: 'online', capacity: 6, members: 6, joined: false, mine: false, contact: null },
  { id: 'g3', subject: 'English', title: 'Speaking practice for the B2 test', description: null, meets: 'Mondays 13:00, cafeteria terrace', mode: 'in_person', capacity: 10, members: 3, joined: false, mine: false, contact: null },
];

// Like the table: no row until the student saves, and the hook falls back to the defaults.
let prefs: FocusPrefs | null = null;

export const previewStudy = {
  async folders() {
    await wait();
    return folders.filter((f) => f.ownerId === me || f.visibility === 'public');
  },
  async folder(id: string) {
    await wait();
    const folder = folders.find((f) => f.id === id);
    return folder ? { folder, files: files.filter((r) => r.folderId === id) } : null;
  },
  async createFolder(folder: { name: string; subject: string | null; visibility: Folder['visibility'] }) {
    await wait(300);
    if (!folder.name.trim()) throw new Error('invalid_input');
    const id = `f-${Date.now()}`;
    folders = [{ ...folder, id, ownerId: me, updatedAt: new Date().toISOString() }, ...folders];
    return id;
  },
  async deleteFolder(id: string) {
    await wait(300);
    folders = folders.filter((f) => f.id !== id);
    files = files.filter((r) => r.folderId !== id);
  },
  async addFile(folderId: string, file: PickedFile) {
    await wait(500);
    files = [{ id: `r-${Date.now()}`, folderId, name: file.name, storagePath: `u/${folderId}/${file.name}`, mimeType: file.mimeType, sizeBytes: file.size, createdAt: new Date().toISOString() }, ...files];
  },
  async deleteFile(id: string) {
    await wait(300);
    files = files.filter((r) => r.id !== id);
  },
  async link(file: Resource) {
    await wait(100);
    return `data:text/plain,${encodeURIComponent(`Preview: ${file.name} would open here.`)}`;
  },
  async groups() {
    await wait();
    return groups.map((g) => ({ ...g }));
  },
  async createGroup(group: Omit<StudyGroup, 'id' | 'members' | 'joined' | 'mine'>) {
    await wait(300);
    groups = [{ ...group, id: `g-${Date.now()}`, members: 1, joined: true, mine: true }, ...groups];
  },
  async join(id: string, join: boolean) {
    await wait(300);
    groups = groups.map((g) => {
      if (g.id !== id || g.joined === join) return g;
      if (join && g.members >= g.capacity) throw new Error('group_full');
      return { ...g, joined: join, members: g.members + (join ? 1 : -1), contact: join ? g.contact ?? 'Ask in the first session.' : null };
    });
  },
  async prefs() {
    await wait();
    return prefs;
  },
  async savePrefs(next: FocusPrefs) {
    await wait(250);
    prefs = next;
    return prefs;
  },
};
