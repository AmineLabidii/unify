import { addDays, today } from './days';
import type { Appointment, CareFlag, CareFlagListItem, CareSettings, FlagSummary, Thresholds } from './care';
import type { Checkin, Level, Outreach } from './health';

/**
 * In-memory stand-in for the psychologist's backend in the dev preview. Same rules as the
 * database functions, seeded the same way each launch. Never ships (dev builds only).
 */

const wait = (ms = 220) => new Promise((resolve) => setTimeout(resolve, ms));
const at = (daysFromNow: number, hour: number, minute = 0) => {
  const date = new Date();
  date.setDate(date.getDate() + daysFromNow);
  date.setHours(hour, minute, 0, 0);
  return date.toISOString();
};

let seed = 11;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const clamp = (n: number) => Math.min(5, Math.max(1, Math.round(n))) as Level;

/** 28 days of check-ins that drift down over the last week or so. */
function series(drop: number): Checkin[] {
  const out: Checkin[] = [];
  for (let ago = 27; ago >= 0; ago -= 1) {
    if (random() < 0.2) continue;
    const base = 3.6 - (ago < 9 ? drop : 0) + (random() - 0.5) * 1.2;
    out.push({
      day: addDays(today(), -ago),
      mood: clamp(base),
      sleep: clamp(base - 0.2 + (random() - 0.5)),
      stress: clamp(6.2 - base + (random() - 0.5)),
    });
  }
  return out;
}

const defaults: Thresholds = {
  windowDays: 7,
  moodEnabled: true,
  moodAtMost: 2,
  moodDays: 4,
  sleepEnabled: true,
  sleepAtMost: 2,
  sleepDays: 5,
  stressEnabled: true,
  stressAtLeast: 4,
  stressDays: 5,
  cooldownDays: 14,
  updatedAt: at(-30, 10),
};

function summarize(days: Checkin[], t: Thresholds, to = today()): FlagSummary {
  const from = addDays(to, -(t.windowDays - 1));
  const inWindow = days.filter((d) => d.day >= from && d.day <= to);
  const avg = (key: 'mood' | 'sleep' | 'stress') =>
    inWindow.length ? Math.round((inWindow.reduce((s, d) => s + d[key], 0) / inWindow.length) * 10) / 10 : null;
  const lowMoodDays = inWindow.filter((d) => d.mood <= t.moodAtMost).length;
  const lowSleepDays = inWindow.filter((d) => d.sleep <= t.sleepAtMost).length;
  const highStressDays = inWindow.filter((d) => d.stress >= t.stressAtLeast).length;
  const rules: FlagSummary['rules'] = [];
  if (t.moodEnabled && lowMoodDays >= t.moodDays) rules.push('mood');
  if (t.sleepEnabled && lowSleepDays >= t.sleepDays) rules.push('sleep');
  if (t.stressEnabled && highStressDays >= t.stressDays) rules.push('stress');
  return {
    from,
    to,
    windowDays: t.windowDays,
    checkins: inWindow.length,
    lowMoodDays,
    lowSleepDays,
    highStressDays,
    average: { mood: avg('mood'), sleep: avg('sleep'), stress: avg('stress') },
    rules: rules.length ? rules : ['mood'],
    thresholds: t,
  };
}

type Case = Omit<CareFlag, 'now'> & { summary: FlagSummary | null };

function makeCase(id: string, name: string, email: string, drop: number, raisedDaysAgo: number): Case {
  const days = series(drop);
  return {
    id,
    status: 'open',
    raisedAt: at(-raisedDaysAgo, 21, 10),
    closedAt: null,
    closeReason: null,
    mine: false,
    assigned: false,
    note: null,
    student: { name, email },
    summary: summarize(days, defaults, addDays(today(), -raisedDaysAgo)),
    days,
    outreach: [],
    history: [{ at: at(-raisedDaysAgo, 21, 10), action: 'flag.raised', by: null, byStudent: false }],
  };
}

