import React, { useEffect, useRef, useState } from 'react';
import { Keyboard, KeyboardEvent, LayoutChangeEvent, Platform, StyleProp, View, ViewStyle } from 'react-native';

/** The on-screen keyboard's height while it is open, else 0. */
export function useKeyboardHeight(): number {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    const showEvt = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvt = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const show = Keyboard.addListener(showEvt, (e: KeyboardEvent) => setHeight(e.endCoordinates?.height ?? 0));
    const hide = Keyboard.addListener(hideEvt, () => setHeight(0));
    return () => { show.remove(); hide.remove(); };
  }, []);
  return height;
}

/**
 * Keeps what is being typed above the keypad.
 *
 * The app draws edge to edge (Android 15+ forces it), and then Android no longer
 * shrinks the screen when the keypad opens, so OTP and other fields ended up
 * hidden behind it. This view adds room at the bottom equal to the part of the
 * keypad that covers it; a scroll view inside then shrinks and keeps the focused
 * field in sight. Where the system already shrank the window, it adds nothing.
 */
export function KeyboardShift({ children, style, extra = 8 }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; extra?: number }) {
  const keyboard = useKeyboardHeight();
  const [outer, setOuter] = useState(0);
  const base = useRef(0);
  const onLayout = (e: LayoutChangeEvent) => {
    const h = e.nativeEvent.layout.height;
    if (!keyboard) base.current = h; // the full height, measured while the keypad is closed
    setOuter(h);
  };
  // How much the system already shrank this view for the keypad (0 when drawing edge to edge).
  const shrunk = keyboard && base.current ? Math.max(0, base.current - outer) : 0;
  const pad = keyboard ? Math.max(0, keyboard - shrunk + (keyboard - shrunk > 0 ? extra : 0)) : 0;
  return (
    <View style={[{ flex: 1 }, style, pad ? { paddingBottom: pad } : null]} onLayout={onLayout}>
      {children}
    </View>
  );
}
