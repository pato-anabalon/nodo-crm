import { forwardRef, useImperativeHandle, useRef, type ComponentRef } from "react";
import { View, type TextInputProps } from "react-native";
import { Text, TextInput } from "@/components/text";
import { useColor } from "@/lib/brand";
import { useReveal } from "./form-scroll";

/**
 * A label that is always visible — a placeholder that vanishes on the first
 * letter leaves nobody sure which box they're in — and its error right
 * under it, where it can be read while the field is fixed. 16pt text, so
 * nothing zooms and it reads at arm's length. Inside a `FormScroll` it keeps
 * itself above the keyboard while focused.
 */
type Props = TextInputProps & { label: string; error?: string; inputClassName?: string };

export const Field = forwardRef<ComponentRef<typeof TextInput>, Props>(function Field(
  { label, error, inputClassName = "", onFocus, onContentSizeChange, ...props },
  ref,
) {
  const placeholder = useColor("muted-foreground");
  const reveal = useReveal();
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const box = useRef<ComponentRef<typeof View>>(null);
  useImperativeHandle(ref, () => input.current!, []);

  return (
    <View ref={box} className="gap-1.5">
      <Text className="text-footnote font-medium text-foreground">{label}</Text>
      <TextInput
        ref={input}
        accessibilityLabel={label}
        placeholderTextColor={placeholder}
        className={`min-h-12 rounded-lg border bg-field px-4 text-body text-foreground ${error ? "border-destructive" : "border-input"} ${inputClassName}`}
        onFocus={(event) => {
          reveal?.(box.current);
          onFocus?.(event);
        }}
        // A box that grows a line as it's typed in can grow under the keyboard.
        onContentSizeChange={(event) => {
          if (input.current?.isFocused()) reveal?.(box.current);
          onContentSizeChange?.(event);
        }}
        {...props}
      />
      {error ? <Text className="text-footnote text-destructive">{error}</Text> : null}
    </View>
  );
});
