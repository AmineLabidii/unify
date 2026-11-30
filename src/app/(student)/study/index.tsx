import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { FolderRow } from '@/components/study/StudyRows';
import { Screen } from '@/components/layout/Screen';
import { ScreenHeader } from '@/components/layout/ScreenHeader';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { Notice } from '@/components/ui/Notice';
import { EmptyState } from '@/components/ui/EmptyState';
import { Segmented } from '@/components/ui/Segmented';
import { SkeletonList } from '@/components/ui/Skeleton';
import { Surface } from '@/components/ui/Surface';
import { Tag } from '@/components/ui/Tag';
import { Text } from '@/components/ui/Text';
import { tx } from '@/i18n/tx';
import { useSession } from '@/lib/auth';
import { useFocusPrefs, useFolders, useJoinGroup, useStudyGroups, type StudyGroup } from '@/lib/study';
import { useTheme } from '@/theme/ThemeProvider';

type Section = 'resources' | 'groups';

/** Study: the focus timer up top, then resources (folders of files) and study groups. */
export default function Study() {
  const { t } = useTranslation();
  const router = useRouter();
  const session = useSession();
  const me = session.status === 'signed-in' ? session.userId : null;
  const [section, setSection] = useState<Section>('resources');
  const prefs = useFocusPrefs();
  const folders = useFolders();
  const groups = useStudyGroups();

  return (
    <Screen width="reading" onRefresh={() => Promise.all([folders.refetch(), groups.refetch()])}>
      <ScreenHeader title={t('study.title')} subtitle={t('study.subtitle')} />
      <View className="mt-6 gap-5">
        <View className="gap-4 rounded-2xl bg-band p-5" style={{ borderCurve: 'continuous' }}>
          <View className="gap-1">
            <Text variant="subheading" tone="band-ink">
              {t('study.focus.title')}
            </Text>
            <Text variant="caption" tone="band-ink-2">
              {prefs.data ? t('study.focus.summary', { focus: prefs.data.focusMinutes, rest: prefs.data.shortBreak }) : t('study.focus.body')}
            </Text>
          </View>
          <View className="items-start">
            <Button label={t('study.focus.open')} icon="timer" variant="band" onPress={() => router.push('/study/focus')} />
          </View>
        </View>

        <Segmented<Section>
          label={t('study.sections.label')}
          value={section}
          onChange={setSection}
          options={[
            { value: 'resources', label: t('study.sections.resources'), icon: 'folder' },
            { value: 'groups', label: t('study.sections.groups'), shortLabel: t('study.sections.groupsShort'), icon: 'users' },
          ]}
        />

        {section === 'resources' ? (
          <>
            {folders.isPending ? (
              <SkeletonList />
            ) : folders.isError ? (
              <Notice tone="danger">{tx(t, `study.resources.errors.${folders.error.code === 'network' ? 'network' : 'unknown'}`)}</Notice>
            ) : folders.data.length === 0 ? (
              <EmptyState icon="folder">{t('study.resources.empty')}</EmptyState>
            ) : (
              <Surface>
                {folders.data.map((folder, i) => (
                  <FolderRow
                    key={folder.id}
                    folder={folder}
                    mine={folder.ownerId === me}
                    divider={i < folders.data.length - 1}
                    onPress={() => router.push({ pathname: '/study/folder/[id]', params: { id: folder.id } })}
                  />
                ))}
              </Surface>
            )}
            <Button label={t('study.resources.newFolder')} icon="plus" variant="secondary" fullWidth onPress={() => router.push('/study/folder/new')} />
          </>
        ) : (
          <>
            {groups.isPending ? (
              <SkeletonList />
            ) : groups.isError ? (
              <Notice tone="danger">{tx(t, `study.groups.errors.${groups.error.code === 'network' ? 'network' : 'unknown'}`)}</Notice>
            ) : groups.data.length === 0 ? (
              <EmptyState icon="users">{t('study.groups.empty')}</EmptyState>
            ) : (
              groups.data.map((group) => <GroupCard key={group.id} group={group} />)
            )}
            <Button label={t('study.groups.new')} icon="plus" variant="secondary" fullWidth onPress={() => router.push('/study/groups/new')} />
          </>
        )}
      </View>
    </Screen>
  );
}

function GroupCard({ group }: { group: StudyGroup }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const join = useJoinGroup();
  const full = group.members >= group.capacity;
  return (
    <Surface className="gap-3 p-4">
      <View className="flex-row flex-wrap items-center gap-2">
        <Tag label={group.subject} tone="sea" />
        <Tag label={tx(t, `study.groups.mode.${group.mode}`)} tone="neutral" />
        {group.joined ? <Tag label={t('study.groups.joined')} tone="leaf" /> : full ? <Tag label={t('study.groups.full')} tone="neutral" /> : null}
      </View>
      <Text variant="body-strong">{group.title}</Text>
      {group.description ? (
        <Text variant="body" tone="ink-2">
          {group.description}
        </Text>
      ) : null}
      {group.meets ? (
        <View className="flex-row items-center gap-2">
          <Icon name="clock" size={16} color={colors['ink-2']} />
          <Text variant="caption" tone="ink-2" className="flex-1">
            {group.meets}
          </Text>
        </View>
      ) : null}
      <View className="flex-row items-center gap-2">
        <Icon name="users" size={16} color={colors['ink-2']} />
        <Text variant="caption" tone="ink-2" className="flex-1">
          {t('study.groups.members', { count: group.members, capacity: group.capacity })}
        </Text>
      </View>
      {group.joined && group.contact ? (
        <View className="gap-0.5 rounded-md bg-surface-2 p-3" style={{ borderCurve: 'continuous' }}>
          <Text variant="micro" tone="ink-2">
            {t('study.groups.contact')}
          </Text>
          <Text variant="body" selectable>
            {group.contact}
          </Text>
        </View>
      ) : null}
      {join.error ? <Notice tone="danger">{tx(t, `study.groups.errors.${join.error.code}`)}</Notice> : null}
      {group.joined || !full ? (
        <View className="items-start">
          <Button
            label={group.joined ? t('study.groups.leave') : t('study.groups.join')}
            variant={group.joined ? 'outline' : 'primary'}
            icon={group.joined ? 'signOut' : 'plus'}
            loading={join.isPending}
            onPress={() => join.mutate({ id: group.id, join: !group.joined })}
          />
        </View>
      ) : null}
    </Surface>
  );
}
