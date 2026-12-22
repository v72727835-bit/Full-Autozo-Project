import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  AppText,
  Button,
  Chip,
  Header,
  Input,
  RatingStars,
  Screen,
} from '../../components';
import { colors, spacing } from '../../theme';
import { ScreenProps } from '../../navigation/types';
import { useT } from '../../i18n';
import { useLive } from '../../services/live';
import { rateOrder } from '../../services/marketplace.service';

const TAGS = [
  'On time',
  'Fair price',
  'Genuine part',
  'Polite',
  'Clean work',
  'Good communication',
];
const WORDS = ['', 'Very bad', 'Bad', 'Okay', 'Good', 'Excellent'];

export function RateScreen({ route, navigation }: ScreenProps<'Rate'>) {
  const t = useT();
  const [stars, setStars] = useState(0);
  const [tags, setTags] = useState<string[]>([]);
  const [comment, setComment] = useState('');
  const [loading, setLoading] = useState(false);
  const [riderStars, setRiderStars] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const rider = useLive(
    s => s.state?.orders.find(o => o.id === route.params.orderId)?.rider,
  );

  const submit = async () => {
    setLoading(true);
    try {
      await rateOrder(
        route.params.orderId,
        stars,
        [...tags, comment.trim()].filter(Boolean).join(', ').slice(0, 500),
        riderStars || undefined,
      );
      navigation.goBack();
    } catch (e: any) {
      setError(e?.message ?? 'Could not save');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen
      header={<Header title="Rate your experience" />}
      footer={
        <Button
          title="Submit"
          onPress={submit}
          disabled={!stars}
          loading={loading}
        />
      }
    >
      <View style={styles.center}>
        <AppText variant="h2" align="center">
          How was it?
        </AppText>
        <View style={styles.stars}>
          <RatingStars value={stars} onChange={setStars} size={40} />
        </View>
        <AppText variant="bodyStrong" color={colors.textSecondary}>
          {WORDS[stars] || 'Tap a star'}
        </AppText>
      </View>
      {stars ? (
        <>
          <AppText variant="h3" style={styles.section}>
            What went well?
          </AppText>
          <View style={styles.tags}>
            {TAGS.map(tag => (
              <Chip
                key={tag}
                label={tag}
                selected={tags.includes(tag)}
                onPress={() =>
                  setTags(x =>
                    x.includes(tag) ? x.filter(y => y !== tag) : [...x, tag],
                  )
                }
              />
            ))}
          </View>
          <Input
            label="Comment (optional)"
            value={comment}
            onChangeText={setComment}
            multiline
            placeholder="Tell others about it"
            style={styles.textarea}
            textAlignVertical="top"
            maxLength={350}
            error={error}
          />
          {rider ? (
            <>
              <AppText variant="h3" style={styles.section}>
                {t('How was the rider, {name}?', { name: rider.name })}
              </AppText>
              <RatingStars
                value={riderStars}
                onChange={setRiderStars}
                size={32}
              />
            </>
          ) : null}
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: {
    alignItems: 'center',
    paddingVertical: spacing.xxxl,
    gap: spacing.md,
  },
  stars: { marginVertical: spacing.sm },
  section: { marginBottom: spacing.md },
  tags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginBottom: spacing.xl,
  },
  textarea: { minHeight: 90 },
});
