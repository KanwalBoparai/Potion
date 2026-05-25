import { useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Animated,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { AppStackParamList } from "@/navigation/AppNavigator";
import { api } from "@/services/api";
import { COLORS, SPACING, RADIUS } from "@/utils/theme";

interface GuruSuggestions {
  topics: string[];
  askOutAdvice: string | null;
  dateIdeas: string[] | null;
  isBasic: boolean;
}

interface Props {
  matchId: string;
  open: boolean;
  onInsertText: (text: string) => void;
  onClose: () => void;
}

const PANEL_HEIGHT = 320;

export default function LoveGuruPanel({ matchId, open, onInsertText, onClose }: Props) {
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const [suggestions, setSuggestions] = useState<GuruSuggestions | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const heightAnim = useRef(new Animated.Value(0)).current;
  // Cache per matchId so re-opens don't re-fetch
  const cacheRef = useRef<GuruSuggestions | null>(null);

  useEffect(() => {
    Animated.timing(heightAnim, {
      toValue: open ? PANEL_HEIGHT : 0,
      duration: 280,
      useNativeDriver: false,
    }).start();

    if (open && !cacheRef.current) {
      fetchSuggestions();
    }
  }, [open]);

  const fetchSuggestions = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.post<GuruSuggestions>(`/guru/${matchId}`, {});
      cacheRef.current = data;
      setSuggestions(data);
    } catch (e: any) {
      setError(e?.message ?? "Failed to load suggestions");
    }
    setLoading(false);
  };

  const handleRefresh = () => {
    cacheRef.current = null;
    setSuggestions(null);
    fetchSuggestions();
  };

  return (
    <Animated.View style={[styles.container, { height: heightAnim }]}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>✨ Love Guru</Text>
        <Text style={styles.headerSub}>Only you can see this</Text>
        <View style={styles.headerActions}>
          <TouchableOpacity onPress={handleRefresh} style={styles.iconBtn} disabled={loading}>
            <Text style={[styles.iconBtnText, loading && { opacity: 0.4 }]}>↻</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={onClose} style={styles.iconBtn}>
            <Text style={styles.iconBtnText}>✕</Text>
          </TouchableOpacity>
        </View>
      </View>

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator color={COLORS.primaryLight} />
          <Text style={styles.loadingText}>Reading the vibes…</Text>
        </View>
      ) : error ? (
        <View style={styles.centered}>
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity onPress={handleRefresh} style={styles.retryBtn}>
            <Text style={styles.retryBtnText}>Try again</Text>
          </TouchableOpacity>
        </View>
      ) : suggestions ? (
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Topics */}
          <Text style={styles.sectionLabel}>💬 Topics to explore</Text>
          {suggestions.topics.map((topic, i) => (
            <TouchableOpacity
              key={i}
              style={styles.topicRow}
              onPress={() => onInsertText(topic)}
              activeOpacity={0.7}
            >
              <Text style={styles.topicText}>{topic}</Text>
              <Text style={styles.topicHint}>tap to use</Text>
            </TouchableOpacity>
          ))}

          {/* Timing + Date ideas — Plus only */}
          {suggestions.isBasic ? (
            <TouchableOpacity
              style={styles.upgradeBanner}
              onPress={() => navigation.navigate("Premium")}
              activeOpacity={0.8}
            >
              <Text style={styles.upgradeBannerText}>
                ✨ Upgrade to Potion Plus for timing advice and personalised date ideas
              </Text>
            </TouchableOpacity>
          ) : (
            <>
              <Text style={[styles.sectionLabel, { marginTop: SPACING.md }]}>⏰ Right moment?</Text>
              <Text style={styles.adviceText}>{suggestions.askOutAdvice}</Text>

              <Text style={[styles.sectionLabel, { marginTop: SPACING.md }]}>📅 Date ideas</Text>
              {(suggestions.dateIdeas ?? []).map((idea, i) => (
                <View key={i} style={styles.ideaRow}>
                  <Text style={styles.ideaBullet}>•</Text>
                  <Text style={styles.ideaText}>{idea}</Text>
                </View>
              ))}
            </>
          )}
        </ScrollView>
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    overflow: "hidden",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: SPACING.md,
    paddingTop: SPACING.sm,
    paddingBottom: SPACING.xs,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    gap: SPACING.xs,
  },
  headerTitle: {
    color: COLORS.primaryLight,
    fontSize: 14,
    fontWeight: "800",
    letterSpacing: 0.3,
  },
  headerSub: {
    color: COLORS.textSubtle,
    fontSize: 11,
    flex: 1,
  },
  headerActions: { flexDirection: "row", gap: SPACING.xs },
  iconBtn: { padding: SPACING.xs },
  iconBtnText: { color: COLORS.textSubtle, fontSize: 16 },

  centered: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: SPACING.sm,
    paddingBottom: SPACING.md,
  },
  loadingText: { color: COLORS.textMuted, fontSize: 13 },
  errorText: { color: COLORS.textMuted, fontSize: 13, textAlign: "center", paddingHorizontal: SPACING.lg },
  retryBtn: {
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  retryBtnText: { color: COLORS.textSubtle, fontSize: 13 },

  scroll: { flex: 1 },
  scrollContent: {
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    gap: 6,
  },

  sectionLabel: {
    color: COLORS.textSubtle,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.8,
    textTransform: "uppercase",
    marginBottom: 4,
  },

  topicRow: {
    backgroundColor: COLORS.surfaceLight,
    borderRadius: RADIUS.sm,
    padding: SPACING.sm,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: SPACING.sm,
  },
  topicText: { color: COLORS.text, fontSize: 13, flex: 1, lineHeight: 18 },
  topicHint: { color: COLORS.primaryLight, fontSize: 11 },

  adviceText: { color: COLORS.textMuted, fontSize: 13, lineHeight: 19 },

  ideaRow: { flexDirection: "row", gap: SPACING.xs, alignItems: "flex-start" },
  ideaBullet: { color: COLORS.primaryLight, fontSize: 13, lineHeight: 19 },
  ideaText: { color: COLORS.textMuted, fontSize: 13, lineHeight: 19, flex: 1 },

  upgradeBanner: {
    marginTop: SPACING.md,
    backgroundColor: COLORS.primaryDark,
    borderRadius: RADIUS.sm,
    padding: SPACING.sm,
    borderWidth: 1,
    borderColor: COLORS.primary,
  },
  upgradeBannerText: {
    color: COLORS.primaryLight,
    fontSize: 12,
    lineHeight: 17,
    textAlign: "center",
  },
});
