import React, { useEffect, useRef } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  ScrollView,
  StatusBar,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from 'react-native';
import { Edge, SafeAreaView } from 'react-native-safe-area-context';
import { colors, layout, spacing } from '../theme';

type Props = {
  children: React.ReactNode;
  scroll?: boolean;
  padded?: boolean;
  edges?: Edge[];
  footer?: React.ReactNode;
  /** Stays on top while the page scrolls. */
  header?: React.ReactNode;
  /** The area behind the clock takes the colour of the header. Off when the header is only a back button. */
  bar?: boolean;
  refreshing?: boolean;
  onRefresh?: () => void;
  contentStyle?: StyleProp<ViewStyle>;
  /** When this changes the page starts at the top again: the next step of a form. */
  step?: string;
};

/** Every screen sits in this: safe area, grey canvas, keyboard handling and an optional sticky footer. */
export function Screen({
  children,
  scroll = true,
  padded = true,
  edges = ['top'],
  footer,
  header,
  bar = !!header,
  refreshing,
  onRefresh,
  contentStyle,
  step,
}: Props) {
  const list = useRef<React.ComponentRef<typeof ScrollView>>(null);
  useEffect(() => {
    list.current?.scrollTo({ y: 0, animated: false });
  }, [step]);
  const pad = padded ? { paddingHorizontal: layout.screenPadding } : null;
  return (
    <SafeAreaView style={[styles.root, bar && styles.rootBar]} edges={edges}>
      <StatusBar barStyle="dark-content" />
      {header}
      <KeyboardAvoidingView
        style={styles.body}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {scroll ? (
          <ScrollView
            ref={list}
            style={styles.flex}
            contentContainerStyle={[
              pad,
              bar && styles.underBar,
              styles.scrollContent,
              contentStyle,
            ]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            refreshControl={
              onRefresh ? (
                <RefreshControl
                  refreshing={!!refreshing}
                  onRefresh={onRefresh}
                  tintColor={colors.primary}
                  colors={[colors.primary]}
                  progressBackgroundColor={colors.surface}
                />
              ) : undefined
            }
          >
            {children}
          </ScrollView>
        ) : (
          <View style={[styles.flex, pad, contentStyle]}>{children}</View>
        )}
        {footer ? <View style={styles.footer}>{footer}</View> : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  rootBar: { backgroundColor: colors.surface },
  body: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  underBar: { paddingTop: spacing.lg },
  scrollContent: { paddingBottom: spacing.xxxl },
  footer: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.md,
    paddingBottom: spacing.lg,
    backgroundColor: colors.surface,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
  },
});
