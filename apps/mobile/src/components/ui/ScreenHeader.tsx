import { View, Text, StyleSheet } from "react-native";
import { COLORS, FONTS, SPACING } from "@/utils/theme";

interface Props {
  eyebrow?: string;
  title: string;
  accent?: string;
  right?: React.ReactNode;
}

export default function ScreenHeader({ eyebrow, title, accent, right }: Props) {
  return (
    <View style={styles.wrap}>
      <View style={{ flex: 1 }}>
        {eyebrow ? <Text style={styles.eyebrow}>{eyebrow}</Text> : null}
        <Text style={styles.title}>
          {title}
          {accent ? <Text style={styles.accent}> {accent}</Text> : null}
        </Text>
      </View>
      {right}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    paddingHorizontal: 22,
    paddingTop: 4,
    paddingBottom: 14,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
  },
  eyebrow: {
    fontFamily: FONTS.display,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 2,
    textTransform: "uppercase",
    color: COLORS.textMuted,
    marginBottom: SPACING.xs,
  },
  title: {
    fontFamily: FONTS.display,
    fontWeight: "700",
    fontSize: 32,
    lineHeight: 34,
    letterSpacing: -0.8,
    color: COLORS.text,
  },
  accent: {
    fontFamily: FONTS.serif,
    fontStyle: "italic",
    fontWeight: "600",
    color: COLORS.primary,
  },
});
