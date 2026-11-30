import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { env } from './env';
import { supabase } from './supabase';
import { previewStudy } from './study.preview';

/**
 * Study: resource folders and files (Storage bucket "resources"), study groups, and the focus
 * timer's preferences. Tables and policies: supabase/migrations/20261130000300_study.sql.
 */

export type Folder = {
  id: string;
  ownerId: string;
  name: string;
  subject: string | null;
  visibility: 'private' | 'public';
  updatedAt: string;
};

export type Resource = {
  id: string;
  folderId: string;
  name: string;
  storagePath: string;
  mimeType: string | null;
  sizeBytes: number | null;
  createdAt: string;
};

export type StudyGroup = {
  id: string;
  subject: string;
  title: string;
  description: string | null;
  meets: string | null;
  mode: 'in_person' | 'online' | 'both';
  capacity: number;
  members: number;
  joined: boolean;
  mine: boolean;
  contact: string | null;
};

export type Sound = 'chime' | 'bell' | 'none';
export type Ambience = 'none' | 'keys' | 'rain' | 'waves' | 'brown';
export type Background = 'grove' | 'sea' | 'dusk' | 'paper';
export type FocusPrefs = {
  focusMinutes: number;
  shortBreak: number;
  longBreak: number;
  rounds: number;
  sound: Sound;
  ambience: Ambience;
  background: Background;
};
export const DEFAULT_PREFS: FocusPrefs = { focusMinutes: 25, shortBreak: 5, longBreak: 15, rounds: 4, sound: 'chime', ambience: 'none', background: 'grove' };

export const MAX_FILE_BYTES = 50 * 1024 * 1024;

export class StudyError extends Error {
  constructor(readonly code: 'invalid_input' | 'not_found' | 'note_required' | 'group_full' | 'too_large' | 'network' | 'unknown') {
    super(code);
    this.name = 'StudyError';
  }
}

function toStudyError(error: unknown): StudyError {
  if (error instanceof StudyError) return error;
  const message = (error as { message?: string } | null)?.message ?? '';
  for (const code of ['invalid_input', 'not_found', 'note_required', 'group_full'] as const) if (message.includes(code)) return new StudyError(code);
  if (/check constraint|violates/i.test(message)) return new StudyError('invalid_input');
  if (/failed to fetch|network/i.test(message)) return new StudyError('network');
  return new StudyError('unknown');
}

type Row = Record<string, unknown>;
const preview = env.previewRole !== null;

const toFolder = (r: Row): Folder => ({
  id: r.id as string,
  ownerId: r.owner_id as string,
  name: r.name as string,
  subject: (r.subject as string | null) ?? null,
  visibility: r.visibility as Folder['visibility'],
  updatedAt: r.updated_at as string,
});

const toResource = (r: Row): Resource => ({
  id: r.id as string,
  folderId: r.folder_id as string,
  name: r.name as string,
  storagePath: r.storage_path as string,
  mimeType: (r.mime_type as string | null) ?? null,
  sizeBytes: r.size_bytes === null || r.size_bytes === undefined ? null : Number(r.size_bytes),
  createdAt: r.created_at as string,
});

async function guard<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (error) {
    throw toStudyError(error);
  }
}

function db() {
  if (!supabase) throw new StudyError('unknown');
  return supabase;
}

// ─── Resources ────────────────────────────────────────────────────────────────

/** Folders you can see: your own and the public ones at your university. */
export function useFolders() {
  return useQuery<Folder[], StudyError>({
    queryKey: ['folders'],
    queryFn: () =>
      guard(async () => {
        if (preview) return previewStudy.folders();
        const { data, error } = await db().from('resource_folders').select('*').order('updated_at', { ascending: false }).limit(200);
        if (error) throw error;
        return (data ?? []).map(toFolder);
      }),
  });
}

