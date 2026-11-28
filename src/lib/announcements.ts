import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { previewPosts } from './announcements.preview';
import { env } from './env';
import { supabase } from './supabase';

/**
 * Announcements: the administration's news (with flags) and club events (with categories), one
 * table, read straight from Postgres under RLS (your university only; hidden posts only for
 * their author and admins). Writes go through security-definer functions in
 * supabase/migrations/20261130000100_announcements.sql.
 */

export type Stream = 'admin' | 'club';
export type Flag = 'important' | 'opportunity' | 'deadline' | 'info';
export type Category = 'hackathon' | 'competition' | 'workshop' | 'show' | 'talk' | 'other';
export const FLAGS: Flag[] = ['important', 'opportunity', 'deadline', 'info'];
export const CATEGORIES: Category[] = ['hackathon', 'competition', 'workshop', 'show', 'talk', 'other'];

export type Post = {
  id: string;
  stream: Stream;
  clubId: string | null;
  clubName: string | null;
  authorId: string;
  title: string;
  body: string;
  flag: Flag | null;
  category: Category | null;
  startsAt: string | null;
  endsAt: string | null;
  place: string | null;
  online: boolean;
  link: string | null;
  status: 'published' | 'hidden';
  hiddenReason: string | null;
  createdAt: string;
};

export type Club = {
  id: string;
  name: string;
  description: string | null;
  followers: number;
  following: boolean;
  upcoming: number;
};

export type PostDraft = {
  title: string;
  body: string;
  flag: Flag | null;
  category: Category | null;
  startsAt: string | null;
  endsAt: string | null;
  place: string | null;
  online: boolean;
  link: string | null;
};

const CODES = ['not_allowed', 'not_found', 'invalid_input', 'note_required'] as const;
export type PostErrorCode = (typeof CODES)[number] | 'network' | 'unknown';

export class PostError extends Error {
  constructor(readonly code: PostErrorCode) {
    super(code);
    this.name = 'PostError';
  }
}

function toPostError(error: unknown): PostError {
  if (error instanceof PostError) return error;
  const message = (error as { message?: string } | null)?.message ?? '';
  const code = CODES.find((c) => message.includes(c));
  if (code) return new PostError(code);
  if (/failed to fetch|network/i.test(message)) return new PostError('network');
  return new PostError('unknown');
}

type Row = Record<string, unknown>;

function toPost(r: Row): Post {
  const club = r.club as Row | null;
  return {
    id: r.id as string,
    stream: r.stream as Stream,
    clubId: (r.club_id as string | null) ?? null,
    clubName: (club?.name as string | undefined) ?? null,
    authorId: r.author_id as string,
    title: r.title as string,
    body: r.body as string,
    flag: (r.flag as Flag | null) ?? null,
    category: (r.category as Category | null) ?? null,
    startsAt: (r.starts_at as string | null) ?? null,
    endsAt: (r.ends_at as string | null) ?? null,
    place: (r.place as string | null) ?? null,
    online: Boolean(r.online),
    link: (r.link as string | null) ?? null,
    status: r.status as Post['status'],
    hiddenReason: (r.hidden_reason as string | null) ?? null,
    createdAt: r.created_at as string,
  };
}

const preview = env.previewRole !== null;
const SELECT = '*, club:clubs(id, name)';

async function rpc<T>(name: string, args?: Record<string, unknown>): Promise<T> {
  if (!supabase) throw new PostError('unknown');
  const { data, error } = await supabase.rpc(name, args);
  if (error) throw toPostError(error);
  return data as T;
}

async function select(build: (q: ReturnType<NonNullable<typeof supabase>['from']>) => PromiseLike<{ data: unknown; error: unknown }>) {
  if (!supabase) return [];
  const { data, error } = await build(supabase.from('announcements'));
  if (error) throw toPostError(error);
  return ((data as Row[] | null) ?? []).map(toPost);
}

export type FeedKind = 'admin' | 'club' | 'following';

/** The student's streams. Following = events from the clubs they follow. */
export function useFeed(kind: FeedKind) {
  return useQuery<Post[], PostError>({
    queryKey: ['feed', kind],
    queryFn: async () => {
      if (preview) return previewPosts.feed(kind);
      if (kind === 'following') {
        if (!supabase) return [];
        const { data: follows, error } = await supabase.from('club_follows').select('club_id');
        if (error) throw toPostError(error);
        const ids = (follows ?? []).map((f) => f.club_id as string);
        if (!ids.length) return [];
        return select((q) =>
          q.select(SELECT).eq('status', 'published').in('club_id', ids).order('created_at', { ascending: false }).limit(100),
        );
      }
      return select((q) =>
        q.select(SELECT).eq('status', 'published').eq('stream', kind).order('created_at', { ascending: false }).limit(100),
      );
    },
  });
}

export function usePost(id: string | undefined) {
  return useQuery<Post | null, PostError>({
    queryKey: ['post', id],
    enabled: Boolean(id),
    queryFn: async () => {
      if (preview) return previewPosts.post(id!);
      const rows = await select((q) => q.select(SELECT).eq('id', id!).limit(1));
      return rows[0] ?? null;
    },
  });
}

/**
 * Upcoming dated posts (club events and admin deadlines): events from followed clubs first,
 * then everything else, soonest first within each group.
 */
