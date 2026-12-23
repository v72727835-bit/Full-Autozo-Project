/** The APK sits next to the website on the server. iPhones cannot use it. */
export const androidAppUrl: string | null = /iPhone|iPad|iPod/.test(
  navigator.userAgent,
)
  ? null
  : '/anshpath-customer.apk';
