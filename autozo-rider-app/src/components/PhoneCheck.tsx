import React, { useEffect, useRef, useState } from 'react';
import { Modal, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import { colors, spacing } from '../theme';
import { ENV } from '../config/env';
import { setPhoneCheck } from '../services/phoneCheck';
import { Button } from './Button';

interface Ask {
  url: string;
  done: (session: string) => void;
  fail: (e: Error) => void;
}
const COULD_NOT = 'Could not send OTP. Please try again.';

/**
 * Our page on which Firebase checks that a person is asking and sends the SMS.
 * It sits once at the top of the app and opens when auth.service asks for it.
 */
export function PhoneCheck() {
  const [ask, setAsk] = useState<Ask | null>(null);
  const now = useRef<Ask | null>(null);

  useEffect(() => {
    setPhoneCheck(
      (url, phone) =>
        new Promise((done, fail) => {
          now.current?.fail(new Error(COULD_NOT));
          now.current = { url: `${url}#phone=${phone}`, done, fail };
          setAsk(now.current);
        }),
    );
  }, []);

  const end = (session?: string, error = COULD_NOT) => {
    const a = now.current;
    now.current = null;
    setAsk(null);
    if (session) a?.done(session);
    else a?.fail(new Error(error));
  };

  const heard = (data: string) => {
    let m: { from?: string; session?: string; error?: string };
    try {
      m = JSON.parse(data);
    } catch {
      return;
    }
    if (m?.from === 'anshpath-otp') end(m.session, m.error);
  };

  return (
    <Modal visible={!!ask} animationType="fade" onRequestClose={() => end()}>
      <SafeAreaView style={styles.page}>
        {ask ? (
          <WebView
            style={styles.web}
            source={{ uri: ask.url }}
            // Other pages must not be able to answer in the name of ours.
            onMessage={e =>
              e.nativeEvent.url.startsWith(`${ENV.ORIGIN}/`) &&
              heard(e.nativeEvent.data)
            }
            onError={() =>
              end(
                undefined,
                'No internet. Check your connection and try again.',
              )
            }
            onHttpError={e =>
              e.nativeEvent.url.startsWith(`${ENV.API_BASE_URL}/otp/`) && end()
            }
          />
        ) : null}
        <View style={styles.foot}>
          <Button title="Cancel" variant="ghost" onPress={() => end()} />
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.bg },
  web: { flex: 1 },
  foot: { padding: spacing.lg },
});
