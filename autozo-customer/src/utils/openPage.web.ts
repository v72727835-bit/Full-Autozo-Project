/**
 * Browsers only allow a new tab right at the click, so it opens empty first and gets its address later.
 * Where even that is blocked, the page opens in this tab.
 */
export function preparePage() {
  const tab = window.open('', '_blank');
  if (tab) tab.opener = null;
  return {
    open: async (url: string) => {
      if (tab && !tab.closed) tab.location.href = url;
      else window.location.href = url;
    },
    cancel: () => tab?.close(),
  };
}
