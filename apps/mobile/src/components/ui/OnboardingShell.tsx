import {
  View,
  Text,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { COLORS, FONTS, SPACING } from "@/utils/theme";

interface Props {
  step: number;          // 1-based, current step
  totalSteps: number;
  eyebrow?: string;
  title: string;
  accent?: string;       // italic serif accent in title
  subtitle?: string;
  children: React.ReactNode;
  footer: React.ReactNode;
  onBack?: () => void;
  scroll?: boolean;
}

export default function OnboardingShell({
  step,
  totalSteps,
  eyebrow,
  title,
  accent,
  subtitle,
  children,
  footer,
  onBack,
  scroll = true,
}: Props) {
  const Content = scroll ? ScrollView : View;
  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View style={styles.progressRow}>
          {Array.from({ length: totalSteps }).map((_, i) => (
            <View
              key={i}
              style={[
                styles.progressSeg,
                i < step && { backgroundColor: COLORS.primary },
              ]}
            />
          ))}
        </View>

        <View style={styles.header}>
          {eyebrow ? <Text style={styles.eyebrow}>{eyebrow}</Text> : null}
          <Text style={styles.title}>
            {title}
            {accent ? <Text style={styles.accent}> {accent}</Text> : null}
          </Text>
          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
        </View>

        <Content
          style={{ flex: 1 }}
          contentContainerStyle={scroll ? styles.scrollContent : undefined}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {children}
        </Content>

        <View style={styles.footer}>{footer}</View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.background },
  progressRow: {
    flexDirection: "row",
    gap: 4,
    paddingHorizontal: 22,
    paddingTop: 12,
    paddingBottom: 4,
  },
  progressSeg: {
    flex: 1,
    height: 4,
    borderRadius: 2,
    backgroundColor: COLORS.surface2,
  },
  header: {
    paddingHorizontal: 22,
    paddingTop: 18,
    paddingBottom: 24,
  },
  eyebrow: {
    fontFamily: FONTS.display,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 2,
    textTransform: "uppercase",
    color: COLORS.textMuted,
    marginBottom: SPACING.xs,
  },
  title: {
    fontFamily: FONTS.display,
    fontWeight: "700",
    fontSize: 32,
    lineHeight: 34,
    letterSpacing: -0.8,
    color: COLORS.text,
  },
  accent: {
    fontFamily: FONTS.serif,
    fontStyle: "italic",
    fontWeight: "600",
    color: COLORS.primary,
  },
  subtitle: {
    marginTop: 10,
    fontSize: 15,
    color: COLORS.textMuted,
    lineHeight: 22,
  },
  scrollContent: {
    paddingHorizontal: 22,
    paddingBottom: 24,
  },
  footer: {
    padding: 22,
    paddingTop: 12,
    borderTopWidth: 0,
    backgroundColor: COLORS.background,
  },
});
