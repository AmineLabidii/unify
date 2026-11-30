import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { Notice } from '@/components/ui/Notice';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { Toggle } from '@/components/ui/Toggle';
import { tx } from '@/i18n/tx';
import { CATEGORIES, FLAGS, type Category, type Flag, type Post, type PostDraft, type PostError, type Stream } from '@/lib/announcements';
import { cn } from '@/lib/cn';
import { useTheme } from '@/theme/ThemeProvider';

import { DateTimeField, fromInstant, toInstant } from './DateTimeField';
import { CATEGORY_ICON, FLAG_LOOK } from './PostBits';

type Props = {
  stream: Stream;
  initial?: Post | null;
  saving: boolean;
  error: PostError | null;
  onSubmit: (draft: PostDraft) => void;
};

/**
 * Writing a post. The administration picks a flag; a club picks what kind of event it is. Both
 * can add a date (the event, or the deadline), a place or "online", and a link.
 */
export function PostComposer({ stream, initial = null, saving, error, onSubmit }: Props) {
  const { t } = useTranslation();
  const [title, setTitle] = useState(initial?.title ?? '');
  const [body, setBody] = useState(initial?.body ?? '');
  const [flag, setFlag] = useState<Flag | null>(initial?.flag ?? (stream === 'admin' ? 'info' : null));
  const [category, setCategory] = useState<Category | null>(initial?.category ?? (stream === 'club' ? 'workshop' : null));
  const [when, setWhen] = useState(initial?.startsAt ? fromInstant(initial.startsAt) : null);
  const [place, setPlace] = useState(initial?.place ?? '');
  const [online, setOnline] = useState(initial?.online ?? false);
  const [link, setLink] = useState(initial?.link ?? '');

  const submit = () =>
    onSubmit({
      title: title.trim(),
      body: body.trim(),
      flag: stream === 'admin' ? flag : null,
      category: stream === 'club' ? category : null,
      startsAt: when ? toInstant(when.day, when.time) : null,
      endsAt: null,
      place: online ? null : place.trim() || null,
      online,
      link: link.trim() || null,
    });

  return (
    <View className="gap-5">
      {stream === 'admin' ? (
        <Choices
          label={t('posts.flag')}
          options={FLAGS.map((f) => ({ value: f, label: tx(t, `announcements.flags.${f}`), icon: FLAG_LOOK[f].icon }))}
          value={flag}
          onChange={(v) => setFlag(v as Flag)}
        />
      ) : (
        <Choices
          label={t('posts.category')}
          options={CATEGORIES.map((c) => ({ value: c, label: tx(t, `announcements.categories.${c}`), icon: CATEGORY_ICON[c] }))}
          value={category}
          onChange={(v) => setCategory(v as Category)}
        />
      )}
      <TextField label={t('posts.title')} hint={t('posts.titleHint')} value={title} onChangeText={setTitle} maxLength={140} />
      <TextField label={t('posts.body')} value={body} onChangeText={setBody} multiline maxLength={4000} />
      <DateTimeField
        label={stream === 'admin' ? t('posts.deadlineDate') : t('posts.dateOptional')}
        value={when}
        onChange={setWhen}
      />
      <View className="gap-3">
        <View className="min-h-12 flex-row items-center justify-between gap-3">
          <Text variant="label" className="flex-1">
            {t('posts.onlineToggle')}
          </Text>
          <Toggle label={t('posts.onlineToggle')} value={online} onChange={setOnline} />
        </View>
        {!online ? (
          <TextField label={t('posts.place')} hint={t('posts.placeHint')} value={place} onChangeText={setPlace} maxLength={200} />
        ) : null}
      </View>
      <TextField
        label={t('posts.link')}
        hint={t('posts.linkHint')}
        value={link}
        onChangeText={setLink}
        keyboardType="url"
        autoCapitalize="none"
        autoCorrect={false}
        maxLength={500}
      />
      {error ? <Notice tone="danger">{tx(t, `posts.errors.${error.code}`)}</Notice> : null}
      <Button label={initial ? t('posts.save') : t('posts.publish')} icon="send" size="lg" fullWidth loading={saving} onPress={submit} />
    </View>
  );
}

function Choices({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: string; label: string; icon: Parameters<typeof Icon>[0]['name'] }[];
  value: string | null;
  onChange: (value: string) => void;
}) {
  const { colors } = useTheme();
  return (
    <View className="gap-2">
      <Text variant="label">{label}</Text>
      <View className="flex-row flex-wrap gap-2" accessibilityRole="radiogroup" accessibilityLabel={label}>
        {options.map((o) => {
          const selected = o.value === value;
          return (
            <Pressable
              key={o.value}
              accessibilityRole="radio"
              aria-checked={selected}
              accessibilityLabel={o.label}
              onPress={() => onChange(o.value)}
              className={cn(
                'min-h-11 flex-row items-center gap-2 rounded-full border-[1.5px] px-3.5',
                selected ? 'border-primary bg-primary-soft' : 'border-line bg-surface hover:bg-surface-2/60 active:bg-surface-2',
              )}
            >
              <Icon name={o.icon} size={18} color={selected ? colors['on-primary-soft'] : colors['ink-2']} weight={selected ? 'fill' : 'regular'} />
              <Text variant="label" tone={selected ? 'on-primary-soft' : 'ink'}>
                {o.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
