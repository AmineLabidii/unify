/**
 * Work to finish before signing out, while the session is still valid (unlinking this phone from
 * push notifications, for one). Each step gets a few seconds at most, so signing out never hangs
 * on a slow network.
 */
type Step = () => Promise<void>;

const steps = new Set<Step>();

export function beforeSignOut(step: Step): () => void {
  steps.add(step);
  return () => steps.delete(step);
}

export async function runBeforeSignOut(): Promise<void> {
  const timeout = new Promise<void>((resolve) => setTimeout(resolve, 4_000));
  await Promise.race([Promise.allSettled([...steps].map((step) => step())), timeout]);
}