const me = 'Yasmine Ben Salah';
const slot = (id: string, daysFromNow: number, hour: number, minute: number, mode: 'in_person' | 'online', booked = false) => ({
  id,
  startsAt: at(daysFromNow, hour, minute),
  minutes: 30,
  mode,
  place: mode === 'in_person' ? 'Block A, room 4' : null,
  booked,
});

const cases: Case[] = [
  makeCase('case-sami', 'Sami Trabelsi', 'sami.trabelsi@preview.tn', 2.1, 0),
  (() => {
    const c = makeCase('case-ines', 'Ines Mansouri', 'ines.mansouri@preview.tn', 1.8, 3);
    c.status = 'contacted';
    c.mine = true;
    c.assigned = true;
    const offer: Outreach & { mine: boolean } = {
      id: 'offer-ines',
      status: 'sent',
      message: "Hi Ines, I'm from the university wellbeing service. If you'd like to talk, here are two times.",
      createdAt: at(-2, 11, 20),
      respondedAt: null,
      reply: null,
      cancelledBy: null,
      cancelNote: null,
      fromName: me,
      mine: true,
      slots: [slot('ines-1', 1, 11, 0, 'in_person'), slot('ines-2', 2, 15, 30, 'online')],
    };
    c.outreach = [offer];
    c.history.unshift({ at: at(-2, 11, 20), action: 'outreach.sent', by: me, byStudent: false });
    return c;
  })(),
  (() => {
    const c = makeCase('case-mehdi', 'Mehdi Saidi', 'mehdi.saidi@preview.tn', 1.5, 6);
    c.status = 'contacted';
    c.mine = true;
    c.assigned = true;
    c.note = 'Exams and a part-time job. Prefers in person.';
    c.outreach = [
      {
        id: 'offer-mehdi',
        status: 'booked',
        message: "Hi Mehdi, I'm from the wellbeing service. Would one of these times suit you?",
        createdAt: at(-5, 9, 40),
        respondedAt: at(-4, 19, 5),
        reply: 'Thank you. Thursday works.',
        cancelledBy: null,
        cancelNote: null,
        fromName: me,
        mine: true,
        slots: [slot('mehdi-1', 1, 9, 30, 'in_person', true), slot('mehdi-2', 2, 13, 0, 'in_person')],
      },
    ];
    c.history.unshift(
      { at: at(-4, 19, 5), action: 'outreach.booked', by: null, byStudent: true },
      { at: at(-5, 9, 40), action: 'outreach.sent', by: me, byStudent: false },
    );
    return c;
  })(),
  (() => {
    const c = makeCase('case-omar', 'Omar Kefi', 'omar.kefi@preview.tn', 1.2, 16);
    c.status = 'closed';
    c.closedAt = at(-9, 16, 0);
    c.closeReason = 'resolved';
    c.mine = true;
    c.assigned = true;
    c.note = 'Met twice. Feeling better after exams.';
    return c;
  })(),
];

let settings: CareSettings = {
  thresholds: defaults,
  thresholdsUpdatedBy: null,
  service: {
    name: 'Wellbeing service',
    place: 'Block A, ground floor, next to the library',
    hours: 'Monday to Friday, 9:00 to 16:00',
    email: 'ecoute@preview.tn',
    phone: null,
  },
  shareAggregates: false,
};

const find = (id: string) => {
  const c = cases.find((x) => x.id === id);
  if (!c) throw new Error('flag_not_found');
  return c;
};

function toListItem(c: Case): CareFlagListItem {
  const latest = c.outreach[0];
  const booked = c.outreach.find((o) => o.status === 'booked')?.slots.find((s) => s.booked);
  return {
    id: c.id,
    status: c.status,
    raisedAt: c.raisedAt,
    closedAt: c.closedAt,
    closeReason: c.closeReason,
    name: c.student.name,
    summary: c.summary,
    mine: c.mine,
    outreachStatus: latest?.status ?? null,
    nextChat: booked && new Date(booked.startsAt).getTime() > Date.now() ? booked.startsAt : null,
  };
}

