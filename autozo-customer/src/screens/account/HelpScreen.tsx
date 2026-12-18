import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppText, Card, Header, Icon, Screen } from '../../components';
import { colors, spacing } from '../../theme';

const FAQ = [
  {
    q: 'How do quotes work?',
    a: 'Your request goes to verified partners within 5–50 km. Each sends a price. You compare price, distance, rating and warranty, then book one.',
  },
  {
    q: 'What is the completion OTP?',
    a: 'A 4-digit code shown on your booking. Give it to the rider or mechanic only after you receive the part or the work is done. It confirms the job.',
  },
  {
    q: 'Can I cancel a booking?',
    a: 'Yes, until the part is out for delivery or the work is finished. Paid amounts are refunded to the same account.',
  },
  {
    q: 'Is my payment safe?',
    a: 'Yes. The partner is paid after the job is completed and confirmed with your OTP.',
  },
  {
    q: 'What if the part does not fit?',
    a: 'Open the booking and chat with the partner. Parts found by number plate or VIN are matched to your exact vehicle.',
  },
];

export function HelpScreen() {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <Screen header={<Header title="Help & support" />}>
      {FAQ.map((f, i) => (
        <Card key={f.q} style={styles.card}>
          <Pressable
            onPress={() => setOpen(open === i ? null : i)}
            style={styles.q}
            accessibilityRole="button"
            accessibilityState={{ expanded: open === i }}
          >
            <AppText variant="bodyStrong" style={styles.flex}>
              {f.q}
            </AppText>
            <Icon
              name={open === i ? 'chevron-up' : 'chevron-down'}
              size={18}
              color={colors.textSecondary}
            />
          </Pressable>
          {open === i ? (
            <AppText
              variant="body"
              color={colors.textSecondary}
              style={styles.a}
            >
              {f.a}
            </AppText>
          ) : null}
        </Card>
      ))}
      <View style={styles.contact}>
        <AppText variant="small" color={colors.textMuted} align="center">
          Still need help? Open your booking and use chat, or write to support
          from the booking screen.
        </AppText>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: spacing.sm },
  q: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 32,
  },
  flex: { flex: 1 },
  a: { marginTop: spacing.sm },
  contact: { marginTop: spacing.xl },
});
