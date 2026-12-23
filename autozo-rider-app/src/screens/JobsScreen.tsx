import React, { useState } from 'react';
import { useNavigation } from '@react-navigation/native';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import {
  AppText,
  Block,
  EmptyState,
  Header,
  JobCard,
  OnlineSwitch,
  RadiusPicker,
  Screen,
  SegmentedTabs,
} from '../components';
import { colors } from '../theme';
import { useData, useRider } from '../services/session';
import { isActive, isOffer, setRadius } from '../services/rider';
import { tabOf } from '../navigation/links';
import type { JobsTab, TabParamList } from '../navigation/types';
import { useT } from '../i18n';
import { formatINR } from '../utils/format';
import { usePull } from './HomeScreen';

const EMPTY: Record<JobsTab, [icon: string, title: string, body: string]> = {
  new: [
    'bicycle',
    'No new jobs right now',
    'Stay online. We ring your phone when a shop near you needs a rider.',
  ],
  active: ['cube', 'No delivery running', 'A job you accept shows here.'],
  done: [
    'checkmark-done',
    'Nothing delivered yet',
    'Your finished deliveries and their fees show here.',
  ],
  failed: [
    'return-down-back',
    'Nothing here',
    'Parcels that went back to the shop show here.',
  ],
};
/** Enough to look back a few weeks without a slow list. */
const PAGE = 60;

export function JobsScreen({
  route,
}: BottomTabScreenProps<TabParamList, 'Jobs'>) {
  const nav = useNavigation();
  const t = useT();
  const d = useData();
  const r = useRider();
  const pull = usePull();
  const [tab, setTab] = useState<JobsTab>(route.params?.tab ?? 'new');

  const rows = d.jobs.filter(j => tabOf(j.status) === tab);
  if (tab === 'done')
    rows.sort((a, b) =>
      (b.deliveredAt ?? '').localeCompare(a.deliveredAt ?? ''),
    );
  const waiting = r.verification !== 'Verified';
  const [icon, title, body] =
    tab !== 'new'
      ? EMPTY[tab]
      : waiting
      ? [
          'time',
          'Waiting for approval',
          'Jobs start after we check your papers.',
        ]
      : !r.online
      ? ['moon', 'You are offline', 'Switch to online at the top to get jobs.']
      : EMPTY.new;

  return (
    <Screen
      inTabs
      step={tab}
      {...pull}
      header={
        <Header back={false} title="Jobs" right={<OnlineSwitch />}>
          <SegmentedTabs<JobsTab>
            value={tab}
            onChange={setTab}
            tabs={[
              {
                key: 'new',
                label: 'New',
                count: d.jobs.filter(isOffer).length,
              },
              {
                key: 'active',
                label: 'Running',
                count: d.jobs.filter(isActive).length,
              },
              { key: 'done', label: 'Delivered' },
              { key: 'failed', label: 'Returned' },
            ]}
          />
        </Header>
      }
    >
      {tab === 'new' && !waiting ? (
        <Block title={t('Work area around {area}', { area: r.baseArea })}>
          <RadiusPicker km={r.serviceRadiusKm} onChange={setRadius} />
        </Block>
      ) : null}
      {tab === 'done' && rows.length ? (
        <AppText color={colors.textSecondary}>
          {t('{n} deliveries, {amount} earned', {
            n: rows.length,
            amount: formatINR(rows.reduce((n, j) => n + j.fee, 0)),
          })}
        </AppText>
      ) : null}
      {rows.length ? (
        rows
          .slice(0, PAGE)
          .map(j => (
            <JobCard
              key={j.id}
              j={j}
              onPress={() => nav.navigate('Job', { id: j.id })}
            />
          ))
      ) : (
        <EmptyState icon={icon} title={title} body={body} />
      )}
    </Screen>
  );
}