export const previewCare = {
  async flags(closed: boolean): Promise<CareFlagListItem[]> {
    await wait();
    return cases.filter((c) => (c.status === 'closed') === closed).map(toListItem);
  },

  async flag(id: string): Promise<CareFlag> {
    await wait();
    const c = find(id);
    return { ...c, now: summarize(c.days, settings.thresholds), outreach: c.outreach.map((o) => ({ ...o })) };
  },

  async take(id: string) {
    await wait(300);
    const c = find(id);
    c.mine = true;
    c.assigned = true;
  },

  async send(id: string, message: string, slots: { startsAt: string; minutes: number; mode: 'in_person' | 'online'; place: string | null }[]) {
    await wait(420);
    const c = find(id);
    if (c.outreach.some((o) => o.status === 'sent')) throw new Error('outreach_pending');
    if (slots.some((s) => new Date(s.startsAt).getTime() < Date.now() + 30 * 60e3)) throw new Error('slot_in_past');
    c.status = 'contacted';
    c.mine = true;
    c.assigned = true;
    c.outreach.unshift({
      id: `offer-${Date.now()}`,
      status: 'sent',
      message,
      createdAt: new Date().toISOString(),
      respondedAt: null,
      reply: null,
      cancelledBy: null,
      cancelNote: null,
      fromName: me,
      mine: true,
      slots: slots.map((s, i) => ({ ...s, id: `s-${Date.now()}-${i}`, booked: false })),
    });
    c.history.unshift({ at: new Date().toISOString(), action: 'outreach.sent', by: me, byStudent: false });
  },

  async withdraw(caseId: string, offerId: string) {
    await wait(300);
    const offer = find(caseId).outreach.find((o) => o.id === offerId);
    if (!offer || offer.status !== 'sent') throw new Error('outreach_closed');
    offer.status = 'withdrawn';
  },

  async cancelChat(caseId: string, offerId: string, note: string | null) {
    await wait(300);
    const offer = find(caseId).outreach.find((o) => o.id === offerId);
    if (!offer || offer.status !== 'booked') throw new Error('outreach_closed');
    offer.status = 'cancelled';
    offer.cancelledBy = 'psychologist';
    offer.cancelNote = note;
  },

  async note(id: string, note: string) {
    await wait(300);
    find(id).note = note.trim() || null;
  },

  async close(id: string, reason: 'resolved' | 'no_action', note: string | null) {
    await wait(380);
    const c = find(id);
    c.status = 'closed';
    c.closedAt = new Date().toISOString();
    c.closeReason = reason;
    if (note?.trim()) c.note = note.trim();
    for (const o of c.outreach) if (o.status === 'sent') o.status = 'withdrawn';
    c.history.unshift({ at: c.closedAt, action: 'flag.closed', by: me, byStudent: false });
  },

  async appointments(): Promise<Appointment[]> {
    await wait();
    return cases
      .flatMap((c) =>
        c.outreach
          .filter((o) => o.status === 'booked')
          .flatMap((o) =>
            o.slots
              .filter((s) => s.booked)
              .map((s) => ({
                outreachId: o.id,
                flagId: c.id,
                startsAt: s.startsAt,
                minutes: s.minutes,
                mode: s.mode,
                place: s.place,
                name: c.student.name,
                reply: o.reply,
              })),
          ),
      )
      .sort((a, b) => (a.startsAt < b.startsAt ? -1 : 1));
  },

  async settings(): Promise<CareSettings> {
    await wait();
    return settings;
  },

  async updateThresholds(t: Omit<Thresholds, 'updatedAt'>): Promise<CareSettings> {
    await wait(380);
    const days = [t.moodDays, t.sleepDays, t.stressDays];
    if (days.some((d) => d > t.windowDays) || !(t.moodEnabled || t.sleepEnabled || t.stressEnabled)) {
      throw new Error('invalid_input');
    }
    settings = { ...settings, thresholds: { ...t, updatedAt: new Date().toISOString() }, thresholdsUpdatedBy: me };
    return settings;
  },

  async updateService(service: CareSettings['service'], shareAggregates: boolean): Promise<CareSettings> {
    await wait(380);
    if (service.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(service.email)) throw new Error('invalid_input');
    settings = { ...settings, service, shareAggregates };
    return settings;
  },
};
