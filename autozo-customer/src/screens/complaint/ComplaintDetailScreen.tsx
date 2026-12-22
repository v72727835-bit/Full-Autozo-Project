import React, { useCallback, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import {
  AppText,
  Button,
  Card,
  ComplaintBadge,
  COMPLAINT_LABEL,
  ErrorState,
  Header,
  Icon,
  LoadingState,
  Screen,
} from '../../components';
import { colors, radius, spacing } from '../../theme';
import { ScreenProps } from '../../navigation/types';
import { getComplaint } from '../../services/marketplace.service';
import { categoryById } from '../../data/catalog';
import { Complaint, ComplaintStatus } from '../../types/models';
import { formatDateTime } from '../../utils/format';

const FLOW: ComplaintStatus[] = ['Open', 'InReview', 'Resolved'];

export function ComplaintDetailScreen({
  route,
  navigation,
}: ScreenProps<'ComplaintDetail'>) {
  const { complaintId } = route.params;
  const [c, setC] = useState<Complaint | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setC(await getComplaint(complaintId));
      setError(null);
    } catch (e: any) {
      setError(e?.message ?? 'Could not load complaint');
    }
  }, [complaintId]);

  useFocusEffect(
    useCallback(() => {
      load();
      const timer = setInterval(load, 5000);
      return () => clearInterval(timer);
    }, [load]),
  );

  if (error && !c)
    return (
      <Screen header={<Header title="Complaint" />} scroll={false}>
        <ErrorState message={error} onRetry={load} />
      </Screen>
    );
  if (!c)
    return (
      <Screen header={<Header title="Complaint" />} scroll={false}>
        <LoadingState />
      </Screen>
    );

  const idx = FLOW.indexOf(c.status);

  return (
    <Screen
      header={<Header title="Complaint" subtitle={c.id} />}
      footer={
        <Button
          title="Open booking"
          variant="outline"
          icon="receipt-outline"
          onPress={() =>
            navigation.navigate('OrderTracking', { orderId: c.orderId })
          }
        />
      }
    >
      <View style={styles.top}>
        <ComplaintBadge status={c.status} />
        <AppText variant="small" color={colors.textMuted}>
          {formatDateTime(c.createdAt)}
        </AppText>
      </View>
      <AppText variant="h2" style={styles.reason}>
        {c.reason}
      </AppText>
      <AppText variant="small" color={colors.textSecondary} translate={false}>
        {c.orderId}, {categoryById(c.categoryId).name}, {c.businessName}
      </AppText>

      <Card style={styles.steps}>
        {FLOW.map((s, i) => {
          const done = i < idx || c.status === 'Resolved';
          const current = i === idx && c.status !== 'Resolved';
          return (
            <View key={s} style={styles.step}>
              <View
                style={[
                  styles.stepDot,
                  done && styles.stepDone,
                  current && styles.stepCurrent,
                ]}
              >
                {done ? (
                  <Icon name="checkmark" size={14} color={colors.bg} />
                ) : null}
              </View>
              <AppText
                variant={current ? 'bodyStrong' : 'body'}
                color={done || current ? colors.text : colors.textMuted}
              >
                {COMPLAINT_LABEL[s]}
              </AppText>
            </View>
          );
        })}
      </Card>

      <AppText variant="h3" style={styles.section}>
        Your message
      </AppText>
      <Card>
        <AppText variant="body" color={colors.textSecondary} translate={false}>
          {c.details}
        </AppText>
        {c.photoUri ? (
          <Image
            source={{ uri: c.photoUri }}
            style={styles.photo}
            accessibilityLabel="Complaint photo"
          />
        ) : null}
      </Card>

      <AppText variant="h3" style={styles.section}>
        Updates
      </AppText>
      {[...c.updates].reverse().map((u, i) => (
        <View key={i} style={styles.update}>
          <Icon name="chatbox-ellipses-outline" size={18} color={colors.text} />
          <View style={styles.flex}>
            <AppText variant="body">{u.note}</AppText>
            <AppText variant="small" color={colors.textMuted}>
              {formatDateTime(u.at)}
            </AppText>
            {u.url ? (
              <Image
                source={{ uri: u.url }}
                style={styles.photo}
                accessibilityLabel="Photo from our team"
              />
            ) : null}
          </View>
        </View>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.sm,
  },
  reason: { marginTop: spacing.md, marginBottom: 4 },
  steps: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: spacing.xl,
  },
  step: { alignItems: 'center', gap: spacing.sm, flex: 1 },
  stepDot: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepDone: { backgroundColor: colors.success, borderColor: colors.success },
  stepCurrent: {
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  section: { marginTop: spacing.xxl, marginBottom: spacing.md },
  photo: {
    width: 120,
    height: 120,
    borderRadius: radius.md,
    marginTop: spacing.md,
  },
  update: { flexDirection: 'row', gap: spacing.md, marginBottom: spacing.lg },
  flex: { flex: 1 },
});
