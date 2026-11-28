import type { TagTone } from '@/components/ui/Tag';
import type { CareFlagStatus } from '@/lib/care';

/** New cases are warm (zhar), contacted ones calm (sea), closed ones neutral. Words carry the meaning. */
export const flagTone: Record<CareFlagStatus, TagTone> = { open: 'zhar', contacted: 'sea', closed: 'neutral' };
