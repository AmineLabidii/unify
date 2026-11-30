import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { previewCampus } from './campus.preview';
import { env } from './env';
import type { PickedPhoto } from './photo';
import { supabase } from './supabase';

/**
 * Campus: the lost-and-found board (shared within a university) and maintenance reports
 * (between a reporter and the administration). Tables and RLS:
 * supabase/migrations/20261130000200_campus.sql.
 */

export type LostKind = 'lost' | 'found';
export type LostItem = {
  id: string;
  reporterId: string;
  kind: LostKind;
  title: string;
  description: string | null;
  place: string | null;
  contact: string | null;
  status: 'open' | 'resolved';
  /** The current photo in Storage ("lost-photos"), or null. Shown through signed links. */
  photoPath: string | null;
  createdAt: string;
};

export type ReportCategory = 'electricity' | 'plumbing' | 'it' | 'furniture' | 'cleaning' | 'heating' | 'safety' | 'other';
export const REPORT_CATEGORIES: ReportCategory[] = ['electricity', 'plumbing', 'it', 'furniture', 'cleaning', 'heating', 'safety', 'other'];
export type ReportStatus = 'open' | 'in_progress' | 'resolved' | 'closed';
export const REPORT_STATUSES: ReportStatus[] = ['open', 'in_progress', 'resolved', 'closed'];

export type Report = {
  id: string;
  reporterId: string;
  category: ReportCategory;
  place: string;
  description: string;
  status: ReportStatus;
  staffNote: string | null;
  createdAt: string;
  updatedAt: string;
};

export class CampusError extends Error {
  constructor(readonly code: 'invalid_input' | 'not_found' | 'note_required' | 'network' | 'unknown') {
    super(code);
    this.name = 'CampusError';
  }
}

function toCampusError(error: unknown): CampusError {
  if (error instanceof CampusError) return error;
  const message = (error as { message?: string } | null)?.message ?? '';
  for (const code of ['invalid_input', 'not_found', 'note_required'] as const) if (message.includes(code)) return new CampusError(code);
  if (/check constraint|violates/i.test(message)) return new CampusError('invalid_input');
  if (/failed to fetch|network/i.test(message)) return new CampusError('network');
  return new CampusError('unknown');
}

type Row = Record<string, unknown>;
const preview = env.previewRole !== null;

const toItem = (r: Row): LostItem => ({
  id: r.id as string,
  reporterId: r.reporter_id as string,
  kind: r.kind as LostKind,
  title: r.title as string,
  description: (r.description as string | null) ?? null,
  place: (r.place as string | null) ?? null,
  contact: (r.contact as string | null) ?? null,
  status: r.status as LostItem['status'],
  photoPath: (r.photo_path as string | null) ?? null,
  createdAt: r.created_at as string,
});

const toReport = (r: Row): Report => ({
  id: r.id as string,
  reporterId: r.reporter_id as string,
  category: r.category as ReportCategory,
  place: r.place as string,
  description: r.description as string,
  status: r.status as ReportStatus,
  staffNote: (r.staff_note as string | null) ?? null,
  createdAt: r.created_at as string,
  updatedAt: r.updated_at as string,
});

async function run<T>(fn: () => PromiseLike<{ data: unknown; error: unknown }>, map: (rows: Row[]) => T): Promise<T> {
  const { data, error } = await fn();
  if (error) throw toCampusError(error);
  return map(((Array.isArray(data) ? data : data ? [data] : []) as Row[]) ?? []);
}

// ─── Lost and found ───────────────────────────────────────────────────────────

export function useLostItems(kind: LostKind) {
  return useQuery<LostItem[], CampusError>({
    queryKey: ['lost', kind],
    queryFn: async () => {
      if (preview) return previewCampus.items(kind);
      if (!supabase) return [];
      const db = supabase;
      return run(() => db.from('lost_items').select('*').eq('kind', kind).eq('status', 'open').order('created_at', { ascending: false }).limit(100), (rows) => rows.map(toItem));
    },
  });
}

export function useLostItem(id: string | undefined) {
  return useQuery<LostItem | null, CampusError>({
    queryKey: ['lost-item', id],
    enabled: Boolean(id),
    queryFn: async () => {
      if (preview) return previewCampus.item(id!);
      if (!supabase) return null;
      const db = supabase;
      return run(() => db.from('lost_items').select('*').eq('id', id!).limit(1), (rows) => (rows[0] ? toItem(rows[0]) : null));
    },
  });
}

function useCampusInvalidate() {
  const queryClient = useQueryClient();
  return () => {
    for (const key of ['lost', 'lost-item', 'reports', 'report', 'my-reports']) queryClient.invalidateQueries({ queryKey: [key] });
  };
}

