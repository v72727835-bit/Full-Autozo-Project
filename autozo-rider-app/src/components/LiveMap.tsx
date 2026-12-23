import React, { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { ENV } from '../config/env';
import type { Point as MapPoint } from '../types';
import { colors, radius, spacing } from '../theme';
import { AppText } from './AppText';
import { Icon } from './Icon';
import { useT } from '../i18n';

const TILE = 256;
const PIN = 36;

/** Web map pixels of a point at one zoom level. */
export function toPixels({ lat, lng }: MapPoint, zoom: number) {
  const size = TILE * 2 ** zoom;
  const s = Math.sin((lat * Math.PI) / 180);
  return {
    x: ((lng + 180) / 360) * size,
    y: (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * size,
  };
}

/** Closest zoom at which both points fit with room around the pins. */
export function zoomFor(a: MapPoint, b: MapPoint, w: number, h: number) {
  for (let z = 16; z > 4; z--) {
    const p = toPixels(a, z);
    const q = toPixels(b, z);
    if (Math.abs(p.x - q.x) < w - 2 * PIN && Math.abs(p.y - q.y) < h - 3 * PIN)
      return z;
  }
  return 4;
}

/** Street map with the rider's real position and the next stop. */
export function LiveMap({
  rider,
  stop,
  icon,
  height = 200,
}: {
  rider: MapPoint;
  stop: MapPoint;
  /** What the next stop is: the shop or the customer. */
  icon: string;
  height?: number;
}) {
  const [width, setWidth] = useState(0);
  const zoom = zoomFor(rider, stop, width || 320, height);
  const a = toPixels(rider, zoom);
  const b = toPixels(stop, zoom);
  const left = (a.x + b.x) / 2 - width / 2;
  const top = (a.y + b.y) / 2 - height / 2;

  const tiles: { x: number; y: number }[] = [];
  if (width)
    for (
      let x = Math.floor(left / TILE);
      x <= Math.floor((left + width) / TILE);
      x++
    )
      for (
        let y = Math.floor(top / TILE);
        y <= Math.floor((top + height) / TILE);
        y++
      )
        tiles.push({ x, y });

  const pin = (p: { x: number; y: number }) => ({
    left: p.x - left - PIN / 2,
    top: p.y - top - PIN / 2,
  });

  const t = useT();
  return (
    <View
      style={[styles.wrap, { height }]}
      onLayout={e => setWidth(e.nativeEvent.layout.width)}
      accessibilityLabel={t('Map with you and the next stop')}
    >
      {tiles.map(({ x, y }) => (
        <Image
          key={`${zoom}/${x}/${y}`}
          source={{
            uri: ENV.MAP_TILES.replace('{z}', String(zoom))
              .replace('{x}', String(x))
              .replace('{y}', String(y)),
            headers: { 'User-Agent': 'AnshpathRider/1.0' },
          }}
          style={[styles.tile, { left: x * TILE - left, top: y * TILE - top }]}
        />
      ))}
      {width ? (
        <>
          <View style={[styles.pin, styles.stop, pin(b)]}>
            <Icon name={icon} size={18} color={colors.onGo} />
          </View>
          <View style={[styles.pin, styles.rider, pin(a)]}>
            <Icon name="bicycle" size={20} color={colors.onSelected} />
          </View>
        </>
      ) : null}
      <View style={styles.credit}>
        <AppText variant="caption" translate={false}>
          © OpenStreetMap
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    overflow: 'hidden',
    borderRadius: radius.md,
    backgroundColor: colors.surfaceRaised,
  },
  tile: { position: 'absolute', width: TILE, height: TILE },
  pin: {
    position: 'absolute',
    width: PIN,
    height: PIN,
    borderRadius: PIN / 2,
    borderWidth: 3,
    borderColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stop: { backgroundColor: colors.go },
  rider: { backgroundColor: colors.selected },
  credit: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.xs,
  },
});