export function useUpcoming(limit = 6) {
  return useQuery<Post[], PostError>({
    queryKey: ['upcoming', limit],
    queryFn: async () => {
      if (preview) return previewPosts.upcoming(limit);
      if (!supabase) return [];
      const [{ data: follows }, posts] = await Promise.all([
        supabase.from('club_follows').select('club_id'),
        select((q) =>
          q
            .select(SELECT)
            .eq('status', 'published')
            .gte('starts_at', new Date().toISOString())
            .order('starts_at', { ascending: true })
            .limit(30),
        ),
      ]);
      const followed = new Set((follows ?? []).map((f) => f.club_id as string));
      const rank = (p: Post) => (p.clubId && followed.has(p.clubId) ? 0 : 1);
      return [...posts].sort((a, b) => rank(a) - rank(b) || (a.startsAt! < b.startsAt! ? -1 : 1)).slice(0, limit);
    },
  });
}

/** Recent administration news flagged Important or Deadline (last 14 days, or a deadline still ahead). */
export function useImportant() {
  return useQuery<Post[], PostError>({
    queryKey: ['important'],
    queryFn: async () => {
      if (preview) return previewPosts.important();
      const since = new Date(Date.now() - 14 * 86400e3).toISOString();
      const now = new Date().toISOString();
      return select((q) =>
        q
          .select(SELECT)
          .eq('status', 'published')
          .eq('stream', 'admin')
          .in('flag', ['important', 'deadline'])
          .or(`created_at.gte.${since},starts_at.gte.${now}`)
          .order('created_at', { ascending: false })
          .limit(5),
      );
    },
  });
}

/** A club's posts. For the club's own account this includes hidden ones, with the reason. */
export function useClubPosts(clubId: string | null | undefined) {
  return useQuery<Post[], PostError>({
    queryKey: ['club-posts', clubId],
    enabled: Boolean(clubId),
    queryFn: async () => {
      if (preview) return previewPosts.clubPosts(clubId!);
      return select((q) => q.select(SELECT).eq('club_id', clubId!).order('created_at', { ascending: false }).limit(100));
    },
  });
}

/** For admins: everything in one stream, hidden posts included (moderation). */
export function useModerationFeed(stream: Stream) {
  return useQuery<Post[], PostError>({
    queryKey: ['moderation', stream],
    queryFn: async () => {
      if (preview) return previewPosts.moderation(stream);
      return select((q) => q.select(SELECT).eq('stream', stream).order('created_at', { ascending: false }).limit(200));
    },
  });
}

export function useClubs() {
  return useQuery<Club[], PostError>({
    queryKey: ['clubs'],
    queryFn: async () => {
      if (preview) return previewPosts.clubs();
      return (await rpc<Row[]>('list_clubs')).map((c) => ({
        id: c.id as string,
        name: c.name as string,
        description: (c.description as string | null) ?? null,
        followers: Number(c.followers),
        following: Boolean(c.following),
        upcoming: Number(c.upcoming),
      }));
    },
  });
}

function useInvalidatePosts() {
  const queryClient = useQueryClient();
  return () => {
    for (const key of ['feed', 'post', 'upcoming', 'important', 'club-posts', 'moderation', 'clubs', 'audit']) {
      queryClient.invalidateQueries({ queryKey: [key] });
    }
  };
}

export function useFollow() {
  const invalidate = useInvalidatePosts();
  return useMutation<void, PostError, { clubId: string; follow: boolean; userId: string }>({
    mutationFn: async ({ clubId, follow, userId }) => {
      if (preview) return previewPosts.follow(clubId, follow);
      if (!supabase) throw new PostError('unknown');
      const { error } = follow
        ? await supabase.from('club_follows').insert({ student_id: userId, club_id: clubId })
        : await supabase.from('club_follows').delete().eq('club_id', clubId);
      if (error) throw toPostError(error);
    },
    onSuccess: invalidate,
  });
}

function draftArgs(d: PostDraft) {
  return {
    p_title: d.title,
    p_body: d.body,
    p_flag: d.flag,
    p_category: d.category,
    p_starts_at: d.startsAt,
    p_ends_at: d.endsAt,
    p_place: d.place,
    p_online: d.online,
    p_link: d.link,
  };
}

export function useSavePost() {
  const invalidate = useInvalidatePosts();
  return useMutation<string, PostError, { id?: string; draft: PostDraft; stream: Stream }>({
    mutationFn: async ({ id, draft, stream }) => {
      try {
        if (preview) return previewPosts.save(id ?? null, draft, stream);
        if (id) {
          await rpc('update_announcement', { p_id: id, ...draftArgs(draft) });
          return id;
        }
        return await rpc<string>('create_announcement', draftArgs(draft));
      } catch (error) {
        throw toPostError(error);
      }
    },
    onSuccess: invalidate,
  });
}

export function useDeletePost() {
  const invalidate = useInvalidatePosts();
  return useMutation<void, PostError, string>({
    mutationFn: async (id) => {
      if (preview) return previewPosts.remove(id);
      await rpc('delete_announcement', { p_id: id });
    },
    onSuccess: invalidate,
  });
}

export function useModeratePost() {
  const invalidate = useInvalidatePosts();
  return useMutation<void, PostError, { id: string; hide: boolean; reason: string | null }>({
    mutationFn: async ({ id, hide, reason }) => {
      if (preview) return previewPosts.moderate(id, hide, reason);
      await rpc('moderate_announcement', { p_id: id, p_hide: hide, p_reason: reason });
    },
    onSuccess: invalidate,
  });
}

export function useUpdateMyClub() {
  const invalidate = useInvalidatePosts();
  return useMutation<void, PostError, string>({
    mutationFn: async (description) => {
      if (preview) return previewPosts.describe(description);
      await rpc('update_my_club', { p_description: description });
    },
    onSuccess: invalidate,
  });
}
