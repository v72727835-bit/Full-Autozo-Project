import { create } from 'zustand';

type Kind = 'error' | 'ok';

export const useToast = create<{ text: string; kind: Kind }>(() => ({
  text: '',
  kind: 'ok',
}));

let timer: ReturnType<typeof setTimeout>;

/** Short message at the bottom of the screen. */
export function toast(text: string, kind: Kind = 'error') {
  clearTimeout(timer);
  useToast.setState({ text, kind });
  timer = setTimeout(() => useToast.setState({ text: '' }), 5000);
}
