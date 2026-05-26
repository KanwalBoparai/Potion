import { useState, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { AuthStackParamList } from "@/navigation/AuthNavigator";
import { api } from "@/services/api";
import ProgressBar from "@/components/ProgressBar";
import { COLORS, SPACING, RADIUS } from "@/utils/theme";

type Props = NativeStackScreenProps<AuthStackParamList, "OnboardingBio">;

interface Interest {
  id: string;
  name: string;
  category: string;
}

const BIO_MAX = 500;

export default function OnboardingBioScreen({ navigation }: Props) {
  const [bio, setBio] = useState("");
  const [interests, setInterests] = useState<Interest[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .get<Interest[]>("/profile/interests-list")
      .then(setInterests)
      .catch(() => setError("Couldn't load interests."))
      .finally(() => setFetching(false));
  }, []);

  const toggleInterest = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else if (next.size < 20) {
        next.add(id);
      }
      return next;
    });
  };

  // Group interests by category
  const grouped = interests.reduce<Record<string, Interest[]>>((acc, i) => {
    (acc[i.category] ??= []).push(i);
    return acc;
  }, {});

  const handleNext = async () => {
    if (loading) return;
    setError(null);
    setLoading(true);

    try {
      await Promise.all([
        api.patch("/profile/bio", { bio: bio.trim() || undefined }),
        selected.size > 0 &&
          api.put("/profile/interests", { interestIds: [...selected] }),
      ]);
      navigation.navigate("OnboardingPrompts");
    } catch (e: any) {
      setError(e.message ?? "Something went wrong.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
      >
        <ProgressBar step={3} total={4} />

        <View style={styles.header}>
          <Text style={styles.stepLabel}>Step 3 of 4</Text>
          <Text style={styles.title}>Your vibe</Text>
        </View>

        {/* Bio */}
        <View style={styles.field}>
          <Text style={styles.label}>Bio <Text style={styles.optional}>(optional)</Text></Text>
          <TextInput
            style={styles.bioInput}
            value={bio}
            onChangeText={(t) => setBio(t.slice(0, BIO_MAX))}
            placeholder="What makes you, you?"
            placeholderTextColor={COLORS.textSubtle}
            multiline
            maxLength={BIO_MAX}
            textAlignVertical="top"
          />
          <Text style={styles.charCount}>{bio.length}/{BIO_MAX}</Text>
        </View>

        {/* Interests */}
        <View style={styles.field}>
          <Text style={styles.label}>
            Interests <Text style={styles.optional}>(optional, up to 20)</Text>
          </Text>

          {fetching ? (
            <ActivityIndicator color={COLORS.primaryLight} />
          ) : (
            Object.entries(grouped).map(([category, items]) => (
              <View key={category} style={styles.category}>
                <Text style={styles.categoryLabel}>{category}</Text>
                <View style={styles.chips}>
                  {items.map((interest) => {
                    const isSelected = selected.has(interest.id);
                    return (
                      <TouchableOpacity
                        key={interest.id}
                        style={[styles.chip, isSelected && styles.chipSelected]}
                        onPress={() => toggleInterest(interest.id)}
                        activeOpacity={0.7}
                      >
                        <Text
                          style={[
                            styles.chipText,
                            isSelected && styles.chipTextSelected,
                          ]}
                        >
                          {interest.name}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            ))
          )}
        </View>

        {error && <Text style={styles.error}>{error}</Text>}

        <TouchableOpacity
          style={[styles.button, loading && styles.buttonDisabled]}
          onPress={handleNext}
          disabled={loading}
          activeOpacity={0.8}
        >
          {loading ? (
            <ActivityIndicator color={COLORS.white} />
          ) : (
            <Text style={styles.buttonText}>Next →</Text>
          )}
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.background },
  scroll: { padding: SPACING.lg, gap: SPACING.xl },
  header: { gap: SPACING.xs },
  stepLabel: { color: COLORS.textMuted, fontSize: 13, fontWeight: "600" },
  title: { fontSize: 26, fontWeight: "700", color: COLORS.text, letterSpacing: -0.5 },
  field: { gap: SPACING.sm },
  label: { color: COLORS.textMuted, fontSize: 13, fontWeight: "600", textTransform: "uppercase", letterSpacing: 0.5 },
  optional: { color: COLORS.textSubtle, fontWeight: "400", textTransform: "none" },
  bioInput: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    padding: SPACING.md,
    color: COLORS.text,
    fontSize: 16,
    minHeight: 100,
    lineHeight: 22,
  },
  charCount: { color: COLORS.textSubtle, fontSize: 12, textAlign: "right" },
  category: { gap: SPACING.xs, marginBottom: SPACING.sm },
  categoryLabel: { color: COLORS.textSubtle, fontSize: 12, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.8 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: SPACING.xs },
  chip: {
    paddingHorizontal: SPACING.sm + 2,
    paddingVertical: 6,
    borderRadius: RADIUS.full,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  chipSelected: { borderColor: COLORS.primaryLight, backgroundColor: COLORS.primary },
  chipText: { color: COLORS.textMuted, fontSize: 14 },
  chipTextSelected: { color: COLORS.white, fontWeight: "600" },
  error: { color: COLORS.error, fontSize: 14, textAlign: "center" },
  button: {
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.md,
    paddingVertical: SPACING.md,
    alignItems: "center",
    height: 54,
    justifyContent: "center",
  },
  buttonDisabled: { opacity: 0.45 },
  buttonText: { color: COLORS.white, fontSize: 17, fontWeight: "700" },
});
