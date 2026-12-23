import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { colors, radius, spacing } from '../theme';
import { AppText } from './AppText';
import { Icon } from './Icon';

export function SectionHeader({
  title,
  action,
  onAction,
}: {
  title: string;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <View style={styles.section}>
      <AppText variant="h2">{title}</AppText>
      {action && onAction ? (
        <Pressable onPress={onAction} hitSlop={10} accessibilityRole="button">
          <AppText variant="smallStrong" color={colors.link}>
            {action}
          </AppText>
        </Pressable>
      ) : null}
    </View>
  );
}

export function ListRow({
  icon,
  title,
  subtitle,
  onPress,
  right,
  danger,
}: {
  icon?: string;
  title: string;
  subtitle?: string;
  onPress?: () => void;
  right?: React.ReactNode;
  danger?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      style={({ pressed }) => [styles.row, { opacity: pressed ? 0.75 : 1 }]}
    >
      {icon ? (
        <View
          style={[
            styles.rowIcon,
            danger && { backgroundColor: colors.dangerSoft },
          ]}
        >
          <Icon
            name={icon}
            size={20}
            color={danger ? colors.danger : colors.text}
          />
        </View>
      ) : null}
      <View style={styles.flex}>
        <AppText
          variant="bodyStrong"
          color={danger ? colors.danger : colors.text}
        >
          {title}
        </AppText>
        {subtitle ? (
          <AppText variant="small" color={colors.textSecondary}>
            {subtitle}
          </AppText>
        ) : null}
      </View>
      {right ??
        (onPress ? (
          <Icon name="chevron-forward" size={18} color={colors.textMuted} />
        ) : null)}
    </Pressable>
  );
}

export function Divider() {
  return <View style={styles.divider} />;
}

export function InfoBanner({
  icon = 'information-circle',
  text,
  tone = 'info',
  children,
}: {
  icon?: string;
  text: string;
  tone?: 'info' | 'warning' | 'success' | 'danger';
  children?: React.ReactNode;
}) {
  const t =
    tone === 'warning'
      ? [colors.warning, colors.warningSoft]
      : tone === 'danger'
      ? [colors.danger, colors.dangerSoft]
      : tone === 'success'
      ? [colors.success, colors.successSoft]
      : [colors.info, colors.infoSoft];
  return (
    <View style={[styles.banner, { backgroundColor: t[1] }]}>
      <Icon name={icon} size={18} color={t[0]} />
      <View style={[styles.flex, styles.bannerBody]}>
        <AppText variant="small">{text}</AppText>
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
    minHeight: 56,
  },
  rowIcon: {
    width: 40,
    height: 40,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceRaised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: { flex: 1 },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.divider,
    marginVertical: spacing.sm,
  },
  bannerBody: { gap: spacing.md },
  banner: {
    flexDirection: 'row',
    gap: spacing.sm,
    alignItems: 'flex-start',
    padding: spacing.md,
    borderRadius: radius.md,
  },
});
