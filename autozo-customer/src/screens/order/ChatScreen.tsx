import React, { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, StyleSheet, TextInput, View } from 'react-native';
import { AppText, Header, IconButton, Screen } from '../../components';
import { colors, radius, spacing, typography } from '../../theme';
import { ScreenProps } from '../../navigation/types';
import { getMessages, sendMessage } from '../../services/marketplace.service';
import { ChatMessage } from '../../types/models';

const QUICK = [
  'When will it arrive?',
  'Is it genuine?',
  'Please call me',
  'Share bill photo',
];

/** Two-way communication with the partner for one booking. */
export function ChatScreen({ route }: ScreenProps<'Chat'>) {
  const { orderId, businessName } = route.params;
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [text, setText] = useState('');
  const list = useRef<FlatList<ChatMessage>>(null);

  const load = useCallback(
    async () => setMessages(await getMessages(orderId)),
    [orderId],
  );
  useEffect(() => {
    load();
    const t = setInterval(load, 3000);
    return () => clearInterval(t);
  }, [load]);

  const send = async (value = text) => {
    const v = value.trim();
    if (!v) return;
    setText('');
    setMessages(await sendMessage(orderId, v));
  };

  return (
    <Screen
      scroll={false}
      padded={false}
      edges={['top', 'bottom']}
      header={
        <Header
          title={businessName}
          subtitle="Usually replies in a few minutes"
        />
      }
      footer={
        <View>
          <View style={styles.quick}>
            {QUICK.map(q => (
              <AppText
                key={q}
                variant="smallStrong"
                color={colors.textSecondary}
                style={styles.quickChip}
                onPress={() => send(q)}
                accessibilityRole="button"
              >
                {q}
              </AppText>
            ))}
          </View>
          <View style={styles.inputRow}>
            <TextInput
              value={text}
              onChangeText={setText}
              placeholder="Type a message"
              placeholderTextColor={colors.textMuted}
              selectionColor={colors.primary}
              style={styles.input}
              multiline
              accessibilityLabel="Message"
            />
            <IconButton
              icon="send"
              label="Send"
              variant="light"
              onPress={() => send()}
            />
          </View>
        </View>
      }
    >
      <FlatList
        ref={list}
        data={messages}
        keyExtractor={m => m.id}
        contentContainerStyle={styles.list}
        onContentSizeChange={() =>
          list.current?.scrollToEnd({ animated: true })
        }
        renderItem={({ item }) =>
          item.from === 'system' ? (
            <AppText
              variant="small"
              color={colors.textMuted}
              align="center"
              style={styles.system}
            >
              {item.text}
            </AppText>
          ) : (
            <View
              style={[
                styles.bubble,
                item.from === 'me' ? styles.me : styles.them,
              ]}
            >
              <AppText
                variant="body"
                color={item.from === 'me' ? colors.onPrimary : colors.text}
              >
                {item.text}
              </AppText>
              <AppText
                variant="caption"
                color={
                  item.from === 'me' ? colors.onSelectedMuted : colors.textMuted
                }
                style={styles.time}
              >
                {new Date(item.at).toLocaleTimeString('en-IN', {
                  hour: 'numeric',
                  minute: '2-digit',
                })}
              </AppText>
            </View>
          )
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { padding: spacing.lg, gap: spacing.sm },
  system: { marginVertical: spacing.sm },
  bubble: {
    maxWidth: '80%',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.lg,
  },
  me: {
    alignSelf: 'flex-end',
    backgroundColor: colors.primary,
    borderBottomRightRadius: 4,
  },
  them: {
    alignSelf: 'flex-start',
    backgroundColor: colors.surface,
    borderBottomLeftRadius: 4,
  },
  time: { alignSelf: 'flex-end', marginTop: 2 },
  quick: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  quickChip: {
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  inputRow: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm },
  input: {
    ...typography.body,
    flex: 1,
    color: colors.text,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.lg,
    paddingTop: 13,
    paddingBottom: 13,
    maxHeight: 120,
    minHeight: 48,
  },
});
