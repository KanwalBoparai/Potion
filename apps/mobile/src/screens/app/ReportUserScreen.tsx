import { useState } from "react";
import { View, Text, StyleSheet, Pressable, TextInput, Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { api } from "@/services/api";
import { track, EVENTS } from "@/services/observability";
import StickerCard from "@/components/ui/StickerCard";
import BrutalistButton from "@/components/ui/BrutalistButton";
import { COLORS, FONTS, RADIUS } from "@/utils/theme";

type Reason = "HARASSMENT" | "INAPPROPRIATE_PHOTOS" | "SPAM" | "FAKE_PROFILE" | "UNDERAGE" | "OTHER";

const REASONS: { id: Reason; label: string; example: string }[] = [
  { id: "HARASSMENT", label: "Harassment or hate", example: "Slurs, threats, repeated unwanted contact." },
  { id: "INAPPROPRIATE_PHOTOS", label: "Inappropriate photos", example: "Nudity, explicit content." },
  { id: "FAKE_PROFILE", label: "Fake profile / catfish", example: "Photos don't match, suspicious behavior." },
  { id: "SPAM", label: "Spam or scam", example: "Asking for money, sending external links." },
  { id: "UNDERAGE", label: "Possibly underage", example: "You believe they're under 18." },
  { id: "OTHER", label: "Something else", example: "Tell us what happened below." },
];

interface Props {
  userId: string;
  userName: string;
  onClose: () => void;
}

export default function ReportUserScreen({ userId, userName, onClose }: Props) {
  const [reason, setReason] = useState<Reason | null>(null);
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!reason) return;
    setBusy(true);
    try {
      await api.post("/safety/report", { userId, reason, details: details.trim() || undefined });
      track(EVENTS.USER_REPORTED, { reason });
      Alert.alert(
        "Report submitted",
        "Thanks — our team reviews every report within 24h. You won't see this profile again.",
        [{ text: "OK", onPress: onClose }]
      );
    } catch (e: any) {
      Alert.alert("Couldn't submit", e?.message ?? "Try again in a moment.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.header}>
        <Pressable onPress={onClose} style={styles.close}>
          <Text style={styles.closeText}>×</Text>
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={styles.eyebrow}>Report a user</Text>
          <Text style={styles.title}>What's going on with {userName}?</Text>
        </View>
      </View>

      <View style={styles.list}>
        {REASONS.map((r) => {
          const active = reason === r.id;
          return (
            <Pressable key={r.id} onPress={() => setReason(r.id)}>
              <StickerCard accent={active ? "hot" : "default"} padding={14}>
                <Text style={[styles.reasonLabel, active && { color: COLORS.hot }]}>
                  {r.label}
                </Text>
                <Text style={styles.reasonHint}>{r.example}</Text>
              </StickerCard>
            </Pressable>
          );
        })}
      </View>

      {reason ? (
        <View style={styles.detailsBlock}>
          <Text style={styles.detailsLabel}>Anything else?</Text>
          <TextInput
            style={styles.detailsInput}
            value={details}
            onChangeText={setDetails}
            placeholder="optional — what happened, when, links to screenshots"
            placeholderTextColor={COLORS.textSubtle}
            multiline
            maxLength={1000}
          />
        </View>
      ) : null}

      <View style={styles.footer}>
        <Text style={styles.fine}>
          They won't be notified. We'll review within 24h and may remove their account.
        </Text>
        <BrutalistButton
          label="Submit report"
          variant="hot"
          full
          loading={busy}
          disabled={!reason}
          onPress={submit}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.background },
  header: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    paddingHorizontal: 22,
    paddingTop: 8,
    paddingBottom: 18,
  },
  close: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  closeText: { color: COLORS.text, fontSize: 22, fontFamily: FONTS.display, fontWeight: "700" },
  eyebrow: {
    fontFamily: FONTS.display,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 2,
    textTransform: "uppercase",
    color: COLORS.textMuted,
  },
  title: {
    marginTop: 4,
    fontFamily: FONTS.display,
    fontWeight: "700",
    fontSize: 22,
    color: COLORS.text,
  },
  list: { paddingHorizontal: 22, gap: 10 },
  reasonLabel: {
    fontFamily: FONTS.display,
    fontWeight: "700",
    fontSize: 15,
    color: COLORS.text,
  },
  reasonHint: { marginTop: 4, fontSize: 13, color: COLORS.textMuted, lineHeight: 18 },
  detailsBlock: { paddingHorizontal: 22, marginTop: 18 },
  detailsLabel: {
    fontFamily: FONTS.display,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.5,
    textTransform: "uppercase",
    color: COLORS.textMuted,
    marginBottom: 8,
  },
  detailsInput: {
    minHeight: 100,
    backgroundColor: COLORS.surface,
    borderWidth: 2,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    padding: 14,
    color: COLORS.text,
    fontFamily: FONTS.body,
    fontSize: 14,
    lineHeight: 20,
    textAlignVertical: "top",
  },
  footer: { marginTop: "auto", padding: 22, gap: 12 },
  fine: {
    fontFamily: FONTS.serif,
    fontStyle: "italic",
    fontSize: 12,
    color: COLORS.textSubtle,
    textAlign: "center",
    lineHeight: 17,
  },
});
