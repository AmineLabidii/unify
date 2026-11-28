import { addDays, today } from './days';
import type { Checkin, HealthSharing, Level, Outreach } from './health';

/**
 * In-memory stand-in for the health backend in the dev preview (EXPO_PUBLIC_DEV_PREVIEW_ROLE).
 * It follows the same rules as the database functions so the screens behave as they will for
 * real: one check-in per day, sharing on and off, offers to talk that can be booked or declined.
 * Seeded the same way every launch so screenshots are stable. Never ships (dev builds only).
 */

const wait = (ms = 220) => new Promise((resolve) => setTimeout(resolve, ms));

function seededLevels(): Map<string, Checkin> {
  let seed = 7;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const clamp = (n: number) => Math.min(5, Math.max(1, Math.round(n))) as Level;
  const map = new Map<string, Checkin>();
  const now = today();
  for (let ago = 44; ago >= 1; ago -= 1) {
    if (random() < 0.18) continue; // some days nobody checks in
    // A gentle rhythm: a harder stretch around exams two to three weeks ago.
    const exams = ago >= 14 && ago <= 19 ? -1.6 : 0;
    const base = 3.5 + exams + (random() - 0.5) * 1.6;
    const day = addDays(now, -ago);
    map.set(day, {
      day,
      mood: clamp(base),
      sleep: clamp(base - 0.3 + (random() - 0.5) * 1.4),
      stress: clamp(6 - base + (random() - 0.5) * 1.2),
    });
  }
  return map;
}

const at = (daysFromNow: number, hour: number, minute = 0) => {
  const date = new Date();
  date.setDate(date.getDate() + daysFromNow);
  date.setHours(hour, minute, 0, 0);
  return date.toISOString();
};

const state = {
  checkins: seededLevels(),
  sharing: true,
  since: at(-12, 18, 40) as string | null,
  name: 'Yasmine Ben Salah' as string | null,
  history: [
    { at: at(-1, 15, 5), action: 'outreach.sent', by: 'Amira Ben Ali' },
    { at: at(-1, 14, 52), action: 'flag.viewed', by: 'Amira Ben Ali' },
    { at: at(-2, 21, 10), action: 'flag.raised', by: null },
    { at: at(-12, 18, 40), action: 'sharing.on', by: null },
  ] as HealthSharing['history'],
  outreach: [
    {
      id: 'preview-outreach',
      status: 'sent',
      message:
        "Hi Yasmine, I'm Amira from the university wellbeing service. You don't need to explain anything. I just wanted to offer a time to talk, if you'd like one.",
      createdAt: at(-1, 15, 5),
      respondedAt: null,
      reply: null,
      cancelledBy: null,
      cancelNote: null,
      fromName: 'Amira Ben Ali',
      slots: [
        { id: 'slot-1', startsAt: at(2, 10, 0), minutes: 30, mode: 'in_person', place: 'Block A, room 4', booked: false },
        { id: 'slot-2', startsAt: at(3, 14, 30), minutes: 45, mode: 'online', place: null, booked: false },
      ],
    },
  ] as Outreach[],
  service: {
    name: 'Wellbeing service',
    place: 'Block A, ground floor, next to the library',
    hours: 'Monday to Friday, 9:00 to 16:00',
    email: 'ecoute@preview.tn',
    phone: '+216 71 000 000',
  },
};

const log = (action: string, by: string | null = null) =>
  state.history.unshift({ at: new Date().toISOString(), action, by });

export const previewHealth = {
  async checkins(from: string, to: string): Promise<Checkin[]> {
    await wait();
    return [...state.checkins.values()].filter((c) => c.day >= from && c.day <= to).sort((a, b) => (a.day < b.day ? -1 : 1));
  },

  async save(checkin: Checkin): Promise<Checkin> {
    await wait(420);
    state.checkins.set(checkin.day, checkin);
    return checkin;
  },

  async sharing(): Promise<HealthSharing> {
    await wait();
    return {
      sharing: state.sharing,
      since: state.since,
      textVersion: state.sharing ? 1 : null,
      name: state.name,
      history: [...state.history],
      outreach: state.outreach.filter((o) => o.status !== 'withdrawn').map((o) => ({ ...o, slots: [...o.slots] })),
      service: state.service,
    };
  },

  async setSharing(on: boolean, name: string | null): Promise<HealthSharing> {
    await wait(380);
    if (on && !state.sharing) {
      if (name) state.name = name;
      if (!state.name) throw new Error('name_required');
      state.sharing = true;
      state.since = new Date().toISOString();
      log('sharing.on');
    } else if (!on && state.sharing) {
      state.sharing = false;
      state.since = null;
      for (const o of state.outreach) if (o.status === 'sent') o.status = 'withdrawn';
      log('sharing.off');
    }
    return previewHealth.sharing();
  },

  async respond(id: string, slotId: string | null, reply: string | null): Promise<HealthSharing> {
    await wait(380);
    const offer = state.outreach.find((o) => o.id === id);
    if (!offer) throw new Error('outreach_not_found');
    if (offer.status !== 'sent') throw new Error('outreach_closed');
    offer.reply = reply?.trim() || null;
    offer.respondedAt = new Date().toISOString();
    if (slotId) {
      const slot = offer.slots.find((s) => s.id === slotId);
      if (!slot) throw new Error('slot_unavailable');
      slot.booked = true;
      offer.status = 'booked';
      log('outreach.booked');
    } else {
      offer.status = 'declined';
      log('outreach.declined');
    }
    return previewHealth.sharing();
  },

  async cancel(id: string, note: string | null): Promise<void> {
    await wait(380);
    const offer = state.outreach.find((o) => o.id === id);
    if (!offer || offer.status !== 'booked') throw new Error('outreach_closed');
    offer.status = 'cancelled';
    offer.cancelledBy = 'student';
    offer.cancelNote = note?.trim() || null;
    log('booking.cancelled');
  },

  async deleteAll(): Promise<void> {
    await wait(420);
    state.checkins.clear();
    state.sharing = false;
    state.since = null;
    for (const o of state.outreach) if (o.status === 'sent') o.status = 'withdrawn';
    log('health.deleted');
  },
};