export type NewLostItem = { kind: LostKind; title: string; description: string | null; place: string | null; contact: string | null };

/**
 * Posts to the board, then adds the photo if there is one. If only the photo fails, the post is
 * up and `photoFailed` says so, so the poster can add it again from the post.
 */
export function usePostLostItem() {
  const invalidate = useCampusInvalidate();
  return useMutation<{ id: string; photoFailed: boolean }, CampusError, { item: NewLostItem; photo: PickedPhoto | null; universityId: string }>({
    mutationFn: async ({ item, photo, universityId }) => {
      let id: string;
      try {
        if (preview) return await previewCampus.post(item, photo?.uri ?? null);
        if (!supabase) throw new CampusError('unknown');
        const { data, error } = await supabase.from('lost_items').insert(item).select('id').single();
        if (error) throw error;
        id = data.id as string;
      } catch (error) {
        throw toCampusError(error);
      }
      if (!photo) return { id, photoFailed: false };
      const added = await attachPhoto(universityId, id, photo).then(() => true, () => false);
      return { id, photoFailed: !added };
    },
    onSuccess: invalidate,
  });
}

const PHOTOS = 'lost-photos';

/** Uploads a photo into the post's folder and makes it the post's photo. Returns its path. */
async function attachPhoto(universityId: string, itemId: string, photo: PickedPhoto): Promise<string> {
  const db = supabase!;
  const path = `${universityId}/${itemId}/${Date.now()}.jpg`;
  // An ArrayBuffer, not a Blob: Blobs made by fetch() can arrive empty on React Native.
  const body = await (await fetch(photo.uri)).arrayBuffer();
  const { error: uploadError } = await db.storage.from(PHOTOS).upload(path, body, { contentType: 'image/jpeg', upsert: false });
  if (uploadError) throw uploadError;
  const { error } = await db.from('lost_items').update({ photo_path: path }).eq('id', itemId);
  if (error) {
    await db.storage.from(PHOTOS).remove([path]);
    throw error;
  }
  return path;
}

/** Signed links (an hour) for the photos on screen, in one request. Never saved on the device. */
export function useLostPhotoUrls(paths: (string | null | undefined)[]) {
  const wanted = [...new Set(paths.filter((p): p is string => Boolean(p)))].sort();
  return useQuery<Record<string, string>, CampusError>({
    queryKey: ['lost-photo', wanted.join('|')],
    enabled: wanted.length > 0,
    staleTime: 50 * 60_000,
    queryFn: async () => {
      if (preview) return Object.fromEntries(wanted.map((path) => [path, path]));
      if (!supabase) return {};
      const { data, error } = await supabase.storage.from(PHOTOS).createSignedUrls(wanted, 3600);
      if (error) throw toCampusError(error);
      return Object.fromEntries((data ?? []).flatMap((d) => (d.path && d.signedUrl ? [[d.path, d.signedUrl]] : [])));
    },
  });
}

/** The poster adds or replaces their post's photo; the old file goes. */
export function useSetLostPhoto() {
  const invalidate = useCampusInvalidate();
  return useMutation<void, CampusError, { item: LostItem; universityId: string; photo: PickedPhoto }>({
    mutationFn: async ({ item, universityId, photo }) => {
      try {
        if (preview) return await previewCampus.setPhoto(item.id, photo.uri);
        if (!supabase) throw new CampusError('unknown');
        await attachPhoto(universityId, item.id, photo);
        if (item.photoPath) await supabase.storage.from(PHOTOS).remove([item.photoPath]);
      } catch (error) {
        throw toCampusError(error);
      }
    },
    onSuccess: invalidate,
  });
}

/**
 * Takes a post's photo down: the poster, or an admin with a reason (audited). Other students lose
 * the photo as soon as the post no longer points at it; then the file is deleted (the poster and
 * the university's admins can still read the post's files, which Storage needs to delete them).
 */
export function useRemoveLostPhoto() {
  const invalidate = useCampusInvalidate();
  return useMutation<void, CampusError, { item: LostItem; mine: boolean; reason: string | null }>({
    mutationFn: async ({ item, mine, reason }) => {
      try {
        if (preview) return await previewCampus.setPhoto(item.id, null);
        if (!supabase) throw new CampusError('unknown');
        let path = item.photoPath;
        if (mine) {
          const { error } = await supabase.from('lost_items').update({ photo_path: null }).eq('id', item.id);
          if (error) throw error;
        } else {
          const { data, error } = await supabase.rpc('remove_lost_item_photo', { p_id: item.id, p_reason: reason });
          if (error) throw error;
          path = (data as string | null) ?? path;
        }
        if (path) await supabase.storage.from(PHOTOS).remove([path]);
      } catch (error) {
        throw toCampusError(error);
      }
    },
    onSuccess: invalidate,
  });
}

