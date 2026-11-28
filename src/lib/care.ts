import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { previewCare } from './care.preview';
import { env } from './env';
import {
  toHealthError,
  toOutreach,
  type CareService,
  type Checkin,
  type Level,
  type Measure,
  type Outreach,
  type OutreachStatus,
} from './health';
import { supabase } from './supabase';

/**
 * The psychologist's side of Health. Every call is a security-definer function that checks the
 * caller is an active psychologist, that the student is sharing right now, and that the case is
 * at the psychologist's university and unassigned or theirs. There is no table access at all.
 */

export type CareFlagStatus = 'open' | 'contacted' | 'closed';
export type CloseReason = 'resolved' | 'no_action' | 'sharing_off' | 'data_deleted';

export type Thresholds = {
  windowDays: number;
  moodEnabled: boolean;
  moodAtMost: number;
  moodDays: number;
  sleepEnabled: boolean;
  sleepAtMost: number;
  sleepDays: number;
  stressEnabled: boolean;
  stressAtLeast: number;
  stressDays: number;
  cooldownDays: number;
  updatedAt: string | null;
};

export type FlagSummary = {
  from: string;
  to: string;
  windowDays: number;
  checkins: number;
  lowMoodDays: number;
  lowSleepDays: number;
  highStressDays: number;
  average: Record<Measure, number | null>;
  rules: Measure[];
  thresholds: Thresholds | null;
};

export type CareFlagListItem = {
  id: string;
  status: CareFlagStatus;
  raisedAt: string;
  closedAt: string | null;
  closeReason: CloseReason | null;
  name: string;
  summary: FlagSummary | null;
  mine: boolean;
  outreachStatus: OutreachStatus | null;
  nextChat: string | null;
};

export type CareHistoryItem = { at: string; action: string; by: string | null; byStudent: boolean };

export type CareFlag = {
  id: string;
  status: CareFlagStatus;
  raisedAt: string;
  closedAt: string | null;
  closeReason: CloseReason | null;
  mine: boolean;
  assigned: boolean;
  note: string | null;
  student: { name: string; email: string };
  summary: FlagSummary | null;
  /** The same counts for the window ending today, recomputed live. */
  now: FlagSummary;
  days: Checkin[];
  outreach: (Outreach & { mine: boolean })[];
  history: CareHistoryItem[];
};

export type Appointment = {
  outreachId: string;
  flagId: string;
  startsAt: string;
  minutes: number;
  mode: 'in_person' | 'online';
  place: string | null;
  name: string;
  reply: string | null;
};

export type CareSettings = {
  thresholds: Thresholds;
  thresholdsUpdatedBy: string | null;
  service: CareService;
  shareAggregates: boolean;
};

export type NewSlot = { startsAt: string; minutes: number; mode: 'in_person' | 'online'; place: string | null };

const CODES = [
  'not_allowed',
  'flag_not_found',
  'flag_closed',
  'outreach_pending',
  'outreach_not_found',
  'outreach_closed',
  'slot_in_past',
  'invalid_input',
] as const;
export type CareErrorCode = (typeof CODES)[number] | 'network' | 'unknown';

export class CareError extends Error {
  constructor(readonly code: CareErrorCode) {
    super(code);
    this.name = 'CareError';
  }
}

function toCareError(error: unknown): CareError {
  if (error instanceof CareError) return error;
  const message = (error as { message?: string } | null)?.message ?? '';
  const code = CODES.find((c) => message.includes(c));
  if (code) return new CareError(code);
  return new CareError(toHealthError(error).code === 'network' ? 'network' : 'unknown');
}

type Row = Record<string, unknown>;
const preview = env.previewRole !== null;

async function rpc<T>(name: string, args?: Record<string, unknown>): Promise<T> {
  if (!supabase) throw new CareError('unknown');
  const { data, error } = await supabase.rpc(name, args);
  if (error) throw toCareError(error);
  return data as T;
}

function toThresholds(r: Row): Thresholds {
  return {
    windowDays: Number(r.window_days),
    moodEnabled: Boolean(r.mood_enabled),
    moodAtMost: Number(r.mood_at_most),
    moodDays: Number(r.mood_days),
    sleepEnabled: Boolean(r.sleep_enabled),
    sleepAtMost: Number(r.sleep_at_most),
    sleepDays: Number(r.sleep_days),
    stressEnabled: Boolean(r.stress_enabled),
    stressAtLeast: Number(r.stress_at_least),
    stressDays: Number(r.stress_days),
    cooldownDays: Number(r.cooldown_days),
    updatedAt: (r.updated_at as string | null) ?? null,
  };
}

