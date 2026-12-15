import React from 'react';
import { StyleSheet, Switch, View } from 'react-native';
import { AppText, Card, Chip, Divider, Header, Screen } from '../../components';
import { colors, spacing } from '../../theme';
import { useAppStore } from '../../store/useAppStore';

function Row({
  title,
  body,
  value,
  onChange,
}: {
  title: string;
  body: string;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <View style={styles.row}>
      <View style={styles.flex}>
        <AppText variant="bodyStrong">{title}</AppText>
        <AppText variant="small" color={colors.textSecondary}>
          {body}
        </AppText>
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ true: colors.primary, false: colors.border }}
        thumbColor={colors.light}
        accessibilityLabel={title}
      />
    </View>
  );
}

export function SettingsScreen() {
  const settings = useAppStore(s => s.settings);
  const update = useAppStore(s => s.updateSettings);
  return (
    <Screen header={<Header title="Settings" />}>
      <AppText variant="h3" style={styles.section}>
        Booking updates
      </AppText>
      <Card>
        <Row
          title="App notifications"
          body="Quotes, payment, work and delivery status"
          value={settings.pushAlerts}
          onChange={v => update({ pushAlerts: v })}
        />
        <Divider />
        <Row
          title="SMS"
          body="Important updates and OTPs"
          value={settings.smsAlerts}
          onChange={v => update({ smsAlerts: v })}
        />
        <Divider />
        <Row
          title="WhatsApp"
          body="Booking updates on WhatsApp"
          value={settings.whatsappAlerts}
          onChange={v => update({ whatsappAlerts: v })}
        />
      </Card>
      <AppText variant="h3" style={styles.section}>
        Language
      </AppText>
      <View style={styles.chips}>
        {(['English', 'हिन्दी'] as const).map(l => (
          <Chip
            key={l}
            label={l}
            selected={settings.language === l}
            onPress={() => update({ language: l })}
          />
        ))}
      </View>
      <AppText variant="small" color={colors.textMuted} style={styles.note}>
        Hindi screens are planned; the choice is saved now.
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: spacing.xl, marginBottom: spacing.md },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  flex: { flex: 1 },
  chips: { flexDirection: 'row', gap: spacing.sm },
  note: { marginTop: spacing.sm },
});
