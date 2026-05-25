import { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { AuthStackParamList } from "@/navigation/AuthNavigator";
import { api } from "@/services/api";
import { COLORS, SPACING, RADIUS, FONTS } from "@/utils/theme";

type Props = NativeStackScreenProps<AuthStackParamList, "PhoneEntry">;

function formatDisplay(raw: string): string {
  const digits = raw.replace(/\D/g, "").slice(0, 10);
  if (digits.length <= 3) return digits;
  if (digits.length <= 6) return `(${digits.slice(0, 3)}) ${digits.slice(3)}`;
  return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
}

function toE164(digits: string): string {
  return `+1${digits.replace(/\D/g, "").slice(0, 10)}`;
}

export default function PhoneEntryScreen({ navigation }: Props) {
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const digits = input.replace(/\D/g, "");
  const isValid = digits.length === 10;

  const handleContinue = async () => {
    if (!isValid || loading) return;
    setError(null);
    setLoading(true);

    try {
      await api.post("/auth/send-otp", { phone: toE164(digits) });
      navigation.navigate("OTPVerify", { phone: toE164(digits) });
    } catch (e: any) {
      setError(e.message ?? "Something went wrong. Try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.kav}
      >
        <View style={styles.container}>
          <View style={styles.header}>
            <Text style={styles.wordmark}>🧪 Potion</Text>
            <Text style={styles.title}>What's your number?</Text>
            <Text style={styles.subtitle}>
              We'll send a verification code. Standard rates may apply.
            </Text>
          </View>

          <View style={styles.inputRow}>
            <View style={styles.countryCode}>
              <Text style={styles.countryCodeText}>🇺🇸 +1</Text>
            </View>
            <TextInput
              style={styles.input}
              value={formatDisplay(input)}
              onChangeText={(t) => setInput(t)}
              placeholder="(555) 000-0000"
              placeholderTextColor={COLORS.textSubtle}
              keyboardType="phone-pad"
              textContentType="telephoneNumber"
              autoFocus
              maxLength={14}
            />
          </View>

          {error && <Text style={styles.error}>{error}</Text>}

          <TouchableOpacity
            style={[styles.button, (!isValid || loading) && styles.buttonDisabled]}
            onPress={handleContinue}
            disabled={!isValid || loading}
            activeOpacity={0.8}
          >
            {loading ? (
              <ActivityIndicator color={COLORS.white} />
            ) : (
              <Text style={styles.buttonText}>Continue</Text>
            )}
          </TouchableOpacity>

          <Text style={styles.legal}>
            By continuing you agree to our Terms of Service and Privacy Policy.
          </Text>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.background },
  kav: { flex: 1 },
  container: {
    flex: 1,
    paddingHorizontal: SPACING.lg,
    justifyContent: "center",
    gap: SPACING.lg,
  },
  header: { gap: SPACING.sm },
  wordmark: {
    fontSize: 28,
    fontWeight: "800",
    color: COLORS.primaryLight,
    letterSpacing: -0.5,
  },
  title: {
    fontSize: 28,
    fontWeight: "700",
    color: COLORS.text,
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 15,
    color: COLORS.textMuted,
    lineHeight: 22,
  },
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    overflow: "hidden",
  },
  countryCode: {
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.md,
    borderRightWidth: 1,
    borderRightColor: COLORS.border,
  },
  countryCodeText: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: "600",
  },
  input: {
    flex: 1,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.md,
    color: COLORS.text,
    fontSize: 18,
    fontWeight: "500",
    letterSpacing: 0.5,
  },
  button: {
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.md,
    paddingVertical: SPACING.md,
    alignItems: "center",
    justifyContent: "center",
    height: 54,
  },
  buttonDisabled: {
    opacity: 0.45,
  },
  buttonText: {
    color: COLORS.white,
    fontSize: 17,
    fontWeight: "700",
  },
  error: {
    color: COLORS.error,
    fontSize: 14,
    textAlign: "center",
  },
  legal: {
    color: COLORS.textSubtle,
    fontSize: 12,
    textAlign: "center",
    lineHeight: 18,
  },
});
