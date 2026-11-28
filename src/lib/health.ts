import { keepPreviousData, useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';

import { env } from './env';
import { previewHealth } from './health.preview';
import { supabase } from './supabase';

/**
 * The student's side of Health. Check-ins are read straight from health_checkins (RLS returns
 * only the student's own rows); everything else goes through security-definer functions in
 * supabase/migrations/20261129000100_health_core.sql. Nothing here is ever loaded for staff.
 */

export type Level = 1 | 2 | 3 | 4 | 5;
export type Measure = 'mood' | 'sleep' | 'stress';
export const MEASURES: readonly Measure[] = ['mood', 'sleep', 'stress'];
/** Easiest answer first, the order the check-in lists them in. */
export const EASIEST_FIRST: Record<Measure, readonly Level[]> = {
  mood: [5, 4, 3, 2, 1],
  sleep: [5, 4, 3, 2, 1],
  stress: [1, 2, 3, 4, 5],
};

export type Checkin = { day: string; mood: Level; sleep: Level; stress: Level };

/** Bump when the sharing sentence changes; the database stores which version was agreed to. */
export const CONSENT_TEXT_VERSION = 1;

/** How easy the day was on one measure: 1 hardest, 5 easiest. Stress counts the other way. */
export function ease(measure: Measure, value: Level): Level {
  return (measure === 'stress' ? 6 - value : value) as Level;
}

/** Picks the gentler message after a check-in. Wording only; never stored or shared. */
export function isHarderDay(checkin: Pick<Checkin, Measure>): boolean {
  return checkin.mood <= 2 || checkin.sleep <= 1 || checkin.stress >= 4;
}

export type CareSlot = {
  id: string;
  startsAt: string;
  minutes: number;
  mode: 'in_person' | 'online';
  place: string | null;
  booked: boolean;
};

export type OutreachStatus = 'sent' | 'booked' | 'declined' | 'cancelled' | 'withdrawn';

export type Outreach = {
  id: string;
  status: OutreachStatus;
  message: string;
  createdAt: string;
  respondedAt: string | null;
  reply: string | null;
  cancelledBy: 'student' | 'psychologist' | null;
  cancelNote: string | null;
  fromName: string;
  slots: CareSlot[];
};

export type CareService = {
  name: string | null;
  place: string | null;
  hours: string | null;
  email: string | null;
  phone: string | null;
};

export type SharingEvent = { at: string; action: string; by: string | null };

export type HealthSharing = {
  sharing: boolean;
  since: string | null;
  textVersion: number | null;
  name: string | null;
  history: SharingEvent[];
  outreach: Outreach[];
  service: CareService | null;
};

const CODES = [
  'not_allowed',
  'day_out_of_range',
  'invalid_input',
  'name_required',
  'outreach_not_found',
  'outreach_closed',
  'slot_unavailable',
] as const;

export type HealthErrorCode = (typeof CODES)[number] | 'network' | 'unknown';

export class HealthError extends Error {
  constructor(readonly code: HealthErrorCode) {
    super(code);
    this.name = 'HealthError';
  }
}

export function toHealthError(error: unknown): HealthError {
  if (error instanceof HealthError) return error;
  const message = (error as { message?: string } | null)?.message ?? '';
  const code = CODES.find((c) => message.includes(c));
  if (code) return new HealthError(code);
  if (/failed to fetch|network/i.test(message)) return new HealthError('network');
  return new HealthError('unknown');
}

type Row = Record<string, unknown>;

export function toSlot(r: Row): CareSlot {
  return {
    id: r.id as string,
    startsAt: r.starts_at as string,
    minutes: Number(r.minutes),
    mode: r.mode as CareSlot['mode'],
    place: (r.place as string | null) ?? null,
    booked: Boolean(r.booked),
  };
}

export function toOutreach(r: Row): Outreach {
  return {
    id: r.id as string,
    status: r.status as OutreachStatus,
    message: r.message as string,
    createdAt: r.created_at as string,
    respondedAt: (r.responded_at as string | null) ?? null,
    reply: (r.reply as string | null) ?? null,
    cancelledBy: (r.cancelled_by as Outreach['cancelledBy']) ?? null,
    cancelNote: (r.cancel_note as string | null) ?? null,
    fromName: (r.from_name as string | null) ?? '',
    slots: ((r.slots as Row[] | null) ?? []).map(toSlot),
  };
}

function toSharing(r: Row): HealthSharing {
  const service = r.service as Row | null;
  return {
    sharing: Boolean(r.sharing),
    since: (r.since as string | null) ?? null,
    textVersion: (r.text_version as number | null) ?? null,
    name: (r.name as string | null) ?? null,
    history: ((r.history as Row[] | null) ?? []).map((h) => ({
      at: h.at as string,
      action: h.action as string,
      by: (h.by as string | null) ?? null,
    })),
    outreach: ((r.outreach as Row[] | null) ?? []).map(toOutreach),
    service: service
      ? {
          name: (service.name as string | null) ?? null,
          place: (service.place as string | null) ?? null,
          hours: (service.hours as string | null) ?? null,
          email: (service.email as string | null) ?? null,
          phone: (service.phone as string | null) ?? null,
        }
      : null,
  };
}

const preview = env.previewRole !== null;

async function rpc<T>(name: string, args?: Record<string, unknown>): Promise<T> {
  if (!supabase) throw new HealthError('unknown');
  const { data, error } = await supabase.rpc(name, args);
  if (error) throw toHealthError(error);
  return data as T;
}

// ─── Check-ins ────────────────────────────────────────────────────────────────

/** The student's check-ins between two days (both included), oldest first. */
export function useCheckins(from: string, to: string) {
  return useQuery<Checkin[], HealthError>({
    queryKey: ['checkins', from, to],
    placeholderData: keepPreviousData,
    queryFn: async () => {
      if (preview) return previewHealth.checkins(from, to);
      if (!supabase) return [];
      const { data, error } = await supabase
        .from('health_checkins')
        .select('day, mood, sleep, stress')
        .gte('day', from)
        .lte('day', to)
        .order('day');
      if (error) throw toHealthError(error);
      return (data ?? []) as Checkin[];
    },
  });
}

/** Puts a saved check-in into every cached range that covers its day, so tiles fill at once. */
function writeThrough(queryClient: QueryClient, checkin: Checkin) {
  for (const query of queryClient.getQueryCache().findAll({ queryKey: ['checkins'] })) {
    const [, from, to] = query.queryKey as [string, string, string];
    if (checkin.day < from || checkin.day > to) continue;
    queryClient.setQueryData<Checkin[]>(query.queryKey, (old) =>
      [...(old ?? []).filter((c) => c.day !== checkin.day), checkin].sort((a, b) => (a.day < b.day ? -1 : 1)),
    );
  }
}

export function useSaveCheckin() {
  const queryClient = useQueryClient();
  return useMutation<Checkin, HealthError, Checkin>({
    mutationFn: async (checkin) => {
      if (preview) return previewHealth.save(checkin);
      const saved = await rpc<Row>('save_checkin', {
        p_day: checkin.day,
        p_mood: checkin.mood,
        p_sleep: checkin.sleep,
        p_stress: checkin.stress,
      });
      return {
        day: saved.day as string,
        mood: saved.mood as Level,
        sleep: saved.sleep as Level,
        stress: saved.stress as Level,
      };
    },
    onSuccess: (checkin) => {
      writeThrough(queryClient, checkin);
      queryClient.invalidateQueries({ queryKey: ['checkins'] });
      queryClient.invalidateQueries({ queryKey: ['health-sharing'] });
    },
  });
}

// ─── Sharing, outreach, service ───────────────────────────────────────────────

export function useHealthSharing() {
  return useQuery<HealthSharing, HealthError>({
    queryKey: ['health-sharing'],
    queryFn: async () => (preview ? previewHealth.sharing() : toSharing(await rpc<Row>('my_health_sharing'))),
  });
}

function useSharingMutation<TVariables>(fn: (variables: TVariables) => Promise<HealthSharing | void>) {
  const queryClient = useQueryClient();
  return useMutation<HealthSharing | void, HealthError, TVariables>({
    mutationFn: async (variables) => {
      try {
        return await fn(variables);
      } catch (error) {
        throw toHealthError(error);
      }
    },
    onSuccess: (result) => {
      if (result) queryClient.setQueryData(['health-sharing'], result);
      queryClient.invalidateQueries({ queryKey: ['health-sharing'] });
    },
  });
}

export function useSetSharing() {
  return useSharingMutation<{ on: boolean; name?: string | null; locale: 'en' | 'fr' | 'ar' }>(
    async ({ on, name, locale }) =>
      preview
        ? previewHealth.setSharing(on, name ?? null)
        : toSharing(
            await rpc<Row>('set_health_sharing', {
              p_on: on,
              p_name: name ?? null,
              p_text_version: CONSENT_TEXT_VERSION,
              p_locale: locale,
            }),
          ),
  );
}

/** Book one of the offered times (slotId), or say not now (slotId null). */
export function useRespondToOutreach() {
  return useSharingMutation<{ id: string; slotId: string | null; reply: string | null }>(
    async ({ id, slotId, reply }) =>
      preview
        ? previewHealth.respond(id, slotId, reply)
        : toSharing(await rpc<Row>('respond_to_care_outreach', { p_outreach: id, p_slot: slotId, p_reply: reply })),
  );
}

export function useCancelBooking() {
  return useSharingMutation<{ id: string; note: string | null }>(async ({ id, note }) => {
    if (preview) return previewHealth.cancel(id, note);
    await rpc('cancel_care_booking', { p_outreach: id, p_reason: note });
  });
}

export function useDeleteHealthData() {
  const queryClient = useQueryClient();
  return useMutation<void, HealthError, void>({
    mutationFn: async () => {
      try {
        if (preview) await previewHealth.deleteAll();
        else await rpc('delete_my_health_data');
      } catch (error) {
        throw toHealthError(error);
      }
    },
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: ['checkins'] });
      queryClient.invalidateQueries({ queryKey: ['health-sharing'] });
    },
  });
}

/** The offer still waiting for an answer, or the next booked chat. */
export function activeOutreach(sharing: HealthSharing | undefined): Outreach | null {
  if (!sharing) return null;
  const waiting = sharing.outreach.find((o) => o.status === 'sent');
  if (waiting) return waiting;
  const now = Date.now();
  return (
    sharing.outreach.find(
      (o) => o.status === 'booked' && o.slots.some((s) => s.booked && new Date(s.startsAt).getTime() > now - 2 * 3600e3),
    ) ?? null
  );
}
