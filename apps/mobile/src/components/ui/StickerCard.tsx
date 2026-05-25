import { View, ViewProps, StyleSheet } from "react-native";
import { COLORS, RADIUS } from "@/utils/theme";

interface Props extends ViewProps {
  accent?: "default" | "primary" | "hot" | "live" | "cool";
  size?: number;
  padding?: number;
}

const ACCENTS: Record<NonNullable<Props["accent"]>, string> = {
  default: COLORS.border,
  primary: COLORS.primary,
  hot: COLORS.hot,
  live: COLORS.live,
  cool: COLORS.cool,
};

export default function StickerCard({
  accent = "default",
  size = 4,
  padding = 18,
  style,
  children,
  ...rest
}: Props) {
  const color = ACCENTS[accent];
  return (
    <View
      {...rest}
      style={[
        styles.base,
        {
          padding,
          borderColor: color,
          shadowColor: color,
          shadowOffset: { width: size, height: size },
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    backgroundColor: COLORS.surface,
    borderWidth: 2,
    borderRadius: RADIUS.md,
    shadowOpacity: 1,
    shadowRadius: 0,
  },
});
