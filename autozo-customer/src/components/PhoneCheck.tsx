import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  Linking,
  Modal,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import { colors, radius, spacing } from '../theme';
import { ENV } from '../config/env';
import { useT } from '../i18n';
import { formatPhone } from '../utils/format';
import { isOurs, setPhoneCheck } from '../services/phoneCheck';
import { AppText } from './AppText';
import { Button } from './Button';

interface Ask {
  url: string;
  phone: string;
  done: (session: string) => void;
  fail: (e: Error) => void;
}
const COULD_NOT = 'Could not send OTP. Please try again.';
const STOPPED = 'The OTP was not sent.';
const TOO_SLOW = 'This is taking too long. Check your internet and try again.';
const NO_NET = 'No internet. Check your connection and try again.';
const QUIET_MS = 45_000;
/** Long enough to answer a picture question. */
const QUESTION_MS = 180_000;

/**
 * Google keeps its picture question in a frame that sits far off the page until it is needed.
 * This tells the app when the question comes into view and when it is gone again.
 */
const WATCH = `(function () {
  var open = false;
  setInterval(function () {
    var now = Array.prototype.some.call(document.querySelectorAll('iframe'), function (f) {
      var r = f.getBoundingClientRect();
      return r.width > 200 && r.height > 200 && r.bottom > 0 && r.top < innerHeight &&
        getComputedStyle(f).visibility !== 'hidden';
    });
    if (now === open) return;
    open = now;
    window.ReactNativeWebView.postMessage(JSON.stringify({ from: 'anshpath-question', open: open }));
  }, 250);
})(); true;`;

/**
 * Firebase checks on a page of ours that a person is asking, then sends the SMS. The page stays out
 * of sight behind a small box and is shown only when Google asks a picture question.
 * It sits once at the top of the app and opens when sendOtp asks for it.
 */
export function PhoneCheck() {
  const t = useT();
  const [ask, setAsk] = useState<Ask | null>(null);
  const [question, setQuestion] = useState(false);
  const now = useRef<Ask | null>(null);

  useEffect(() => {
    setPhoneCheck(
      (url, phone) =>
        new Promise((done, fail) => {
          now.current?.fail(new Error(COULD_NOT));
          now.current = { url: `${url}#phone=${phone}`, phone, done, fail };
          Keyboard.dismiss();
          setQuestion(false);
          setAsk(now.current);
        }),
    );
  }, []);

  const end = useCallback((session?: string, error = COULD_NOT) => {
    const a = now.current;
    now.current = null;
    setAsk(null);
    if (session) a?.done(session);
    else a?.fail(new Error(error));
  }, []);

  // Never leave anyone waiting on a page that does not answer.
  useEffect(() => {
    if (!ask) return undefined;
    const timer = setTimeout(
      () => end(undefined, TOO_SLOW),
      question ? QUESTION_MS : QUIET_MS,
    );
    return () => clearTimeout(timer);
  }, [ask, question, end]);

  const heard = (data: string) => {
    let m: { from?: string; session?: string; error?: string; open?: boolean };
    try {
      m = JSON.parse(data);
    } catch {
      return;
    }
    if (m?.from === 'anshpath-question') setQuestion(!!m.open);
    if (m?.from === 'anshpath-otp') end(m.session, m.error);
  };

  const stop = () => end(undefined, STOPPED);
  const page = ask ? (
    <WebView
      key={ask.url}
      style={styles.web}
      source={{ uri: ask.url }}
      injectedJavaScript={WATCH}
      // Other pages must not be able to answer in the name of ours.
      onMessage={e => isOurs(e.nativeEvent.url) && heard(e.nativeEvent.data)}
      onError={() => end(undefined, NO_NET)}
      onHttpError={e =>
        e.nativeEvent.url.startsWith(`${ENV.API_BASE_URL}/otp/`) && end()
      }
      onRenderProcessGone={() => end()}
    />
  ) : null;

  return (
    <Modal
      visible={!!ask}
      transparent
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={stop}
    >
      <SafeAreaView style={[styles.root, question && styles.solid]}>
        {question ? (
          <View style={styles.head}>
            <AppText variant="h3">Answer this to get your OTP</AppText>
          </View>
        ) : null}
        <View
          style={question ? styles.shown : styles.hidden}
          pointerEvents={question ? 'auto' : 'none'}
          importantForAccessibility={question ? 'auto' : 'no-hide-descendants'}
        >
          {page}
        </View>
        {question ? (
          <View style={styles.foot}>
            <Button title="Cancel" variant="outline" onPress={stop} />
          </View>
        ) : (
          <View style={styles.box} accessibilityViewIsModal>
            <ActivityIndicator size="large" color={colors.go} />
            <AppText variant="h2" align="center">
              Sending the OTP
            </AppText>
            <AppText align="center" color={colors.textSecondary}>
              {t('An SMS is on its way to {phone}. This takes a few seconds.', {
                phone: formatPhone(ask?.phone ?? ''),
              })}
            </AppText>
            <Button title="Cancel" variant="outline" onPress={stop} />
            {/* Google asks for these words where its badge is not shown. */}
            <AppText variant="small" align="center" color={colors.textMuted}>
              Protected by reCAPTCHA. Google's rules apply:
            </AppText>
            <View style={styles.links}>
              <AppText
                variant="smallStrong"
                accessibilityRole="link"
                style={styles.link}
                onPress={() =>
                  Linking.openURL('https://policies.google.com/privacy')
                }
              >
                Privacy Policy
              </AppText>
              <AppText
                variant="smallStrong"
                accessibilityRole="link"
                style={styles.link}
                onPress={() =>
                  Linking.openURL('https://policies.google.com/terms')
                }
              >
                Terms of Service
              </AppText>
            </View>
          </View>
        )}
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: 'center',
    backgroundColor: colors.overlay,
  },
  solid: { backgroundColor: colors.surface },
  web: { flex: 1 },
  // Not 0: Android stops drawing the page then, and parts of it stop working.
  hidden: { ...StyleSheet.absoluteFill, opacity: 0.01 },
  shown: { flex: 1 },
  head: { padding: spacing.lg, alignItems: 'center' },
  foot: { padding: spacing.lg },
  box: {
    alignSelf: 'center',
    width: '86%',
    maxWidth: 380,
    gap: spacing.md,
    padding: spacing.xl,
    borderRadius: radius.xl,
    backgroundColor: colors.surface,
  },
  links: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.lg,
  },
  link: { textDecorationLine: 'underline', paddingVertical: spacing.xs },
});
