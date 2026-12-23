import React, { useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import {
  AppText,
  Block,
  Button,
  goOnline,
  Header,
  InfoBanner,
  itemNames,
  JobCard,
  Logo,
  OnlineSwitch,
  Progress,
  Route,
  Screen,
  SectionHeader,
} from '../components';
import { colors, radius, spacing } from '../theme';
import { refresh, useData, useRider } from '../services/session';
import { isActive, isOffer } from '../services/rider';
import { useSharing } from '../services/location';
import { useT } from '../i18n';
import { formatINR, isToday } from '../utils/format';

export function usePull() {
  const [refreshing, setRefreshing] = useState(false);
  return {
    refreshing,
    onRefresh: async () => {
      setRefreshing(true);
      await refresh();
      setRefreshing(false);
    },
  };
}

function Figure({
  value,
  label,
  hint,
}: {
  value: string;
  label: string;
  hint: string;
}) {
  return (
    <View style={styles.figure}>
      <AppText variant="h1">{value}</AppText>
      <AppText variant="smallStrong">{label}</AppText>
      <AppText variant="small" color={colors.textSecondary}>
        {hint}
      </AppText>
    </View>
  );
}

export function HomeScreen() {
  const nav = useNavigation();
  const t = useT();
  const d = useData();
  const r = useRider();
  const pull = usePull();
  const sharing = useSharing(s => s.state);
  const [going, setGoing] = useState(false);

  const verified = r.verification === 'Verified';
  const active = d.jobs.find(isActive);
  const offers = d.jobs.filter(isOffer);
  const today = d.jobs.filter(
    j => j.status === 'Delivered' && isToday(j.deliveredAt),
  );
  const pending = d.settlements
    .filter(s => s.status === 'Pending')
    .reduce((n, s) => n + s.amount, 0);
  const papers = r.documents.filter(
    x => x.required && (x.status === 'Missing' || x.status === 'Rejected'),
  );
  const openJob = (id: string) => nav.navigate('Job', { id });

  return (
    <Screen
      inTabs
      {...pull}
      header={
        <Header
          back={false}
          left={<Logo width={112} />}
          right={<OnlineSwitch />}
        />
      }
    >
      <View>
        <AppText variant="h1">
          {t('Hello, {name}', { name: r.name.split(' ')[0] })}
        </AppText>
        <AppText color={colors.textSecondary}>
          {t('{km} km around {area}', {
            km: r.serviceRadiusKm,
            area: r.baseArea,
          })}
        </AppText>
      </View>

      {papers.length ? (
        <InfoBanner
          tone="danger"
          text={t('Papers to add: {list}', {
            list: papers.map(x => t(x.name)).join(', '),
          })}
        >
          <Button
            title="Add papers"
            variant="light"
            size="sm"
            fullWidth={false}
            onPress={() => nav.navigate('Documents')}
          />
        </InfoBanner>
      ) : r.verification === 'Pending' ? (
        <InfoBanner
          tone="warning"
          icon="time"
          text="We are checking your papers. You get jobs as soon as you are approved."
        />
      ) : null}
      {r.verification === 'Rejected' && !papers.length ? (
        <InfoBanner
          tone="danger"
          text="Your registration was not approved. Write to our support team under Messages."
        />
      ) : null}
      {sharing === 'blocked' ? (
        <InfoBanner
          tone="danger"
          icon="location"
          text="Your location is off. The customer cannot see you coming, and you may miss jobs near you."
        >
          <Button
            title="Open phone settings"
            variant="light"
            size="sm"
            fullWidth={false}
            onPress={() => Linking.openSettings()}
          />
        </InfoBanner>
      ) : null}

      {verified && !r.online && !active ? (
        <Block title="You are offline">
          <AppText color={colors.textSecondary}>
            Go online to get jobs. The shop and the customer see your location
            only during their delivery.
          </AppText>
          <Button
            title="Go online"
            loading={going}
            style={styles.top}
            onPress={async () => {
              setGoing(true);
              await goOnline(t);
              setGoing(false);
            }}
          />
        </Block>
      ) : null}

      {active ? (
        <Block
          title="Your delivery now"
          right={<AppText variant="h2">{formatINR(active.fee)}</AppText>}
        >
          <Progress j={active} />
          <AppText translate={false}>{itemNames(active)}</AppText>
          <Route j={active} />
          <Button
            title="Open delivery"
            style={styles.top}
            onPress={() => openJob(active.id)}
          />
        </Block>
      ) : null}

      <View style={styles.figures}>
        <View style={styles.pair}>
          <Figure
            value={formatINR(today.reduce((n, j) => n + j.fee, 0))}
            label="Earned today"
            hint={t('{amount} in the next payout', {
              amount: formatINR(pending),
            })}
          />
          <View style={styles.wall} />
          <Figure
            value={String(today.length)}
            label="Delivered today"
            hint={t('{km} km', {
              km: +today.reduce((n, j) => n + j.tripKm, 0).toFixed(1),
            })}
          />
        </View>
        <View style={styles.floor} />
        <View style={styles.pair}>
          <Figure
            value={formatINR(r.cashInHand)}
            label="Cash with you"
            hint="To hand in"
          />
          <View style={styles.wall} />
          <Figure
            value={r.ratingCount ? r.rating.toFixed(1) : t('New')}
            label="Your rating"
            hint={
              r.ratingCount
                ? t('From {n} customers', { n: r.ratingCount })
                : 'No ratings yet'
            }
          />
        </View>
      </View>

      {verified && r.online ? (
        <>
          <SectionHeader
            title="New jobs near you"
            action={offers.length > 3 ? 'See all' : undefined}
            onAction={() => nav.navigate('Main', { screen: 'Jobs' })}
          />
          {offers.length ? (
            <>
              {active ? (
                <AppText variant="small" color={colors.textSecondary}>
                  Finish your delivery first, then take the next one.
                </AppText>
              ) : null}
              {offers.slice(0, 3).map(j => (
                <JobCard key={j.id} j={j} onPress={() => openJob(j.id)} />
              ))}
            </>
          ) : (
            <AppText color={colors.textSecondary}>
              No new jobs right now. We ring your phone when one comes, also
              with the screen off.
            </AppText>
          )}
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { marginTop: spacing.sm },
  figures: { backgroundColor: colors.surface, borderRadius: radius.lg },
  pair: { flexDirection: 'row' },
  figure: { flex: 1, padding: spacing.lg },
  wall: { width: 1, backgroundColor: colors.divider },
  floor: { height: 1, backgroundColor: colors.divider },
});
