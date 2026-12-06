import Geolocation from '@react-native-community/geolocation';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Linking, PermissionsAndroid, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { providerBookings, sendProviderLocation } from '../api/provider';
import { colors } from '../theme';
import { BookingRow } from '../types';
import { useAuth } from '../context/AuthContext';
import { LatLng, OsmMap, TripKm } from './OsmMap';

/** A job the provider has taken and not finished yet. */
const RUNNING = ['accepted', 'on_the_way', 'in_progress'];

/**
 * The live map of the job in hand: the provider and the customer's door,
 * with a line between them. It is drawn from the server's booking list, so
 * it is back on screen after the back button, another tab or reopening the
 * app, and it keeps sharing the provider's position with the customer.
 */
export function LiveJobMap() {
  const { me: account } = useAuth();
  const [trip, setTrip] = useState<TripKm | null>(null);
  const [job, setJob] = useState<BookingRow | null>(null);
  const [me, setMe] = useState<LatLng | null>(null);
  const [issue, setIssue] = useState('');

  const load = useCallback(async () => {
    try {
      const { items } = await providerBookings({ page: 1, limit: 20 });
      setJob(items.find((b) => RUNNING.includes(b.status)) ?? null);
    } catch {
      /* offline: keep the last job */
    }
  }, []);
  useEffect(() => {
    void load();
    const t = setInterval(load, 15000);
    return () => clearInterval(t);
  }, [load]);

  // Follow the provider's position while a job is running.
  const running = !!job;
  useEffect(() => {
    if (!running) return;
    let watchId: number | null = null;
    let cancelled = false;
    (async () => {
      if (Platform.OS === 'android') {
        const r = await PermissionsAndroid.requestMultiple([PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION, PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION]);
        const ok = PermissionsAndroid.RESULTS.GRANTED;
        if (r[PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION] !== ok && r[PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION] !== ok) {
          if (!cancelled) setIssue('Allow location so the customer can see you coming.');
          return;
        }
      }
      if (cancelled) return;
      const onPos = (p: { coords: { latitude: number; longitude: number } }) => {
        if (cancelled) return;
        setIssue('');
        setMe({ latitude: p.coords.latitude, longitude: p.coords.longitude });
      };
      const onErr = (e: { code: number }) => { if (!cancelled && e.code !== 3) setIssue('Turn on location (GPS) so the customer can see you coming.'); };
      Geolocation.getCurrentPosition(onPos, onErr, { enableHighAccuracy: true, timeout: 15000, maximumAge: 15000 });
      watchId = Geolocation.watchPosition(onPos, onErr, { enableHighAccuracy: true, distanceFilter: 25, interval: 10000, fastestInterval: 5000 });
    })();
    return () => {
      cancelled = true;
      if (watchId !== null) Geolocation.clearWatch(watchId);
    };
  }, [running]);

  // Share it with the customer, at most every 10 s.
  const lastSent = useRef(0);
  useEffect(() => {
    if (!running || !me) return;
    const now = Date.now();
    if (now - lastSent.current < 10000) return;
    lastSent.current = now;
    sendProviderLocation(me.latitude, me.longitude).catch(() => undefined);
  }, [running, me]);

  if (!job) return null;
  const loc = job.address.location;
  // Where the trip started (first position after taking the job); before that, the provider's base.
  const base = account?.providerApplication?.lat && account.providerApplication.lng ? { latitude: account.providerApplication.lat, longitude: account.providerApplication.lng } : null;
  const start: LatLng | null = job.tripStart ? { latitude: job.tripStart.lat, longitude: job.tripStart.lng } : base;
  const openDirections = () => {
    if (!loc) return;
    const from = me ? `&origin=${me.latitude},${me.longitude}` : '';
    void Linking.openURL(`https://www.google.com/maps/dir/?api=1${from}&destination=${loc.lat},${loc.lng}&travelmode=driving`);
  };

  return (
    <View style={st.wrap}>
      {loc ? (
        <OsmMap rider={me} destination={{ latitude: loc.lat, longitude: loc.lng }} start={start} startLabel={job.tripStart ? 'Start' : 'Your base'} height={210} onTrip={setTrip} />
      ) : (
        <Text style={st.none}>The customer did not pin a location for this booking.</Text>
      )}
      <View style={st.caption}>
        <View style={{ flex: 1 }}>
          <Text style={st.title} numberOfLines={1}>{job.snapshot.title} · {job.bookingNumber}</Text>
          <Text style={st.sub} numberOfLines={1}>{job.status.replace(/_/g, ' ')} · {job.address.city}</Text>
        </View>
        {loc ? (
          <Pressable onPress={openDirections} style={st.btn} accessibilityRole="button">
            <Text style={st.btnText}>Directions</Text>
          </Pressable>
        ) : null}
      </View>
      {loc && start ? (
        <View style={st.legs}>
          <Text style={st.leg}><Text style={st.going}>● Going</Text>  {job.tripStart ? 'From where you started' : 'From your base'} → customer{trip?.going != null ? ` · ${trip.going} km` : ''}</Text>
          <Text style={st.leg}><Text style={st.back}>● Return</Text>  Customer → back to {job.tripStart ? 'where you started' : 'your base'}{trip?.back != null ? ` · ${trip.back} km` : ''}</Text>
        </View>
      ) : null}
      {issue ? <Text style={st.issue}>{issue}</Text> : null}
    </View>
  );
}

const st = StyleSheet.create({
  wrap: { margin: 14, marginBottom: 0, borderRadius: 16, overflow: 'hidden', backgroundColor: colors.card, elevation: 2 },
  caption: { flexDirection: 'row', alignItems: 'center', padding: 10, gap: 10 },
  title: { fontWeight: '800', color: colors.text, fontSize: 14 },
  sub: { color: colors.muted, fontSize: 12.5, marginTop: 2, textTransform: 'capitalize' },
  btn: { backgroundColor: colors.primary, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 10 },
  btnText: { color: '#fff', fontWeight: '800' },
  none: { padding: 14, color: colors.muted },
  issue: { backgroundColor: '#B45309', color: '#fff', padding: 10, fontWeight: '700' },
  legs: { paddingHorizontal: 10, paddingBottom: 10, gap: 3 },
  leg: { color: colors.text, fontSize: 12.5 },
  going: { color: colors.primary, fontWeight: '800' },
  back: { color: '#16A34A', fontWeight: '800' },
});
