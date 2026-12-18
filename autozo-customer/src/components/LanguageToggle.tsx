import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useAppStore } from '../store/useAppStore';
import { colors, radius, spacing } from '../theme';
import { AppText } from './AppText';

const OPTIONS = [
  { value: 'English', label: 'EN' },
  { value: 'हिन्दी', label: 'हिं' },
] as const;

/** Small EN | हिं switch, used on the first screen so people pick a language before login. */
export function LanguageToggle() {
  const language = useAppStore(s => s.settings.language);
  const update = useAppStore(s => s.updateSettings);
  return (
    <View
      style={styles.wrap}
      accessibilityRole="radiogroup"
      accessibilityLabel="Language"
    >
      {OPTIONS.map(o => {
        const on = language === o.value;
        return (
          <Pressable
            key={o.value}
            onPress={() => update({ language: o.value })}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            accessibilityLabel={o.value}
            hitSlop={6}
            style={[styles.opt, on && styles.on]}
          >
            <AppText
              variant="smallStrong"
              color={on ? colors.textOnLight : colors.textSecondary}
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
    backgroundColor: colors.surface,
    borderRadius: radius.pill,
    padding: 3,
    marginLeft: 'auto',
  },
  opt: {
    minWidth: 44,
    height: 32,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
  on: { backgroundColor: colors.light },
});
