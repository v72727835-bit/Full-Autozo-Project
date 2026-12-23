import React from 'react';
import { StyleSheet, View } from 'react-native';
import { colors } from '../theme';
import { formatPlate } from '../utils/format';
import { AppText } from './AppText';
import { useT } from '../i18n';

const SIZES = {
  sm: { height: 28, strip: 18, font: 15, line: 20, ind: 7, border: 1.5 },
  md: { height: 36, strip: 24, font: 19, line: 26, ind: 8.5, border: 2 },
  lg: { height: 56, strip: 34, font: 29, line: 38, ind: 11, border: 2.5 },
};

/** Indian high security plate: white, black frame, chakra sticker over a blue IND. */
export function PlateBadge({
  plate,
  size = 'md',
}: {
  plate?: string;
  size?: 'lg' | 'md' | 'sm';
}) {
  const t = useT();
  if (!plate) return null;
  const s = SIZES[size];
  return (
    <View
      style={[styles.plate, { height: s.height, borderWidth: s.border }]}
      accessibilityLabel={`${t('Number plate')} ${formatPlate(plate)}`}
    >
      <PlateStrip width={s.strip} font={s.ind} />
      <AppText
        variant="h3"
        color="#000000"
        translate={false}
        maxFontSizeMultiplier={1}
        numberOfLines={1}
        style={[
          styles.text,
          {
            fontSize: s.font,
            lineHeight: s.line,
            paddingRight: s.strip * 0.45,
          },
        ]}
      >
        {formatPlate(plate)}
      </AppText>
    </View>
  );
}

/** Hologram and IND on the left of the plate. */
function PlateStrip({ width, font }: { width: number; font: number }) {
  return (
    <View style={[styles.strip, { width }]}>
      <View
        style={[
          styles.holo,
          { width: font * 1.1, height: font * 1.1, borderRadius: font },
        ]}
      />
      <AppText
        variant="caption"
        color={colors.info}
        translate={false}
        maxFontSizeMultiplier={1}
        style={{ fontSize: font, lineHeight: font * 1.4 }}
      >
        IND
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  plate: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    flexShrink: 0,
    backgroundColor: '#FFFFFF',
    borderRadius: 5,
    borderColor: '#000000',
  },
  strip: { alignItems: 'center', justifyContent: 'center', gap: 1 },
  holo: { backgroundColor: '#A9C3EC' },
  text: { letterSpacing: 0.8 },
});