export function useResolveLostItem() {
  const invalidate = useCampusInvalidate();
  return useMutation<void, CampusError, string>({
    mutationFn: async (id) => {
      try {
        if (preview) return await previewCampus.resolve(id);
        if (!supabase) throw new CampusError('unknown');
        const { error } = await supabase.from('lost_items').update({ status: 'resolved', resolved_at: new Date().toISOString() }).eq('id', id);
        if (error) throw error;
      } catch (error) {
        throw toCampusError(error);
      }
    },
    onSuccess: invalidate,
  });
}

export function useRemoveLostItem() {
  const invalidate = useCampusInvalidate();
  return useMutation<void, CampusError, { id: string; mine: boolean; reason: string | null; photoPath?: string | null }>({
    mutationFn: async ({ id, mine, reason, photoPath }) => {
      try {
        if (preview) return await previewCampus.remove(id);
        if (!supabase) throw new CampusError('unknown');
        // The poster can reach their files only while the post exists, so the photo goes first.
        if (mine && photoPath) await supabase.storage.from(PHOTOS).remove([photoPath]);
        const { error } = mine
          ? await supabase.from('lost_items').delete().eq('id', id)
          : await supabase.rpc('remove_lost_item', { p_id: id, p_reason: reason });
        if (error) throw error;
        // Admins can read, so delete, lost-and-found files at their university at any time.
        if (!mine && photoPath) await supabase.storage.from(PHOTOS).remove([photoPath]);
      } catch (error) {
        throw toCampusError(error);
      }
    },
    onSuccess: invalidate,
  });
}

// ─── Maintenance reports ──────────────────────────────────────────────────────

/** For a reporter: their own reports. For an admin: the university's, filtered by status. */
export function useReports(statuses: ReportStatus[] | null = null) {
  return useQuery<Report[], CampusError>({
    queryKey: ['reports', statuses?.join(',') ?? 'all'],
    queryFn: async () => {
      if (preview) return previewCampus.reports(statuses);
      if (!supabase) return [];
      const db = supabase;
      return run(() => {
        let q = db.from('maintenance_reports').select('*').order('created_at', { ascending: false }).limit(200);
        if (statuses) q = q.in('status', statuses);
        return q;
      }, (rows) => rows.map(toReport));
    },
  });
}

export function useReport(id: string | undefined) {
  return useQuery<Report | null, CampusError>({
    queryKey: ['report', id],
    enabled: Boolean(id),
    queryFn: async () => {
      if (preview) return previewCampus.report(id!);
      if (!supabase) return null;
      const db = supabase;
      return run(() => db.from('maintenance_reports').select('*').eq('id', id!).limit(1), (rows) => (rows[0] ? toReport(rows[0]) : null));
    },
  });
}

export function useSubmitReport() {
  const invalidate = useCampusInvalidate();
  return useMutation<void, CampusError, { category: ReportCategory; place: string; description: string }>({
    mutationFn: async (report) => {
      try {
        if (preview) return await previewCampus.submit(report);
        if (!supabase) throw new CampusError('unknown');
        const { error } = await supabase.from('maintenance_reports').insert(report);
        if (error) throw error;
      } catch (error) {
        throw toCampusError(error);
      }
    },
    onSuccess: invalidate,
  });
}

export function useWithdrawReport() {
  const invalidate = useCampusInvalidate();
  return useMutation<void, CampusError, string>({
    mutationFn: async (id) => {
      try {
        if (preview) return await previewCampus.withdraw(id);
        if (!supabase) throw new CampusError('unknown');
        const { error } = await supabase.from('maintenance_reports').delete().eq('id', id);
        if (error) throw error;
      } catch (error) {
        throw toCampusError(error);
      }
    },
    onSuccess: invalidate,
  });
}

export function useUpdateReportStatus() {
  const invalidate = useCampusInvalidate();
  return useMutation<void, CampusError, { id: string; status: ReportStatus; note: string | null }>({
    mutationFn: async ({ id, status, note }) => {
      try {
        if (preview) return await previewCampus.setStatus(id, status, note);
        if (!supabase) throw new CampusError('unknown');
        const { error } = await supabase.rpc('update_report_status', { p_id: id, p_status: status, p_note: note });
        if (error) throw error;
      } catch (error) {
        throw toCampusError(error);
      }
    },
    onSuccess: invalidate,
  });
}
