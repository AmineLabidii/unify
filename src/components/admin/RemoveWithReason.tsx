import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/TextField';

/**
 * Remove something someone else posted: a red Remove button that opens a required reason and a
 * confirm, in place. The reason goes into the audit log with the removal.
 */
export function RemoveWithReason({
  onRemove,
  pending,
  label,
}: {
  onRemove: (reason: string) => void;
  pending: boolean;
  /** What the first button says; "Remove" by default. */
  label?: string;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [tried, setTried] = useState(false);
  const missing = reason.trim().length === 0;

  if (!open) {
    return (
      <View className="items-start">
        <Button label={label ?? t('admin.moderation.remove')} variant="danger" icon="trash" onPress={() => setOpen(true)} />
      </View>
    );
  }
  return (
    <View className="gap-3">
      <TextField
        label={t('admin.moderation.reason')}
        hint={t('admin.moderation.reasonHint')}
        error={tried && missing ? t('admin.moderation.reasonMissing') : undefined}
        value={reason}
        onChangeText={setReason}
        autoFocus
      />
      <View className="flex-row flex-wrap gap-3">
        <Button
          label={t('admin.moderation.confirm')}
          variant="danger"
          icon="trash"
          loading={pending}
          onPress={() => {
            setTried(true);
            if (!missing) onRemove(reason.trim());
          }}
        />
        <Button
          label={t('common.cancel')}
          variant="ghost"
          onPress={() => {
            setOpen(false);
            setReason('');
            setTried(false);
          }}
        />
      </View>
    </View>
  );
}
