import React, { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import {
  AppText,
  Button,
  Chip,
  EmptyState,
  Header,
  IconButton,
  Screen,
} from '../components';
import { colors, radius, spacing, typography } from '../theme';
import type { ScreenProps } from '../navigation/types';
import { useData } from '../services/session';
import { markConversationRead, sendMessage } from '../services/rider';
import { useT } from '../i18n';
import { formatDateTime } from '../utils/format';
import { WITH } from './MessagesScreen';

const QUICK = {
  customer: [
    'I am on the way',
    'I am at your gate',
    'Please keep the delivery OTP ready',
  ],
  shop: [
    'Reaching in 5 minutes',
    'I am at the counter',
    'Is the parcel ready?',
  ],
  support: [
    'Please call me',
    'Need help with a payout',
    'Problem with a delivery',
  ],
};

export function ChatScreen({ route, navigation }: ScreenProps<'Chat'>) {
  const t = useT();
  const c = useData().conversations.find(x => x.id === route.params.id);
  const [text, setText] = useState('');
  const list = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const id = c?.id;
  const unread = !!c?.unread;
  useEffect(() => {
    if (id && unread) markConversationRead(id);
  }, [id, unread]);

  if (!c)
    return (
      <Screen header={<Header title="Chat" />}>
        <EmptyState icon="chatbubbles" title="This chat was not found" />
      </Screen>
    );

  const who = c.with === 'customer' || c.with === 'support' ? c.with : 'shop';
  const send = async (value: string) => {
    const v = value.trim();
    if (!v) return;
    setText('');
    // Give the words back when they did not go out.
    if (!(await sendMessage(c.id, v)).ok) setText(v);
  };

  return (
    <Screen
      scroll={false}
      header={
        <Header
          title={c.with === 'support' ? WITH.support.label : c.title}
          subtitle={
            c.jobId ? `${t(WITH[c.with].label)}, ${c.jobId}` : 'We answer here'
          }
          right={
            c.jobId ? (
              <Button
                title="Job"
                size="sm"
                variant="light"
                fullWidth={false}
                onPress={() => navigation.navigate('Job', { id: c.jobId! })}
              />
            ) : undefined
          }
        />
      }
      footer={
        <View style={styles.foot}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.quick}
          >
            {QUICK[who].map(q => (
              <Chip key={q} label={q} size="sm" onPress={() => send(t(q))} />
            ))}
          </ScrollView>
          <View style={styles.write}>
            <TextInput
              value={text}
              onChangeText={setText}
              placeholder={t('Type a message')}
              placeholderTextColor={colors.textMuted}
              selectionColor={colors.primary}
              style={styles.input}
              multiline
              maxLength={2000}
              accessibilityLabel={t('Type a message')}
            />
            <IconButton
              icon="send"
              label="Send"
              variant="light"
              onPress={() => send(text)}
            />
          </View>
        </View>
      }
    >
      <ScrollView
        ref={list}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        onContentSizeChange={() =>
          list.current?.scrollToEnd({ animated: false })
        }
        onLayout={() => list.current?.scrollToEnd({ animated: false })}
      >
        {c.messages.length ? null : (
          <EmptyState
            icon="chatbubbles"
            title="No messages yet"
            body={
              who === 'customer'
                ? 'The customer gets your message in the app.'
                : who === 'shop'
                ? 'The shop gets your message at once.'
                : 'Tell us what you need. Our team answers here.'
            }
          />
        )}
        {c.messages.map((m, i) =>
          m.from === 'system' ? (
            <AppText
              key={i}
              variant="small"
              color={colors.textMuted}
              align="center"
            >
              {m.text}
            </AppText>
          ) : (
            <View
              key={i}
              style={[styles.bubble, m.from === 'me' ? styles.me : styles.them]}
            >
              <AppText
                translate={false}
                color={m.from === 'me' ? colors.onPrimary : colors.text}
              >
                {m.text}
              </AppText>
              <AppText
                variant="caption"
                color={
                  m.from === 'me' ? colors.onSelectedMuted : colors.textMuted
                }
                style={styles.time}
              >
                {formatDateTime(m.at)}
              </AppText>
            </View>
          ),
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { padding: spacing.lg, gap: spacing.sm },
  bubble: {
    maxWidth: '82%',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.lg,
  },
  me: {
    alignSelf: 'flex-end',
    backgroundColor: colors.primary,
    borderBottomRightRadius: 2,
  },
  them: {
    alignSelf: 'flex-start',
    backgroundColor: colors.surface,
    borderBottomLeftRadius: 2,
  },
  time: { alignSelf: 'flex-end', marginTop: 2 },
  foot: { gap: spacing.md },
  quick: { gap: spacing.sm },
  write: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm },
  input: {
    ...typography.body,
    flex: 1,
    maxHeight: 120,
    color: colors.text,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.lg,
    paddingVertical: 12,
  },
});
