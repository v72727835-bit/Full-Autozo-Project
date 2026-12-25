import React from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { NavigationContainerRefWithCurrent } from '@react-navigation/native';
import { AppText, Icon, MicButton } from '../components';
import { logo } from '../assets/images';
import { colors, layout, palette, radius, spacing } from '../theme';
import { useLive } from '../services/live';
import { RootStackParamList, TabParamList } from './types';

const LINKS: { tab: keyof TabParamList; label: string }[] = [
  { tab: 'Home', label: 'Home' },
  { tab: 'Garage', label: 'My vehicles' },
  { tab: 'Orders', label: 'Bookings' },
  { tab: 'Alerts', label: 'Alerts' },
  { tab: 'Account', label: 'Account' },
];

/** The menu of the website in a wide window. It stays on top of every page and replaces the bottom tabs. */
export function TopBar({
  nav,
  current,
}: {
  nav: NavigationContainerRefWithCurrent<RootStackParamList>;
  current?: string;
}) {
  const unread = useLive(
    s => s.state?.notifications.filter(n => !n.read).length ?? 0,
  );
  const go = (screen: keyof TabParamList) =>
    nav.isReady() && nav.navigate('Main', { screen }, { pop: true });
  return (
    <View style={styles.bar} role="banner">
      <View style={styles.inner}>
        <Pressable
          onPress={() => go('Home')}
          accessibilityRole="link"
          accessibilityLabel="Home"
        >
          <Image source={logo} style={styles.logo} resizeMode="contain" />
        </Pressable>
        <View style={styles.links} role="navigation">
          {LINKS.map(l => {
            const on = current === l.tab;
            return (
              <Pressable
                key={l.tab}
                onPress={() => go(l.tab)}
                accessibilityRole="link"
                aria-current={on ? 'page' : undefined}
                style={[styles.link, on && styles.linkOn]}
              >
                <AppText
                  variant="bodyStrong"
                  color={on ? palette.white : colors.onSelectedMuted}
                >
                  {l.label}
                </AppText>
                {l.tab === 'Alerts' && unread ? (
                  <View style={styles.badge}>
                    <AppText variant="caption" color={colors.onGo}>
                      {unread}
                    </AppText>
                  </View>
                ) : null}
              </Pressable>
            );
          })}
        </View>
        <View style={styles.search}>
          <Pressable
            onPress={() => nav.isReady() && nav.navigate('PartSearch')}
            accessibilityRole="search"
            accessibilityLabel="Search part, part number, brand or service"
            style={styles.searchText}
          >
            <Icon name="search" size={18} color={colors.onSelectedMuted} />
            <AppText color={colors.onSelectedMuted}>Search parts</AppText>
          </Pressable>
          <MicButton
            color={palette.white}
            onPress={() =>
              nav.isReady() && nav.navigate('PartSearch', { speak: true })
            }
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { backgroundColor: palette.ink, alignItems: 'center' },
  inner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xxxl,
    width: '100%',
    maxWidth: layout.wide,
    height: 68,
    paddingHorizontal: layout.screenPadding,
  },
  logo: { width: 112, height: 46 },
  links: { flex: 1, flexDirection: 'row', gap: spacing.xs },
  link: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    height: 44,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
  },
  linkOn: { backgroundColor: palette.inkLift },
  badge: {
    minWidth: 20,
    height: 20,
    paddingHorizontal: 5,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.go,
  },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 48,
    width: 220,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: '#45425C',
  },
  searchText: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    height: '100%',
    paddingLeft: spacing.lg,
  },
});
