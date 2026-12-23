import React, { useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import {
  AppText,
  Block,
  Button,
  Card,
  EmptyState,
  Header,
  History,
  InfoBanner,
  itemNames,
  JobNotes,
  LiveMap,
  OfferClock,
  OtpInput,
  Progress,
  Route,
  Row,
  Screen,
  Sheet,
  Switch,
} from '../components';
import { colors, spacing } from '../theme';
import type { ScreenProps } from '../navigation/types';
import type { DeliveryJob, Stop } from '../types';
import {
  acceptOffer,
  advanceJob,
  blockers,
  chatFor,
  checkDeliveryOtp,
  declineOffer,
  isActive,
  releaseJob,
  returnJob,
  setCashCollected,
  setOldBatteryPicked,
} from '../services/rider';
import { useData } from '../services/session';
import { useSharing } from '../services/location';
import { useT } from '../i18n';
import {
  formatAddress,
  formatDateTime,
  formatINR,
  rideMins,
} from '../utils/format';
import { CATEGORY_NAME, NEXT_ACTION, ORDER_SEES } from '../utils/labels';

const PASS = [
  'Too far from me',
  'Parcel too big for my vehicle',
  'Taking a break',
  'Another reason',
];
const HAND_BACK = [
  'Vehicle broke down',
  'Parcel too big for my vehicle',
  'Shop closed or not ready',
  'Another reason',
];
const RETURN = [
  'Customer not answering',
  'Customer refused the parcel',
  'Wrong address',
  'Customer asked to come later',
  'Another reason',
];
const choices = (list: string[]) => list.map(x => ({ key: x, label: x }));

const open = (url: string) => Linking.openURL(url).catch(() => {});
const navigateTo = (s: Stop) =>
  open(
    `https://www.google.com/maps/dir/?api=1&travelmode=two-wheeler&destination=${encodeURIComponent(
      formatAddress(s),
    )}`,
  );

export function JobScreen({ route, navigation }: ScreenProps<'Job'>) {
  const d = useData();
  const j = d.jobs.find(x => x.id === route.params.id);
  if (!j)
    return (
      <Screen header={<Header title="Job" />}>
        <EmptyState
          icon="bicycle"
          title="This job is gone"
          body="Another rider took it, or the shop cancelled it."
          action="See new jobs"
          onAction={() => navigation.navigate('Main', { screen: 'Jobs' })}
        />
      </Screen>
    );
  if (j.status === 'Offered')
    return (
      <Offer j={j} busy={d.jobs.some(isActive)} done={navigation.goBack} />
    );
  return isActive(j) ? <Running key={j.id} j={j} /> : <Closed j={j} />;
}

function Offer({
  j,
  busy,
  done,
}: {
  j: DeliveryJob;
  busy: boolean;
  done: () => void;
}) {
  const t = useT();
  const [ask, setAsk] = useState(false);
  const [sending, setSending] = useState(false);
  return (
    <Screen
      header={
        <Header
          title="New job"
          subtitle={CATEGORY_NAME[j.categoryId] ?? 'Delivery'}
        />
      }
      footer={
        <View style={styles.two}>
          <Button
            title="Pass"
            variant="outline"
            style={styles.small}
            onPress={() => setAsk(true)}
          />
          <Button
            title={t('Accept for {amount}', { amount: formatINR(j.fee) })}
            style={styles.flex}
            disabled={busy}
            loading={sending}
            onPress={async () => {
              setSending(true);
              await acceptOffer(j.id);
              setSending(false);
            }}
          />
        </View>
      }
    >
      <Card style={styles.card}>
        <View style={styles.between}>
          <AppText variant="hero">{formatINR(j.fee)}</AppText>
          <OfferClock until={j.offerExpiresAt} />
        </View>
        <AppText color={colors.textSecondary}>
          {t('{km} km, about {min} min in all', {
            km: +(j.toPickupKm + j.tripKm).toFixed(1),
            min: rideMins(j.toPickupKm + j.tripKm),
          })}
        </AppText>
      </Card>
      {busy ? (
        <InfoBanner
          tone="warning"
          text="Finish your delivery first, then take the next one."
        />
      ) : null}
      <Block title="The way">
        <Route j={j} />
        <AppText variant="small" color={colors.textSecondary}>
          You see the name, phone and full address after you accept.
        </AppText>
      </Block>
      <Parcel j={j} />
      <Sheet
        open={ask}
        title="Why do you pass?"
        body="The job goes to the next rider."
        choices={choices(PASS)}
        onClose={() => setAsk(false)}
        onPick={async reason => {
          setAsk(false);
          if ((await declineOffer(j.id, reason)).ok) done();
        }}
      />
    </Screen>
  );
}

function Running({ j }: { j: DeliveryJob }) {
  const t = useT();
  const me = useSharing(s => s.at);
  const sharing = useSharing(s => s.state);
  const [checked, setChecked] = useState(false);
  const [ask, setAsk] = useState(false);
  const [sending, setSending] = useState(false);
  const beforePickup = j.status === 'Accepted' || j.status === 'AtPickup';
  const stop = beforePickup ? j.pickup : j.drop;
  const todo = blockers(j)[0];
  const notReady =
    j.status === 'AtPickup' && !checked
      ? t('Check the parcel first')
      : todo && t(todo.text, { amount: todo.amount ?? '' });

  return (
    <Screen
      step={j.status}
      header={
        <Header
          title={t('Delivery {id}', { id: j.id })}
          subtitle={t('Order {id}', { id: j.orderId })}
          right={
            <AppText variant="h2" color={colors.onSelected}>
              {formatINR(j.fee)}
            </AppText>
          }
        />
      }
      footer={
        <>
          {notReady ? (
            <AppText
              variant="small"
              color={colors.textSecondary}
              align="center"
              style={styles.hint}
            >
              {notReady}
            </AppText>
          ) : null}
          <Button
            title={NEXT_ACTION[j.status]!}
            disabled={!!notReady}
            loading={sending}
            onPress={async () => {
              setSending(true);
              await advanceJob(j.id);
              setSending(false);
            }}
          />
        </>
      }
    >
      <Card style={styles.card}>
        <Progress j={j} />
        <AppText variant="small" color={colors.textSecondary}>
          {t('The customer sees: {step}', { step: t(ORDER_SEES[j.status]!) })}
        </AppText>
      </Card>

      {sharing === 'blocked' ? (
        <InfoBanner
          tone="danger"
          icon="location"
          text="Your location is off, so the customer cannot see you coming."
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

      {j.status === 'AtPickup' ? (
        <CheckParcel {...{ j, checked, setChecked }} />
      ) : null}
      {j.status === 'AtDrop' ? <HandOver j={j} /> : null}

      <StopCard j={j} s={stop} shop={beforePickup}>
        {me && stop.lat ? (
          <LiveMap
            rider={me}
            stop={stop}
            icon={beforePickup ? 'storefront' : 'home'}
          />
        ) : null}
      </StopCard>
      {beforePickup ? (
        <Block title="Then to the customer">
          <AppText variant="bodyStrong" translate={false}>
            {j.drop.name}
          </AppText>
          <AppText color={colors.textSecondary} translate={false}>
            {formatAddress(j.drop)}
          </AppText>
          <AppText variant="small" color={colors.textSecondary}>
            {t('{km} km, about {min} min', {
              km: j.tripKm,
              min: rideMins(j.tripKm),
            })}
          </AppText>
        </Block>
      ) : null}

      {j.status === 'AtPickup' ? null : <Parcel j={j} />}
      <Block title="History">
        <History j={j} />
      </Block>
      <Button
        title={beforePickup ? 'I cannot do this job' : 'I cannot deliver this'}
        variant="danger"
        size="md"
        onPress={() => setAsk(true)}
      />
      <Sheet
        open={ask}
        title={beforePickup ? 'Why do you hand it back?' : 'Why not delivered?'}
        body={
          beforePickup
            ? 'The job goes to the next rider.'
            : 'You bring the parcel back to the shop. You get no fee for it.'
        }
        choices={choices(beforePickup ? HAND_BACK : RETURN)}
        onClose={() => setAsk(false)}
        onPick={reason => {
          setAsk(false);
          (beforePickup ? releaseJob : returnJob)(j.id, reason);
        }}
      />
    </Screen>
  );
}

function StopCard({
  j,
  s,
  shop,
  children,
}: {
  j: DeliveryJob;
  s: Stop;
  shop: boolean;
  children: React.ReactNode;
}) {
  const { navigate } = useNavigation();
  const chat = chatFor(useData(), j.id, shop ? 'shop' : 'customer');
  return (
    <Card style={styles.card}>
      <View>
        <AppText variant="small" color={colors.textSecondary}>
          {shop ? 'Pick up from' : 'Deliver to'}
        </AppText>
        <AppText variant="h2" translate={false}>
          {s.name}
        </AppText>
        <AppText translate={false}>{formatAddress(s)}</AppText>
      </View>
      {children}
      <Button
        title="Show me the way"
        icon="navigate"
        variant="light"
        size="md"
        onPress={() => navigateTo(s)}
      />
      <View style={styles.two}>
        {s.phone ? (
          <Button
            title="Call"
            icon="call"
            variant="outline"
            size="md"
            style={styles.flex}
            onPress={() => open(`tel:${s.phone.replace(/\s/g, '')}`)}
          />
        ) : null}
        {chat ? (
          <Button
            title="Message"
            icon="chatbubble-ellipses"
            variant="outline"
            size="md"
            style={styles.flex}
            onPress={() => navigate('Chat', { id: chat })}
          />
        ) : null}
      </View>
    </Card>
  );
}

function CheckParcel({
  j,
  checked,
  setChecked,
}: {
  j: DeliveryJob;
  checked: boolean;
  setChecked: (v: boolean) => void;
}) {
  return (
    <Block title="Check the parcel">
      <Items j={j} />
      <Row label="For vehicle" value={j.forVehicle} />
      <JobNotes j={j} />
      <Switch
        value={checked}
        onChange={setChecked}
        label="The names and part numbers match"
      />
    </Block>
  );
}

function HandOver({ j }: { j: DeliveryJob }) {
  const t = useT();
  const [otp, setOtp] = useState('');
  const [error, setError] = useState('');
  const check = async (code: string) => {
    setOtp(code);
    setError('');
    if (code.length < 4) return;
    const problem = await checkDeliveryOtp(j.id, code);
    if (!problem) return;
    setError(problem);
    setOtp('');
  };
  return (
    <Block title="Hand over the parcel">
      {j.otpChecked ? (
        <InfoBanner
          tone="success"
          icon="checkmark-circle"
          text="The delivery OTP is right."
        />
      ) : (
        <>
          <AppText color={colors.textSecondary}>
            Ask the customer for the 4-digit OTP in their app.
          </AppText>
          <OtpInput
            value={otp}
            onChange={check}
            length={4}
            error={!!error}
            autoFocus={false}
          />
          {error ? <AppText color={colors.danger}>{error}</AppText> : null}
        </>
      )}
      {j.codAmount > 0 ? (
        <Switch
          value={j.cashCollected}
          onChange={v => setCashCollected(j.id, v)}
          label={t('I collected {amount} cash', {
            amount: formatINR(j.codAmount),
          })}
        />
      ) : null}
      {j.oldBatteryPickup ? (
        <Switch
          value={!!j.oldBatteryPicked}
          onChange={v => setOldBatteryPicked(j.id, v)}
          label="I have the old battery"
        />
      ) : null}
    </Block>
  );
}

function Items({ j }: { j: DeliveryJob }) {
  const t = useT();
  return (
    <>
      {j.items.map((i, n) => (
        <View key={n} style={styles.between}>
          <View style={styles.flex}>
            <AppText variant="bodyStrong" translate={false}>
              {i.name}
            </AppText>
            {i.partNumber ? (
              <AppText color={colors.textSecondary}>
                {t('Part number {n}', { n: i.partNumber })}
              </AppText>
            ) : null}
          </View>
          <AppText variant="h3">{`× ${i.qty}`}</AppText>
        </View>
      ))}
    </>
  );
}

function Parcel({ j }: { j: DeliveryJob }) {
  return (
    <Block title="Parcel">
      <Items j={j} />
      <Row label="For vehicle" value={j.forVehicle} />
      {j.codAmount > 0 ? null : (
        <Row label="Payment">
          <AppText variant="bodyStrong">Already paid</AppText>
        </Row>
      )}
      <JobNotes j={j} />
    </Block>
  );
}

function Closed({ j }: { j: DeliveryJob }) {
  const t = useT();
  const last = j.timeline[j.timeline.length - 1];
  return (
    <Screen
      header={
        <Header
          title={t('Delivery {id}', { id: j.id })}
          subtitle={t('Order {id}', { id: j.orderId })}
        />
      }
    >
      {j.status === 'Delivered' ? (
        <InfoBanner
          tone="success"
          icon="checkmark-circle"
          text={t('Delivered on {time}. {amount} is in your payouts.', {
            time: formatDateTime(j.deliveredAt ?? last.at),
            amount: formatINR(j.fee),
          })}
        />
      ) : j.status === 'Returned' ? (
        <InfoBanner
          tone="danger"
          text={t('Not delivered: {reason}. Bring the parcel back to {shop}.', {
            reason: t(j.returnReason ?? ''),
            shop: j.pickup.name,
          })}
        />
      ) : (
        <InfoBanner
          tone="danger"
          text={last?.note ?? 'This delivery was cancelled.'}
        />
      )}
      <Block title={itemNames(j)}>
        <Route j={j} />
        <Row label="Your fee" value={formatINR(j.fee)} />
        {j.codAmount > 0 && j.cashCollected ? (
          <Row label="Cash you collected" value={formatINR(j.codAmount)} />
        ) : null}
        {j.rating ? (
          <Row
            label="Customer's rating"
            value={t('{n} of 5', { n: j.rating })}
          />
        ) : null}
      </Block>
      <Block title="History">
        <History j={j} />
      </Block>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: { gap: spacing.md },
  two: { flexDirection: 'row', gap: spacing.md },
  small: { width: 110 },
  hint: { marginBottom: spacing.sm },
  between: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.md,
  },
});
