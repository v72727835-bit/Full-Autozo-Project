import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Lang, useStore } from '../store';
import { colors, radius, spacing } from '../theme';
import { AppText } from './AppText';
import { useT } from '../i18n';

const OPTIONS: { value: Lang; label: string; name: string }[] = [
  { value: 'en', label: 'EN', name: 'English' },
  { value: 'hi', label: 'हिं', name: 'हिन्दी' },
];

/** Small EN | हिं switch, on the first screen so people pick a language before login. */
export function LanguageToggle({ onInk }: { onInk?: boolean }) {
  const lang = useStore(s => s.lang);
  const setLang = useStore(s => s.setLang);
  const t = useT();
  return (
    <View
      style={[styles.wrap, onInk && styles.ink]}
      accessibilityRole="radiogroup"
      accessibilityLabel={t('Language')}
    >
      {OPTIONS.map(o => {
        const on = lang === o.value;
        return (
          <Pressable
            key={o.value}
            onPress={() => setLang(o.value)}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            accessibilityLabel={o.name}
            hitSlop={6}
            style={[styles.opt, on && (onInk ? styles.onInk : styles.on)]}
          >
            <AppText
              variant="smallStrong"
              color={on !== !!onInk ? colors.onSelected : colors.text}
              translate={false}
            >
              {o.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    backgroundColor: colors.surfaceRaised,
    borderRadius: radius.md,
    padding: 3,
  },
  ink: { backgroundColor: colors.inkLift },
  opt: {
    minWidth: 48,
    height: 36,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
  on: { backgroundColor: colors.selected },
  onInk: { backgroundColor: colors.surface },
});
