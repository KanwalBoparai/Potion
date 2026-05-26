import { useState, useMemo } from "react";
import { View, Text, TextInput, StyleSheet } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { AuthStackParamList } from "@/navigation/AuthNavigator";
import OnboardingShell from "@/components/ui/OnboardingShell";
import BrutalistButton from "@/components/ui/BrutalistButton";
import { COLORS, FONTS, RADIUS } from "@/utils/theme";

type Props = NativeStackScreenProps<AuthStackParamList, "OnboardingDOB">;

function calcAge(mm: string, dd: string, yyyy: string): number | null {
  const m = parseInt(mm, 10);
  const d = parseInt(dd, 10);
  const y = parseInt(yyyy, 10);
  if (!m || !d || !y || y < 1900 || y > new Date().getFullYear()) return null;
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  const dob = new Date(y, m - 1, d);
  if (Number.isNaN(dob.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - dob.getFullYear();
  const beforeBday =
    now.getMonth() < dob.getMonth() ||
    (now.getMonth() === dob.getMonth() && now.getDate() < dob.getDate());
  if (beforeBday) age--;
  return age;
}

export default function OnboardingDOBScreen({ navigation }: Props) {
  const [mm, setMm] = useState("");
  const [dd, setDd] = useState("");
  const [yyyy, setYyyy] = useState("");

  const age = useMemo(() => calcAge(mm, dd, yyyy), [mm, dd, yyyy]);
  const isComplete = mm.length >= 1 && dd.length >= 1 && yyyy.length === 4;
  const tooYoung = age !== null && age < 18;
  const tooOld = age !== null && age > 120;
  const ok = isComplete && age !== null && !tooYoung && !tooOld;

  const errorText = !isComplete
    ? null
    : tooYoung
    ? "You must be 18 or older to use Potion."
    : tooOld || age === null
    ? "Please enter a valid date of birth."
    : null;

  return (
    <OnboardingShell
      step={3}
      totalSteps={8}
      eyebrow="Step 3 of 8"
      title="when's your"
      accent="birthday?"
      subtitle="You must be 18+. Your age is shown on your profile; your full birthday is not."
      footer={
        <BrutalistButton
          label="Continue"
          variant="primary"
          full
          disabled={!ok}
          onPress={() => navigation.navigate("OnboardingPhotos")}
        />
      }
    >
      <View style={styles.row}>
        <View style={styles.field}>
          <Text style={styles.fieldLabel}>MM</Text>
          <TextInput
            style={styles.input}
            value={mm}
            onChangeText={(t) => setMm(t.replace(/\D/g, "").slice(0, 2))}
            keyboardType="number-pad"
            placeholder="04"
            placeholderTextColor={COLORS.textSubtle}
            maxLength={2}
            autoFocus
          />
        </View>
        <View style={styles.field}>
          <Text style={styles.fieldLabel}>DD</Text>
          <TextInput
            style={styles.input}
            value={dd}
            onChangeText={(t) => setDd(t.replace(/\D/g, "").slice(0, 2))}
            keyboardType="number-pad"
            placeholder="12"
            placeholderTextColor={COLORS.textSubtle}
            maxLength={2}
          />
        </View>
        <View style={[styles.field, { flex: 1.6 }]}>
          <Text style={styles.fieldLabel}>YYYY</Text>
          <TextInput
            style={styles.input}
            value={yyyy}
            onChangeText={(t) => setYyyy(t.replace(/\D/g, "").slice(0, 4))}
            keyboardType="number-pad"
            placeholder="2001"
            placeholderTextColor={COLORS.textSubtle}
            maxLength={4}
          />
        </View>
      </View>

      {age !== null && !errorText ? (
        <Text style={styles.ageNote}>You'll appear as {age} on your profile.</Text>
      ) : null}
      {errorText ? <Text style={styles.error}>{errorText}</Text> : null}
    </OnboardingShell>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    gap: 12,
  },
  field: { flex: 1 },
  fieldLabel: {
    fontFamily: FONTS.display,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1.5,
    color: COLORS.textMuted,
    marginBottom: 8,
  },
  input: {
    backgroundColor: COLORS.surface,
    borderWidth: 2,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    padding: 16,
    color: COLORS.text,
    fontSize: 22,
    fontWeight: "700",
    textAlign: "center",
    letterSpacing: 1,
  },
  ageNote: {
    marginTop: 18,
    color: COLORS.textMuted,
    fontFamily: FONTS.serif,
    fontStyle: "italic",
    fontSize: 14,
  },
  error: {
    marginTop: 18,
    color: COLORS.error,
    fontFamily: FONTS.display,
    fontWeight: "600",
    fontSize: 14,
  },
});
