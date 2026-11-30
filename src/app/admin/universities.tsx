import { Redirect } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { AreaHeader } from '@/components/area/AreaHeader';
import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { Notice } from '@/components/ui/Notice';
import { EmptyState } from '@/components/ui/EmptyState';
import { Section } from '@/components/ui/Section';
import { Segmented } from '@/components/ui/Segmented';
import { SkeletonList } from '@/components/ui/Skeleton';
import { Surface } from '@/components/ui/Surface';
import { Tag } from '@/components/ui/Tag';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { tx } from '@/i18n/tx';
import {
  AdminError,
  useAddDomain,
  useCreateUniversity,
  useManagedUniversities,
  useRemoveDomain,
  type ManagedUniversity,
} from '@/lib/admin';
import { useProfile } from '@/lib/profile';
import { useTheme } from '@/theme/ThemeProvider';

/** Owner only: universities and the email domains that decide who can join them. */
export default function Universities() {
  const { t } = useTranslation();
  const profile = useProfile();
  const isOwner = profile.data?.role === 'owner';
  const universities = useManagedUniversities(isOwner);

  if (profile.data && !isOwner) return <Redirect href="/admin/applications" />;

  return (
    <Screen width="reading" keyboard>
      <AreaHeader
        title={t('admin.universities.title')}
        subtitle={t('admin.universities.subtitle')}
        settingsHref="/admin/settings"
      />
      <NewUniversity />
      <Section title={t('admin.universities.list')}>
        {universities.isPending ? (
          <SkeletonList />
        ) : universities.isError ? (
          <Notice tone="danger">{t('admin.errors.load')}</Notice>
        ) : universities.data.length === 0 ? (
          <EmptyState icon="campus">{t('admin.universities.empty')}</EmptyState>
        ) : (
          <View className="gap-4">
            {universities.data.map((university) => (
              <UniversityCard key={university.id} university={university} />
            ))}
          </View>
        )}
      </Section>
    </Screen>
  );
}

function NewUniversity() {
  const { t } = useTranslation();
  const create = useCreateUniversity();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [shortName, setShortName] = useState('');
  const [slug, setSlug] = useState('');
  const [error, setError] = useState<string | null>(null);

  if (!open) {
    return (
      <View className="mt-4">
        <Button label={t('admin.universities.add')} icon="plus" onPress={() => setOpen(true)} />
      </View>
    );
  }

  async function save() {
    setError(null);
    try {
      await create.mutateAsync({ name, shortName, slug });
      setOpen(false);
      setName('');
      setShortName('');
      setSlug('');
    } catch (e) {
      setError(tx(t, `admin.errors.${e instanceof AdminError ? e.code : 'unknown'}`));
    }
  }

  return (
    <Surface className="mt-4 gap-4 p-4">
      {error ? <Notice tone="danger">{error}</Notice> : null}
      <TextField label={t('admin.universities.name')} value={name} onChangeText={setName} autoCapitalize="words" />
      <TextField label={t('admin.universities.shortName')} value={shortName} onChangeText={setShortName} />
      <TextField
        label={t('admin.universities.slug')}
        hint={t('admin.universities.slugHint')}
        value={slug}
        onChangeText={(value) => setSlug(value.toLowerCase().replace(/[^a-z0-9-]/g, ''))}
        autoCapitalize="none"
        autoCorrect={false}
      />
      <View className="flex-row flex-wrap gap-3">
        <Button label={t('admin.universities.save')} loading={create.isPending} onPress={save} />
        <Button label={t('common.cancel')} variant="ghost" onPress={() => setOpen(false)} />
      </View>
    </Surface>
  );
}

function UniversityCard({ university }: { university: ManagedUniversity }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const add = useAddDomain();
  const remove = useRemoveDomain();
  const [domain, setDomain] = useState('');
  const [kind, setKind] = useState<'student' | 'staff'>('student');
  const [error, setError] = useState<string | null>(null);

  async function addDomain() {
    setError(null);
    try {
      await add.mutateAsync({ universityId: university.id, domain, kind });
      setDomain('');
    } catch (e) {
      setError(tx(t, `admin.errors.${e instanceof AdminError ? e.code : 'unknown'}`));
    }
  }

  return (
    <Surface className="gap-4 p-4">
      <View className="gap-1">
        <Text variant="subheading">{university.name}</Text>
        <Text variant="caption" tone="ink-2">
          {t('admin.universities.counts', { admins: university.admins, students: university.students })}
        </Text>
      </View>

      <View className="gap-2">
        {university.domains.length === 0 ? (
          <Text variant="body" tone="ink-2">
            {t('admin.universities.noDomains')}
          </Text>
        ) : (
          university.domains.map((d) => (
            <View key={d.domain} className="min-h-11 flex-row items-center gap-3">
              <Text variant="body" className="flex-1" numberOfLines={1}>
                {d.domain}
              </Text>
              <Tag label={tx(t, `admin.universities.kind.${d.kind}`)} tone={d.kind === 'student' ? 'leaf' : 'sea'} />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('admin.universities.removeDomain', { domain: d.domain })}
                onPress={() => remove.mutate(d.domain)}
                className="h-11 w-11 items-center justify-center rounded-sm hover:bg-surface-2/60 active:bg-surface-2"
              >
                <Icon name="close" size={18} color={colors['ink-2']} />
              </Pressable>
            </View>
          ))
        )}
      </View>

      <View className="gap-3 border-t border-line pt-4">
        {error ? <Notice tone="danger">{error}</Notice> : null}
        <TextField
          label={t('admin.universities.domain')}
          hint={t('admin.universities.domainHint')}
          value={domain}
          onChangeText={setDomain}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
        />
        <Segmented<'student' | 'staff'>
          label={t('admin.universities.domainKind')}
          value={kind}
          onChange={setKind}
          options={[
            { value: 'student', label: t('admin.universities.kind.student') },
            { value: 'staff', label: t('admin.universities.kind.staff') },
          ]}
        />
        <Button
          label={t('admin.universities.addDomain')}
          icon="plus"
          variant="secondary"
          loading={add.isPending}
          disabled={!domain.trim()}
          onPress={addDomain}
        />
      </View>
    </Surface>
  );
}
