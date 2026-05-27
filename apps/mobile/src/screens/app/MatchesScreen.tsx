import { useCallback, useEffect, useState } from "react";
import {
  View,
  Text,
  FlatList,
  Image,
  TouchableOpacity,
  StyleSheet,
  RefreshControl,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { AppStackParamList } from "@/navigation/AppNavigator";
import { api } from "@/services/api";
import { formatRelativeTime } from "@/utils/format";
import { COLORS, SPACING, RADIUS } from "@/utils/theme";

interface MatchItem {
  matchId: string;
  status: string;
  chatUnlockedAt: string | null;
  updatedAt: string;
  other: { id: string; name: string; age: number; photoUrl: string | null };
  rapidFire: { id: string; status: string } | null;
  lastMessage: { text: string; createdAt: string; senderId: string } | null;
}

const STATUS_LABEL: Record<string, string> = {
  PENDING_RAPIDFIRE: "Rapid-fire pending 🎯",
  RAPIDFIRE_IN_PROGRESS: "In rapid-fire ⚡",
  CHAT_UNLOCKED: "Chat unlocked 💬",
  REJECTED: "Passed",
};

type Nav = NativeStackNavigationProp<AppStackParamList>;

export default function MatchesScreen() {
  const navigation = useNavigation<Nav>();
  const [matches, setMatches] = useState<MatchItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetch = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const data = await api.get<MatchItem[]>("/matches");
      setMatches(data);
    } catch {
      // keep stale data
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { fetch(); }, []);

  const handlePress = (item: MatchItem) => {
    if (
      item.rapidFire &&
      (item.status === "PENDING_RAPIDFIRE" || item.status === "RAPIDFIRE_IN_PROGRESS")
    ) {
      navigation.navigate("RapidFire", {
        sessionId: item.rapidFire.id,
        matchId: item.matchId,
        otherName: item.other.name,
      });
    }
    // Chat navigation added in Phase 4
  };

  const renderItem = ({ item }: { item: MatchItem }) => (
    <TouchableOpacity style={styles.row} activeOpacity={0.7} onPress={() => handlePress(item)}>
      <View style={styles.avatarWrap}>
        {item.other.photoUrl ? (
          <Image source={{ uri: item.other.photoUrl }} style={styles.avatar} />
        ) : (
          <View style={[styles.avatar, styles.avatarPlaceholder]} />
        )}
        {item.status === "RAPIDFIRE_IN_PROGRESS" && (
          <View style={styles.activeDot} />
        )}
      </View>

      <View style={styles.content}>
        <View style={styles.topRow}>
          <Text style={styles.name}>{item.other.name}, {item.other.age}</Text>
          <Text style={styles.time}>{formatRelativeTime(item.updatedAt)}</Text>
        </View>
        <Text style={styles.status} numberOfLines={1}>
          {item.lastMessage?.text ?? STATUS_LABEL[item.status] ?? item.status}
        </Text>
      </View>
    </TouchableOpacity>
  );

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
        <Text style={styles.title}>Matches</Text>
      </View>

      <FlatList
        data={matches}
        keyExtractor={(item) => item.matchId}
        renderItem={renderItem}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => { setRefreshing(true); fetch(true); }}
            tintColor={COLORS.primaryLight}
          />
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyIcon}>💜</Text>
            <Text style={styles.emptyTitle}>No matches yet</Text>
            <Text style={styles.emptySub}>Keep swiping — your people are out there</Text>
          </View>
        }
        contentContainerStyle={matches.length === 0 ? styles.emptyContainer : undefined}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.background },
  centered: { flex: 1, backgroundColor: COLORS.background, justifyContent: "center", alignItems: "center" },
  header: { paddingHorizontal: SPACING.lg, paddingVertical: SPACING.md },
  title: { color: COLORS.text, fontSize: 28, fontWeight: "800", letterSpacing: -0.5 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    gap: SPACING.md,
  },
  avatarWrap: { position: "relative" },
  avatar: { width: 56, height: 56, borderRadius: 28 },
  avatarPlaceholder: { backgroundColor: COLORS.surfaceLight },
  activeDot: {
    position: "absolute",
    bottom: 2,
    right: 2,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: COLORS.success,
    borderWidth: 2,
    borderColor: COLORS.background,
  },
  content: { flex: 1, gap: 2 },
  topRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  name: { color: COLORS.text, fontSize: 16, fontWeight: "700" },
  time: { color: COLORS.textSubtle, fontSize: 12 },
  status: { color: COLORS.textMuted, fontSize: 14 },
  separator: { height: 1, backgroundColor: COLORS.border, marginLeft: SPACING.lg + 56 + SPACING.md },
  empty: { alignItems: "center", gap: SPACING.sm, paddingTop: SPACING.xxl },
  emptyContainer: { flexGrow: 1, justifyContent: "center" },
  emptyIcon: { fontSize: 48 },
  emptyTitle: { color: COLORS.text, fontSize: 18, fontWeight: "700" },
  emptySub: { color: COLORS.textMuted, fontSize: 14, textAlign: "center", paddingHorizontal: SPACING.xl },
});
