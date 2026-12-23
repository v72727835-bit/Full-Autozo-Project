import React from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius, spacing } from '../theme';
import { AppText } from './AppText';
import { Button } from './Button';
import { Icon } from './Icon';
import { useT } from '../i18n';

export type Choice = {
  key: string;
  label: string;
  icon?: string;
};

/** A short list from the bottom of the screen. */
export function Sheet({
  open,
  title,
  body,
  choices,
  onPick,
  onClose,
}: {
  open: boolean;
  title: string;
  body?: string;
  choices: Choice[];
  onPick: (key: string) => void;
  onClose: () => void;
}) {
  const { bottom } = useSafeAreaInsets();
  const t = useT();
  return (
    <Modal
      visible={open}
      transparent
      animationType="slide"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
    >
      <Pressable
        style={styles.back}
        onPress={onClose}
        accessibilityLabel={t('Close')}
      />
      <View style={[styles.sheet, { paddingBottom: spacing.lg + bottom }]}>
        <AppText variant="h2">{title}</AppText>
        {body ? (
          <AppText color={colors.textSecondary} style={styles.body}>
            {body}
          </AppText>
        ) : null}
        <View style={styles.list}>
          {choices.map(c => (
            <Pressable
              key={c.key}
              accessibilityRole="button"
              onPress={() => onPick(c.key)}
              style={({ pressed }) => [styles.row, pressed && styles.pressed]}
            >
              {c.icon ? <Icon name={c.icon} size={22} /> : null}
              <AppText variant="bodyStrong" style={styles.label}>
                {c.label}
              </AppText>
              <Icon name="chevron-forward" size={18} color={colors.textMuted} />
            </Pressable>
          ))}
        </View>
        <Button title="Cancel" variant="outline" onPress={onClose} />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  back: { flex: 1, backgroundColor: colors.overlay },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    marginTop: -radius.xl,
    padding: spacing.xl,
  },
  body: { marginTop: spacing.xs },
  list: { marginVertical: spacing.md },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 54,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  pressed: { backgroundColor: colors.surfaceAlt },
  label: { flex: 1 },
});
