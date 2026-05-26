import { useState } from "react";
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  StyleSheet,
  FlatList,
  ActivityIndicator,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as ImagePicker from "expo-image-picker";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { AuthStackParamList } from "@/navigation/AuthNavigator";
import { api } from "@/services/api";
import ProgressBar from "@/components/ProgressBar";
import { COLORS, SPACING, RADIUS } from "@/utils/theme";
import { PHOTOS } from "@potion/shared";

type Props = NativeStackScreenProps<AuthStackParamList, "OnboardingPhotos">;

interface UploadedPhoto {
  id: string;
  url: string;
  order: number;
}

export default function OnboardingPhotosScreen({ navigation }: Props) {
  const [photos, setPhotos] = useState<UploadedPhoto[]>([]);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canAdd = photos.length < PHOTOS.MAX_COUNT && !uploading;
  const canNext = photos.length >= PHOTOS.MIN_COUNT;

  const pickAndUpload = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert("Permission needed", "Allow photo access to add pictures.");
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [3, 4],
      quality: 0.85,
    });

    if (result.canceled || !result.assets[0]) return;

    const asset = result.assets[0];
    setUploading(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append("photo", {
        uri: asset.uri,
        type: asset.mimeType ?? "image/jpeg",
        name: `photo-${Date.now()}.jpg`,
      } as any);

      const { accessToken } = await import("@/stores/authStore").then(
        (m) => m.useAuthStore.getState()
      );

      const res = await fetch(
        `${process.env.EXPO_PUBLIC_API_URL}/photos`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${accessToken}` },
          body: formData,
        }
      );

      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.message ?? "Upload failed");
      }

      const { data } = await res.json();
      setPhotos((prev) => [...prev, data]);
    } catch (e: any) {
      setError(e.message ?? "Upload failed. Try again.");
    } finally {
      setUploading(false);
    }
  };

  const removePhoto = async (photo: UploadedPhoto) => {
    Alert.alert("Remove photo?", undefined, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: async () => {
          try {
            await api.delete(`/photos/${photo.id}`);
            setPhotos((prev) => prev.filter((p) => p.id !== photo.id));
          } catch (e: any) {
            setError(e.message ?? "Couldn't remove photo.");
          }
        },
      },
    ]);
  };

  // Render 6 slots — filled or empty
  const slots = Array.from({ length: PHOTOS.MAX_COUNT }, (_, i) => photos[i] ?? null);

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>
        <ProgressBar step={2} total={4} />

        <View style={styles.header}>
          <Text style={styles.stepLabel}>Step 2 of 4</Text>
          <Text style={styles.title}>Add your photos</Text>
          <Text style={styles.subtitle}>
            Add at least 1 photo. Your first photo is your main profile photo.
          </Text>
        </View>

        {/* 2-column grid of 6 photo slots */}
        <View style={styles.grid}>
          {slots.map((photo, i) => (
            <TouchableOpacity
              key={i}
              style={styles.slot}
              onPress={photo ? () => removePhoto(photo) : canAdd ? pickAndUpload : undefined}
              activeOpacity={0.7}
            >
              {photo ? (
                <>
                  <Image source={{ uri: photo.url }} style={styles.photo} />
                  {i === 0 && (
                    <View style={styles.primaryBadge}>
                      <Text style={styles.primaryBadgeText}>Main</Text>
                    </View>
                  )}
                  <View style={styles.removeIcon}>
                    <Text style={styles.removeIconText}>✕</Text>
                  </View>
                </>
              ) : (
                <View style={styles.emptySlot}>
                  {uploading && i === photos.length ? (
                    <ActivityIndicator color={COLORS.primaryLight} />
                  ) : (
                    <Text style={styles.addIcon}>+</Text>
                  )}
                </View>
              )}
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.hint}>
          {photos.length}/{PHOTOS.MAX_COUNT} photos added
        </Text>

        {error && <Text style={styles.error}>{error}</Text>}

        <TouchableOpacity
          style={[styles.button, !canNext && styles.buttonDisabled]}
          onPress={() => navigation.navigate("OnboardingBio")}
          disabled={!canNext}
          activeOpacity={0.8}
        >
          <Text style={styles.buttonText}>Next →</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const SLOT_SIZE = 160;

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.background },
  container: {
    flex: 1,
    padding: SPACING.lg,
    gap: SPACING.lg,
  },
  header: { gap: SPACING.xs },
  stepLabel: { color: COLORS.textMuted, fontSize: 13, fontWeight: "600" },
  title: { fontSize: 26, fontWeight: "700", color: COLORS.text, letterSpacing: -0.5 },
  subtitle: { color: COLORS.textMuted, fontSize: 14, lineHeight: 20 },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: SPACING.sm,
    justifyContent: "space-between",
  },
  slot: {
    width: SLOT_SIZE,
    height: SLOT_SIZE * (4 / 3),
    borderRadius: RADIUS.lg,
    overflow: "hidden",
  },
  photo: { width: "100%", height: "100%", resizeMode: "cover" },
  emptySlot: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: RADIUS.lg,
    borderStyle: "dashed",
    alignItems: "center",
    justifyContent: "center",
  },
  addIcon: { color: COLORS.textSubtle, fontSize: 32, fontWeight: "300" },
  primaryBadge: {
    position: "absolute",
    bottom: SPACING.sm,
    left: SPACING.sm,
    backgroundColor: COLORS.primary,
    paddingHorizontal: SPACING.sm,
    paddingVertical: 2,
    borderRadius: RADIUS.sm,
  },
  primaryBadgeText: { color: COLORS.white, fontSize: 11, fontWeight: "700" },
  removeIcon: {
    position: "absolute",
    top: SPACING.sm,
    right: SPACING.sm,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: "rgba(0,0,0,0.6)",
    alignItems: "center",
    justifyContent: "center",
  },
  removeIconText: { color: COLORS.white, fontSize: 12, fontWeight: "700" },
  hint: { color: COLORS.textSubtle, fontSize: 13, textAlign: "center" },
  error: { color: COLORS.error, fontSize: 14, textAlign: "center" },
  button: {
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.md,
    paddingVertical: SPACING.md,
    alignItems: "center",
    height: 54,
    justifyContent: "center",
    marginTop: "auto",
  },
  buttonDisabled: { opacity: 0.45 },
  buttonText: { color: COLORS.white, fontSize: 17, fontWeight: "700" },
});
