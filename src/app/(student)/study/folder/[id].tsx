import * as DocumentPicker from 'expo-document-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, Platform, View } from 'react-native';

import { FileRow } from '@/components/study/StudyRows';
import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { Notice } from '@/components/ui/Notice';
import { EmptyState } from '@/components/ui/EmptyState';
import { Section } from '@/components/ui/Section';
import { SkeletonDetail } from '@/components/ui/Skeleton';
import { Surface } from '@/components/ui/Surface';
import { Tag } from '@/components/ui/Tag';
import { Text } from '@/components/ui/Text';
import { tx } from '@/i18n/tx';
import { useSession } from '@/lib/auth';
import { useProfile } from '@/lib/profile';
import { fileLink, useDeleteFile, useDeleteFolder, useFolder, useUploadFile, type Resource } from '@/lib/study';

/** A folder: its files to open or download, and (for its owner) adding and deleting files. */
export default function FolderScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const session = useSession();
  const profile = useProfile();
  const { id } = useLocalSearchParams<{ id: string }>();
  const folder = useFolder(id);
  const upload = useUploadFile();
  const removeFile = useDeleteFile();
  const removeFolder = useDeleteFolder();
  const [confirm, setConfirm] = useState(false);
  const mine = session.status === 'signed-in' && folder.data?.folder.ownerId === session.userId;
  const error = upload.error ?? removeFile.error ?? removeFolder.error;

  const open = async (file: Resource, download: boolean) => {
    const url = await fileLink(file, download);
    if (Platform.OS === 'web' || download) await Linking.openURL(url);
    else await WebBrowser.openBrowserAsync(url);
  };

  const pick = async () => {
    const result = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true, multiple: false });
    if (result.canceled || !folder.data || !profile.data) return;
    const asset = result.assets[0];
    if (!asset) return;
    upload.mutate({
      folder: folder.data.folder,
      universityId: profile.data.university.id,
      file: { name: asset.name, uri: asset.uri, mimeType: asset.mimeType ?? null, size: asset.size ?? null, file: asset.file ?? null },
    });
  };

  if (folder.isPending) {
    return (
      <Screen width="reading" safeTop={false}>
        <SkeletonDetail />
      </Screen>
    );
  }
  if (!folder.data) {
    return (
      <Screen width="reading" safeTop={false}>
        <Notice tone="info" className="mt-6">
          {t('study.resources.errors.not_found')}
        </Notice>
      </Screen>
    );
  }
  const { folder: f, files } = folder.data;

  return (
    <Screen width="reading" safeTop={false}>
      <View className="gap-5 pt-4">
        <View className="gap-2">
          <Text variant="title" accessibilityRole="header">
            {f.name}
          </Text>
          <View className="flex-row flex-wrap gap-2">
            <Tag label={f.visibility === 'public' ? t('study.resources.public') : t('study.resources.private')} tone={f.visibility === 'public' ? 'leaf' : 'neutral'} />
            {f.subject ? <Tag label={f.subject} tone="sea" /> : null}
          </View>
        </View>
        {error ? <Notice tone="danger">{tx(t, `study.resources.errors.${error.code}`)}</Notice> : null}
        {mine ? (
          <View className="gap-1">
            <Button label={upload.isPending ? t('study.resources.adding') : t('study.resources.add')} icon="plus" loading={upload.isPending} fullWidth onPress={pick} />
            <Text variant="caption" tone="ink-2">
              {t('study.resources.maxSize')}
            </Text>
          </View>
        ) : null}
        <Section title={t('study.resources.files')} first>
          {files.length === 0 ? (
            <EmptyState icon="file">{t('study.resources.noFiles')}</EmptyState>
          ) : (
            <Surface>
              {files.map((file, i) => (
                <FileRow
                  key={file.id}
                  file={file}
                  divider={i < files.length - 1}
                  onDelete={mine ? () => removeFile.mutate(file) : undefined}
                  deleting={removeFile.isPending && removeFile.variables?.id === file.id}
                >
                  <Button label={t('study.resources.open')} icon="external" variant="secondary" onPress={() => open(file, false)} />
                  <Button label={t('study.resources.download')} icon="download" variant="ghost" onPress={() => open(file, true)} />
                </FileRow>
              ))}
            </Surface>
          )}
        </Section>
        {mine ? (
          confirm ? (
            <View className="gap-3">
              <Text variant="body">{t('study.resources.deleteFolderConfirm')}</Text>
              <View className="flex-row flex-wrap gap-3">
                <Button
                  label={t('study.resources.confirm')}
                  variant="danger"
                  icon="trash"
                  loading={removeFolder.isPending}
                  onPress={() =>
                    removeFolder.mutate({ id: f.id, mine: true, reason: null, paths: files.map((x) => x.storagePath) }, { onSuccess: () => router.back() })
                  }
                />
                <Button label={t('common.cancel')} variant="ghost" onPress={() => setConfirm(false)} />
              </View>
            </View>
          ) : (
            <Button label={t('study.resources.deleteFolder')} variant="danger" icon="trash" onPress={() => setConfirm(true)} />
          )
        ) : null}
      </View>
    </Screen>
  );
}
