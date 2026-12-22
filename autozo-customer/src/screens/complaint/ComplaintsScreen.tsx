import React, { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import {
  AppText,
  Button,
  Card,
  ComplaintBadge,
  EmptyState,
  ErrorState,
  Header,
  Screen,
  SkeletonBlock,
} from '../../components';
import { colors, spacing } from '../../theme';
import { ScreenProps } from '../../navigation/types';
import { listComplaints } from '../../services/marketplace.service';
import { categoryById } from '../../data/catalog';
import { Complaint } from '../../types/models';
import { timeAgo } from '../../utils/format';

export function ComplaintsScreen({ navigation }: ScreenProps<'Complaints'>) {
  const [items, setItems] = useState<Complaint[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    try {
      setItems(await listComplaints());
      setError(null);
    } catch (e: any) {
      setError(e?.message ?? 'Could not load complaints');
    }
  }, []);
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  return (
    <Screen
      header={<Header title="My complaints" />}
      footer={
        <Button
          title="Report a problem"
          icon="flag-outline"
          onPress={() => navigation.navigate('RaiseComplaint')}
        />
      }
      onRefresh={load}
      refreshing={false}
    >
      {error && !items ? (
        <ErrorState message={error} onRetry={load} />
      ) : items === null ? (
        <>
          <SkeletonBlock height={96} />
          <SkeletonBlock height={96} />
        </>
      ) : items.length ? (
        items.map(c => (
          <Card
            key={c.id}
            style={styles.card}
            onPress={() =>
              navigation.navigate('ComplaintDetail', { complaintId: c.id })
            }
          >
            <View style={styles.head}>
              <AppText variant="bodyStrong" style={styles.flex}>
                {c.reason}
              </AppText>
              <ComplaintBadge status={c.status} />
            </View>
            <AppText
              variant="small"
              color={colors.textSecondary}
              translate={false}
            >
              {c.id}, {categoryById(c.categoryId).name}, {c.businessName}
            </AppText>
            <AppText variant="small" color={colors.textMuted}>
              {timeAgo(c.createdAt)}
            </AppText>
          </Card>
        ))
      ) : (
        <EmptyState
          icon="happy-outline"
          title="No complaints"
          body="If something goes wrong with a booking, report it here and we will sort it out with the partner."
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: spacing.md, gap: 4 },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginBottom: 2,
  },
  flex: { flex: 1 },
});