export function useFolder(id: string | undefined) {
  return useQuery<{ folder: Folder; files: Resource[] } | null, StudyError>({
    queryKey: ['folder', id],
    enabled: Boolean(id),
    queryFn: () =>
      guard(async () => {
        if (preview) return previewStudy.folder(id!);
        const [{ data: folder, error }, { data: files, error: filesError }] = await Promise.all([
          db().from('resource_folders').select('*').eq('id', id!).maybeSingle(),
          db().from('resources').select('*').eq('folder_id', id!).order('created_at', { ascending: false }),
        ]);
        if (error) throw error;
        if (filesError) throw filesError;
        return folder ? { folder: toFolder(folder), files: (files ?? []).map(toResource) } : null;
      }),
  });
}

function useInvalidate(keys: string[]) {
  const queryClient = useQueryClient();
  return () => keys.forEach((key) => queryClient.invalidateQueries({ queryKey: [key] }));
}

export function useCreateFolder() {
  const invalidate = useInvalidate(['folders']);
  return useMutation<string, StudyError, { name: string; subject: string | null; visibility: Folder['visibility'] }>({
    mutationFn: (folder) =>
      guard(async () => {
        if (preview) return previewStudy.createFolder(folder);
        const { data, error } = await db().from('resource_folders').insert(folder).select('id').single();
        if (error) throw error;
        return data.id as string;
      }),
    onSuccess: invalidate,
  });
}

export function useDeleteFolder() {
  const invalidate = useInvalidate(['folders', 'folder']);
  return useMutation<void, StudyError, { id: string; mine: boolean; reason: string | null; paths: string[] }>({
    mutationFn: ({ id, mine, reason, paths }) =>
      guard(async () => {
        if (preview) return previewStudy.deleteFolder(id);
        if (mine) {
          if (paths.length) await db().storage.from('resources').remove(paths);
          const { error } = await db().from('resource_folders').delete().eq('id', id);
          if (error) throw error;
          return;
        }
        // An admin removing a shared folder: delete its files first, while Storage can still find
        // them through the folder (once the folder is gone nobody can read them, so nobody could
        // delete them), then remove the folder, which the database checks and audits.
        const { data: files, error: listError } = await db()
          .from('resources')
          .select('storage_path')
          .eq('folder_id', id);
        if (listError) throw listError;
        const stored = (files ?? []).map((f) => f.storage_path as string);
        if (stored.length) {
          const { error: removeError } = await db().storage.from('resources').remove(stored);
          if (removeError) throw removeError;
        }
        const { error } = await db().rpc('remove_resource_folder', { p_id: id, p_reason: reason });
        if (error) throw error;
      }),
    onSuccess: invalidate,
  });
}

export type PickedFile = { name: string; uri: string; mimeType: string | null; size: number | null; file?: Blob | null };

/** Uploads a picked file into a folder you own: Storage first, then the file record. */
export function useUploadFile() {
  const invalidate = useInvalidate(['folder', 'folders']);
  return useMutation<void, StudyError, { folder: Folder; universityId: string; file: PickedFile }>({
    mutationFn: ({ folder, universityId, file }) =>
      guard(async () => {
        if (file.size !== null && file.size > MAX_FILE_BYTES) throw new StudyError('too_large');
        if (preview) return previewStudy.addFile(folder.id, file);
        const safe = file.name.replace(/[^\w.\- ]+/g, '_').slice(-120);
        const path = `${universityId}/${folder.id}/${Date.now()}-${safe}`;
        const body = file.file ?? (await (await fetch(file.uri)).blob());
        const { error: uploadError } = await db().storage.from('resources').upload(path, body, {
          contentType: file.mimeType ?? 'application/octet-stream',
          upsert: false,
        });
        if (uploadError) throw uploadError;
        const { error } = await db().from('resources').insert({
          folder_id: folder.id,
          name: file.name.slice(0, 200),
          storage_path: path,
          mime_type: file.mimeType,
          size_bytes: file.size,
        });
        if (error) {
          await db().storage.from('resources').remove([path]);
          throw error;
        }
      }),
    onSuccess: invalidate,
  });
}

