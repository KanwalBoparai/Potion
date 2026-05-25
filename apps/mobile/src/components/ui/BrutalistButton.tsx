import {
  Pressable,
  PressableProps,
  Text,
  StyleSheet,
  ViewStyle,
  ActivityIndicator,
  View,
} from "react-native";
import { COLORS, RADIUS, FONTS } from "@/utils/theme";

type Variant = "primary" | "hot" | "ghost" | "outline";
type Size = "sm" | "md" | "lg";

interface Props extends Omit<PressableProps, "style" | "children"> {
  label: string;
  variant?: Variant;
  size?: Size;
  full?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  loading?: boolean;
  style?: ViewStyle;
}

const VARIANT_STYLES: Record<Variant, {
  bg: string; fg: string; border: string; shadow: string;
}> = {
  primary: { bg: COLORS.primary, fg: "#1a0d04", border: "#1a0d04", shadow: "#1a0d04" },
  hot: { bg: COLORS.hot, fg: "#fff", border: "#2A0A18", shadow: "#2A0A18" },
  ghost: { bg: "transparent", fg: COLORS.text, border: COLORS.borderStrong, shadow: COLORS.border },
  outline: { bg: COLORS.surface, fg: COLORS.text, border: COLORS.borderStrong, shadow: COLORS.border },
};

const SIZE_STYLES: Record<Size, { padV: number; padH: number; font: number; radius: number; shadow: number }> = {
  sm: { padV: 10, padH: 16, font: 13, radius: 10, shadow: 3 },
  md: { padV: 14, padH: 22, font: 15, radius: 14, shadow: 4 },
  lg: { padV: 18, padH: 26, font: 17, radius: 16, shadow: 5 },
};

export default function BrutalistButton({
  label,
  variant = "outline",
  size = "md",
  full,
  leftIcon,
  rightIcon,
  loading,
  style,
  disabled,
  ...rest
}: Props) {
  const v = VARIANT_STYLES[variant];
  const s = SIZE_STYLES[size];
  const isDisabled = disabled || loading;

  return (
    <Pressable
      disabled={isDisabled}
      style={({ pressed }) => [
        {
          backgroundColor: v.bg,
          borderColor: v.border,
          borderWidth: 2,
          borderRadius: s.radius,
          paddingVertical: s.padV,
          paddingHorizontal: s.padH,
          alignSelf: full ? "stretch" : "flex-start",
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: 8,
          shadowColor: v.shadow,
          shadowOffset: { width: pressed ? 1 : s.shadow, height: pressed ? 1 : s.shadow },
          shadowOpacity: 1,
          shadowRadius: 0,
          transform: [{ translateX: pressed ? s.shadow - 1 : 0 }, { translateY: pressed ? s.shadow - 1 : 0 }],
          opacity: isDisabled ? 0.55 : 1,
        },
        style,
      ]}
      {...rest}
    >
      {loading ? (
        <ActivityIndicator color={v.fg} size="small" />
      ) : (
        <>
          {leftIcon ? <View>{leftIcon}</View> : null}
          <Text style={[styles.label, { color: v.fg, fontSize: s.font }]}>{label}</Text>
          {rightIcon ? <View>{rightIcon}</View> : null}
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  label: {
    fontFamily: FONTS.display,
    fontWeight: "700",
    letterSpacing: 0.3,
  },
});
