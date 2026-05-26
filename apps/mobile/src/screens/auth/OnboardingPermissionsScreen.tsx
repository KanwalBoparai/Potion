import { useState } from "react";
import { View, Text, StyleSheet } from "react-native";
import * as Location from "expo-location";
import * as Notifications from "expo-notifications";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { AuthStackParamList } from "@/navigation/AuthNavigator";
import { useAuthStore } from "@/stores/authStore";
import OnboardingShell from "@/components/ui/OnboardingShell";
import StickerCard from "@/components/ui/StickerCard";
import BrutalistButton from "@/components/ui/BrutalistButton";
import { COLORS, FONTS } from "@/utils/theme";

type Props = NativeStackScreenProps<AuthStackParamList, "OnboardingPermissions">;

type PermState = "idle" | "granted" | "denied";

export default function OnboardingPermissionsScreen({ navigation }: Props) {
  const setHasProfile = useAuthStore((s) => s.setHasProfile);
  const [loc, setLoc] = useState<PermState>("idle");
  const [push, setPush] = useState<PermState>("idle");
  const [busy, setBusy] = useState(false);

  const askLocation = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      setLoc(status === "granted" ? "granted" : "denied");
    } catch {
      setLoc("denied");
    }
  };

  const askPush = async () => {
    try {
      const { status } = await Notifications.requestPermissionsAsync();
      setPush(status === "granted" ? "granted" : "denied");
    } catch {
      setPush("denied");
    }
  };

  const finish = async () => {
    setBusy(true);
    // Future: POST profile completion to /auth/onboarding-complete
    setHasProfile(true);
    setBusy(false);
  };

  return (
    <OnboardingShell
      step={8}
      totalSteps={8}
      eyebrow="Step 8 of 8 · almost done"
      title="two quick"
      accent="permissions"
      subtitle="Both are optional, but the app only really works with them. You can change them in Settings later."
      footer={
        <BrutalistButton
          label="Finish & start matching →"
          variant="primary"
          full
          loading={busy}
          onPress={finish}
        />
      }
    >
      <View style={{ gap: 14 }}>
        <PermCard
          icon="◉"
          title="Location"
          why="So we can show you who's at the same bar / café right now."
          state={loc}
          onAsk={askLocation}
        />
        <PermCard
          icon="✉"
          title="Notifications"
          why={`Match alerts, "they're here too" pings, new messages. We don't spam.`}
          state={push}
          onAsk={askPush}
        />
      </View>

      <Text style={styles.fine}>
        Your live location is never shown to other users. We only use it to compute
        proximity to venues — we share venue names, not coordinates.
      </Text>
    </OnboardingShell>
  );
}

function PermCard({
  icon, title, why, state, onAsk,
}: {
  icon: string; title: string; why: string;
  state: PermState; onAsk: () => void;
}) {
  return (
    <StickerCard
      accent={state === "granted" ? "live" : state === "denied" ? "hot" : "default"}
    >
      <View style={styles.permTop}>
        <Text style={styles.permIcon}>{icon}</Text>
        <View style={{ flex: 1 }}>
          <Text style={styles.permTitle}>{title}</Text>
          <Text style={styles.permWhy}>{why}</Text>
        </View>
      </View>

      <View style={styles.permActions}>
        {state === "idle" && (
          <BrutalistButton label="Allow" variant="primary" size="sm" onPress={onAsk} />
        )}
        {state === "granted" && (
          <Text style={[styles.statusLine, { color: COLORS.live }]}>✓ Allowed</Text>
        )}
        {state === "denied" && (
          <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
            <Text style={[styles.statusLine, { color: COLORS.hot }]}>Denied</Text>
            <BrutalistButton label="Try again" variant="outline" size="sm" onPress={onAsk} />
          </View>
        )}
      </View>
    </StickerCard>
  );
}

const styles = StyleSheet.create({
  permTop: { flexDirection: "row", gap: 14, alignItems: "flex-start" },
  permIcon: {
    fontSize: 28,
    color: COLORS.primary,
    width: 36,
    textAlign: "center",
  },
  permTitle: {
    fontFamily: FONTS.display,
    fontWeight: "700",
    fontSize: 18,
    color: COLORS.text,
  },
  permWhy: {
    marginTop: 4,
    fontSize: 13,
    color: COLORS.textMuted,
    lineHeight: 18,
  },
  permActions: { marginTop: 14 },
  statusLine: {
    fontFamily: FONTS.display,
    fontWeight: "700",
    fontSize: 13,
    letterSpacing: 1,
    textTransform: "uppercase",
  },
  fine: {
    marginTop: 24,
    fontFamily: FONTS.serif,
    fontStyle: "italic",
    fontSize: 12,
    color: COLORS.textSubtle,
    lineHeight: 17,
    textAlign: "center",
  },
});
