import { useEffect, useState } from 'react';

const APK = '/anshpath-rider.apk';

/** Link to the rider app. The deploy puts the APK next to this site; without it nothing shows. */
export function AndroidApp() {
  const [there, setThere] = useState(false);
  useEffect(() => {
    if (!/Android/i.test(navigator.userAgent)) return;
    fetch(APK, { method: 'HEAD' })
      .then((r) => setThere(r.ok && !!r.headers.get('content-type')?.includes('android.package-archive')))
      .catch(() => {});
  }, []);
  if (!there) return null;
  return <a className="btn ghost block" href={APK} download>Get the Android app</a>;
}
