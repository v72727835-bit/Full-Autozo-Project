import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { canListen } from '../services/speech';
import { colors, radius } from '../theme';
import { useT } from '../i18n';
import { Icon } from './Icon';

/** Starts and stops voice search. Shows nothing where the phone or browser cannot listen. */
export function MicButton({
  onPress,
  listening = false,
  color = colors.text,
}: {
  onPress: () => void;
  listening?: boolean;
  color?: string;
}) {
  const t = useT();
  if (!canListen) return null;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={t(listening ? 'Stop listening' : 'Search by voice')}
      style={({ pressed }) => [
        styles.btn,
        listening && styles.on,
        pressed && styles.pressed,
      ]}
    >
      <Icon
        name={listening ? 'stop' : 'mic'}
        size={listening ? 18 : 22}
        color={listening ? colors.onSelected : color}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    width: 48,
    height: 48,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  on: { backgroundColor: colors.selected },
  pressed: { opacity: 0.7 },
});
