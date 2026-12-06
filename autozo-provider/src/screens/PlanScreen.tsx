import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import { getErrorMessage } from '../api/client';
import { buyPlanFromWallet, fetchWallet, MyPlan, startPlanPayment, syncPlanPayments } from '../api/provider';
import { ManualPay } from '../components/ManualPay';
import { OnlinePay, PayOrder } from '../components/OnlinePay';
import { colors } from '../theme';
import { Btn, Card, ErrorText, H, Pill, money } from '../ui';

const longDate = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });

export const planLocked = (plan: MyPlan | null) => !!plan && plan.required && !plan.active;

/**
 * "My plan": the provider's current plan and the plans the super admin offers. Paying opens the
 * payment window inside the app (Razorpay runs in it); the plan starts as soon as the payment is done.
 */
export default function PlanScreen({ plan, onReload }: { plan: MyPlan | null; onReload: () => Promise<void> }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [paying, setPaying] = useState<PayOrder | null>(null);
  const [balance, setBalance] = useState<number | null>(null);
  const [note, setNote] = useState('');
  const loadBalance = useCallback(async () => {
    try { setBalance((await fetchWallet()).balance); } catch { /* wallet not reachable: hide the wallet button */ }
  }, []);
  useEffect(() => { void loadBalance(); }, [loadBalance, plan]);

  /** Pays the plan from the wallet balance (money added with Deposit, or online earnings). */
  const buyWithWallet = async (planId: string) => {
    setBusy(`w-${planId}`);
    setError(''); setNote('');
    try {
      await buyPlanFromWallet(planId);
      setNote('Plan bought from your wallet.');
      await onReload();
      await loadBalance();
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  const buy = async (planId: string) => {
    setBusy(planId);
    setError('');
    try {
      setPaying(await startPlanPayment(planId));
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
    <ScrollView refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await onReload(); setRefreshing(false); }} />}>
      <H title="My plan" sub="A running plan lets you add services and get new bookings." center />
      <ErrorText message={error} />
      {note ? <Text style={{ marginHorizontal: 16, padding: 10, borderRadius: 10, backgroundColor: colors.successSoft, color: colors.success, fontWeight: '700' }}>{note}</Text> : null}
      <View style={{ padding: 16, paddingTop: 8, gap: 12 }}>
        {!plan ? null : (
          <Card>
            {!plan.required ? (
              <Text style={{ color: colors.text }}>Plans are switched off right now. Everything is free to use.</Text>
            ) : plan.active ? (
              <View style={{ gap: 6 }}>
                <Pill text="Running" tone="success" />
                <Text style={{ color: colors.text }}>Your plan runs until {longDate(plan.until!)} ({plan.daysLeft} day{plan.daysLeft === 1 ? '' : 's'} left). Buying again adds the days after this date.</Text>
              </View>
            ) : (
              <View style={{ gap: 6 }}>
                <Pill text={plan.until ? 'Ended' : 'No plan'} tone="danger" />
                <Text style={{ color: colors.text }}>{plan.until ? `Your plan ended on ${longDate(plan.until)}.` : 'You do not have a plan yet.'} Pick a plan below to add services and get bookings.</Text>
              </View>
            )}
          </Card>
        )}
        {plan?.plans.map((p) => (
          <Card key={p._id}>
            <Text style={{ fontSize: 16, fontWeight: '800', color: colors.text }}>{p.name}</Text>
            <Text style={{ fontSize: 26, fontWeight: '800', color: colors.text, marginTop: 4 }}>{money(p.price)}</Text>
            <Text style={{ color: colors.muted }}>for {p.days} days</Text>
            {p.description ? <Text style={{ color: colors.text, marginTop: 6 }}>{p.description}</Text> : null}
            <View style={{ marginTop: 12 }}>
              <Btn title={busy === p._id ? 'Opening payment…' : plan.active ? 'Renew with this plan' : 'Buy now'} disabled={!!busy || !plan.canPayOnline} onPress={() => buy(p._id)} />
            </View>
            {balance !== null ? (
              <View style={{ marginTop: 8 }}>
                <Btn
                  tone="outline"
                  title={busy === `w-${p._id}` ? 'Paying…' : `Pay from wallet (${money(balance)})`}
                  disabled={!!busy || balance < p.price}
                  onPress={() => buyWithWallet(p._id)}
                />
                {balance < p.price ? <Text style={{ color: colors.muted, fontSize: 12, marginTop: 4 }}>Add {money(Math.ceil(p.price - balance))} more in Wallet → Add money to pay from the wallet.</Text> : null}
              </View>
            ) : null}
            <ManualPay purpose="subscription" planId={p._id} planName={p.name} amount={p.price} onDone={() => void onReload()} />
          </Card>
        ))}
        {plan && plan.plans.length === 0 ? <Text style={{ color: colors.muted, textAlign: 'center' }}>No plans are offered right now. Please contact autozo.</Text> : null}
        {plan && plan.plans.length > 0 && !plan.canPayOnline ? <Text style={{ color: colors.muted, textAlign: 'center' }}>Online payment is switched off right now. Please contact autozo.</Text> : null}
        <Text style={{ color: colors.muted, textAlign: 'center', marginTop: 4 }}>You pay right here in the app. Your plan starts as soon as the payment is done.</Text>
      </View>
    </ScrollView>
    <OnlinePay
      order={paying}
      kind="plan"
      onPaid={() => { setPaying(null); void onReload(); }}
      onClose={() => { setPaying(null); void syncPlanPayments().catch(() => undefined).then(() => onReload()); }}
    />
    </>
  );
}
