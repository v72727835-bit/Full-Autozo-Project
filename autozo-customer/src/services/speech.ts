import { Listening, ListenOptions } from './speechTypes';

/** Voice search is on the website only for now (speech.web.ts), so the phone app shows no mic. */
export const canListen: boolean = false;

export function listen(_options: ListenOptions): Listening {
  throw new Error('Voice search does not work here. Please type.');
}
