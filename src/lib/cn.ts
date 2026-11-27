/** Join class names, skipping falsy values: cn('p-4', active && 'bg-tint'). */
export function cn(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(' ');
}
