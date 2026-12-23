import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { colors, layout, spacing } from '../theme';
import { AppText } from './AppText';
import { IconButton } from './IconButton';

type Props = {
  title?: string;
  subtitle?: string;
  back?: boolean;
  right?: React.ReactNode;
  onBack?: () => void;
};

export function Header({ title, subtitle, back = true, right, onBack }: Props) {
  const nav = useNavigation();
  return (
    <View style={styles.row}>
      {back && (onBack || nav.canGoBack()) ? (
        <IconButton
          icon="chevron-back"
          label="Go back"
          size={44}
          onPress={onBack ?? (() => nav.goBack())}
        />
      ) : (
        <View style={styles.spacer} />
      )}
      <View style={styles.center}>
        {title ? (
          <AppText variant="h3" numberOfLines={1} align="center">
            {title}
          </AppText>
        ) : null}
        {subtitle ? (
          <AppText
            variant="small"
            color={colors.textSecondary}
            numberOfLines={1}
            align="center"
          >
            {subtitle}
          </AppText>
        ) : null}
      </View>
      {right ?? <View style={styles.spacer} />}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    width: '100%',
    maxWidth: layout.column,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: layout.screenPadding,
    paddingVertical: spacing.sm,
    gap: spacing.md,
  },
  center: { flex: 1 },
  spacer: { width: 44 },
});
