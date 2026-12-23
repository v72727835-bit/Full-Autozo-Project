import React, { useState } from 'react';
import { useRider } from '../services/session';
import { setOnline } from '../services/rider';
import { askLocation, askNotifications } from '../services/location';
import { toast } from '../services/toast';
import { useT } from '../i18n';
import { Switch } from './Switch';

/** Asks for location and notifications first, so the phone can report jobs from the first minute. */
export async function goOnline(t: (s: string) => string) {
  if (!(await askLocation()))
    return toast(
      t(
        'Allow location in the phone settings. Without it you cannot get jobs.',
      ),
    );
  await askNotifications();
  await setOnline(true);
}

/** In the header of every tab, so the rider always sees if jobs are coming in. */
export function OnlineSwitch() {
  const r = useRider();
  const t = useT();
  const [busy, setBusy] = useState(false);
  if (r.verification !== 'Verified') return null;
  const change = async (v: boolean) => {
    setBusy(true);
    await (v ? goOnline(t) : setOnline(false));
    setBusy(false);
  };
  return (
    <Switch
      onInk
      value={r.online}
      busy={busy}
      onChange={change}
      label={r.online ? 'Online' : 'Offline'}
    />
  );
}
