/** Phone numbers and mail open in their own app, everything else in a new tab. */
export const Linking = {
  async openURL(url: string) {
    if (/^(tel|mailto):/.test(url)) window.location.href = url;
    else if (/^https?:|^\//.test(url)) window.open(url, '_blank', 'noopener');
    else throw new Error('This link cannot be opened');
  },
  canOpenURL: async () => true,
  getInitialURL: async () => window.location.href,
  addEventListener: () => ({ remove() {} }),
};
