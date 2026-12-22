import React, { useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { AppText, Button, Card, Header, Icon, Screen } from '../../components';
import { colors, spacing } from '../../theme';
import { ScreenProps } from '../../navigation/types';
import { useLive } from '../../services/live';
import { useT } from '../../i18n';

const FAQ = [
  {
    q: 'How do quotes work?',
    a: 'Your request goes to checked partners who work in your area. Each sends a price. You compare price, distance, rating and warranty, then book one.',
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
    a: 'You pay on the bank gateway page, so we never see your card or UPI PIN. The partner is paid only after the work is done.',
  },
  {
    q: 'What if the part does not fit?',
    a: 'Open the booking and chat with the partner. If it is not solved, tap Report a problem and our team steps in.',
  },
];

export function HelpScreen({ navigation }: ScreenProps<'Help'>) {
  const t = useT();
  const contact = useLive(s => s.state);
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
        <AppText variant="h3">Talk to our team</AppText>
        <Button
          title="Chat with support"
          icon="chatbubble-ellipses"
          onPress={() =>
            navigation.navigate('Chat', { title: 'Our support team' })
          }
        />
        {contact?.supportPhone ? (
          <Button
            title={t('Call {phone}', { phone: contact.supportPhone })}
            icon="call"
            variant="outline"
            onPress={() => Linking.openURL(`tel:${contact.supportPhone}`)}
          />
        ) : null}
        {contact?.supportEmail ? (
          <Button
            title={t('Email {email}', { email: contact.supportEmail })}
            icon="mail"
            variant="outline"
            onPress={() => Linking.openURL(`mailto:${contact.supportEmail}`)}
          />
        ) : null}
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
  contact: { marginTop: spacing.xl, gap: spacing.md },
});
