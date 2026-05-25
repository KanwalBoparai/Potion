import { View, Text, StyleSheet } from "react-native";
import { COLORS, FONTS } from "@/utils/theme";

interface Props {
  label: string;
  tone?: "neutral" | "primary" | "hot" | "cool" | "live";
}

const TONES: Record<NonNullable<Props["tone"]>, { bg: string; border: string; fg: string }> = {
  neutral: { bg: COLORS.surface2, border: COLORS.border, fg: COLORS.textMuted },
  primary: { bg: "rgba(232,118,58,0.10)", border: COLORS.primary, fg: COLORS.primary },
  hot: { bg: "rgba(200,55,122,0.10)", border: COLORS.hot, fg: COLORS.hot },
  cool: { bg: "rgba(111,181,201,0.10)", border: COLORS.cool, fg: COLORS.cool },
  live: { bg: "rgba(184,255,92,0.10)", border: COLORS.live, fg: COLORS.live },
};

export default function Chip({ label, tone = "neutral" }: Props) {
  const t = TONES[tone];
  return (
    <View
      style={[
        styles.base,
        { backgroundColor: t.bg, borderColor: t.border },
      ]}
    >
      <Text style={[styles.text, { color: t.fg }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1.5,
    alignSelf: "flex-start",
  },
  text: {
    fontFamily: FONTS.display,
    fontSize: 11,
    fontWeight: "600",
    letterSpacing: 0.5,
  },
});
