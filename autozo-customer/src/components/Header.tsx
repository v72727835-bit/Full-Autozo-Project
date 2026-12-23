import React, { useContext } from 'react';
import { StyleSheet, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { colors, layout, spacing } from '../theme';
import { AppText } from './AppText';
import { IconButton } from './IconButton';
import { PageWidth } from './Screen';

type Props = {
  title?: string;
  subtitle?: string;
  right?: React.ReactNode;
  onBack?: () => void;
};

/** The bar on top of an inner page. Pass it to Screen as `header`, so it stays while the page scrolls. */
export function Header({ title, subtitle, right, onBack }: Props) {
  const nav = useNavigation();
  const maxWidth = useContext(PageWidth);
  return (
    <View style={title ? styles.line : null}>
      <View style={[styles.bar, styles.row, { maxWidth }]}>
        {onBack || nav.canGoBack() ? (
          <IconButton
            icon="chevron-back"
            label="Go back"
            size={44}
            onPress={onBack ?? (() => nav.goBack())}
          />
        ) : (
          <View style={styles.spacer} />
        )}
        <View style={styles.flex}>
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
    </View>
  );
}

type TabProps = {
  title: string;
  /** Sits under the title, such as the place on Home. */
  below?: React.ReactNode;
  right?: React.ReactNode;
  /** Tabs or filters that must stay in reach while the list scrolls. */
  children?: React.ReactNode;
};

/** The same bar for the five main tabs: a large name on the left and no way back. */
export function TabHeader({ title, below, right, children }: TabProps) {
  const maxWidth = useContext(PageWidth);
  return (
    <View style={styles.line}>
      <View style={[styles.bar, { maxWidth }]}>
        <View style={[styles.row, styles.tabRow]}>
          <View style={styles.flex}>
            <AppText variant="h2" numberOfLines={1} accessibilityRole="header">
              {title}
            </AppText>
            {below}
          </View>
          {right}
        </View>
        {children ? <View style={styles.extra}>{children}</View> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    width: '100%',
    alignSelf: 'center',
    paddingHorizontal: layout.screenPadding,
    paddingVertical: spacing.sm,
  },
  line: {
    backgroundColor: colors.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  tabRow: { minHeight: 44 },
  extra: { marginTop: spacing.sm, marginBottom: spacing.xs },
  flex: { flex: 1 },
  spacer: { width: 44 },
});
