export interface ListenOptions {
  /** en-IN or hi-IN. */
  language: string;
  /** Shown in the phone's voice window. */
  prompt: string;
  /** The words so far, while the customer is still speaking (website only). */
  onText?: (text: string) => void;
}
export interface Listening {
  /** What was said, or '' when the customer stopped it. */
  heard: Promise<string>;
  /** Done speaking: use what was heard so far. */
  stop: () => void;
  /** Forget it. */
  cancel: () => void;
}
