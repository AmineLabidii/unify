import { Image } from 'expo-image';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Notice } from '@/components/ui/Notice';
import { pickPhoto, type PhotoSource, type PickedPhoto } from '@/lib/photo';
import { useTheme } from '@/theme/ThemeProvider';

/**
 * One photo for a lost-and-found post: take or choose it, see it, change or remove it. The photo
 * is shrunk and re-encoded on the device first (src/lib/photo.ts). The web has no camera button:
 * there, choosing a photo covers it.
 */
export function PhotoPicker({
  uri,
  alt,
  onPick,
  onRemove,
  busy = false,
  showImage = true,
}: {
  uri: string | null;
  alt: string;
  onPick: (photo: PickedPhoto) => void;
  onRemove: () => void;
  busy?: boolean;
  showImage?: boolean;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [problem, setProblem] = useState<'cameraDenied' | 'pickFailed' | null>(null);

  const choose = async (source: PhotoSource) => {
    setProblem(null);
    try {
      const result = await pickPhoto(source);
      if (result === 'denied') setProblem('cameraDenied');
      else if (result) onPick(result);
    } catch {
      setProblem('pickFailed');
    }
  };

  return (
    <View className="gap-3">
      {uri && showImage ? <LostPhoto uri={uri} alt={alt} background={colors['surface-2']} /> : null}
      <View className="flex-row flex-wrap gap-3">
        {uri ? (
          <>
            <Button label={t('campus.lost.photo.change')} icon="image" variant="outline" disabled={busy} onPress={() => choose('library')} />
            <Button label={t('campus.lost.photo.remove')} variant="ghost" loading={busy} onPress={onRemove} />
          </>
        ) : (
          <>
            {Platform.OS !== 'web' ? (
              <Button label={t('campus.lost.photo.take')} icon="camera" variant="secondary" loading={busy} onPress={() => choose('camera')} />
            ) : null}
            <Button label={t('campus.lost.photo.choose')} icon="image" variant="outline" disabled={busy} onPress={() => choose('library')} />
          </>
        )}
      </View>
      {problem ? <Notice tone="info">{t(`campus.lost.photo.${problem}`)}</Notice> : null}
    </View>
  );
}

/** A lost-and-found photo, 4:3 with the card's rounded corners, never stretched. */
export function LostPhoto({ uri, alt, background, fit = 'cover' }: { uri: string; alt: string; background: string; fit?: 'cover' | 'contain' }) {
  return (
    <Image
      source={{ uri }}
      accessibilityLabel={alt}
      accessible
      contentFit={fit}
      transition={180}
      style={{ width: '100%', aspectRatio: 4 / 3, borderRadius: 24, borderCurve: 'continuous', backgroundColor: background }}
    />
  );
}
