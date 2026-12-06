import { Ionicons } from '@react-native-vector-icons/ionicons/static';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, KeyboardAvoidingView, Linking, Platform, Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { getErrorMessage } from '../api/client';
import { fetchWallet, startDeposit, syncDeposits, Wallet, WalletTxn } from '../api/wallet';
import { WEB_URL } from '../config';
import { tokenStore } from '../storage/tokens';
import { colors, gutter, ms, radius, space, themed } from '../theme';
import { AppHeader } from '../ui/AppHeader';
import { Button } from '../ui/Button';
import { Banner, FullScreenLoader } from '../ui/Feedback';
import { Screen } from '../ui/Screen';
import { Txt } from '../ui/Text';
import { TextField } from '../ui/TextField';
import { useToast } from '../ui/Toast';

const QUICK = [100, 200, 500, 1000];
const money = (n: number) => `₹${(Math.round(n * 100) / 100).toLocaleString('en-IN')}`;
const LABEL: Record<WalletTxn['kind'], string> = {
  deposit: 'Money added',
  payment: 'Paid from wallet',
  refund: 'Refund',
  adjustment: 'Adjustment by autozo',
};
const when = (iso: string) => new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

/**
 * The autozo wallet, like Paytm or Amazon Pay: Deposit adds money, the balance
 * stays, and orders and service bookings can be paid from it at checkout.
 * Paying for the deposit happens on the website's secure /pay page; coming back
 * to the app refreshes the balance by itself.
 */
export function WalletScreen() {
  const toast = useToast();
  const [w, setW] = useState<Wallet | null>(null);
  const [error, setError] = useState('');
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const awaiting = useRef(false);

  const load = useCallback(async () => {
    try {
      setW(await fetchWallet());
      setError('');
    } catch (e) {
      setError(getErrorMessage(e));
    }
  }, []);

  useEffect(() => {
    void syncDeposits().catch(() => 0).then(load);
  }, [load]);

  // Back from the payment page: credit the deposit (if it went through) and show the new balance.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => {
      if (st !== 'active' || !awaiting.current) return;
      awaiting.current = false;
      void syncDeposits()
        .catch(() => 0)
        .then((n) => {
          if (n > 0) toast.success('Money added to your wallet');
          return load();
        });
    });
    return () => sub.remove();
  }, [load, toast]);

  const deposit = async () => {
    const amt = Number(amount);
    if (!w || !(amt >= w.minDeposit)) return;
    setBusy(true);
    setError('');
    try {
      const order = await startDeposit(amt);
      const token = await tokenStore.getAccess();
      const hash = `o=${encodeURIComponent(order.razorpayOrderId)}&k=${encodeURIComponent(order.keyId)}&a=${order.amount}&t=${encodeURIComponent(token ?? '')}&x=wallet`;
      awaiting.current = true;
      setAmount('');
      await Linking.openURL(`${WEB_URL}/pay#${hash}`);
    } catch (e) {
      awaiting.current = false;
      setError(getErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  if (!w) {
    return (
      <Screen>
        <AppHeader title="Wallet" />
        {error ? <Banner tone="danger" message={error} style={styles.banner} /> : <FullScreenLoader label="Opening your wallet…" />}
      </Screen>
    );
  }

  return (
    <Screen background="surface">
      <AppHeader title="Wallet" />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await syncDeposits().catch(() => 0); await load(); setRefreshing(false); }} />}
        >
          <View style={styles.hero}>
            <View style={styles.heroIcon}><Ionicons name="wallet-outline" size={ms(26)} color={colors.brand} /></View>
            <View style={styles.flex}>
              <Txt variant="bodySm" tone="muted">autozo wallet balance</Txt>
              <Txt variant="display">{money(w.balance)}</Txt>
            </View>
          </View>

          <Txt variant="h3" style={styles.section}>Deposit</Txt>
          <Txt variant="bodySm" tone="muted" style={styles.sub}>
            Add money and keep it here. Pay for orders and service bookings from the wallet whenever you want.
          </Txt>
          {error ? <Banner tone="danger" message={error} style={styles.banner} /> : null}
          {!w.canDeposit ? (
            <Banner tone="warning" message="Adding money is switched off right now. You can still pay from your balance." style={styles.banner} />
          ) : (
            <>
              <View style={styles.quick}>
                {QUICK.map((q) => (
                  <Pressable key={q} onPress={() => setAmount(String(q))} style={[styles.chip, amount === String(q) && styles.chipOn]} accessibilityRole="button">
                    <Txt variant="label" style={amount === String(q) ? styles.chipOnText : undefined}>+ {money(q)}</Txt>
                  </Pressable>
                ))}
              </View>
              <TextField
                label="Amount to add"
                placeholder="e.g. 500"
                prefix="₹"
                keyboardType="number-pad"
                value={amount}
                onChangeText={(t) => setAmount(t.replace(/[^\d]/g, ''))}
                hint={`₹${w.minDeposit} to ₹${w.maxDeposit.toLocaleString('en-IN')}`}
              />
              <Button
                label={Number(amount) ? `Deposit ${money(Number(amount))}` : 'Deposit'}
                icon="add-circle-outline"
                size="lg"
                block
                loading={busy}
                disabled={!(Number(amount) >= w.minDeposit)}
                onPress={deposit}
              />
            </>
          )}

          <Txt variant="h3" style={styles.section}>Passbook</Txt>
          {w.txns.length === 0 ? (
            <Txt variant="bodySm" tone="muted">No entries yet. Money you add and spend shows here.</Txt>
          ) : (
            w.txns.map((t) => (
              <View key={t._id} style={styles.txn}>
                <View style={styles.flex}>
                  <Txt variant="label">{LABEL[t.kind]}</Txt>
                  <Txt variant="caption" tone="muted" numberOfLines={2}>{t.note ?? ''} · {when(t.createdAt)}</Txt>
                </View>
                <View style={styles.txnRight}>
                  <Txt variant="priceSm" tone={t.direction === 'credit' ? 'success' : 'ink'}>{t.direction === 'credit' ? '+' : '−'}{money(t.amount)}</Txt>
                  <Txt variant="caption" tone="muted">Bal {money(t.balanceAfter)}</Txt>
                </View>
              </View>
            ))
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = themed(({ c }) => ({
  flex: { flex: 1 },
  content: { paddingHorizontal: gutter, paddingTop: space.lg, paddingBottom: ms(60) },
  hero: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg, borderRadius: radius.lg, backgroundColor: c.brandSurface },
  heroIcon: { width: ms(52), height: ms(52), borderRadius: radius.lg, backgroundColor: c.surface, alignItems: 'center', justifyContent: 'center' },
  section: { marginTop: space.xl, marginBottom: space.xs },
  sub: { marginBottom: space.md },
  banner: { marginVertical: space.md },
  quick: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginBottom: space.md },
  chip: { paddingHorizontal: space.md, paddingVertical: space.sm, borderRadius: radius.pill, backgroundColor: c.surfaceSunken },
  chipOn: { backgroundColor: c.brand },
  chipOnText: { color: c.onBrand },
  txn: { flexDirection: 'row', gap: space.md, paddingVertical: space.md, borderBottomWidth: 1, borderBottomColor: c.border },
  txnRight: { alignItems: 'flex-end' },
}));
