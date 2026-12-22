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
          <AppText variant="smallStrong" color={colors.violet}>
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

export function RatingStars({
  value,
  onChange,
  size = 20,
}: {
  value: number;
  onChange?: (v: number) => void;
  size?: number;
}) {
  return (
    <View style={styles.stars}>
      {[1, 2, 3, 4, 5].map(i => (
        <Pressable
          key={i}
          disabled={!onChange}
          onPress={() => onChange?.(i)}
          hitSlop={6}
          accessibilityRole={onChange ? 'button' : undefined}
          accessibilityLabel={`${i} star`}
        >
          <Icon
            name={i <= Math.round(value) ? 'star' : 'star-outline'}
            size={size}
            color={colors.warning}
          />
        </Pressable>
      ))}
    </View>
  );
}

export function PriceRow({
  label,
  value,
  strong,
  muted,
}: {
  label: string;
  value: string;
  strong?: boolean;
  muted?: boolean;
}) {
  return (
    <View style={styles.price}>
      <AppText
        variant={strong ? 'h3' : 'body'}
        color={muted ? colors.textSecondary : colors.text}
      >
        {label}
      </AppText>
      <AppText
        variant={strong ? 'h3' : 'bodyStrong'}
        color={muted ? colors.textSecondary : colors.text}
      >
        {value}
      </AppText>
    </View>
  );
}

export function InfoBanner({
  icon = 'information-circle',
  text,
  tone = 'info',
}: {
  icon?: string;
  text: string;
  tone?: 'info' | 'warning' | 'success';
}) {
  const t =
    tone === 'warning'
      ? [colors.warning, colors.warningSoft]
      : tone === 'success'
      ? [colors.success, colors.successSoft]
      : [colors.info, colors.infoSoft];
  return (
    <View style={[styles.banner, { backgroundColor: t[1] }]}>
      <Icon name={icon} size={18} color={t[0]} />
      <AppText variant="small" color={colors.text} style={styles.flex}>
        {text}
      </AppText>
    </View>
  );
}

export function Stat({
  label,
  value,
  unit,
  tint,
}: {
  label: string;
  value: string;
  unit?: string;
  tint: string;
}) {
  return (
    <View style={styles.stat}>
      <View style={[styles.statPill, { backgroundColor: tint }]}>
        <AppText variant="caption" color={colors.textOnLight}>
          {label}
        </AppText>
      </View>
      <View style={styles.statValue}>
        <AppText variant="display">{value}</AppText>
        {unit ? (
          <AppText
            variant="smallStrong"
            color={colors.textSecondary}
            style={styles.unit}
          >
            {unit}
          </AppText>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.xxl,
    marginBottom: spacing.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    minHeight: 56,
  },
  rowIcon: {
    width: 40,
    height: 40,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: { flex: 1 },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.divider,
    marginVertical: spacing.sm,
  },
  stars: { flexDirection: 'row', gap: 4 },
  price: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6,
  },
  banner: {
    flexDirection: 'row',
    gap: spacing.sm,
    alignItems: 'flex-start',
    padding: spacing.md,
    borderRadius: radius.md,
  },
  stat: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
  },
  statPill: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.md,
    height: 24,
    borderRadius: radius.pill,
    justifyContent: 'center',
  },
  statValue: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    marginTop: spacing.md,
    gap: 4,
  },
  unit: { marginBottom: 6 },
});
