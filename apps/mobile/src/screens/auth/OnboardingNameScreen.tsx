import { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { AuthStackParamList } from "@/navigation/AuthNavigator";
import { api } from "@/services/api";
import ProgressBar from "@/components/ProgressBar";
import { COLORS, SPACING, RADIUS } from "@/utils/theme";

type Props = NativeStackScreenProps<AuthStackParamList, "OnboardingName">;

type Gender = "MAN" | "WOMAN" | "NONBINARY" | "OTHER";

const GENDERS: { label: string; value: Gender }[] = [
  { label: "Man", value: "MAN" },
  { label: "Woman", value: "WOMAN" },
  { label: "Nonbinary", value: "NONBINARY" },
  { label: "Other", value: "OTHER" },
];

export default function OnboardingNameScreen({ navigation }: Props) {
  const [name, setName] = useState("");
  const [age, setAge] = useState(25);
  const [gender, setGender] = useState<Gender | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isValid = name.trim().length >= 1 && gender !== null;

  const handleNext = async () => {
    if (!isValid || loading) return;
    setError(null);
    setLoading(true);

    try {
      await api.post("/profile", { name: name.trim(), age, gender });
      navigation.navigate("OnboardingDOB");
    } catch (e: any) {
      setError(e.message ?? "Something went wrong.");
    } finally {
      setLoading(false);
    }
  };

  const adjustAge = (delta: number) => {
    setAge((a) => Math.min(99, Math.max(18, a + delta)));
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
        >
          <ProgressBar step={1} total={4} />

          <View style={styles.header}>
            <Text style={styles.stepLabel}>Step 1 of 4</Text>
            <Text style={styles.title}>Tell us about yourself</Text>
          </View>

          {/* Name */}
          <View style={styles.field}>
            <Text style={styles.label}>First name</Text>
            <TextInput
              style={styles.input}
              value={name}
              onChangeText={setName}
              placeholder="Your name"
              placeholderTextColor={COLORS.textSubtle}
              autoFocus
              maxLength={50}
              returnKeyType="done"
            />
          </View>

          {/* Age */}
          <View style={styles.field}>
            <Text style={styles.label}>Age</Text>
            <View style={styles.agePicker}>
              <TouchableOpacity
                style={styles.ageBtn}
                onPress={() => adjustAge(-1)}
              >
                <Text style={styles.ageBtnText}>−</Text>
              </TouchableOpacity>
              <Text style={styles.ageValue}>{age}</Text>
              <TouchableOpacity
                style={styles.ageBtn}
                onPress={() => adjustAge(1)}
              >
                <Text style={styles.ageBtnText}>+</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Gender */}
          <View style={styles.field}>
            <Text style={styles.label}>I am a…</Text>
            <View style={styles.genderGrid}>
              {GENDERS.map((g) => (
                <TouchableOpacity
                  key={g.value}
                  style={[
                    styles.chip,
                    gender === g.value && styles.chipSelected,
                  ]}
                  onPress={() => setGender(g.value)}
                  activeOpacity={0.7}
                >
                  <Text
                    style={[
                      styles.chipText,
                      gender === g.value && styles.chipTextSelected,
                    ]}
                  >
                    {g.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {error && <Text style={styles.error}>{error}</Text>}

          <TouchableOpacity
            style={[styles.button, (!isValid || loading) && styles.buttonDisabled]}
            onPress={handleNext}
            disabled={!isValid || loading}
            activeOpacity={0.8}
          >
            {loading ? (
              <ActivityIndicator color={COLORS.white} />
            ) : (
              <Text style={styles.buttonText}>Next →</Text>
            )}
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.background },
  scroll: {
    padding: SPACING.lg,
    gap: SPACING.xl,
    flexGrow: 1,
  },
  header: { gap: SPACING.xs },
  stepLabel: { color: COLORS.textMuted, fontSize: 13, fontWeight: "600" },
  title: {
    fontSize: 26,
    fontWeight: "700",
    color: COLORS.text,
    letterSpacing: -0.5,
  },
  field: { gap: SPACING.sm },
  label: { color: COLORS.textMuted, fontSize: 13, fontWeight: "600", textTransform: "uppercase", letterSpacing: 0.5 },
  input: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.md,
    color: COLORS.text,
    fontSize: 17,
  },
  agePicker: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    overflow: "hidden",
  },
  ageBtn: {
    flex: 1,
    alignItems: "center",
    paddingVertical: SPACING.md,
  },
  ageBtnText: { color: COLORS.primaryLight, fontSize: 24, fontWeight: "300" },
  ageValue: {
    flex: 2,
    textAlign: "center",
    color: COLORS.text,
    fontSize: 22,
    fontWeight: "700",
  },
  genderGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: SPACING.sm,
  },
  chip: {
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: RADIUS.full,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  chipSelected: {
    borderColor: COLORS.primaryLight,
    backgroundColor: COLORS.primary,
  },
  chipText: { color: COLORS.textMuted, fontSize: 15, fontWeight: "500" },
  chipTextSelected: { color: COLORS.white, fontWeight: "700" },
  error: { color: COLORS.error, fontSize: 14, textAlign: "center" },
  button: {
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.md,
    paddingVertical: SPACING.md,
    alignItems: "center",
    height: 54,
    justifyContent: "center",
    marginTop: "auto",
  },
  buttonDisabled: { opacity: 0.45 },
  buttonText: { color: COLORS.white, fontSize: 17, fontWeight: "700" },
});
