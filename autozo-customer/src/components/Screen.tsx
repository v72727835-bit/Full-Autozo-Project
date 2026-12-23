import React, { createContext, useContext, useEffect, useRef } from 'react';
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
  header?: React.ReactNode;
  refreshing?: boolean;
  onRefresh?: () => void;
  contentStyle?: StyleProp<ViewStyle>;
  /** Page in two columns: uses more of a wide window. */
  wide?: boolean;
  /** When this changes the page starts at the top again: the next step of a form. */
  step?: string;
};

/** True for the login steps in a wide window: a narrow form in the middle, with its button right below it. */
export const FormPane = createContext(false);

/** Every screen sits in this: safe area, grey canvas, keyboard handling and an optional sticky footer. */
export function Screen({
  children,
  scroll = true,
  padded = true,
  edges = ['top'],
  footer,
  header,
  refreshing,
  onRefresh,
  contentStyle,
  wide,
  step,
}: Props) {
  const list = useRef<React.ComponentRef<typeof ScrollView>>(null);
  useEffect(() => {
    list.current?.scrollTo({ y: 0, animated: false });
  }, [step]);
  const form = useContext(FormPane) && scroll;
  const width = [styles.width, wide && styles.wide, form && styles.form];
  const pad = padded ? { paddingHorizontal: layout.screenPadding } : null;
  return (
    <SafeAreaView style={styles.root} edges={edges}>
      <StatusBar barStyle="dark-content" />
      {header}
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {scroll ? (
          <ScrollView
            ref={list}
            style={styles.flex}
            contentContainerStyle={[
              padded && width,
              pad,
              styles.scrollContent,
              contentStyle,
              form && styles.formPage,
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
            {form ? <View style={styles.formFoot}>{footer}</View> : null}
          </ScrollView>
        ) : (
          <View style={[styles.flex, padded && width, pad, contentStyle]}>
            {children}
          </View>
        )}
        {footer && !form ? (
          <View style={styles.footer}>
            <View style={[width, styles.footIn]}>{footer}</View>
          </View>
        ) : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  width: { width: '100%', maxWidth: layout.column, alignSelf: 'center' },
  wide: { maxWidth: layout.wide },
  form: { maxWidth: 440 + 2 * layout.screenPadding },
  formPage: { flexGrow: 1, justifyContent: 'center' },
  footIn: { paddingHorizontal: layout.screenPadding },
  formFoot: { marginTop: spacing.xxl },
  scrollContent: { paddingBottom: spacing.xxxl },
  footer: {
    paddingTop: spacing.md,
    paddingBottom: spacing.lg,
    backgroundColor: colors.surface,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
  },
});
