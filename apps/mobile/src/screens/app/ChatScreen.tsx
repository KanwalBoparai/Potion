import { useCallback, useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  withSequence,
} from "react-native-reanimated";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { AppStackParamList } from "@/navigation/AppNavigator";
import { api } from "@/services/api";
import { useAuthStore } from "@/stores/authStore";
import { useChat, type Message } from "@/hooks/useChat";
import MessageBubble from "@/components/MessageBubble";
import LoveGuruPanel from "@/components/LoveGuruPanel";
import { COLORS, SPACING, RADIUS } from "@/utils/theme";

type Props = NativeStackScreenProps<AppStackParamList, "ChatDetail">;

const MSG_TIMESTAMP_GAP_MS = 5 * 60 * 1000; // show timestamp if gap > 5 min

function TypingIndicator() {
  const dot1 = useSharedValue(0.4);
  const dot2 = useSharedValue(0.4);
  const dot3 = useSharedValue(0.4);

  useEffect(() => {
    const anim = (sv: typeof dot1, delay: number) => {
      sv.value = withRepeat(
        withSequence(
          withTiming(1, { duration: 400 }),
          withTiming(0.4, { duration: 400 })
        ),
        -1,
        false
      );
    };
    setTimeout(() => anim(dot1, 0), 0);
    setTimeout(() => anim(dot2, 150), 150);
    setTimeout(() => anim(dot3, 300), 300);
  }, []);

  const s1 = useAnimatedStyle(() => ({ opacity: dot1.value }));
  const s2 = useAnimatedStyle(() => ({ opacity: dot2.value }));
  const s3 = useAnimatedStyle(() => ({ opacity: dot3.value }));

  return (
    <View style={typingStyles.row}>
      <View style={typingStyles.bubble}>
        <Animated.Text style={[typingStyles.dot, s1]}>●</Animated.Text>
        <Animated.Text style={[typingStyles.dot, s2]}>●</Animated.Text>
        <Animated.Text style={[typingStyles.dot, s3]}>●</Animated.Text>
      </View>
    </View>
  );
}

const typingStyles = StyleSheet.create({
  row: { paddingHorizontal: SPACING.md, marginVertical: 2 },
  bubble: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    borderBottomLeftRadius: 4,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    flexDirection: "row",
    gap: 3,
    alignSelf: "flex-start",
  },
  dot: { color: COLORS.textMuted, fontSize: 10 },
});

export default function ChatScreen({ navigation, route }: Props) {
  const { matchId, otherName, otherPhotoUrl } = route.params;
  const userId = useAuthStore((s) => s.user?.id ?? "");

  const { messages, isOtherTyping, sendMessage, handleTyping, prependHistory } =
    useChat(matchId, userId);

  const [text, setText] = useState("");
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [guruOpen, setGuruOpen] = useState(false);
  const listRef = useRef<FlatList>(null);

  // Load initial message history from REST
  useEffect(() => {
    api
      .get<{ data: Message[]; hasMore: boolean }>(
        `/chat/${matchId}/messages?limit=50`
      )
      .then((res) => {
        prependHistory(res.data);
        setHasMore(res.hasMore);
      })
      .catch(() => {})
      .finally(() => setLoadingHistory(false));
  }, [matchId]);

  const loadMore = useCallback(async () => {
    if (loadingMore || !hasMore || messages.length === 0) return;
    setLoadingMore(true);

    const oldest = messages[messages.length - 1];
    try {
      const res = await api.get<{ data: Message[]; hasMore: boolean }>(
        `/chat/${matchId}/messages?before=${oldest.id}&limit=50`
      );
      prependHistory(res.data);
      setHasMore(res.hasMore);
    } catch {}

    setLoadingMore(false);
  }, [matchId, messages, loadingMore, hasMore]);

  const handleSend = () => {
    const trimmed = text.trim();
    if (!trimmed) return;
    sendMessage(trimmed);
    setText("");
  };

  // Show timestamp if gap > 5 min between messages
  const shouldShowTimestamp = (index: number): boolean => {
    if (index === messages.length - 1) return true;
    const curr = new Date(messages[index].createdAt).getTime();
    const next = new Date(messages[index + 1].createdAt).getTime();
    return curr - next > MSG_TIMESTAMP_GAP_MS;
  };

  const renderItem = ({ item, index }: { item: Message; index: number }) => (
    <MessageBubble
      message={item}
      isMe={item.senderId === userId}
      showTimestamp={shouldShowTimestamp(index)}
    />
  );

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Text style={styles.backText}>←</Text>
        </TouchableOpacity>
        <Text style={styles.headerName}>{otherName}</Text>
        <TouchableOpacity
          style={styles.guruBtn}
          onPress={() => setGuruOpen((v) => !v)}
          activeOpacity={0.7}
        >
          <Text style={[styles.guruBtnText, guruOpen && styles.guruBtnActive]}>✨</Text>
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1 }}
        keyboardVerticalOffset={0}
      >
        {loadingHistory ? (
          <View style={styles.centered}>
            <ActivityIndicator color={COLORS.primaryLight} />
          </View>
        ) : (
          <FlatList
            ref={listRef}
            data={messages}
            keyExtractor={(m) => m.id}
            renderItem={renderItem}
            inverted
            onEndReached={loadMore}
            onEndReachedThreshold={0.3}
            ListHeaderComponent={isOtherTyping ? <TypingIndicator /> : null}
            ListFooterComponent={
              loadingMore ? (
                <ActivityIndicator
                  color={COLORS.primaryLight}
                  style={{ padding: SPACING.md }}
                />
              ) : null
            }
            contentContainerStyle={{ paddingVertical: SPACING.sm }}
          />
        )}

        {/* Love Guru collapsible panel */}
        <LoveGuruPanel
          matchId={matchId}
          open={guruOpen}
          onInsertText={(t) => setText((prev) => (prev ? `${prev} ${t}` : t))}
          onClose={() => setGuruOpen(false)}
        />

        {/* Input bar */}
        <View style={styles.inputBar}>
          <TextInput
            style={styles.input}
            value={text}
            onChangeText={(t) => {
              setText(t);
              if (t.length > 0) handleTyping();
            }}
            placeholder={`Message ${otherName}…`}
            placeholderTextColor={COLORS.textSubtle}
            multiline
            maxLength={1000}
            returnKeyType="default"
          />
          <TouchableOpacity
            style={[styles.sendBtn, !text.trim() && styles.sendBtnDisabled]}
            onPress={handleSend}
            disabled={!text.trim()}
            activeOpacity={0.8}
          >
            <Text style={styles.sendBtnText}>↑</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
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
  headerName: { color: COLORS.text, fontSize: 17, fontWeight: "700" },
  guruBtn: { width: 36, height: 36, alignItems: "center", justifyContent: "center" },
  guruBtnText: { fontSize: 20, opacity: 0.5 },
  guruBtnActive: { opacity: 1 },
  inputBar: {
    flexDirection: "row",
    alignItems: "flex-end",
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    paddingBottom: SPACING.lg,
    gap: SPACING.sm,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    backgroundColor: COLORS.background,
  },
  input: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    color: COLORS.text,
    fontSize: 16,
    maxHeight: 120,
    borderWidth: 1.5,
    borderColor: COLORS.border,
  },
  sendBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  sendBtnDisabled: { opacity: 0.35 },
  sendBtnText: { color: COLORS.white, fontSize: 20, fontWeight: "700" },
});
