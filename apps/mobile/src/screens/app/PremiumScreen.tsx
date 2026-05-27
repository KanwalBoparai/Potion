import { useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { AppStackParamList } from "@/navigation/AppNavigator";
import { purchasePotionPlus, restorePurchases, isActive } from "@/services/purchases";
import { PREMIUM } from "@potion/shared";
import { COLORS, SPACING, RADIUS } from "@/utils/theme";

type Props = NativeStackScreenProps<AppStackParamList, "Premium">;

const FEATURES = [
  { emoji: "💜", title: "Unlimited likes", free: "3/day", plus: "Unlimited" },
  { emoji: "⚡", title: "Rapid-fire rounds", free: "1/day", plus: "Unlimited" },
  { emoji: "✨", title: "Love Guru AI coach", free: "Topics only", plus: "Full coaching" },
  { emoji: "👀", title: "See who liked you", free: "—", plus: "Included" },
];

export default function PremiumScreen({ navigation }: Props) {
  const [loading, setLoading] = useState(false);
  const [restoring, setRestoring] = useState(false);

  const handleSubscribe = async () => {
    setLoading(true);
    try {
      const customerInfo = await purchasePotionPlus();
      if (isActive(customerInfo)) {
        Alert.alert("Welcome to Potion Plus! ✨", "Your subscription is now active.", [
          { text: "Let's go", onPress: () => navigation.goBack() },
        ]);
      }
    } catch (e: any) {
      if (!e?.userCancelled) {
        Alert.alert("Purchase failed", e?.message ?? "Please try again.");
      }
    }
    setLoading(false);
  };

  const handleRestore = async () => {
    setRestoring(true);
    try {
      const customerInfo = await restorePurchases();
      if (isActive(customerInfo)) {
        Alert.alert("Restored!", "Your Potion Plus subscription has been restored.", [
          { text: "Continue", onPress: () => navigation.goBack() },
        ]);
      } else {
        Alert.alert("Nothing to restore", "No active Potion Plus subscription found.");
      }
    } catch {
      Alert.alert("Restore failed", "Please try again.");
    }
    setRestoring(false);
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Text style={styles.backText}>←</Text>
        </TouchableOpacity>
        <View style={{ flex: 1 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Hero */}
        <View style={styles.hero}>
          <Text style={styles.heroEmoji}>✨</Text>
          <Text style={styles.heroTitle}>Potion Plus</Text>
          <Text style={styles.heroSub}>
            Unlock everything — unlimited likes, full Love Guru coaching, and see who already liked you.
          </Text>
          <View style={styles.pricePill}>
            <Text style={styles.price}>${PREMIUM.MONTHLY_PRICE_USD}/month</Text>
          </View>
        </View>

        {/* Feature comparison */}
        <View style={styles.table}>
          {/* Column headers */}
          <View style={[styles.tableRow, styles.tableHeader]}>
            <Text style={[styles.tableCell, styles.tableCellFeature, styles.tableHeaderText]}>
              Feature
            </Text>
            <Text style={[styles.tableCell, styles.tableHeaderText]}>Free</Text>
            <Text style={[styles.tableCell, styles.tableHeaderText, styles.plusCol]}>Plus</Text>
          </View>

          {FEATURES.map((f) => (
            <View key={f.title} style={styles.tableRow}>
              <View style={[styles.tableCell, styles.tableCellFeature]}>
                <Text style={styles.featureEmoji}>{f.emoji}</Text>
                <Text style={styles.featureTitle}>{f.title}</Text>
              </View>
              <Text style={[styles.tableCell, styles.freeVal]}>{f.free}</Text>
              <Text style={[styles.tableCell, styles.plusVal]}>{f.plus}</Text>
            </View>
          ))}
        </View>

        {/* Fine print */}
        <Text style={styles.finePrint}>
          Cancel anytime. Subscription auto-renews monthly. Manage in App Store / Play Store settings.
        </Text>
      </ScrollView>

      {/* CTA */}
      <View style={styles.footer}>
        <TouchableOpacity
          style={[styles.subscribeBtn, loading && styles.btnDisabled]}
          onPress={handleSubscribe}
          disabled={loading || restoring}
        >
          {loading ? (
            <ActivityIndicator color={COLORS.white} />
          ) : (
            <Text style={styles.subscribeBtnText}>
              Subscribe for ${PREMIUM.MONTHLY_PRICE_USD}/mo
            </Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          onPress={handleRestore}
          disabled={loading || restoring}
          style={styles.restoreBtn}
        >
          {restoring ? (
            <ActivityIndicator size="small" color={COLORS.textSubtle} />
          ) : (
            <Text style={styles.restoreBtnText}>Restore purchases</Text>
          )}
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.background },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
  },
  backBtn: { width: 36, height: 36, justifyContent: "center" },
  backText: { color: COLORS.text, fontSize: 22 },

  scroll: { paddingHorizontal: SPACING.lg, paddingBottom: SPACING.xxl },

  hero: { alignItems: "center", paddingVertical: SPACING.xl, gap: SPACING.sm },
  heroEmoji: { fontSize: 56 },
  heroTitle: { color: COLORS.text, fontSize: 32, fontWeight: "900", letterSpacing: -1 },
  heroSub: {
    color: COLORS.textMuted,
    fontSize: 15,
    lineHeight: 22,
    textAlign: "center",
    paddingHorizontal: SPACING.md,
  },
  pricePill: {
    backgroundColor: COLORS.primaryDark,
    borderRadius: RADIUS.full,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.xs,
    borderWidth: 1,
    borderColor: COLORS.primary,
  },
  price: { color: COLORS.primaryLight, fontSize: 16, fontWeight: "700" },

  table: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: SPACING.md,
  },
  tableRow: {
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  tableHeader: { backgroundColor: COLORS.surfaceLight },
  tableHeaderText: { color: COLORS.textSubtle, fontSize: 11, fontWeight: "700", letterSpacing: 0.5 },
  tableCell: { flex: 1, paddingVertical: SPACING.sm, paddingHorizontal: SPACING.sm },
  tableCellFeature: {
    flex: 2,
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.xs,
  },
  featureEmoji: { fontSize: 16 },
  featureTitle: { color: COLORS.text, fontSize: 13, flex: 1 },
  freeVal: { color: COLORS.textSubtle, fontSize: 12, textAlign: "center" },
  plusCol: { backgroundColor: "rgba(107,33,168,0.15)" },
  plusVal: { color: COLORS.primaryLight, fontSize: 12, fontWeight: "700", textAlign: "center" },

  finePrint: {
    color: COLORS.textSubtle,
    fontSize: 11,
    textAlign: "center",
    lineHeight: 16,
    paddingHorizontal: SPACING.md,
  },

  footer: {
    padding: SPACING.lg,
    paddingBottom: SPACING.xl,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    gap: SPACING.sm,
  },
  subscribeBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.md,
    paddingVertical: SPACING.md,
    alignItems: "center",
  },
  btnDisabled: { opacity: 0.5 },
  subscribeBtnText: { color: COLORS.white, fontSize: 17, fontWeight: "800" },
  restoreBtn: { alignItems: "center", paddingVertical: SPACING.xs },
  restoreBtnText: { color: COLORS.textSubtle, fontSize: 13 },
});
