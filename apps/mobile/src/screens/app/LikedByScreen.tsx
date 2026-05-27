import { useCallback, useEffect, useState } from "react";
import {
  View,
  Text,
  FlatList,
  Image,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { AppStackParamList } from "@/navigation/AppNavigator";
import { api } from "@/services/api";
import { formatRelativeTime } from "@/utils/format";
import { COLORS, SPACING, RADIUS } from "@/utils/theme";

interface LikedByUser {
  userId: string;
  name: string;
  age: number;
  photoUrl: string | null;
  likedAt: string;
}

type Props = NativeStackScreenProps<AppStackParamList, "LikedBy">;

export default function LikedByScreen({ navigation }: Props) {
  const [users, setUsers] = useState<LikedByUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [swiping, setSwiping] = useState<string | null>(null);

  const fetchLikedBy = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.get<LikedByUser[]>("/premium/liked-me");
      setUsers(data);
    } catch {}
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchLikedBy();
  }, []);

  const handleLikeBack = async (user: LikedByUser) => {
    setSwiping(user.userId);
    try {
      const result = await api.post<{ match: { id: string; rapidFireSession?: { id: string } } | null }>(
        "/swipe",
        { targetId: user.userId, action: "LIKE" }
      );
      if (result.match?.rapidFireSession) {
        navigation.navigate("RapidFire", {
          sessionId: result.match.rapidFireSession.id,
          matchId: result.match.id,
          otherName: user.name.split(" ")[0],
        });
      } else {
        Alert.alert("Liked! 💜", `You liked ${user.name.split(" ")[0]} back.`);
        setUsers((prev) => prev.filter((u) => u.userId !== user.userId));
      }
    } catch (e: any) {
      Alert.alert("Error", e?.message ?? "Please try again");
    }
    setSwiping(null);
  };

  const handlePass = async (user: LikedByUser) => {
    setSwiping(user.userId);
    try {
      await api.post("/swipe", { targetId: user.userId, action: "PASS" });
      setUsers((prev) => prev.filter((u) => u.userId !== user.userId));
    } catch {}
    setSwiping(null);
  };

  const renderItem = ({ item }: { item: LikedByUser }) => {
    const busy = swiping === item.userId;
    return (
      <View style={styles.card}>
        {item.photoUrl ? (
          <Image source={{ uri: item.photoUrl }} style={styles.photo} />
        ) : (
          <View style={[styles.photo, styles.photoPlaceholder]}>
            <Text style={styles.photoInitial}>{item.name[0]}</Text>
          </View>
        )}
        <View style={styles.info}>
          <Text style={styles.name}>
            {item.name}, {item.age}
          </Text>
          <Text style={styles.time}>{formatRelativeTime(item.likedAt)}</Text>
        </View>
        <View style={styles.actions}>
          <TouchableOpacity
            style={[styles.passBtn, busy && styles.btnDisabled]}
            onPress={() => handlePass(item)}
            disabled={!!swiping}
          >
            <Text style={styles.passBtnText}>✕</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.likeBtn, busy && styles.btnDisabled]}
            onPress={() => handleLikeBack(item)}
            disabled={!!swiping}
          >
            {busy ? (
              <ActivityIndicator size="small" color={COLORS.white} />
            ) : (
              <Text style={styles.likeBtnText}>💜</Text>
            )}
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Text style={styles.backText}>←</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Liked you</Text>
        <View style={{ width: 36 }} />
      </View>

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={COLORS.primaryLight} />
        </View>
      ) : (
        <FlatList
          data={users}
          keyExtractor={(u) => u.userId}
          renderItem={renderItem}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          contentContainerStyle={
            users.length === 0 ? styles.emptyContainer : { paddingVertical: SPACING.sm }
          }
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={styles.emptyIcon}>💜</Text>
              <Text style={styles.emptyTitle}>Nobody yet</Text>
              <Text style={styles.emptySub}>
                Keep discovering — your likes will show up here
              </Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.background },
  centered: { flex: 1, justifyContent: "center", alignItems: "center" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  backBtn: { width: 36, height: 36, justifyContent: "center" },
  backText: { color: COLORS.text, fontSize: 22 },
  title: { color: COLORS.text, fontSize: 17, fontWeight: "700" },

  card: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    gap: SPACING.md,
  },
  photo: { width: 60, height: 60, borderRadius: 30 },
  photoPlaceholder: {
    backgroundColor: COLORS.surfaceLight,
    alignItems: "center",
    justifyContent: "center",
  },
  photoInitial: { color: COLORS.textMuted, fontSize: 24, fontWeight: "700" },
  info: { flex: 1, gap: 4 },
  name: { color: COLORS.text, fontSize: 16, fontWeight: "700" },
  time: { color: COLORS.textSubtle, fontSize: 12 },

  actions: { flexDirection: "row", gap: SPACING.sm },
  passBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.surfaceLight,
    alignItems: "center",
    justifyContent: "center",
  },
  passBtnText: { color: COLORS.textMuted, fontSize: 16 },
  likeBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  likeBtnText: { fontSize: 18 },
  btnDisabled: { opacity: 0.4 },

  separator: {
    height: 1,
    backgroundColor: COLORS.border,
    marginLeft: SPACING.lg + 60 + SPACING.md,
  },
  emptyContainer: { flexGrow: 1, justifyContent: "center" },
  empty: { alignItems: "center", gap: SPACING.sm, paddingTop: SPACING.xxl },
  emptyIcon: { fontSize: 48 },
  emptyTitle: { color: COLORS.text, fontSize: 18, fontWeight: "700" },
  emptySub: {
    color: COLORS.textMuted,
    fontSize: 14,
    textAlign: "center",
    paddingHorizontal: SPACING.xl,
  },
});
