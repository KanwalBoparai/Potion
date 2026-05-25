import { Dimensions, Image, StyleSheet, Text, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
  Extrapolation,
} from "react-native-reanimated";
import { COLORS, RADIUS, SPACING } from "@/utils/theme";

const { width: SCREEN_W } = Dimensions.get("window");
const SWIPE_THRESHOLD = SCREEN_W * 0.35;
const CARD_W = SCREEN_W - SPACING.lg * 2;
const CARD_H = CARD_W * (4 / 3);

export interface FeedProfile {
  id: string;
  name: string;
  age: number;
  bio: string | null;
  distanceKm: number | null;
  photos: { url: string }[];
  interests: { name: string }[];
}

interface Props {
  profile: FeedProfile;
  onSwipe: (action: "like" | "pass") => void;
  isTop: boolean;
}

export default function ProfileCard({ profile, onSwipe, isTop }: Props) {
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);

  const pan = Gesture.Pan()
    .enabled(isTop)
    .onUpdate((e) => {
      tx.value = e.translationX;
      ty.value = e.translationY * 0.3; // subtle vertical movement
    })
    .onEnd((e) => {
      if (Math.abs(e.translationX) > SWIPE_THRESHOLD) {
        const dir = e.translationX > 0 ? 1 : -1;
        tx.value = withTiming(dir * SCREEN_W * 1.5, { duration: 250 });
        runOnJS(onSwipe)(dir > 0 ? "like" : "pass");
      } else {
        tx.value = withSpring(0, { damping: 15 });
        ty.value = withSpring(0, { damping: 15 });
      }
    });

  const cardStyle = useAnimatedStyle(() => {
    const rotate = interpolate(tx.value, [-SCREEN_W / 2, 0, SCREEN_W / 2], [-18, 0, 18], Extrapolation.CLAMP);
    const scale = isTop ? 1 : interpolate(Math.abs(tx.value), [0, SWIPE_THRESHOLD], [0.95, 1], Extrapolation.CLAMP);
    return {
      transform: [
        { translateX: tx.value },
        { translateY: ty.value },
        { rotate: `${rotate}deg` },
        { scale },
      ],
    };
  });

  const likeStyle = useAnimatedStyle(() => ({
    opacity: interpolate(tx.value, [20, 120], [0, 1], Extrapolation.CLAMP),
  }));

  const passStyle = useAnimatedStyle(() => ({
    opacity: interpolate(tx.value, [-120, -20], [1, 0], Extrapolation.CLAMP),
  }));

  const photo = profile.photos[0]?.url;

  return (
    <GestureDetector gesture={pan}>
      <Animated.View style={[styles.card, cardStyle]}>
        {photo ? (
          <Image source={{ uri: photo }} style={styles.image} />
        ) : (
          <View style={[styles.image, styles.noPhoto]} />
        )}

        {/* Swipe overlays */}
        <Animated.View style={[styles.badge, styles.likeBadge, likeStyle]}>
          <Text style={styles.badgeText}>LIKE 💜</Text>
        </Animated.View>
        <Animated.View style={[styles.badge, styles.passBadge, passStyle]}>
          <Text style={styles.badgeText}>PASS ✕</Text>
        </Animated.View>

        {/* Profile info */}
        <View style={styles.info}>
          <View style={styles.nameRow}>
            <Text style={styles.name}>{profile.name}, {profile.age}</Text>
            {profile.distanceKm !== null && (
              <Text style={styles.distance}>{profile.distanceKm} km</Text>
            )}
          </View>

          {profile.bio ? (
            <Text style={styles.bio} numberOfLines={2}>{profile.bio}</Text>
          ) : null}

          {profile.interests.length > 0 && (
            <View style={styles.interests}>
              {profile.interests.slice(0, 4).map((i, idx) => (
                <View key={idx} style={styles.interestChip}>
                  <Text style={styles.interestText}>{i.name}</Text>
                </View>
              ))}
            </View>
          )}
        </View>
      </Animated.View>
    </GestureDetector>
  );
}

export { CARD_W, CARD_H };

const styles = StyleSheet.create({
  card: {
    position: "absolute",
    width: CARD_W,
    height: CARD_H,
    borderRadius: RADIUS.xl,
    overflow: "hidden",
    backgroundColor: COLORS.surface,
  },
  image: {
    width: "100%",
    height: "100%",
    resizeMode: "cover",
  },
  noPhoto: { backgroundColor: COLORS.surfaceLight },
  badge: {
    position: "absolute",
    top: 40,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    borderRadius: RADIUS.sm,
    borderWidth: 3,
  },
  likeBadge: {
    left: SPACING.lg,
    borderColor: COLORS.primaryLight,
    backgroundColor: "rgba(168,85,247,0.15)",
    transform: [{ rotate: "-15deg" }],
  },
  passBadge: {
    right: SPACING.lg,
    borderColor: COLORS.error,
    backgroundColor: "rgba(239,68,68,0.15)",
    transform: [{ rotate: "15deg" }],
  },
  badgeText: { color: COLORS.text, fontSize: 18, fontWeight: "900", letterSpacing: 1 },
  info: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    padding: SPACING.lg,
    paddingBottom: SPACING.xl,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -60 },
    shadowOpacity: 0.7,
    shadowRadius: 40,
    backgroundColor: "rgba(0,0,0,0.45)",
  },
  nameRow: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: SPACING.sm,
    marginBottom: SPACING.xs,
  },
  name: { color: COLORS.white, fontSize: 24, fontWeight: "800" },
  distance: { color: COLORS.textMuted, fontSize: 14 },
  bio: { color: "rgba(255,255,255,0.85)", fontSize: 14, lineHeight: 20, marginBottom: SPACING.sm },
  interests: { flexDirection: "row", flexWrap: "wrap", gap: SPACING.xs },
  interestChip: {
    backgroundColor: "rgba(255,255,255,0.15)",
    paddingHorizontal: SPACING.sm,
    paddingVertical: 3,
    borderRadius: RADIUS.full,
  },
  interestText: { color: COLORS.white, fontSize: 12, fontWeight: "600" },
});
