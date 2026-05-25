import { useRef, useState } from "react";
import {
  View,
  TextInput,
  StyleSheet,
  NativeSyntheticEvent,
  TextInputKeyPressEventData,
} from "react-native";
import { COLORS, RADIUS, SPACING } from "@/utils/theme";

interface Props {
  length?: number;
  onComplete: (code: string) => void;
  disabled?: boolean;
}

export default function OTPInput({ length = 6, onComplete, disabled }: Props) {
  const [digits, setDigits] = useState<string[]>(Array(length).fill(""));
  const refs = useRef<(TextInput | null)[]>([]);

  const handleChange = (text: string, index: number) => {
    // Accept only digits; handle paste by spreading across boxes
    const clean = text.replace(/\D/g, "");
    if (!clean) return;

    if (clean.length > 1) {
      // Paste handling — fill from current index forward
      const next = [...digits];
      let i = index;
      for (const ch of clean) {
        if (i >= length) break;
        next[i] = ch;
        i++;
      }
      setDigits(next);
      const focus = Math.min(i, length - 1);
      refs.current[focus]?.focus();
      if (next.every((d) => d !== "")) onComplete(next.join(""));
      return;
    }

    const next = [...digits];
    next[index] = clean;
    setDigits(next);

    if (index < length - 1) {
      refs.current[index + 1]?.focus();
    } else {
      refs.current[index]?.blur();
    }

    if (next.every((d) => d !== "")) onComplete(next.join(""));
  };

  const handleKeyPress = (
    e: NativeSyntheticEvent<TextInputKeyPressEventData>,
    index: number
  ) => {
    if (e.nativeEvent.key === "Backspace" && digits[index] === "" && index > 0) {
      const next = [...digits];
      next[index - 1] = "";
      setDigits(next);
      refs.current[index - 1]?.focus();
    }
  };

  return (
    <View style={styles.row}>
      {Array.from({ length }).map((_, i) => (
        <TextInput
          key={i}
          ref={(r) => {
            refs.current[i] = r;
          }}
          style={[styles.box, digits[i] ? styles.boxFilled : null]}
          value={digits[i]}
          onChangeText={(t) => handleChange(t, i)}
          onKeyPress={(e) => handleKeyPress(e, i)}
          keyboardType="number-pad"
          maxLength={6} // allow paste of full code into first box
          textContentType="oneTimeCode"
          autoComplete="sms-otp"
          editable={!disabled}
          selectTextOnFocus
          caretHidden
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    gap: SPACING.sm,
    justifyContent: "center",
  },
  box: {
    width: 48,
    height: 56,
    borderRadius: RADIUS.md,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    color: COLORS.text,
    fontSize: 22,
    fontWeight: "700",
    textAlign: "center",
  },
  boxFilled: {
    borderColor: COLORS.primaryLight,
  },
});
