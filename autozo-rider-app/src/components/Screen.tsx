import React, { useEffect, useRef } from 'react';
import {
  KeyboardAvoidingView,
  RefreshControl,
  ScrollView,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, layout, spacing } from '../theme';
import { OfflineBar } from './OfflineBar';

type Props = {
  header: React.ReactNode;
  children: React.ReactNode;
  /** Stays at the bottom, under the thumb. */
  footer?: React.ReactNode;
  scroll?: boolean;
  /** The tab bar already keeps clear of the phone's own buttons. */
  inTabs?: boolean;
  refreshing?: boolean;
  onRefresh?: () => void;
  contentStyle?: StyleProp<ViewStyle>;
  /** When this changes the page starts at the top again: the next step of a form. */
  step?: string | number;
};

/** Every page sits in this: the header and the footer stay, only the middle scrolls. */
export function Screen({
  header,
  children,
  footer,
  scroll = true,
  inTabs,
  refreshing,
  onRefresh,
  contentStyle,
  step,
}: Props) {
  const list = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const bottom = useSafeAreaInsets().bottom;
  const under = inTabs ? 0 : bottom;
  useEffect(() => {
    list.current?.scrollTo({ y: 0, animated: false });
  }, [step]);
  return (
    <View style={styles.root}>
      <KeyboardAvoidingView style={styles.flex} behavior="padding">
        {header}
        <OfflineBar />
        {scroll ? (
          <ScrollView
            ref={list}
            style={styles.flex}
            contentContainerStyle={[
              styles.content,
              { paddingBottom: spacing.xxl + (footer ? 0 : under) },
              contentStyle,
            ]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            refreshControl={
              onRefresh ? (
                <RefreshControl
                  refreshing={!!refreshing}
                  onRefresh={onRefresh}
                  colors={[colors.go]}
                  progressBackgroundColor={colors.surface}
                />
              ) : undefined
            }
          >
            {children}
          </ScrollView>
        ) : (
          <View style={[styles.flex, contentStyle]}>{children}</View>
        )}
        {footer ? (
          <View style={[styles.footer, { paddingBottom: spacing.md + under }]}>
            {footer}
          </View>
        ) : null}
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  content: {
    padding: layout.screenPadding,
    gap: spacing.lg,
  },
  footer: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.md,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.divider,
  },
});
