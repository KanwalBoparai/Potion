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
import { COLORS, SPACING, RADIUS } from "@/utils/theme";

type VenueZone = "ENTRANCE" | "BAR" | "DANCE_FLOOR" | "UPSTAIRS" | "PATIO" | "OTHER";

const ZONE_LABELS: Record<VenueZone, string> = {
  ENTRANCE: "Entrance",
  BAR: "Near the Bar",
  DANCE_FLOOR: "Dance Floor",
  UPSTAIRS: "Upstairs",
  PATIO: "Patio",
  OTHER: "Around",
};

interface Attendee {
  userId: string;
  firstName: string;
  age: number;
  zone: VenueZone;
  photoUrl: string | null;
}

type Props = NativeStackScreenProps<AppStackParamList, "VenueAttendees">;

export default function VenueAttendeesScreen({ navigation, route }: Props) {
  const { venueId, venueName } = route.params;
  const [attendees, setAttendees] = useState<Attendee[]>([]);
  const [loading, setLoading] = useState(true);
  const [initiating, setInitiating] = useState<string | null>(null);

  const fetchAttendees = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.get<Attendee[]>(`/venues/${venueId}/attendees`);
      setAttendees(data);
    } catch {}
    setLoading(false);
  }, [venueId]);

  useEffect(() => {
    fetchAttendees();
  }, []);

  const handleRapidFire = async (attendee: Attendee) => {
    setInitiating(attendee.userId);
    try {
      const result = await api.post<{ matchId: string; sessionId: string }>(
        `/venues/${venueId}/attendees/${attendee.userId}/rapidfire`,
        {}
      );
      navigation.replace("RapidFire", {
        sessionId: result.sessionId,
        matchId: result.matchId,
        otherName: attendee.firstName,
      });
    } catch (e: any) {
      Alert.alert("Couldn't start", e?.message ?? "Please try again.");
    }
    setInitiating(null);
  };

  const renderAttendee = ({ item }: { item: Attendee }) => (
    <View style={styles.row}>
      {item.photoUrl ? (
        <Image source={{ uri: item.photoUrl }} style={styles.photo} />
      ) : (
        <View style={[styles.photo, styles.photoPlaceholder]}>
          <Text style={styles.photoInitial}>{item.firstName[0]}</Text>
        </View>
      )}

      <View style={styles.info}>
        <Text style={styles.name}>
          {item.firstName}, {item.age}
        </Text>
        <View style={styles.zoneBadge}>
          <Text style={styles.zoneText}>📍 {ZONE_LABELS[item.zone]}</Text>
        </View>
      </View>

      <TouchableOpacity
        style={[
          styles.rfBtn,
          initiating === item.userId && styles.rfBtnDisabled,
        ]}
        onPress={() => handleRapidFire(item)}
        disabled={!!initiating}
        activeOpacity={0.7}
      >
        {initiating === item.userId ? (
          <ActivityIndicator size="small" color={COLORS.white} />
        ) : (
          <Text style={styles.rfBtnText}>⚡</Text>
        )}
      </TouchableOpacity>
    </View>
  );

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Text style={styles.backText}>←</Text>
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.title} numberOfLines={1}>
            {venueName}
          </Text>
          {!loading && attendees.length > 0 && (
            <Text style={styles.count}>{attendees.length} people here</Text>
          )}
        </View>
        <TouchableOpacity onPress={fetchAttendees} style={styles.refreshBtn}>
          <Text style={styles.refreshText}>↻</Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={COLORS.primaryLight} />
        </View>
      ) : (
        <FlatList
          data={attendees}
          keyExtractor={(a) => a.userId}
          renderItem={renderAttendee}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          contentContainerStyle={
            attendees.length === 0 ? styles.emptyContainer : undefined
          }
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={styles.emptyIcon}>👀</Text>
              <Text style={styles.emptyTitle}>Nobody else here yet</Text>
              <Text style={styles.emptySub}>
                Be the first — others will see you when they check in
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
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    gap: SPACING.sm,
  },
  backBtn: { width: 36, height: 36, justifyContent: "center" },
  backText: { color: COLORS.text, fontSize: 22 },
  title: { color: COLORS.text, fontSize: 17, fontWeight: "700" },
  count: { color: COLORS.textMuted, fontSize: 13, marginTop: 1 },
  refreshBtn: { width: 36, height: 36, justifyContent: "center", alignItems: "center" },
  refreshText: { color: COLORS.textSubtle, fontSize: 20 },

  row: {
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
  name: { color: COLORS.text, fontSize: 17, fontWeight: "700" },
  zoneBadge: {
    alignSelf: "flex-start",
    backgroundColor: COLORS.primaryDark,
    borderRadius: RADIUS.sm,
    paddingHorizontal: SPACING.sm,
    paddingVertical: 2,
  },
  zoneText: { color: COLORS.primaryLight, fontSize: 12, fontWeight: "600" },

  rfBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  rfBtnDisabled: { opacity: 0.5 },
  rfBtnText: { fontSize: 20 },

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
