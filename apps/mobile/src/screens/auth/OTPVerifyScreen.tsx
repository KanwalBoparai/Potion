import { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { AuthStackParamList } from "@/navigation/AuthNavigator";
import { api } from "@/services/api";
import { useAuthStore } from "@/stores/authStore";
import OTPInput from "@/components/OTPInput";
import { COLORS, SPACING, RADIUS } from "@/utils/theme";
import type { AuthTokens } from "@potion/shared";

type Props = NativeStackScreenProps<AuthStackParamList, "OTPVerify">;

const RESEND_COOLDOWN = 30;

function maskPhone(phone: string): string {
  // +12125551234 → +1 (212) 555-••••
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 10) return phone;
  const last4 = digits.slice(-4);
  const area = digits.slice(-10, -7);
  const mid = digits.slice(-7, -4);
  const cc = digits.slice(0, digits.length - 10) || "1";
  return `+${cc} (${area}) ${mid}-••••`;
}

export default function OTPVerifyScreen({ navigation, route }: Props) {
  const { phone } = route.params;
  const setTokens = useAuthStore((s) => s.setTokens);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(RESEND_COOLDOWN);
  const [resending, setResending] = useState(false);

  // Resend countdown
  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const handleComplete = useCallback(
    async (code: string) => {
      setError(null);
      setLoading(true);

      try {
        const res = await api.post<AuthTokens & { isNewUser: boolean }>(
          "/auth/verify-otp",
          { phone, code }
        );

        await setTokens({ accessToken: res.accessToken, refreshToken: res.refreshToken });

        if (res.isNewUser) {
          // New users go through onboarding before the app unlocks
          navigation.navigate("OnboardingName");
        }
        // Existing users: RootNavigator auto-switches to App once hasProfile is set
      } catch (e: any) {
        setError(e.message ?? "Incorrect code. Try again.");
      } finally {
        setLoading(false);
      }
    },
    [phone, setTokens]
  );

  const handleResend = async () => {
    if (cooldown > 0 || resending) return;
    setResending(true);
    setError(null);

    try {
      await api.post("/auth/send-otp", { phone });
      setCooldown(RESEND_COOLDOWN);
    } catch (e: any) {
      setError(e.message ?? "Couldn't resend code.");
    } finally {
      setResending(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>
        <TouchableOpacity style={styles.back} onPress={() => navigation.goBack()}>
          <Text style={styles.backText}>← Back</Text>
        </TouchableOpacity>

        <View style={styles.header}>
          <Text style={styles.title}>Check your texts</Text>
          <Text style={styles.subtitle}>
            We sent a 6-digit code to{"\n"}
            <Text style={styles.phone}>{maskPhone(phone)}</Text>
          </Text>
        </View>

        <OTPInput onComplete={handleComplete} disabled={loading} />

        {loading && (
          <View style={styles.loadingRow}>
            <ActivityIndicator color={COLORS.primaryLight} />
            <Text style={styles.loadingText}>Verifying…</Text>
          </View>
        )}

        {error && <Text style={styles.error}>{error}</Text>}

        <View style={styles.resendRow}>
          <Text style={styles.resendLabel}>Didn't get it? </Text>
          <TouchableOpacity
            onPress={handleResend}
            disabled={cooldown > 0 || resending}
          >
            <Text
              style={[
                styles.resendLink,
                (cooldown > 0 || resending) && styles.resendDisabled,
              ]}
            >
              {resending
                ? "Sending…"
                : cooldown > 0
                  ? `Resend in ${cooldown}s`
                  : "Resend code"}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.background },
  container: {
    flex: 1,
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.md,
    gap: SPACING.xl,
  },
  back: { alignSelf: "flex-start" },
  backText: { color: COLORS.textMuted, fontSize: 16 },
  header: { gap: SPACING.sm },
  title: {
    fontSize: 28,
    fontWeight: "700",
    color: COLORS.text,
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 16,
    color: COLORS.textMuted,
    lineHeight: 24,
  },
  phone: {
    color: COLORS.text,
    fontWeight: "600",
  },
  loadingRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: SPACING.sm,
  },
  loadingText: { color: COLORS.textMuted, fontSize: 15 },
  error: {
    color: COLORS.error,
    fontSize: 14,
    textAlign: "center",
  },
  resendRow: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
  },
  resendLabel: { color: COLORS.textMuted, fontSize: 15 },
  resendLink: {
    color: COLORS.primaryLight,
    fontSize: 15,
    fontWeight: "600",
  },
  resendDisabled: { color: COLORS.textSubtle },
});
