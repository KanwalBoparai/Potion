import { View, StyleSheet } from "react-native";
import Animated, {
  useAnimatedStyle,
  withTiming,
} from "react-native-reanimated";
import { COLORS, RADIUS } from "@/utils/theme";

interface Props {
  step: number;   // 1-based current step
  total: number;
}

export default function ProgressBar({ step, total }: Props) {
  const pct = step / total;

  const barStyle = useAnimatedStyle(() => ({
    width: withTiming(`${pct * 100}%` as any, { duration: 300 }),
  }));

  return (
    <View style={styles.track}>
      <Animated.View style={[styles.fill, barStyle]} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    height: 4,
    backgroundColor: COLORS.surfaceLight,
    borderRadius: RADIUS.full,
    overflow: "hidden",
  },
  fill: {
    height: "100%",
    backgroundColor: COLORS.primaryLight,
    borderRadius: RADIUS.full,
  },
});
