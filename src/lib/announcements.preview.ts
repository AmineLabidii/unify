import type { Club, FeedKind, Post, PostDraft, Stream } from './announcements';

/**
 * In-memory stand-in for announcements in the dev preview, seeded with realistic posts. Same
 * rules as the database: students see published posts; a club sees its own, hidden included.
 * Never ships (dev builds only).
 */

const wait = (ms = 200) => new Promise((resolve) => setTimeout(resolve, ms));
const at = (daysFromNow: number, hour: number, minute = 0) => {
  const date = new Date();
  date.setDate(date.getDate() + daysFromNow);
  date.setHours(hour, minute, 0, 0);
  return date.toISOString();
};

const clubs: Club[] = [
  { id: 'preview-club', name: 'Preview Robotics Club', description: 'We build robots, drones and small things that blink. Wednesdays at 16:00 in Lab 3.', followers: 128, following: true, upcoming: 2 },
  { id: 'club-theatre', name: 'Theatre Club', description: 'Rehearsals on Thursdays. Everyone is welcome, stage fright included.', followers: 74, following: false, upcoming: 1 },
  { id: 'club-ieee', name: 'IEEE Student Branch', description: 'Talks, workshops and the yearly IEEEXtreme night.', followers: 211, following: true, upcoming: 1 },
  { id: 'club-chess', name: 'Chess Club', description: 'Casual games every lunch break, tournaments once a term.', followers: 39, following: false, upcoming: 0 },
];

let posts: Post[] = [
  post('n1', 'admin', null, 'Exam timetable for the January session is out', 'The full timetable is on the student portal. Check your rooms the day before; a few changed this term.', { flag: 'important', created: at(-1, 9, 15) }),
  post('n2', 'admin', null, 'Scholarship applications close on Friday', 'Merit scholarships for next year: bring the signed form and your transcript to the student affairs office before 15:00.', { flag: 'deadline', startsAt: at(5, 15), created: at(-3, 11) }),
  post('n3', 'admin', null, 'Summer internships at Tunisian start-ups', 'Twelve companies are taking second-year students for July and August. The list and how to apply are in the link.', { flag: 'opportunity', link: 'https://example.org/internships', created: at(-4, 14) }),
  post('n4', 'admin', null, 'The library opens until 22:00 during exams', 'From Monday, the main reading room stays open late. Bring your student card.', { flag: 'info', created: at(-6, 10) }),
  post('e1', 'club', 'preview-club', 'Robotics hackathon: build a line follower', 'Teams of three, 24 hours, parts provided. No experience needed; mentors on site all night.', { category: 'hackathon', startsAt: at(9, 9), endsAt: at(10, 9), place: 'Lab 3, Block B', link: 'https://example.org/hackathon', created: at(-2, 18) }),
  post('e2', 'club', 'club-ieee', 'Talk: how a satellite phones home', 'An engineer from a ground station explains how small satellites talk to Earth. Questions welcome.', { category: 'talk', startsAt: at(3, 17), place: 'Amphi A', created: at(-1, 12) }),
  post('e3', 'club', 'club-theatre', 'End-of-term show: rehearsed readings', 'Three short plays written by students. Free entry, doors at 18:30.', { category: 'show', startsAt: at(12, 19), place: 'Cultural centre hall', created: at(-5, 16) }),
  post('e4', 'club', 'preview-club', 'Soldering workshop for beginners', 'Learn to solder safely and leave with a small blinking badge you made yourself.', { category: 'workshop', startsAt: at(2, 16), place: 'Lab 3, Block B', created: at(-3, 9) }),
  post('e5', 'club', 'club-chess', 'Lunchtime blitz tournament', 'Five-minute games, prizes for the top three.', { category: 'competition', startsAt: at(-2, 12, 30), place: 'Cafeteria terrace', created: at(-9, 9) }),
];

function post(
  id: string,
  stream: Stream,
  clubId: string | null,
  title: string,
  body: string,
  extra: Partial<Post> & { created: string },
): Post {
  const { created, ...rest } = extra;
  return {
    id,
    stream,
    clubId,
    clubName: clubs.find((c) => c.id === clubId)?.name ?? null,
    authorId: clubId ?? 'preview-admin',
    title,
    body,
    flag: null,
    category: null,
    startsAt: null,
    endsAt: null,
    place: null,
    online: false,
    link: null,
    status: 'published',
    hiddenReason: null,
    createdAt: created,
    ...rest,
  };
}

const newest = (a: Post, b: Post) => (a.createdAt < b.createdAt ? 1 : -1);
const published = () => posts.filter((p) => p.status === 'published');

export const previewPosts = {
  async feed(kind: FeedKind) {
    await wait();
    if (kind === 'following') {
      const ids = new Set(clubs.filter((c) => c.following).map((c) => c.id));
      return published().filter((p) => p.clubId && ids.has(p.clubId)).sort(newest);
    }
    return published().filter((p) => p.stream === kind).sort(newest);
  },
  async post(id: string) {
    await wait();
    return posts.find((p) => p.id === id) ?? null;
  },
  async upcoming(limit: number) {
    await wait();
    const now = new Date().toISOString();
    const followed = new Set(clubs.filter((c) => c.following).map((c) => c.id));
    return published()
      .filter((p) => p.startsAt && p.startsAt >= now)
      .sort((a, b) => {
        const fa = a.clubId && followed.has(a.clubId) ? 0 : 1;
        const fb = b.clubId && followed.has(b.clubId) ? 0 : 1;
        return fa - fb || (a.startsAt! < b.startsAt! ? -1 : 1);
      })
      .slice(0, limit);
  },
  async important() {
    await wait();
    return published().filter((p) => p.flag === 'important' || p.flag === 'deadline').sort(newest);
  },
  async clubPosts(clubId: string) {
    await wait();
    return posts.filter((p) => p.clubId === clubId).sort(newest);
  },
  async moderation(stream: Stream) {
    await wait();
    return posts.filter((p) => p.stream === stream).sort(newest);
  },
  async clubs() {
    await wait();
    return clubs.map((c) => ({ ...c }));
  },
  async follow(clubId: string, follow: boolean) {
    await wait(250);
    const club = clubs.find((c) => c.id === clubId);
    if (!club || club.following === follow) return;
    club.following = follow;
    club.followers += follow ? 1 : -1;
  },
  async save(id: string | null, draft: PostDraft, stream: Stream) {
    await wait(380);
    if (draft.title.trim().length < 3 || !draft.body.trim()) throw new Error('invalid_input');
    if (stream === 'admin' ? !draft.flag : !draft.category) throw new Error('invalid_input');
    if (id) {
      posts = posts.map((p) => (p.id === id ? { ...p, ...draft, title: draft.title.trim(), body: draft.body.trim() } : p));
      return id;
    }
    const created = post(`p-${Date.now()}`, stream, stream === 'club' ? 'preview-club' : null, draft.title.trim(), draft.body.trim(), {
      ...draft,
      created: new Date().toISOString(),
    });
    posts = [created, ...posts];
    return created.id;
  },
  async remove(id: string) {
    await wait(300);
    posts = posts.filter((p) => p.id !== id);
  },
  async moderate(id: string, hide: boolean, reason: string | null) {
    await wait(300);
    if (hide && !reason?.trim()) throw new Error('note_required');
    posts = posts.map((p) => (p.id === id ? { ...p, status: hide ? 'hidden' : 'published', hiddenReason: hide ? reason : null } : p));
  },
  async describe(description: string) {
    await wait(300);
    const club = clubs.find((c) => c.id === 'preview-club');
    if (club) club.description = description.trim() || null;
  },
};
