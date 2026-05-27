import { useCallback, useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { api } from "@/services/api";
import ProfileCard, { type FeedProfile, CARD_H, CARD_W } from "@/components/ProfileCard";
import { COLORS, SPACING, RADIUS } from "@/utils/theme";

const REFETCH_THRESHOLD = 3; // fetch more when ≤ 3 cards remain

export default function DiscoverScreen() {
  const [profiles, setProfiles] = useState<FeedProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetching, setFetching] = useState(false);
  const [empty, setEmpty] = useState(false);
  const [matchAlert, setMatchAlert] = useState<string | null>(null);
  const hasMore = useRef(true);

  const fetchFeed = useCallback(async () => {
    if (fetching || !hasMore.current) return;
    setFetching(true);
    try {
      const res = await api.get<{ data: FeedProfile[]; hasMore: boolean }>("/feed");
      hasMore.current = res.hasMore;
      setProfiles((prev) => {
        const existingIds = new Set(prev.map((p) => p.id));
        const fresh = res.data.filter((p) => !existingIds.has(p.id));
        return [...prev, ...fresh];
      });
      if (res.data.length === 0) setEmpty(true);
    } catch (e: any) {
      // Silently fail — show current stack
    } finally {
      setFetching(false);
      setLoading(false);
    }
  }, [fetching]);

  useEffect(() => {
    fetchFeed();
  }, []);

  const handleSwipe = useCallback(
    async (action: "like" | "pass", profile: FeedProfile) => {
      // Optimistically remove from stack
      setProfiles((prev) => {
        const next = prev.filter((p) => p.id !== profile.id);
        if (next.length <= REFETCH_THRESHOLD) {
          fetchFeed();
        }
        if (next.length === 0) setEmpty(true);
        return next;
      });

      try {
        const res = await api.post<{ match: { id: string } | null }>("/swipe", {
          targetId: profile.id,
          action: action.toUpperCase(),
        });

        if (res.match) {
          setMatchAlert(profile.name);
        }
      } catch (e: any) {
        if (e.statusCode === 429) {
          Alert.alert(
            "Daily limit reached",
            "Upgrade to Potion Plus for unlimited likes.",
            [{ text: "OK" }]
          );
        }
      }
    },
    [fetchFeed]
  );

  const topProfile = profiles[0];
  const nextProfile = profiles[1];

  if (loading) {
    return (
      <SafeAreaView style={styles.centered}>
        <ActivityIndicator size="large" color={COLORS.primaryLight} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Text style={styles.wordmark}>🧪 Potion</Text>
      </View>

      {/* Match celebration banner */}
      {matchAlert && (
        <TouchableOpacity
          style={styles.matchBanner}
          onPress={() => setMatchAlert(null)}
          activeOpacity={0.9}
        >
          <Text style={styles.matchBannerText}>
            💜 It's a match with {matchAlert}! Rapid-fire starting soon…
          </Text>
        </TouchableOpacity>
      )}

      {/* Card stack */}
      <View style={styles.cardArea}>
        {empty && !topProfile ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyIcon}>🔮</Text>
            <Text style={styles.emptyTitle}>You've seen everyone nearby</Text>
            <Text style={styles.emptySub}>Check back later or expand your distance</Text>
            <TouchableOpacity
              style={styles.refreshBtn}
              onPress={() => {
                hasMore.current = true;
                setEmpty(false);
                fetchFeed();
              }}
            >
              <Text style={styles.refreshBtnText}>Refresh</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            {/* Next card (behind) */}
            {nextProfile && (
              <ProfileCard
                key={nextProfile.id}
                profile={nextProfile}
                onSwipe={() => {}}
                isTop={false}
              />
            )}
            {/* Top card */}
            {topProfile && (
              <ProfileCard
                key={topProfile.id}
                profile={topProfile}
                onSwipe={(action) => handleSwipe(action, topProfile)}
                isTop
              />
            )}
          </>
        )}
      </View>

      {/* Action buttons */}
      {topProfile && (
        <View style={styles.buttons}>
          <TouchableOpacity
            style={[styles.actionBtn, styles.passBtn]}
            onPress={() => handleSwipe("pass", topProfile)}
            activeOpacity={0.8}
          >
            <Text style={styles.actionBtnIcon}>✕</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.actionBtn, styles.likeBtn]}
            onPress={() => handleSwipe("like", topProfile)}
            activeOpacity={0.8}
          >
            <Text style={styles.actionBtnIcon}>💜</Text>
          </TouchableOpacity>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.background },
  centered: { flex: 1, backgroundColor: COLORS.background, justifyContent: "center", alignItems: "center" },
  header: {
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm,
  },
  wordmark: { color: COLORS.primaryLight, fontSize: 22, fontWeight: "800" },
  matchBanner: {
    marginHorizontal: SPACING.lg,
    marginBottom: SPACING.sm,
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
  },
  matchBannerText: { color: COLORS.white, fontSize: 14, fontWeight: "600", textAlign: "center" },
  cardArea: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyState: {
    alignItems: "center",
    gap: SPACING.md,
    paddingHorizontal: SPACING.xl,
  },
  emptyIcon: { fontSize: 56 },
  emptyTitle: { color: COLORS.text, fontSize: 20, fontWeight: "700", textAlign: "center" },
  emptySub: { color: COLORS.textMuted, fontSize: 15, textAlign: "center" },
  refreshBtn: {
    marginTop: SPACING.sm,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.full,
    paddingHorizontal: SPACING.xl,
    paddingVertical: SPACING.sm,
    borderWidth: 1.5,
    borderColor: COLORS.border,
  },
  refreshBtnText: { color: COLORS.text, fontSize: 15, fontWeight: "600" },
  buttons: {
    flexDirection: "row",
    justifyContent: "center",
    gap: SPACING.xl,
    paddingVertical: SPACING.lg,
    paddingBottom: SPACING.xl,
  },
  actionBtn: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  passBtn: { backgroundColor: COLORS.surface, borderWidth: 1.5, borderColor: COLORS.error },
  likeBtn: { backgroundColor: COLORS.primary },
  actionBtnIcon: { fontSize: 26 },
});
