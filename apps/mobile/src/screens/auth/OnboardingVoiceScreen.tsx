import { useEffect, useRef, useState } from "react";
import { View, Text, StyleSheet, Pressable, Animated } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { AuthStackParamList } from "@/navigation/AuthNavigator";
import OnboardingShell from "@/components/ui/OnboardingShell";
import BrutalistButton from "@/components/ui/BrutalistButton";
import StickerCard from "@/components/ui/StickerCard";
import { COLORS, FONTS } from "@/utils/theme";

type Props = NativeStackScreenProps<AuthStackParamList, "OnboardingVoice">;

const MAX_SECONDS = 15;

type Phase = "idle" | "recording" | "captured";

export default function OnboardingVoiceScreen({ navigation }: Props) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [seconds, setSeconds] = useState(0);
  const pulse = useRef(new Animated.Value(0)).current;
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (phase !== "recording") {
      pulse.stopAnimation();
      return;
    }
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 700, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 700, useNativeDriver: true }),
      ])
    ).start();
  }, [phase, pulse]);

  useEffect(() => {
    if (phase !== "recording") return;
    timer.current = setInterval(() => {
      setSeconds((s) => {
        const next = s + 1;
        if (next >= MAX_SECONDS) {
          stop();
          return MAX_SECONDS;
        }
        return next;
      });
    }, 1000);
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
  }, [phase]);

  const start = () => {
    setSeconds(0);
    setPhase("recording");
    // TODO: kick off expo-av recording here once we add the permission
  };
  const stop = () => {
    if (timer.current) clearInterval(timer.current);
    setPhase("captured");
    // TODO: stop expo-av recording, hand the file to upload service
  };
  const reset = () => {
    setSeconds(0);
    setPhase("idle");
  };

  const scale = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.18] });

  return (
    <OnboardingShell
      step={7}
      totalSteps={8}
      eyebrow="Step 7 of 8 · optional"
      title="record a"
      accent="voice intro"
      subtitle="15 seconds, in your own voice. Profiles with one get 32% more conversations."
      footer={
        <View style={{ gap: 10 }}>
          <BrutalistButton
            label={phase === "captured" ? "Use this intro" : "Skip for now"}
            variant={phase === "captured" ? "primary" : "outline"}
            full
            onPress={() => navigation.navigate("OnboardingPermissions")}
          />
          {phase === "captured" ? (
            <Pressable onPress={reset} style={styles.redoBtn}>
              <Text style={styles.redoText}>↺ record again</Text>
            </Pressable>
          ) : null}
        </View>
      }
    >
      <StickerCard accent={phase === "recording" ? "hot" : "primary"} padding={24}>
        <Text style={styles.kicker}>
          {phase === "idle" && "tap & hold to record"}
          {phase === "recording" && "recording…"}
          {phase === "captured" && "captured · tap play to listen"}
        </Text>

        <View style={styles.center}>
          <Animated.View
            style={[
              styles.bubble,
              phase === "recording" && { transform: [{ scale }] },
              {
                backgroundColor:
                  phase === "recording"
                    ? COLORS.hot
                    : phase === "captured"
                    ? COLORS.live
                    : COLORS.primary,
              },
            ]}
          >
            <Pressable
              style={styles.bubbleInner}
              onPressIn={start}
              onPressOut={() => phase === "recording" && stop()}
            >
              <Text style={styles.bubbleIcon}>
                {phase === "captured" ? "▶" : "●"}
              </Text>
            </Pressable>
          </Animated.View>

          <Text style={styles.timer}>
            {String(Math.floor(seconds / 60)).padStart(2, "0")}:
            {String(seconds % 60).padStart(2, "0")}
            <Text style={styles.timerMax}> / 00:15</Text>
          </Text>
        </View>

        <Text style={styles.tip}>
          good intros are casual: "hi, i'm maya — i'm bad at writing bios. easier to say
          hello like a normal person."
        </Text>
      </StickerCard>
    </OnboardingShell>
  );
}

const styles = StyleSheet.create({
  kicker: {
    textAlign: "center",
    fontFamily: FONTS.display,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 2,
    textTransform: "uppercase",
    color: COLORS.textMuted,
  },
  center: { alignItems: "center", paddingVertical: 28, gap: 14 },
  bubble: {
    width: 120,
    height: 120,
    borderRadius: 60,
    borderWidth: 3,
    borderColor: "#1a0d04",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#1a0d04",
    shadowOffset: { width: 6, height: 6 },
    shadowOpacity: 1,
    shadowRadius: 0,
  },
  bubbleInner: {
    width: "100%",
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
  bubbleIcon: { fontSize: 44, color: "#1a0d04" },
  timer: {
    fontFamily: FONTS.display,
    fontSize: 22,
    fontWeight: "700",
    color: COLORS.text,
  },
  timerMax: { color: COLORS.textSubtle, fontWeight: "500" },
  tip: {
    marginTop: 12,
    fontFamily: FONTS.serif,
    fontStyle: "italic",
    fontSize: 13,
    color: COLORS.textMuted,
    textAlign: "center",
    lineHeight: 18,
  },
  redoBtn: { alignItems: "center", paddingVertical: 6 },
  redoText: {
    fontFamily: FONTS.display,
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 1.5,
    textTransform: "uppercase",
    color: COLORS.textMuted,
  },
});