function toSummary(r: Row | null | undefined): FlagSummary | null {
  if (!r) return null;
  const average = (r.average as Row | null) ?? {};
  const num = (v: unknown) => (v === null || v === undefined ? null : Number(v));
  return {
    from: r.from as string,
    to: r.to as string,
    windowDays: Number(r.window_days),
    checkins: Number(r.checkins),
    lowMoodDays: Number(r.low_mood_days),
    lowSleepDays: Number(r.low_sleep_days),
    highStressDays: Number(r.high_stress_days),
    average: { mood: num(average.mood), sleep: num(average.sleep), stress: num(average.stress) },
    rules: ((r.rules as string[] | null) ?? []) as Measure[],
    thresholds: r.thresholds ? toThresholds(r.thresholds as Row) : null,
  };
}

function toListItem(r: Row): CareFlagListItem {
  return {
    id: r.id as string,
    status: r.status as CareFlagStatus,
    raisedAt: r.raised_at as string,
    closedAt: (r.closed_at as string | null) ?? null,
    closeReason: (r.close_reason as CloseReason | null) ?? null,
    name: r.name as string,
    summary: toSummary(r.summary as Row | null),
    mine: Boolean(r.mine),
    outreachStatus: (r.outreach_status as OutreachStatus | null) ?? null,
    nextChat: (r.next_chat as string | null) ?? null,
  };
}

function toFlag(r: Row): CareFlag {
  const student = r.student as Row;
  return {
    id: r.id as string,
    status: r.status as CareFlagStatus,
    raisedAt: r.raised_at as string,
    closedAt: (r.closed_at as string | null) ?? null,
    closeReason: (r.close_reason as CloseReason | null) ?? null,
    mine: Boolean(r.mine),
    assigned: Boolean(r.assigned),
    note: (r.note as string | null) ?? null,
    student: { name: student.name as string, email: student.email as string },
    summary: toSummary(r.summary as Row | null),
    now: toSummary(r.now as Row) as FlagSummary,
    days: ((r.days as Row[] | null) ?? []).map((d) => ({
      day: d.day as string,
      mood: d.mood as Level,
      sleep: d.sleep as Level,
      stress: d.stress as Level,
    })),
    outreach: ((r.outreach as Row[] | null) ?? []).map((o) => ({ ...toOutreach(o), mine: Boolean(o.mine) })),
    history: ((r.history as Row[] | null) ?? []).map((h) => ({
      at: h.at as string,
      action: h.action as string,
      by: (h.by as string | null) ?? null,
      byStudent: Boolean(h.by_student),
    })),
  };
}

function toSettings(r: Row): CareSettings {
  const service = (r.service as Row | null) ?? {};
  return {
    thresholds: toThresholds(r.thresholds as Row),
    thresholdsUpdatedBy: (r.thresholds_updated_by as string | null) ?? null,
    service: {
      name: (service.name as string | null) ?? null,
      place: (service.place as string | null) ?? null,
      hours: (service.hours as string | null) ?? null,
      email: (service.email as string | null) ?? null,
      phone: (service.phone as string | null) ?? null,
    },
    shareAggregates: Boolean(r.share_aggregates),
  };
}

// ─── Queries ──────────────────────────────────────────────────────────────────

export function useCareFlags(closed: boolean) {
  return useQuery<CareFlagListItem[], CareError>({
    queryKey: ['care-flags', closed],
    queryFn: async () =>
      preview ? previewCare.flags(closed) : (await rpc<Row[]>('care_flags', { p_closed: closed })).map(toListItem),
  });
}

/** Opening a case is logged (once a day) so the student can see it was looked at. */
export function useCareFlag(id: string | undefined) {
  return useQuery<CareFlag, CareError>({
    queryKey: ['care-flag', id],
    enabled: Boolean(id),
    queryFn: async () => (preview ? previewCare.flag(id!) : toFlag(await rpc<Row>('care_flag', { p_id: id }))),
  });
}

export function useCareAppointments() {
  return useQuery<Appointment[], CareError>({
    queryKey: ['care-appointments'],
    queryFn: async () => {
      if (preview) return previewCare.appointments();
      return (await rpc<Row[]>('care_appointments')).map((a) => ({
        outreachId: a.outreach_id as string,
        flagId: a.flag_id as string,
        startsAt: a.starts_at as string,
        minutes: Number(a.minutes),
        mode: a.mode as Appointment['mode'],
        place: (a.place as string | null) ?? null,
        name: a.name as string,
        reply: (a.reply as string | null) ?? null,
      }));
    },
  });
}

