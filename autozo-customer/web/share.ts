import { tNow } from '../src/i18n';
import { Alert } from './alert';

/** The share sheet where the browser has one, else the text is copied. */
export const Share = {
  async share({ message = '' }: { message?: string }) {
    if (navigator.share) {
      try {
        await navigator.share({ text: message });
      } catch (e) {
        // Closing the sheet is not a problem.
        if ((e as Error).name !== 'AbortError') await copy(message);
      }
    } else await copy(message);
    return { action: 'sharedAction' };
  },
};

async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    Alert.alert(tNow('Copied'), tNow('You can paste it in any chat or mail.'));
  } catch {
    Alert.alert(tNow('Could not copy'), text);
  }
}
