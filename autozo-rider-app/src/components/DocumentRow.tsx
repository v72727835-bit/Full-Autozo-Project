import React, { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import {
  launchCamera,
  launchImageLibrary,
  PhotoQuality,
} from 'react-native-image-picker';
import { colors, spacing } from '../theme';
import { toast } from '../services/toast';
import { AppText } from './AppText';
import { Button } from './Button';
import { Icon } from './Icon';
import { Sheet } from './Sheet';

/** Sharp enough to read a licence, small enough for a slow network. */
const PHOTO = {
  mediaType: 'photo' as const,
  maxWidth: 2000,
  maxHeight: 2000,
  quality: 0.8 as PhotoQuality,
};

/** One paper with its state, and a photo from the camera or the gallery. */
export function DocumentRow({
  name,
  file,
  status,
  error,
  onPick,
}: {
  name: string;
  file?: string;
  status?: React.ReactNode;
  error?: string;
  onPick: (uri: string, name: string) => Promise<unknown>;
}) {
  const [ask, setAsk] = useState(false);
  const [busy, setBusy] = useState(false);

  const pick = async (from: string) => {
    setAsk(false);
    const r = await (from === 'camera'
      ? launchCamera({ ...PHOTO, cameraType: 'back' })
      : launchImageLibrary({ ...PHOTO, selectionLimit: 1 }));
    if (r.errorCode)
      return toast(
        r.errorCode === 'camera_unavailable'
          ? 'The camera did not open. Pick a photo from the gallery.'
          : 'Could not read this photo. Pick another one.',
      );
    const a = r.assets?.[0];
    if (!a?.uri) return;
    setBusy(true);
    await onPick(a.uri, a.fileName ?? 'photo.jpg');
    setBusy(false);
  };

  return (
    <View style={styles.row}>
      <Icon
        name={file ? 'document-text' : 'document-outline'}
        size={24}
        color={file ? colors.text : colors.textMuted}
      />
      <View style={styles.text}>
        <AppText variant="bodyStrong">{name}</AppText>
        {status ??
          (file ? (
            <AppText variant="small" color={colors.success}>
              Photo added
            </AppText>
          ) : null)}
        {error ? (
          <AppText variant="small" color={colors.danger}>
            {error}
          </AppText>
        ) : null}
      </View>
      {busy ? (
        <ActivityIndicator color={colors.text} />
      ) : (
        <Button
          size="sm"
          variant="outline"
          fullWidth={false}
          title={file ? 'Change' : 'Add photo'}
          accessibilityHint={name}
          onPress={() => setAsk(true)}
        />
      )}
      <Sheet
        open={ask}
        title={name}
        body="The whole paper must be in the photo and easy to read."
        choices={[
          { key: 'camera', label: 'Take a photo', icon: 'camera-outline' },
          {
            key: 'gallery',
            label: 'Pick from gallery',
            icon: 'images-outline',
          },
        ]}
        onPick={pick}
        onClose={() => setAsk(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 64,
    paddingVertical: spacing.sm,
  },
  text: { flex: 1, gap: 2 },
});
