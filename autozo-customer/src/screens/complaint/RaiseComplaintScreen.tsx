import React, { useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { launchImageLibrary } from 'react-native-image-picker';
import {
  AppText,
  Button,
  Card,
  Chip,
  EmptyState,
  Header,
  Icon,
  InfoBanner,
  Input,
  Screen,
  SkeletonBlock,
} from '../../components';
import { colors, radius, spacing } from '../../theme';
import { ScreenProps } from '../../navigation/types';
import {
  COMPLAINT_REASONS,
  createComplaint,
  listOrders,
} from '../../services/marketplace.service';
import { categoryById } from '../../mocks/catalog';
import { useAsync } from '../../utils/useAsync';
import { formatINR } from '../../utils/format';
import { useT } from '../../i18n';

/** Raise a complaint on a booking: reason, details and an optional photo. */
export function RaiseComplaintScreen({
  route,
  navigation,
}: ScreenProps<'RaiseComplaint'>) {
  const t = useT();
  const [orderId, setOrderId] = useState<string | undefined>(
    route.params?.orderId,
  );
  const { data: orders, loading } = useAsync(listOrders, []);
  const [reason, setReason] = useState<string | null>(null);
  const [details, setDetails] = useState('');
  const [photo, setPhoto] = useState<string | undefined>();
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const order = orders?.find(o => o.id === orderId);
  const pickable = (orders ?? []).filter(o => o.status !== 'PaymentPending');

  const addPhoto = async () => {
    try {
      const res = await launchImageLibrary({
        mediaType: 'photo',
        selectionLimit: 1,
        quality: 0.7,
      });
      const uri = res.assets?.[0]?.uri;
      if (uri) setPhoto(uri);
    } catch {
      setError(
        t('Could not open photos. You can send the complaint without one.'),
      );
    }
  };

  const submit = async () => {
    if (!orderId) return setError(t('Choose the booking this is about'));
    if (!reason) return setError(t('Choose what went wrong'));
    if (details.trim().length < 10)
      return setError(t('Tell us a little more (at least 10 letters)'));
    setSending(true);
    setError(null);
    try {
      const c = await createComplaint({
        orderId,
        reason,
        details: details.trim(),
        photoUri: photo,
      });
      navigation.replace('ComplaintDetail', { complaintId: c.id });
    } catch (e: any) {
      setError(e?.message ?? t('Could not send complaint'));
    } finally {
      setSending(false);
    }
  };

  return (
    <Screen
      header={<Header title="Report a problem" />}
      footer={
        <Button
          title="Send complaint"
          icon="send"
          onPress={submit}
          loading={sending}
          disabled={!orderId || !reason}
        />
      }
    >
      <AppText variant="h3" style={styles.sectionFirst}>
        Which booking?
      </AppText>
      {loading ? (
        <SkeletonBlock height={64} />
      ) : order && route.params?.orderId ? (
        <Card tone="alt" style={styles.order}>
          <Icon
            name={categoryById(order.categoryId).icon}
            size={22}
            color={colors.violet}
          />
          <View style={styles.flex}>
            <AppText variant="bodyStrong">
              {categoryById(order.categoryId).name}
            </AppText>
            <AppText
              variant="small"
              color={colors.textSecondary}
              translate={false}
            >
              {order.id} · {order.business.name} · {formatINR(order.total)}
            </AppText>
          </View>
        </Card>
      ) : pickable.length ? (
        pickable.map(o => {
          const on = o.id === orderId;
          return (
            <Pressable
              key={o.id}
              onPress={() => setOrderId(o.id)}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              style={[styles.pick, on && styles.pickOn]}
            >
              <View style={styles.flex}>
                <AppText variant="bodyStrong">
                  {categoryById(o.categoryId).name}
                </AppText>
                <AppText
                  variant="small"
                  color={colors.textSecondary}
                  translate={false}
                >
                  {o.id} · {o.business.name} · {formatINR(o.total)}
                </AppText>
              </View>
              <View style={[styles.radio, on && styles.radioOn]}>
                {on ? <View style={styles.dot} /> : null}
              </View>
            </Pressable>
          );
        })
      ) : (
        <EmptyState
          icon="receipt-outline"
          title="No bookings yet"
          body="You can report a problem once you have a booking."
        />
      )}

      <AppText variant="h3" style={styles.section}>
        What went wrong?
      </AppText>
      <View style={styles.chips}>
        {COMPLAINT_REASONS.map(r => (
          <Chip
            key={r}
            label={r}
            selected={reason === r}
            onPress={() => {
              setReason(r);
              setError(null);
            }}
          />
        ))}
      </View>

      <View style={styles.section}>
        <Input
          label="Details"
          value={details}
          onChangeText={v => {
            setDetails(v);
            setError(null);
          }}
          placeholder="What happened? Add anything that helps us fix it."
          multiline
          textAlignVertical="top"
          style={styles.textarea}
          maxLength={600}
        />
      </View>

      <AppText variant="h3" style={styles.sectionTight}>
        Photo (optional)
      </AppText>
      {photo ? (
        <View style={styles.photoWrap}>
          <Image
            source={{ uri: photo }}
            style={styles.photo}
            accessibilityLabel="Selected photo"
          />
          <Pressable
            onPress={() => setPhoto(undefined)}
            style={styles.removePhoto}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Remove photo"
          >
            <Icon name="close" size={18} color={colors.text} />
          </Pressable>
        </View>
      ) : (
        <Pressable
          onPress={addPhoto}
          style={styles.addPhoto}
          accessibilityRole="button"
          accessibilityLabel="Add photo"
        >
          <Icon name="camera-outline" size={26} color={colors.violet} />
          <AppText variant="smallStrong" color={colors.textSecondary}>
            Add a photo of the part or work
          </AppText>
        </Pressable>
      )}

      {error ? (
        <AppText
          variant="small"
          color={colors.danger}
          style={styles.err}
          translate={false}
        >
          {error}
        </AppText>
      ) : null}
      <View style={styles.section}>
        <InfoBanner text="Autozo support checks every complaint with the partner and replies within 24 hours. Your payment to the partner is held until it is sorted." />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  sectionFirst: { marginTop: spacing.sm, marginBottom: spacing.md },
  section: { marginTop: spacing.xl, marginBottom: spacing.md },
  sectionTight: { marginBottom: spacing.md },
  order: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  flex: { flex: 1 },
  pick: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    marginBottom: spacing.sm,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  pickOn: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOn: { borderColor: colors.primary },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.primary,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  textarea: { minHeight: 110 },
  addPhoto: {
    height: 110,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  photoWrap: { alignSelf: 'flex-start' },
  photo: {
    width: 140,
    height: 140,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
  },
  removePhoto: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.overlay,
    alignItems: 'center',
    justifyContent: 'center',
  },
  err: { marginTop: spacing.md },
});
