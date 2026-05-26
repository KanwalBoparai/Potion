import { useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { AuthStackParamList } from "@/navigation/AuthNavigator";
import { api } from "@/services/api";
import { useAuthStore } from "@/stores/authStore";
import ProgressBar from "@/components/ProgressBar";
import { COLORS, SPACING, RADIUS } from "@/utils/theme";

type Props = NativeStackScreenProps<AuthStackParamList, "OnboardingPreferences">;

type Gender = "MAN" | "WOMAN" | "NONBINARY" | "OTHER";

const GENDERS: { label: string; value: Gender }[] = [
  { label: "Men", value: "MAN" },
  { label: "Women", value: "WOMAN" },
  { label: "Nonbinary", value: "NONBINARY" },
  { label: "Everyone", value: "OTHER" },
];

const DISTANCES = [5, 10, 25, 50, 100];

export default function OnboardingPreferencesScreen({ navigation }: Props) {
  const setHasProfile = useAuthStore((s) => s.setHasProfile);

  const [genderPref, setGenderPref] = useState<Set<Gender>>(
    new Set(["MAN", "WOMAN", "NONBINARY", "OTHER"])
  );
  const [ageMin, setAgeMin] = useState(18);
  const [ageMax, setAgeMax] = useState(35);
  const [distance, setDistance] = useState(25);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggleGender = (g: Gender) => {
    setGenderPref((prev) => {
      const next = new Set(prev);
      if (next.has(g) && next.size > 1) {
        next.delete(g); // always keep at least 1
      } else {
        next.add(g);
      }
      return next;
    });
  };

  const adjustAgeMin = (delta: number) => {
    setAgeMin((v) => Math.min(ageMax, Math.max(18, v + delta)));
  };

  const adjustAgeMax = (delta: number) => {
    setAgeMax((v) => Math.max(ageMin, Math.min(99, v + delta)));
  };

  const handleDone = async () => {
    if (loading) return;
    setError(null);
    setLoading(true);

    try {
      await api.put("/profile/preferences", {
        genderPref: [...genderPref],
        ageMin,
        ageMax,
        maxDistanceKm: distance,
      });
      // Profile is now complete — RootNavigator will switch to App
      setHasProfile(true);
    } catch (e: any) {
      setError(e.message ?? "Something went wrong.");
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <ProgressBar step={4} total={4} />

        <View style={styles.header}>
          <Text style={styles.stepLabel}>Step 4 of 4</Text>
          <Text style={styles.title}>Who are you looking for?</Text>
        </View>

        {/* Gender preference */}
        <View style={styles.field}>
          <Text style={styles.label}>Show me</Text>
          <View style={styles.chips}>
            {GENDERS.map((g) => {
              const active = genderPref.has(g.value);
              return (
                <TouchableOpacity
                  key={g.value}
                  style={[styles.chip, active && styles.chipSelected]}
                  onPress={() => toggleGender(g.value)}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.chipText, active && styles.chipTextSelected]}>
                    {g.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Age range */}
        <View style={styles.field}>
          <Text style={styles.label}>Age range</Text>
          <View style={styles.rangeRow}>
            <View style={styles.rangeSide}>
              <Text style={styles.rangeLabel}>Min</Text>
              <View style={styles.stepper}>
                <TouchableOpacity style={styles.stepBtn} onPress={() => adjustAgeMin(-1)}>
                  <Text style={styles.stepBtnText}>−</Text>
                </TouchableOpacity>
                <Text style={styles.stepValue}>{ageMin}</Text>
                <TouchableOpacity style={styles.stepBtn} onPress={() => adjustAgeMin(1)}>
                  <Text style={styles.stepBtnText}>+</Text>
                </TouchableOpacity>
              </View>
            </View>

            <Text style={styles.rangeSep}>to</Text>

            <View style={styles.rangeSide}>
              <Text style={styles.rangeLabel}>Max</Text>
              <View style={styles.stepper}>
                <TouchableOpacity style={styles.stepBtn} onPress={() => adjustAgeMax(-1)}>
                  <Text style={styles.stepBtnText}>−</Text>
                </TouchableOpacity>
                <Text style={styles.stepValue}>{ageMax}</Text>
                <TouchableOpacity style={styles.stepBtn} onPress={() => adjustAgeMax(1)}>
                  <Text style={styles.stepBtnText}>+</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </View>

        {/* Distance */}
        <View style={styles.field}>
          <Text style={styles.label}>Maximum distance</Text>
          <View style={styles.distanceRow}>
            {DISTANCES.map((km) => (
              <TouchableOpacity
                key={km}
                style={[styles.distBtn, distance === km && styles.distBtnSelected]}
                onPress={() => setDistance(km)}
                activeOpacity={0.7}
              >
                <Text style={[styles.distBtnText, distance === km && styles.distBtnTextSelected]}>
                  {km} km
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {error && <Text style={styles.error}>{error}</Text>}

        <TouchableOpacity
          style={[styles.button, loading && styles.buttonDisabled]}
          onPress={handleDone}
          disabled={loading}
          activeOpacity={0.8}
        >
          {loading ? (
            <ActivityIndicator color={COLORS.white} />
          ) : (
            <Text style={styles.buttonText}>Let's go 🧪</Text>
          )}
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.background },
  scroll: { padding: SPACING.lg, gap: SPACING.xl, flexGrow: 1 },
  header: { gap: SPACING.xs },
  stepLabel: { color: COLORS.textMuted, fontSize: 13, fontWeight: "600" },
  title: { fontSize: 26, fontWeight: "700", color: COLORS.text, letterSpacing: -0.5 },
  field: { gap: SPACING.sm },
  label: { color: COLORS.textMuted, fontSize: 13, fontWeight: "600", textTransform: "uppercase", letterSpacing: 0.5 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: SPACING.sm },
  chip: {
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: RADIUS.full,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  chipSelected: { borderColor: COLORS.primaryLight, backgroundColor: COLORS.primary },
  chipText: { color: COLORS.textMuted, fontSize: 15, fontWeight: "500" },
  chipTextSelected: { color: COLORS.white, fontWeight: "700" },
  rangeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.md,
  },
  rangeSide: { flex: 1, gap: SPACING.xs },
  rangeLabel: { color: COLORS.textSubtle, fontSize: 12, textAlign: "center" },
  rangeSep: { color: COLORS.textMuted, fontSize: 15, fontWeight: "600" },
  stepper: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    overflow: "hidden",
  },
  stepBtn: { flex: 1, alignItems: "center", paddingVertical: SPACING.sm },
  stepBtnText: { color: COLORS.primaryLight, fontSize: 20, fontWeight: "300" },
  stepValue: { flex: 1, textAlign: "center", color: COLORS.text, fontSize: 18, fontWeight: "700" },
  distanceRow: { flexDirection: "row", gap: SPACING.sm, flexWrap: "wrap" },
  distBtn: {
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: RADIUS.full,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  distBtnSelected: { borderColor: COLORS.primaryLight, backgroundColor: COLORS.primary },
  distBtnText: { color: COLORS.textMuted, fontSize: 14, fontWeight: "500" },
  distBtnTextSelected: { color: COLORS.white, fontWeight: "700" },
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
