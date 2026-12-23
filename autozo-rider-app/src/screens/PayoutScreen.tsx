import React from 'react';
import {
  AppText,
  Block,
  EmptyState,
  Header,
  ListRow,
  Row,
  Screen,
  Status,
} from '../components';
import type { ScreenProps } from '../navigation/types';
import { useData, useRider } from '../services/session';
import { useT } from '../i18n';
import { formatDate, formatINR } from '../utils/format';

export function PayoutScreen({ route, navigation }: ScreenProps<'Payout'>) {
  const t = useT();
  const d = useData();
  const { bank } = useRider();
  const s = d.settlements.find(x => x.id === route.params.id);
  if (!s)
    return (
      <Screen header={<Header title="Payout" />}>
        <EmptyState icon="wallet" title="This payout was not found" />
      </Screen>
    );
  const jobs = d.jobs.filter(j => s.jobIds.includes(j.id));
  return (
    <Screen header={<Header title="Payout" subtitle={s.id} />}>
      <Block title={formatINR(s.amount)} right={<Status value={s.status} />}>
        <Row label="To" value={`${bank.bank} ••${bank.accountLast4}`} />
        <Row
          label={s.settledAt ? 'Paid on' : 'Due on'}
          value={formatDate(s.settledAt ?? s.dueOn)}
        />
        {s.reference ? (
          <Row label="Bank reference (UTR)" value={s.reference} />
        ) : null}
      </Block>
      <Block title={t('{n} deliveries', { n: s.jobIds.length })}>
        {jobs.map(j => (
          <ListRow
            key={j.id}
            title={`${j.pickup.name}, ${j.drop.area}`}
            subtitle={`${j.id}, ${t('{km} km', { km: j.tripKm })}`}
            right={<AppText variant="bodyStrong">{formatINR(j.fee)}</AppText>}
            onPress={() => navigation.navigate('Job', { id: j.id })}
          />
        ))}
      </Block>
    </Screen>
  );
}