export function useDeleteFile() {
  const invalidate = useInvalidate(['folder', 'folders']);
  return useMutation<void, StudyError, Resource>({
    mutationFn: (file) =>
      guard(async () => {
        if (preview) return previewStudy.deleteFile(file.id);
        await db().storage.from('resources').remove([file.storagePath]);
        const { error } = await db().from('resources').delete().eq('id', file.id);
        if (error) throw error;
      }),
    onSuccess: invalidate,
  });
}

/** A short-lived link to view or download a file (an hour). */
export async function fileLink(file: Resource, download = false): Promise<string> {
  if (preview) return previewStudy.link(file);
  const { data, error } = await db()
    .storage.from('resources')
    .createSignedUrl(file.storagePath, 3600, download ? { download: file.name } : undefined);
  if (error || !data) throw toStudyError(error);
  return data.signedUrl;
}

// ─── Study groups ─────────────────────────────────────────────────────────────

export function useStudyGroups() {
  return useQuery<StudyGroup[], StudyError>({
    queryKey: ['study-groups'],
    queryFn: () =>
      guard(async () => {
        if (preview) return previewStudy.groups();
        const { data, error } = await db().rpc('list_study_groups');
        if (error) throw error;
        return ((data as Row[] | null) ?? []).map((g) => ({
          id: g.id as string,
          subject: g.subject as string,
          title: g.title as string,
          description: (g.description as string | null) ?? null,
          meets: (g.meets as string | null) ?? null,
          mode: g.mode as StudyGroup['mode'],
          capacity: Number(g.capacity),
          members: Number(g.members),
          joined: Boolean(g.joined),
          mine: Boolean(g.mine),
          contact: (g.contact as string | null) ?? null,
        }));
      }),
  });
}

export function useCreateGroup() {
  const invalidate = useInvalidate(['study-groups']);
  return useMutation<void, StudyError, Omit<StudyGroup, 'id' | 'members' | 'joined' | 'mine'>>({
    mutationFn: (group) =>
      guard(async () => {
        if (preview) return previewStudy.createGroup(group);
        const { error } = await db().from('study_groups').insert(group);
        if (error) throw error;
      }),
    onSuccess: invalidate,
  });
}

export function useJoinGroup() {
  const invalidate = useInvalidate(['study-groups']);
  return useMutation<void, StudyError, { id: string; join: boolean }>({
    mutationFn: ({ id, join }) =>
      guard(async () => {
        if (preview) return previewStudy.join(id, join);
        const { error } = await db().rpc(join ? 'join_study_group' : 'leave_study_group', { p_id: id });
        if (error) throw error;
      }),
    onSuccess: invalidate,
  });
}

// ─── Focus timer ──────────────────────────────────────────────────────────────

export function useFocusPrefs() {
  return useQuery<FocusPrefs, StudyError>({
    queryKey: ['focus-prefs'],
    queryFn: () =>
      guard(async () => {
        if (preview) return (await previewStudy.prefs()) ?? DEFAULT_PREFS;
        const { data, error } = await db().from('pomodoro_prefs').select('*').maybeSingle();
        if (error) throw error;
        if (!data) return DEFAULT_PREFS;
        return {
          focusMinutes: data.focus_minutes,
          shortBreak: data.short_break,
          longBreak: data.long_break,
          rounds: data.rounds,
          sound: data.sound,
          ambience: data.ambience,
          background: data.background,
        } as FocusPrefs;
      }),
  });
}

export function useSaveFocusPrefs() {
  const queryClient = useQueryClient();
  return useMutation<FocusPrefs, StudyError, FocusPrefs>({
    mutationFn: (prefs) =>
      guard(async () => {
        if (preview) return previewStudy.savePrefs(prefs);
        const { error } = await db().from('pomodoro_prefs').upsert({
          focus_minutes: prefs.focusMinutes,
          short_break: prefs.shortBreak,
          long_break: prefs.longBreak,
          rounds: prefs.rounds,
          sound: prefs.sound,
          ambience: prefs.ambience,
          background: prefs.background,
        });
        if (error) throw error;
        return prefs;
      }),
    onSuccess: (prefs) => queryClient.setQueryData(['focus-prefs'], prefs),
  });
}
