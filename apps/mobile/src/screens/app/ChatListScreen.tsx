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

interface ChatItem {
  matchId: string;
  other: { id: string; name: string; photoUrl: string | null };
  lastMessage: {
    text: string;
    senderId: string;
    readAt: string | null;
    createdAt: string;
  } | null;
  unreadCount: number;
  updatedAt: string;
}

type Nav = NativeStackNavigationProp<AppStackParamList>;

export default function ChatListScreen() {
  const navigation = useNavigation<Nav>();
  const [chats, setChats] = useState<ChatItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetch = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const data = await api.get<ChatItem[]>("/chat");
      setChats(data);
    } catch {}
    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => { fetch(); }, []);

  const renderItem = ({ item }: { item: ChatItem }) => (
    <TouchableOpacity
      style={styles.row}
      activeOpacity={0.7}
      onPress={() =>
        navigation.navigate("ChatDetail", {
          matchId: item.matchId,
          otherName: item.other.name,
          otherPhotoUrl: item.other.photoUrl,
        })
      }
    >
      <View style={styles.avatarWrap}>
        {item.other.photoUrl ? (
          <Image source={{ uri: item.other.photoUrl }} style={styles.avatar} />
        ) : (
          <View style={[styles.avatar, styles.avatarPlaceholder]}>
            <Text style={styles.avatarInitial}>
              {item.other.name[0].toUpperCase()}
            </Text>
          </View>
        )}
        {item.unreadCount > 0 && (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>
              {item.unreadCount > 9 ? "9+" : item.unreadCount}
            </Text>
          </View>
        )}
      </View>

      <View style={styles.content}>
        <View style={styles.topRow}>
          <Text
            style={[
              styles.name,
              item.unreadCount > 0 && styles.nameUnread,
            ]}
          >
            {item.other.name}
          </Text>
          <Text style={styles.time}>{formatRelativeTime(item.updatedAt)}</Text>
        </View>
        <Text
          style={[
            styles.preview,
            item.unreadCount > 0 && styles.previewUnread,
          ]}
          numberOfLines={1}
        >
          {item.lastMessage?.text ?? "Chat unlocked 💜"}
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
        <Text style={styles.title}>Messages</Text>
      </View>

      <FlatList
        data={chats}
        keyExtractor={(c) => c.matchId}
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
            <Text style={styles.emptyIcon}>💬</Text>
            <Text style={styles.emptyTitle}>No messages yet</Text>
            <Text style={styles.emptySub}>
              Win a rapid-fire round to unlock chat
            </Text>
          </View>
        }
        contentContainerStyle={chats.length === 0 ? styles.emptyContainer : undefined}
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
  avatarPlaceholder: {
    backgroundColor: COLORS.surfaceLight,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarInitial: { color: COLORS.textMuted, fontSize: 22, fontWeight: "700" },
  badge: {
    position: "absolute",
    top: -2,
    right: -2,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 3,
    borderWidth: 2,
    borderColor: COLORS.background,
  },
  badgeText: { color: COLORS.white, fontSize: 10, fontWeight: "800" },
  content: { flex: 1, gap: 3 },
  topRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  name: { color: COLORS.text, fontSize: 16, fontWeight: "600" },
  nameUnread: { fontWeight: "800" },
  time: { color: COLORS.textSubtle, fontSize: 12 },
  preview: { color: COLORS.textMuted, fontSize: 14 },
  previewUnread: { color: COLORS.text, fontWeight: "600" },
  separator: {
    height: 1,
    backgroundColor: COLORS.border,
    marginLeft: SPACING.lg + 56 + SPACING.md,
  },
  empty: { alignItems: "center", gap: SPACING.sm, paddingTop: SPACING.xxl },
  emptyContainer: { flexGrow: 1, justifyContent: "center" },
  emptyIcon: { fontSize: 48 },
  emptyTitle: { color: COLORS.text, fontSize: 18, fontWeight: "700" },
  emptySub: { color: COLORS.textMuted, fontSize: 14, textAlign: "center", paddingHorizontal: SPACING.xl },
});
