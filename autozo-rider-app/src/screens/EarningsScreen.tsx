import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import {
  AppText,
  Block,
  Button,
  Card,
  Divider,
  Header,
  ListRow,
  OnlineSwitch,
  Row,
  Screen,
  Status,
  Switch,
} from '../components';
import { colors, spacing } from '../theme';
import { useData, useRider } from '../services/session';
import { setBankAutoUpdate } from '../services/rider';
import { useT } from '../i18n';
import { formatDate, formatINR, isToday } from '../utils/format';
import { usePull } from './HomeScreen';

export function EarningsScreen() {
  const nav = useNavigation();
  const t = useT();
  const d = useData();
  const r = useRider();
  const pull = usePull();
  const sum = (list: { amount: number }[]) =>
    list.reduce((n, s) => n + s.amount, 0);
  const pending = d.settlements.filter(s => s.status === 'Pending');
  const paid = d.settlements.filter(s => s.status === 'Settled');
  const today = d.jobs.filter(
    j => j.status === 'Delivered' && isToday(j.deliveredAt),
  );

  return (
    <Screen
      inTabs
      {...pull}
      header={<Header back={false} title="Earnings" right={<OnlineSwitch />} />}
    >
      <Card style={styles.next}>
        <AppText color={colors.textSecondary}>Next payout</AppText>
        <AppText variant="hero">{formatINR(sum(pending))}</AppText>
        <AppText color={colors.textSecondary}>
          {pending.length
            ? t('Due on {date}', { date: formatDate(pending[0].dueOn) })
            : 'Your fee is added here after each delivery.'}
        </AppText>
        <Divider />
        <Row
          label="Earned today"
          value={formatINR(today.reduce((n, j) => n + j.fee, 0))}
        />
        <Row label="Paid to your bank" value={formatINR(sum(paid))} />
      </Card>

      <Block title="Cash with you">
        <AppText variant="h1">{formatINR(r.cashInHand)}</AppText>
        <AppText color={colors.textSecondary}>
          Cash from customers belongs to the shop. Hand it in, and we take it
          off here. It does not change your fees.
        </AppText>
      </Block>

      <Block title="Payouts">
        {d.settlements.length ? (
          d.settlements.map(s => (
            <ListRow
              key={s.id}
              title={formatINR(s.amount)}
              subtitle={
                s.settledAt
                  ? t('Paid on {date}', { date: formatDate(s.settledAt) })
                  : t('Due on {date}', { date: formatDate(s.dueOn) })
              }
              right={<Status value={s.status} />}
              onPress={() => nav.navigate('Payout', { id: s.id })}
            />
          ))
        ) : (
          <AppText color={colors.textSecondary}>
            Payouts start after your first delivery.
          </AppText>
        )}
      </Block>

      <Block title="Bank account">
        {r.bank.accountLast4 ? (
          <>
            <Row label="Account holder" value={r.bank.holder} />
            <Row
              label="Account"
              value={`${r.bank.bank} ••${r.bank.accountLast4}`}
            />
            <Row label="IFSC" value={r.bank.ifsc} />
            <Switch
              value={r.bank.autoUpdate}
              onChange={setBankAutoUpdate}
              label="Send my payouts to this account automatically"
            />
          </>
        ) : (
          <AppText color={colors.textSecondary}>
            Add your account, so we can pay you.
          </AppText>
        )}
        <View style={styles.top}>
          <Button
            title={
              r.bank.accountLast4 ? 'Change bank account' : 'Add bank account'
            }
            variant="outline"
            size="md"
            onPress={() => nav.navigate('Bank')}
          />
        </View>
      </Block>
    </Screen>
  );
}

const styles = StyleSheet.create({
  next: { gap: spacing.xs },
  top: { marginTop: spacing.sm },
});
