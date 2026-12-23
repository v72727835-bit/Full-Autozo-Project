import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, layout, spacing } from '../theme';
import { AppText } from './AppText';
import { IconButton } from './IconButton';

type Props = {
  title?: string;
  subtitle?: string;
  /** In place of the title, such as the logo. */
  left?: React.ReactNode;
  back?: boolean;
  onBack?: () => void;
  right?: React.ReactNode;
  /** A second line that also stays in view, such as tabs. */
  children?: React.ReactNode;
};

/** The black bar at the top of every page. It is outside the scroll area, so it always stays. */
export function Header({
  title,
  subtitle,
  left,
  back = true,
  onBack,
  right,
  children,
}: Props) {
  const nav = useNavigation();
  const { top } = useSafeAreaInsets();
  return (
    <View style={[styles.bar, { paddingTop: top }]}>
      <View style={styles.row}>
        {back ? (
          <IconButton
            icon="chevron-back"
            label="Go back"
            variant="ink"
            size={44}
            onPress={onBack ?? nav.goBack}
          />
        ) : null}
        {left ?? (
          <View style={styles.title}>
            {title ? (
              <AppText
                variant="h2"
                color={colors.onSelected}
                numberOfLines={1}
                accessibilityRole="header"
              >
                {title}
              </AppText>
            ) : null}
            {subtitle ? (
              <AppText
                variant="small"
                color={colors.onSelectedMuted}
                numberOfLines={1}
              >
                {subtitle}
              </AppText>
            ) : null}
          </View>
        )}
        {right ? <View style={styles.right}>{right}</View> : null}
      </View>
      {children ? <View style={styles.second}>{children}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { backgroundColor: colors.header },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 60,
    paddingVertical: spacing.sm,
    paddingHorizontal: layout.screenPadding,
    gap: spacing.md,
  },
  title: { flex: 1 },
  right: { marginLeft: 'auto' },
  second: {
    paddingHorizontal: layout.screenPadding,
    paddingBottom: spacing.md,
  },
});
