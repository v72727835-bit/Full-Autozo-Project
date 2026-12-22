import React from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { colors, radius, spacing } from '../theme';
import { AppText } from './AppText';
import { Button } from './Button';
import { Icon } from './Icon';

export function LoadingState({ label = 'Loading…' }: { label?: string }) {
  return (
    <View style={styles.center} accessibilityLiveRegion="polite">
      <ActivityIndicator color={colors.primary} size="large" />
      <AppText variant="small" color={colors.textSecondary} style={styles.gap}>
        {label}
      </AppText>
    </View>
  );
}

export function EmptyState({
  icon,
  title,
  body,
  action,
  onAction,
}: {
  icon: string;
  title: string;
  body?: string;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <View style={styles.center}>
      <View style={styles.iconWrap}>
        <Icon name={icon} size={32} color={colors.text} />
      </View>
      <AppText variant="h3" align="center" style={styles.gap}>
        {title}
      </AppText>
      {body ? (
        <AppText
          variant="body"
          color={colors.textSecondary}
          align="center"
          style={styles.body}
        >
          {body}
        </AppText>
      ) : null}
      {action && onAction ? (
        <Button
          title={action}
          onPress={onAction}
          fullWidth={false}
          size="md"
          style={styles.gapLg}
        />
      ) : null}
    </View>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <View style={styles.center}>
      <View style={[styles.iconWrap, { backgroundColor: colors.dangerSoft }]}>
        <Icon name="cloud-offline" size={30} color={colors.danger} />
      </View>
      <AppText variant="h3" align="center" style={styles.gap}>
        Something went wrong
      </AppText>
      <AppText
        variant="body"
        color={colors.textSecondary}
        align="center"
        style={styles.body}
      >
        {message}
      </AppText>
      {onRetry ? (
        <Button
          title="Try again"
          icon="refresh"
          variant="outline"
          onPress={onRetry}
          fullWidth={false}
          size="md"
          style={styles.gapLg}
        />
      ) : null}
    </View>
  );
}

export function SkeletonBlock({ height = 80 }: { height?: number }) {
  return <View style={[styles.skeleton, { height }]} />;
}

const styles = StyleSheet.create({
  center: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.huge,
    paddingHorizontal: spacing.xl,
  },
  iconWrap: {
    width: 64,
    height: 64,
    borderRadius: radius.lg,
    backgroundColor: colors.surfaceRaised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gap: { marginTop: spacing.lg },
  gapLg: { marginTop: spacing.xl, alignSelf: 'center' },
  body: { marginTop: spacing.sm, maxWidth: 300 },
  skeleton: {
    backgroundColor: colors.surfaceRaised,
    borderRadius: radius.lg,
    marginBottom: spacing.md,
  },
});
