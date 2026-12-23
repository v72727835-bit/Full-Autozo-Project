import React, { useState } from 'react';
import { Linking, Platform, StyleSheet, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import {
  AppText,
  Block,
  Button,
  Header,
  LanguageToggle,
  ListRow,
  OnlineSwitch,
  PlateBadge,
  RadiusPicker,
  Row,
  Screen,
  Sheet,
  Status,
} from '../components';
import { colors, spacing } from '../theme';
import { logOut, useData, useRider } from '../services/session';
import { isActive, setRadius } from '../services/rider';
import { useT } from '../i18n';
import { formatDate, formatPhone } from '../utils/format';
import { usePull } from './HomeScreen';

export function ProfileScreen() {
  const nav = useNavigation();
  const t = useT();
  const d = useData();
  const r = useRider();
  const pull = usePull();
  const [leaving, setLeaving] = useState(false);
  const support = d.conversations.find(c => c.with === 'support');
  const toDo = r.documents.filter(
    x => x.status === 'Missing' || x.status === 'Rejected',
  ).length;

  return (
    <Screen
      inTabs
      {...pull}
      header={<Header back={false} title="Profile" right={<OnlineSwitch />} />}
    >
      <Block title={r.name} right={<Status value={r.verification} />}>
        <Row label="Mobile" value={formatPhone(r.phone)} />
        <Row label="Rider number" value={r.id} />
        <Row label="City" value={`${r.city} ${r.pincode}`} />
        <Row label="With us since" value={formatDate(r.joinedAt)} />
      </Block>

      <Block title="Vehicle">
        <View style={styles.vehicle}>
          <View style={styles.flex}>
            <AppText variant="bodyStrong" translate={false}>
              {r.vehicle.model}
            </AppText>
            <AppText color={colors.textSecondary}>{r.vehicle.type}</AppText>
          </View>
          <PlateBadge plate={r.vehicle.plate} />
        </View>
        <Button
          title="Change vehicle"
          variant="outline"
          size="md"
          onPress={() => nav.navigate('Vehicle')}
        />
      </Block>

      <Block title="Work area">
        <AppText color={colors.textSecondary}>
          {t('You get jobs from shops up to this far from {area}.', {
            area: r.baseArea,
          })}
        </AppText>
        <RadiusPicker km={r.serviceRadiusKm} onChange={setRadius} />
      </Block>

      <Block title="Settings and help" right={<LanguageToggle />}>
        <ListRow
          icon="document-text-outline"
          title="Documents"
          subtitle={
            toDo ? t('{n} to add', { n: toDo }) : 'Licence, RC, insurance'
          }
          onPress={() => nav.navigate('Documents')}
        />
        <ListRow
          icon="card-outline"
          title="Bank account"
          subtitle={
            r.bank.accountLast4
              ? `${r.bank.bank} ••${r.bank.accountLast4}`
              : 'Not added yet'
          }
          onPress={() => nav.navigate('Bank')}
        />
        {support ? (
          <ListRow
            icon="headset-outline"
            title="Write to support"
            onPress={() => nav.navigate('Chat', { id: support.id })}
          />
        ) : null}
        {Platform.OS === 'android' ? (
          <ListRow
            icon="battery-charging-outline"
            title="Missing jobs with the screen off?"
            subtitle="Set the battery of this app to unrestricted"
            onPress={() => Linking.openSettings()}
          />
        ) : null}
        <ListRow
          icon="log-out-outline"
          title="Log out"
          danger
          onPress={() => setLeaving(true)}
        />
      </Block>
      <Sheet
        open={leaving}
        title="Log out?"
        body={
          d.jobs.some(isActive)
            ? 'You have a delivery running. The customer will not see you until you log in again.'
            : 'You get no new jobs on this phone until you log in again.'
        }
        choices={[{ key: 'out', label: 'Log out', icon: 'log-out-outline' }]}
        onClose={() => setLeaving(false)}
        onPick={() => {
          setLeaving(false);
          logOut();
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  vehicle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginBottom: spacing.sm,
  },
});
