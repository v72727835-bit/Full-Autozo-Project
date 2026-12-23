import React, { forwardRef, useState } from 'react';
import { StyleSheet, TextInput, TextInputProps, View } from 'react-native';
import { colors, radius, spacing, typography } from '../theme';
import { AppText } from './AppText';
import { useT } from '../i18n';
import { Icon } from './Icon';

type Props = TextInputProps & {
  label?: string;
  prefix?: string;
  icon?: string;
  error?: string | null;
  hint?: string;
  right?: React.ReactNode;
  big?: boolean;
};

export const Input = forwardRef<React.ComponentRef<typeof TextInput>, Props>(
  function InputField(
    { label, prefix, icon, error, hint, right, big, style, ...rest },
    ref,
  ) {
    const [focused, setFocused] = useState(false);
    const t = useT();
    const borderColor = error
      ? colors.danger
      : focused
      ? colors.primary
      : colors.border;
    return (
      <View style={styles.wrap}>
        {label ? (
          <AppText
            variant="smallStrong"
            color={colors.textSecondary}
            style={styles.label}
          >
            {label}
          </AppText>
        ) : null}
        <View style={[styles.box, big && styles.big, { borderColor }]}>
          {icon ? (
            <Icon name={icon} size={20} color={colors.textMuted} />
          ) : null}
          {prefix ? (
            <AppText
              variant={big ? 'h3' : 'bodyStrong'}
              color={colors.textSecondary}
            >
              {prefix}
            </AppText>
          ) : null}
          <TextInput
            ref={ref}
            placeholderTextColor={colors.textMuted}
            selectionColor={colors.primary}
            accessibilityLabel={t(label ?? rest.placeholder ?? '')}
            onFocus={e => {
              setFocused(true);
              rest.onFocus?.(e);
            }}
            onBlur={e => {
              setFocused(false);
              rest.onBlur?.(e);
            }}
            style={[styles.input, big ? typography.h3 : typography.body, style]}
            {...rest}
            placeholder={rest.placeholder ? t(rest.placeholder) : undefined}
          />
          {right ? <View style={styles.right}>{right}</View> : null}
        </View>
        {error ? (
          <View style={styles.msg}>
            <Icon name="alert-circle" size={14} color={colors.danger} />
            <AppText variant="small" color={colors.danger} style={styles.flex}>
              {error}
            </AppText>
          </View>
        ) : hint ? (
          <AppText variant="small" color={colors.textMuted} style={styles.hint}>
            {hint}
          </AppText>
        ) : null}
      </View>
    );
  },
);

const styles = StyleSheet.create({
  wrap: { marginBottom: spacing.lg },
  label: { marginBottom: spacing.sm },
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 52,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    borderWidth: 1,
    backgroundColor: colors.surface,
  },
  big: { minHeight: 60 },
  right: { alignSelf: 'center' },
  input: {
    flex: 1,
    minWidth: 0,
    color: colors.text,
    paddingVertical: spacing.md,
  },
  msg: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: spacing.sm,
  },
  hint: { marginTop: spacing.sm },
  flex: { flex: 1 },
});
