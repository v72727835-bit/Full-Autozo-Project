import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import {
  AppText,
  Button,
  EmptyState,
  Header,
  Icon,
  OnlineSwitch,
  Screen,
  SegmentedTabs,
} from '../components';
import { colors, radius, spacing } from '../theme';
import type { TabParamList } from '../navigation/types';
import { targetOf } from '../navigation/links';
import { useData } from '../services/session';
import { markAlertRead } from '../services/rider';
import type { Conversation } from '../types';
import { useT } from '../i18n';
import { timeAgo } from '../utils/format';
import { usePull } from './HomeScreen';

const ALERT_ICON: Record<string, string> = {
  job: 'bicycle',
  delivery: 'cube',
  payout: 'wallet',
  account: 'person',
  chat: 'chatbubble-ellipses',
};
export const WITH: Record<
  Conversation['with'],
  { icon: string; label: string }
> = {
  customer: { icon: 'person', label: 'Customer' },
  partner: { icon: 'storefront', label: 'Shop' },
  store: { icon: 'storefront', label: 'Shop' },
  support: { icon: 'headset', label: 'änshpath support' },
};

function Line({
  icon,
  title,
  body,
  at,
  unread,
  onPress,
}: {
  icon: string;
  title: string;
  body: string;
  at?: string;
  unread: boolean;
  onPress: () => void;
}) {
  const t = useT();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.line, pressed && styles.pressed]}
    >
      <Icon name={icon} size={24} />
      <View style={styles.flex}>
        <View style={styles.head}>
          <AppText
            variant={unread ? 'bodyStrong' : 'body'}
            numberOfLines={1}
            style={styles.flex}
          >
            {title}
          </AppText>
          {at ? (
            <AppText variant="small" color={colors.textMuted}>
              {timeAgo(t, at)}
            </AppText>
          ) : null}
        </View>
        <AppText variant="small" color={colors.textSecondary} numberOfLines={2}>
          {body}
        </AppText>
      </View>
      {unread ? <View style={styles.dot} /> : null}
    </Pressable>
  );
}

export function MessagesScreen({
  route,
}: BottomTabScreenProps<TabParamList, 'Messages'>) {
  const nav = useNavigation();
  const d = useData();
  const pull = usePull();
  const [tab, setTab] = useState(route.params?.tab ?? 'alerts');
  const news = d.alerts.filter(a => !a.read).length;
  const chats = d.conversations.reduce((n, c) => n + c.unread, 0);

  return (
    <Screen
      inTabs
      step={tab}
      {...pull}
      contentStyle={styles.list}
      header={
        <Header back={false} title="Messages" right={<OnlineSwitch />}>
          <SegmentedTabs
            value={tab}
            onChange={setTab}
            tabs={[
              { key: 'alerts', label: 'Alerts', count: news },
              { key: 'chats', label: 'Chats', count: chats },
            ]}
          />
        </Header>
      }
    >
      {tab === 'alerts' ? (
        <>
          {news ? (
            <View style={styles.read}>
              <Button
                title="Mark all as read"
                variant="ghost"
                size="sm"
                fullWidth={false}
                onPress={() => markAlertRead()}
              />
            </View>
          ) : null}
          {d.alerts.map(a => (
            <Line
              key={a.id}
              icon={ALERT_ICON[a.type] ?? 'notifications'}
              title={a.title}
              body={a.body}
              at={a.at}
              unread={!a.read}
              onPress={() => {
                if (!a.read) markAlertRead(a.id);
                if (a.type === 'chat') return setTab('chats');
                const to = targetOf(a.link);
                if (to?.name === 'Job') nav.navigate('Job', to.params);
                else if (to) nav.navigate('Main', to.params);
              }}
            />
          ))}
          {d.alerts.length ? null : (
            <EmptyState
              icon="notifications"
              title="No alerts yet"
              body="New jobs, payouts and news about your account show here."
            />
          )}
        </>
      ) : (
        d.conversations.map(c => {
          const last = c.messages[c.messages.length - 1];
          return (
            <Line
              key={c.id}
              icon={WITH[c.with].icon}
              title={c.with === 'support' ? WITH.support.label : c.title}
              body={
                last?.text ??
                (c.with === 'support'
                  ? 'Write to us when you need help.'
                  : 'No messages yet')
              }
              at={last?.at}
              unread={c.unread > 0}
              onPress={() => nav.navigate('Chat', { id: c.id })}
            />
          );
        })
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  list: { paddingHorizontal: 0, paddingTop: 0, gap: 0 },
  read: { alignItems: 'flex-end', padding: spacing.sm },
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.lg,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  pressed: { backgroundColor: colors.surfaceAlt },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  dot: {
    width: 10,
    height: 10,
    borderRadius: radius.pill,
    backgroundColor: colors.go,
  },
});