export function useCareSettings() {
  return useQuery<CareSettings, CareError>({
    queryKey: ['care-settings'],
    queryFn: async () => (preview ? previewCare.settings() : toSettings(await rpc<Row>('get_care_settings'))),
  });
}

// ─── Mutations ────────────────────────────────────────────────────────────────

function useCareMutation<TVariables, TResult = void>(fn: (variables: TVariables) => Promise<TResult>) {
  const queryClient = useQueryClient();
  return useMutation<TResult, CareError, TVariables>({
    mutationFn: async (variables) => {
      try {
        return await fn(variables);
      } catch (error) {
        throw toCareError(error);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['care-flags'] });
      queryClient.invalidateQueries({ queryKey: ['care-flag'] });
      queryClient.invalidateQueries({ queryKey: ['care-appointments'] });
    },
  });
}

export function useTakeFlag() {
  return useCareMutation<string>(async (id) => {
    if (preview) return previewCare.take(id);
    await rpc('take_care_flag', { p_id: id });
  });
}

export function useSendOutreach() {
  return useCareMutation<{ flagId: string; message: string; slots: NewSlot[] }>(async ({ flagId, message, slots }) => {
    if (preview) return previewCare.send(flagId, message, slots);
    await rpc('send_care_outreach', {
      p_flag: flagId,
      p_message: message,
      p_slots: slots.map((s) => ({ starts_at: s.startsAt, minutes: s.minutes, mode: s.mode, place: s.place })),
    });
  });
}

export function useWithdrawOutreach() {
  return useCareMutation<{ flagId: string; outreachId: string }>(async ({ flagId, outreachId }) => {
    if (preview) return previewCare.withdraw(flagId, outreachId);
    await rpc('withdraw_care_outreach', { p_outreach: outreachId });
  });
}

export function useCancelChat() {
  return useCareMutation<{ flagId: string; outreachId: string; note: string | null }>(
    async ({ flagId, outreachId, note }) => {
      if (preview) return previewCare.cancelChat(flagId, outreachId, note);
      await rpc('cancel_care_booking', { p_outreach: outreachId, p_reason: note });
    },
  );
}

export function useSaveNote() {
  return useCareMutation<{ flagId: string; note: string }>(async ({ flagId, note }) => {
    if (preview) return previewCare.note(flagId, note);
    await rpc('save_care_note', { p_id: flagId, p_note: note });
  });
}

export function useCloseFlag() {
  return useCareMutation<{ flagId: string; reason: 'resolved' | 'no_action'; note: string | null }>(
    async ({ flagId, reason, note }) => {
      if (preview) return previewCare.close(flagId, reason, note);
      await rpc('close_care_flag', { p_id: flagId, p_reason: reason, p_note: note });
    },
  );
}

export function useUpdateThresholds() {
  const queryClient = useQueryClient();
  return useMutation<CareSettings, CareError, Omit<Thresholds, 'updatedAt'>>({
    mutationFn: async (t) => {
      try {
        if (preview) return await previewCare.updateThresholds(t);
        return toSettings(
          await rpc<Row>('update_burnout_thresholds', {
            p_window_days: t.windowDays,
            p_mood_enabled: t.moodEnabled,
            p_mood_at_most: t.moodAtMost,
            p_mood_days: t.moodDays,
            p_sleep_enabled: t.sleepEnabled,
            p_sleep_at_most: t.sleepAtMost,
            p_sleep_days: t.sleepDays,
            p_stress_enabled: t.stressEnabled,
            p_stress_at_least: t.stressAtLeast,
            p_stress_days: t.stressDays,
            p_cooldown_days: t.cooldownDays,
          }),
        );
      } catch (error) {
        throw toCareError(error);
      }
    },
    onSuccess: (settings) => queryClient.setQueryData(['care-settings'], settings),
  });
}

export function useUpdateService() {
  const queryClient = useQueryClient();
  return useMutation<CareSettings, CareError, { service: CareService; shareAggregates: boolean }>({
    mutationFn: async ({ service, shareAggregates }) => {
      try {
        if (preview) return await previewCare.updateService(service, shareAggregates);
        return toSettings(
          await rpc<Row>('update_care_service', {
            p_name: service.name,
            p_place: service.place,
            p_hours: service.hours,
            p_email: service.email,
            p_phone: service.phone,
            p_share_aggregates: shareAggregates,
          }),
        );
      } catch (error) {
        throw toCareError(error);
      }
    },
    onSuccess: (settings) => queryClient.setQueryData(['care-settings'], settings),
  });
}
