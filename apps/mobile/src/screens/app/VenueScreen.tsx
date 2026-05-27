import { useCallback, useEffect, useState } from "react";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Modal,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as Location from "expo-location";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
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

interface VenueItem {
  id: string;
  name: string;
  address: string;
  distanceKm: number;
  radiusMeters: number;
  attendeeCount: number;
  isCheckedIn: boolean;
  myZone: VenueZone | null;
}

type Nav = NativeStackNavigationProp<AppStackParamList>;

export default function VenueScreen() {
  const navigation = useNavigation<Nav>();
  const [location, setLocation] = useState<{ lat: number; lon: number } | null>(null);
  const [permissionDenied, setPermissionDenied] = useState(false);
  const [venues, setVenues] = useState<VenueItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [checkingIn, setCheckingIn] = useState(false);
  const [zoneVenue, setZoneVenue] = useState<VenueItem | null>(null);

  const fetchVenues = useCallback(async (coords: { lat: number; lon: number }) => {
    try {
      const data = await api.get<VenueItem[]>(
        `/venues?lat=${coords.lat}&lon=${coords.lon}`
      );
      setVenues(data);
    } catch {}
  }, []);

  useEffect(() => {
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        setPermissionDenied(true);
        setLoading(false);
        return;
      }
      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const coords = { lat: pos.coords.latitude, lon: pos.coords.longitude };
      setLocation(coords);
      await fetchVenues(coords);
      setLoading(false);
    })();
  }, []);

  const handleCheckin = async (venue: VenueItem, zone: VenueZone) => {
    if (!location) return;
    setCheckingIn(true);
    setZoneVenue(null);
    try {
      await api.post(`/venues/${venue.id}/checkin`, {
        zone,
        lat: location.lat,
        lon: location.lon,
      });
      await fetchVenues(location);
    } catch (e: any) {
      Alert.alert("Check-in failed", e?.message ?? "You may not be close enough to this venue.");
    }
    setCheckingIn(false);
  };

  const handleCheckout = async () => {
    try {
      await api.delete("/venues/checkin");
      if (location) await fetchVenues(location);
    } catch {}
  };

  const renderVenue = ({ item }: { item: VenueItem }) => (
    <View style={styles.card}>
      <View style={styles.cardTop}>
        <View style={{ flex: 1 }}>
          <Text style={styles.venueName}>{item.name}</Text>
          <Text style={styles.venueAddress}>{item.address}</Text>
        </View>
        <View style={styles.metaCol}>
          <Text style={styles.distance}>
            {item.distanceKm < 0.1 ? "Here" : `${item.distanceKm} km`}
          </Text>
          {item.attendeeCount > 0 && (
            <Text style={styles.count}>👥 {item.attendeeCount}</Text>
          )}
        </View>
      </View>

      {item.isCheckedIn ? (
        <View style={styles.checkedInRow}>
          <View style={styles.zoneBadge}>
            <Text style={styles.zoneBadgeText}>
              📍 {ZONE_LABELS[item.myZone ?? "OTHER"]}
            </Text>
          </View>
          <View style={styles.actionRow}>
            {item.attendeeCount > 1 && (
              <TouchableOpacity
                style={styles.btnPrimary}
                onPress={() =>
                  navigation.navigate("VenueAttendees", {
                    venueId: item.id,
                    venueName: item.name,
                  })
                }
              >
                <Text style={styles.btnPrimaryText}>See who's here</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity style={styles.btnSecondary} onPress={handleCheckout}>
              <Text style={styles.btnSecondaryText}>Leave</Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : (
        <TouchableOpacity
          style={[styles.btnPrimary, checkingIn && styles.btnDisabled]}
          onPress={() => setZoneVenue(item)}
          disabled={checkingIn}
        >
          <Text style={styles.btnPrimaryText}>I'm here 📍</Text>
        </TouchableOpacity>
      )}
    </View>
  );

  if (permissionDenied) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.centered}>
          <Text style={styles.emptyIcon}>📍</Text>
          <Text style={styles.emptyTitle}>Location required</Text>
          <Text style={styles.emptySub}>
            Enable location access in Settings to find venues near you
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Text style={styles.title}>Venues</Text>
        <Text style={styles.subtitle}>See who's out tonight</Text>
      </View>

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={COLORS.primaryLight} />
        </View>
      ) : (
        <FlatList
          data={venues}
          keyExtractor={(v) => v.id}
          renderItem={renderVenue}
          contentContainerStyle={
            venues.length === 0
              ? styles.emptyContainer
              : { padding: SPACING.md, gap: SPACING.md }
          }
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={styles.emptyIcon}>🍸</Text>
              <Text style={styles.emptyTitle}>No venues nearby</Text>
              <Text style={styles.emptySub}>Check back when you're out on the town</Text>
            </View>
          }
        />
      )}

      {/* Zone picker */}
      <Modal
        visible={!!zoneVenue}
        transparent
        animationType="slide"
        onRequestClose={() => setZoneVenue(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <Text style={styles.modalTitle}>Where are you?</Text>
            <Text style={styles.modalSub}>{zoneVenue?.name}</Text>

            {(Object.keys(ZONE_LABELS) as VenueZone[]).map((zone) => (
              <TouchableOpacity
                key={zone}
                style={styles.zoneRow}
                onPress={() => zoneVenue && handleCheckin(zoneVenue, zone)}
              >
                <Text style={styles.zoneRowText}>{ZONE_LABELS[zone]}</Text>
              </TouchableOpacity>
            ))}

            <TouchableOpacity
              style={[styles.zoneRow, { marginTop: SPACING.xs }]}
              onPress={() => setZoneVenue(null)}
            >
              <Text style={[styles.zoneRowText, { color: COLORS.textMuted }]}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.background },
  centered: { flex: 1, justifyContent: "center", alignItems: "center", gap: SPACING.sm },
  header: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.md,
    paddingBottom: SPACING.sm,
  },
  title: { color: COLORS.text, fontSize: 28, fontWeight: "800", letterSpacing: -0.5 },
  subtitle: { color: COLORS.textMuted, fontSize: 14, marginTop: 2 },

  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    gap: SPACING.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  cardTop: { flexDirection: "row", alignItems: "flex-start" },
  venueName: { color: COLORS.text, fontSize: 17, fontWeight: "700" },
  venueAddress: { color: COLORS.textMuted, fontSize: 13, marginTop: 2 },
  metaCol: { alignItems: "flex-end", gap: 4 },
  distance: { color: COLORS.textSubtle, fontSize: 13 },
  count: { color: COLORS.textSubtle, fontSize: 13 },

  checkedInRow: { gap: SPACING.sm },
  zoneBadge: {
    alignSelf: "flex-start",
    backgroundColor: COLORS.primaryDark,
    borderRadius: RADIUS.sm,
    paddingHorizontal: SPACING.sm,
    paddingVertical: 4,
  },
  zoneBadgeText: { color: COLORS.primaryLight, fontSize: 13, fontWeight: "600" },
  actionRow: { flexDirection: "row", gap: SPACING.sm },

  btnPrimary: {
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.md,
    paddingVertical: SPACING.sm,
    paddingHorizontal: SPACING.md,
    alignItems: "center",
    flex: 1,
  },
  btnPrimaryText: { color: COLORS.white, fontSize: 15, fontWeight: "700" },
  btnSecondary: {
    borderRadius: RADIUS.md,
    paddingVertical: SPACING.sm,
    paddingHorizontal: SPACING.md,
    alignItems: "center",
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  btnSecondaryText: { color: COLORS.textSubtle, fontSize: 15 },
  btnDisabled: { opacity: 0.5 },

  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.6)",
    justifyContent: "flex-end",
  },
  modalSheet: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: RADIUS.xl,
    borderTopRightRadius: RADIUS.xl,
    padding: SPACING.lg,
    paddingBottom: SPACING.xxl,
    gap: SPACING.xs,
  },
  modalTitle: { color: COLORS.text, fontSize: 20, fontWeight: "800", marginBottom: 2 },
  modalSub: { color: COLORS.textMuted, fontSize: 14, marginBottom: SPACING.sm },
  zoneRow: {
    paddingVertical: SPACING.md,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  zoneRowText: { color: COLORS.text, fontSize: 16 },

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
