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
  const [stars, setStars] = useState(0);
  const [tags, setTags] = useState<string[]>([]);
  const [comment, setComment] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    setLoading(true);
    try {
      await rateOrder(
        route.params.orderId,
        stars,
        [...tags, comment].filter(Boolean).join(' · '),
      );
      navigation.goBack();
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
            {TAGS.map(t => (
              <Chip
                key={t}
                label={t}
                selected={tags.includes(t)}
                onPress={() =>
                  setTags(x =>
                    x.includes(t) ? x.filter(y => y !== t) : [...x, t],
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
          />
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
