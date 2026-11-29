// The pure part of notify-club-post: what the webhook sends, the messages Expo gets, and which
// tokens to forget. Plain JavaScript so the Edge Function (Deno) and the tests (Node) share it.

/** Expo's push API takes at most 100 messages per request. */
export const EXPO_BATCH = 100;

/**
 * The new post from a Supabase database webhook payload, or null when it's anything other than
 * a newly published club post.
 * @param {unknown} payload
 * @returns {{ id: string } | null}
 */
export function newClubPost(payload) {
  if (!payload || typeof payload !== 'object') return null;
  const { type, table, record } = /** @type {Record<string, any>} */ (payload);
  if (type !== 'INSERT' || table !== 'announcements' || !record) return null;
  if (record.stream !== 'club' || record.status !== 'published' || typeof record.id !== 'string') return null;
  return { id: record.id };
}

/**
 * One message per device: the club's name as the title, the post's title as the body, and the
 * post's address so tapping it opens the post. `channelId` matches the channel the app creates.
 * @param {{ post: string, title: string, club: string | null, tokens: string[] }} push
 */
export function buildMessages(push) {
  return (push.tokens ?? []).map((to) => ({
    to,
    title: push.club ?? 'Unify',
    body: push.title,
    sound: 'default',
    channelId: 'club-posts',
    data: { kind: 'club-post', url: `/announcements/${push.post}` },
  }));
}

/**
 * @template T
 * @param {T[]} items
 * @param {number} size
 * @returns {T[][]}
 */
export function inBatches(items, size = EXPO_BATCH) {
  const batches = [];
  for (let i = 0; i < items.length; i += size) batches.push(items.slice(i, i + size));
  return batches;
}

/**
 * The tokens of a batch that Expo says are no longer registered. Tickets come back in the order
 * the messages were sent.
 * @param {{ to: string }[]} batch
 * @param {unknown} response Expo's JSON reply
 * @returns {string[]}
 */
export function unregisteredTokens(batch, response) {
  const tickets = /** @type {any} */ (response)?.data;
  if (!Array.isArray(tickets)) return [];
  return tickets.flatMap((ticket, i) =>
    ticket?.status === 'error' && ticket?.details?.error === 'DeviceNotRegistered' && batch[i] ? [batch[i].to] : [],
  );
}
