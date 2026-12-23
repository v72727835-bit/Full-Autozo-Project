import React, { useState } from 'react';
import { BankFields, Button, Header, InfoBanner, Screen } from '../components';
import type { ScreenProps } from '../navigation/types';
import { useRider } from '../services/session';
import { updateBank } from '../services/rider';
import { bankErrors } from '../utils/validators';

export function BankScreen({ navigation }: ScreenProps<'Bank'>) {
  const { bank } = useRider();
  const [f, setF] = useState({
    holder: bank.holder,
    bank: bank.bank,
    account: '',
    ifsc: bank.ifsc,
    autoUpdate: bank.autoUpdate,
  });
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const errors = bankErrors(f);

  const save = async () => {
    setTried(true);
    if (Object.keys(errors).length) return;
    setBusy(true);
    const r = await updateBank(f);
    setBusy(false);
    if (r.ok) navigation.goBack();
  };

  return (
    <Screen
      header={<Header title="Bank account" />}
      footer={<Button title="Save" onPress={save} loading={busy} />}
    >
      <InfoBanner text="We check a new account before the next payout." />
      <BankFields value={f} onChange={setF} errors={tried ? errors : {}} />
    </Screen>
  );
}
