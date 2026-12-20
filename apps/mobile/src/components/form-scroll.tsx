import { createContext, useCallback, useContext, useEffect, useRef, useState, type ComponentRef, type ReactNode } from "react";
import { Dimensions, Keyboard, ScrollView } from "react-native";

type Measurable = { measureInWindow: (callback: (x: number, y: number, width: number, height: number) => void) => void };

const Reveal = createContext<((field: Measurable | null) => void) | null>(null);

/** What a field calls when it takes the focus, or grows while it has it. Outside a form, nothing. */
export function useReveal() {
  return useContext(Reveal);
}

/**
 * A form that keeps the field being typed in above the keyboard.
 *
 * Drawn edge to edge, Android no longer shrinks the screen for the keyboard:
 * the form goes on underneath it, and a field near the bottom — the notes —
 * was typed into out of sight, with nowhere left to scroll it to. So the form
 * grows by the keyboard's height while it is up, and a focused field that
 * would sit behind it is scrolled to the top of what's on show. The
 * keyboard's reported position isn't trusted for more than its height: on
 * Android it is measured from a different origin than the views are.
 */
export function FormScroll({ children, contentContainerClassName }: { children: ReactNode; contentContainerClassName?: string }) {
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const offset = useRef(0);
  const focused = useRef<Measurable | null>(null);
  const keyboard = useRef(0);
  const [room, setRoom] = useState(0);

  const reveal = useCallback(() => {
    const field = focused.current;
    const view = scroll.current;
    if (!field || !view || keyboard.current === 0) return;
    view.measureInWindow((_sx, scrollTop, _sw, scrollHeight) => {
      field.measureInWindow((_fx, fieldTop, _fw, fieldHeight) => {
        const visibleBottom = Math.min(scrollTop + scrollHeight, Dimensions.get("screen").height - keyboard.current);
        if (fieldTop + fieldHeight + 16 <= visibleBottom && fieldTop >= scrollTop) return;
        view.scrollTo({ y: Math.max(0, offset.current + fieldTop - scrollTop - 16), animated: true });
      });
    });
  }, []);

  useEffect(() => {
    const shown = Keyboard.addListener("keyboardDidShow", (event) => {
      keyboard.current = event.endCoordinates.height;
      setRoom(event.endCoordinates.height);
      // After the room below the form is laid out, or there'd be nowhere to scroll to.
      setTimeout(reveal, 80);
    });
    const hidden = Keyboard.addListener("keyboardDidHide", () => {
      keyboard.current = 0;
      setRoom(0);
    });
    return () => {
      shown.remove();
      hidden.remove();
    };
  }, [reveal]);

  const onField = useCallback(
    (field: Measurable | null) => {
      if (field) focused.current = field;
      reveal();
    },
    [reveal],
  );

  return (
    <Reveal.Provider value={onField}>
      <ScrollView
        ref={scroll}
        onScroll={(event) => {
          offset.current = event.nativeEvent.contentOffset.y;
        }}
        scrollEventThrottle={16}
        keyboardShouldPersistTaps="handled"
        contentContainerClassName={contentContainerClassName}
        contentContainerStyle={room ? { paddingBottom: room } : undefined}
      >
        {children}
      </ScrollView>
    </Reveal.Provider>
  );
}
