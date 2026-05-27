import { useCallback, useEffect, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  Image,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { AppStackParamList } from "@/navigation/AppNavigator";
import { api } from "@/services/api";
import { useAuthStore } from "@/stores/authStore";
import { COLORS, SPACING, RADIUS } from "@/utils/theme";
import { MATCHING } from "@potion/shared";

interface PremiumStatus {
  tier: "FREE" | "POTION_PLUS";
  expiresAt: string | null;
  usage: {
    likesToday: number;
    likeLimit: number | null;
    rapidFireToday: number;
    rapidFireLimit: number | null;
  };
}

interface Photo {
  id: string;
  url: string;
  order: number;
}

interface UserProfile {
  id: string;
  phone: string;
  premiumTier: "FREE" | "POTION_PLUS";
  profile: {
    name: string;
    bio: string | null;
    birthdate: string;
    interests: Array<{ interest: { name: string; category: string } }>;
  } | null;
  photos: Photo[];
}

type Nav = NativeStackNavigationProp<AppStackParamList>;

export default function ProfileScreen() {
  const navigation = useNavigation<Nav>();
  const logout = useAuthStore((s) => s.logout);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [status, setStatus] = useState<PremiumStatus | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [me, premiumStatus] = await Promise.all([
        api.get<UserProfile>("/auth/me"),
        api.get<PremiumStatus>("/premium/status"),
      ]);
      setProfile(me);
      setStatus(premiumStatus);
    } catch {}
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, []);

  const handleLogout = () => {
    Alert.alert("Log out", "Are you sure you want to log out?", [
      { text: "Cancel", style: "cancel" },
      { text: "Log out", style: "destructive", onPress: () => logout() },
    ]);
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={COLORS.primaryLight} />
        </View>
      </SafeAreaView>
    );
  }

  const age = profile?.profile
    ? (() => {
        const birth = new Date(profile.profile.birthdate);
        const today = new Date();
        const hadBday =
          today >= new Date(today.getFullYear(), birth.getMonth(), birth.getDate());
        return today.getFullYear() - birth.getFullYear() - (hadBday ? 0 : 1);
      })()
    : null;

  const isPlus = status?.tier === "POTION_PLUS";

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>Profile</Text>
        </View>

        {/* Photo strip */}
        {profile?.photos && profile.photos.length > 0 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.photoStrip}
          >
            {profile.photos.map((p) => (
              <Image key={p.id} source={{ uri: p.url }} style={styles.photo} />
            ))}
          </ScrollView>
        )}

        {/* Name + bio */}
        {profile?.profile && (
          <View style={styles.section}>
            <Text style={styles.name}>
              {profile.profile.name}
              {age !== null ? `, ${age}` : ""}
            </Text>
            {profile.profile.bio ? (
              <Text style={styles.bio}>{profile.profile.bio}</Text>
            ) : null}
          </View>
        )}

        {/* Interests */}
        {profile?.profile?.interests && profile.profile.interests.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>Interests</Text>
            <View style={styles.tags}>
              {profile.profile.interests.map((ui) => (
                <View key={ui.interest.name} style={styles.tag}>
                  <Text style={styles.tagText}>{ui.interest.name}</Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* Premium card */}
        {status && (
          <View style={styles.section}>
            {isPlus ? (
              <View style={styles.plusCard}>
                <View style={styles.plusCardTop}>
                  <Text style={styles.plusLabel}>✨ Potion Plus</Text>
                  {status.expiresAt && (
                    <Text style={styles.plusExpiry}>
                      Renews {new Date(status.expiresAt).toLocaleDateString()}
                    </Text>
                  )}
                </View>
                <Text style={styles.plusSub}>Unlimited likes · Full Love Guru · See who liked you</Text>
                <TouchableOpacity
                  style={styles.likedByBtn}
                  onPress={() => navigation.navigate("LikedBy")}
                >
                  <Text style={styles.likedByBtnText}>💜 See who liked you</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.freeCard}>
                <View style={styles.freeCardTop}>
                  <Text style={styles.freeLabel}>Free plan</Text>
                  <View style={styles.usage}>
                    <Text style={styles.usageStat}>
                      {status.usage.likesToday}/{MATCHING.FREE_DAILY_LIMIT} likes today
                    </Text>
                    <Text style={styles.usageStat}>
                      {status.usage.rapidFireToday}/{MATCHING.FREE_RAPIDFIRE_LIMIT} rapid-fire today
                    </Text>
                  </View>
                </View>
                <TouchableOpacity
                  style={styles.upgradeBtn}
                  onPress={() => navigation.navigate("Premium")}
                >
                  <Text style={styles.upgradeBtnText}>✨ Upgrade to Potion Plus</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        )}

        {/* Settings */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Account</Text>
          <TouchableOpacity style={styles.settingsRow} onPress={handleLogout}>
            <Text style={styles.settingsRowText}>Log out</Text>
            <Text style={styles.settingsRowChevron}>›</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.background },
  centered: { flex: 1, justifyContent: "center", alignItems: "center" },
  scroll: { paddingBottom: SPACING.xxl },

  header: { paddingHorizontal: SPACING.lg, paddingTop: SPACING.md, paddingBottom: SPACING.sm },
  title: { color: COLORS.text, fontSize: 28, fontWeight: "800", letterSpacing: -0.5 },

  photoStrip: { paddingHorizontal: SPACING.lg, gap: SPACING.sm, paddingBottom: SPACING.md },
  photo: { width: 120, height: 160, borderRadius: RADIUS.md },

  section: { paddingHorizontal: SPACING.lg, marginBottom: SPACING.lg },
  sectionLabel: {
    color: COLORS.textSubtle,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.8,
    textTransform: "uppercase",
    marginBottom: SPACING.sm,
  },

  name: { color: COLORS.text, fontSize: 24, fontWeight: "800" },
  bio: { color: COLORS.textMuted, fontSize: 15, lineHeight: 22, marginTop: SPACING.xs },

  tags: { flexDirection: "row", flexWrap: "wrap", gap: SPACING.xs },
  tag: {
    backgroundColor: COLORS.surfaceLight,
    borderRadius: RADIUS.full,
    paddingHorizontal: SPACING.sm,
    paddingVertical: 4,
  },
  tagText: { color: COLORS.textMuted, fontSize: 13 },

  plusCard: {
    backgroundColor: COLORS.primaryDark,
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    gap: SPACING.sm,
    borderWidth: 1,
    borderColor: COLORS.primary,
  },
  plusCardTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  plusLabel: { color: COLORS.primaryLight, fontSize: 16, fontWeight: "800" },
  plusExpiry: { color: COLORS.primaryLight, fontSize: 12, opacity: 0.7 },
  plusSub: { color: COLORS.primaryLight, fontSize: 13, opacity: 0.8 },
  likedByBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.md,
    paddingVertical: SPACING.sm,
    alignItems: "center",
  },
  likedByBtnText: { color: COLORS.white, fontSize: 15, fontWeight: "700" },

  freeCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    gap: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  freeCardTop: { gap: SPACING.xs },
  freeLabel: { color: COLORS.textMuted, fontSize: 14, fontWeight: "600" },
  usage: { gap: 2 },
  usageStat: { color: COLORS.textSubtle, fontSize: 13 },
  upgradeBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.md,
    paddingVertical: SPACING.sm,
    alignItems: "center",
  },
  upgradeBtnText: { color: COLORS.white, fontSize: 15, fontWeight: "800" },

  settingsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  settingsRowText: { color: COLORS.error, fontSize: 16 },
  settingsRowChevron: { color: COLORS.textSubtle, fontSize: 18 },
});
