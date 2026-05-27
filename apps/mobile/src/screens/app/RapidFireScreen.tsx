import { useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSequence,
  runOnJS,
} from "react-native-reanimated";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { AppStackParamList } from "@/navigation/AppNavigator";
import { useAuthStore } from "@/stores/authStore";
import { useRapidFire } from "@/hooks/useRapidFire";
import { COLORS, SPACING, RADIUS } from "@/utils/theme";
import { RAPID_FIRE } from "@potion/shared";

type Props = NativeStackScreenProps<AppStackParamList, "RapidFire">;

function CountdownBar({ timeLimit, running }: { timeLimit: number; running: boolean }) {
  const progress = useSharedValue(1);

  useEffect(() => {
    if (running) {
      progress.value = 1;
      progress.value = withTiming(0, { duration: timeLimit * 1000 });
    } else {
      progress.value = 1;
    }
  }, [running, timeLimit]);

  const barStyle = useAnimatedStyle(() => ({
    width: `${progress.value * 100}%` as any,
    backgroundColor: progress.value > 0.4 ? COLORS.primaryLight : COLORS.error,
  }));

  return (
    <View style={timerStyles.track}>
      <Animated.View style={[timerStyles.fill, barStyle]} />
    </View>
  );
}

const timerStyles = StyleSheet.create({
  track: {
    height: 6,
    backgroundColor: COLORS.surfaceLight,
    borderRadius: RADIUS.full,
    overflow: "hidden",
  },
  fill: {
    height: "100%",
    borderRadius: RADIUS.full,
  },
});

export default function RapidFireScreen({ navigation, route }: Props) {
  const { sessionId, matchId, otherName } = route.params;
  const userId = useAuthStore((s) => s.user?.id ?? "");

  const {
    phase,
    joinedCount,
    currentQuestion,
    questionIndex,
    totalQuestions,
    timeLimit,
    summary,
    result,
    submitAnswer,
    submitVote,
  } = useRapidFire(sessionId, userId);

  const [answer, setAnswer] = useState("");
  const [answered, setAnswered] = useState(false);
  const inputRef = useRef<TextInput>(null);

  // Reset answer field for each new question
  useEffect(() => {
    if (phase === "question") {
      setAnswer("");
      setAnswered(false);
      setTimeout(() => inputRef.current?.focus(), 300);
    }
  }, [phase, currentQuestion?.id]);

  const handleSubmitAnswer = () => {
    if (!currentQuestion || answered) return;
    setAnswered(true);
    submitAnswer(currentQuestion.id, answer.trim());
  };

  // ── Phases ────────────────────────────────────────────────────────────────

  // Connecting / waiting for questions to be generated
  if (phase === "connecting") {
    return (
      <SafeAreaView style={styles.centered}>
        <ActivityIndicator size="large" color={COLORS.primaryLight} />
        <Text style={styles.waitingText}>Conjuring questions…</Text>
      </SafeAreaView>
    );
  }

  // Waiting for other user to join
  if (phase === "waiting") {
    return (
      <SafeAreaView style={styles.centered}>
        <Text style={styles.bigEmoji}>⚡</Text>
        <Text style={styles.waitingTitle}>Rapid-fire with {otherName}</Text>
        <Text style={styles.waitingText}>
          {joinedCount === 1
            ? `Waiting for ${otherName} to join…`
            : "Both connected! Starting…"}
        </Text>
        <ActivityIndicator
          color={COLORS.primaryLight}
          style={{ marginTop: SPACING.lg }}
        />
      </SafeAreaView>
    );
  }

  // Active question
  if (phase === "question" || phase === "answer_saved") {
    return (
      <SafeAreaView style={styles.safe}>
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={{ flex: 1 }}
        >
          <View style={styles.questionContainer}>
            {/* Header */}
            <View style={styles.questionHeader}>
              <Text style={styles.questionCount}>
                {questionIndex + 1} / {totalQuestions}
              </Text>
              <CountdownBar
                timeLimit={timeLimit}
                running={phase === "question" && !answered}
              />
            </View>

            {/* Question */}
            <View style={styles.questionCard}>
              <Text style={styles.questionEmoji}>⚡</Text>
              <Text style={styles.questionText}>{currentQuestion?.text}</Text>
            </View>

            {/* Answer input */}
            <View style={styles.answerSection}>
              {answered ? (
                <View style={styles.answeredState}>
                  <Text style={styles.answeredEmoji}>✓</Text>
                  <Text style={styles.answeredText}>Answer saved!</Text>
                  <Text style={styles.answeredSub}>
                    Waiting for {otherName}…
                  </Text>
                </View>
              ) : (
                <>
                  <TextInput
                    ref={inputRef}
                    style={styles.answerInput}
                    value={answer}
                    onChangeText={setAnswer}
                    placeholder="Type your answer…"
                    placeholderTextColor={COLORS.textSubtle}
                    multiline
                    maxLength={280}
                    returnKeyType="done"
                    onSubmitEditing={handleSubmitAnswer}
                    blurOnSubmit
                  />
                  <TouchableOpacity
                    style={[styles.submitBtn, !answer.trim() && styles.submitBtnDisabled]}
                    onPress={handleSubmitAnswer}
                    disabled={!answer.trim()}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.submitBtnText}>Submit ↑</Text>
                  </TouchableOpacity>
                </>
              )}
            </View>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  // Vote phase — show all Q&A side by side
  if (phase === "vote_phase" || phase === "vote_saved") {
    return (
      <SafeAreaView style={styles.safe}>
        <ScrollView contentContainerStyle={styles.voteScroll}>
          <Text style={styles.voteTitle}>Compare your answers</Text>
          <Text style={styles.voteSub}>
            You vs {otherName} — do you want to keep talking?
          </Text>

          {/* Column headers */}
          <View style={styles.voteHeaderRow}>
            <Text style={[styles.voteColHeader, { color: COLORS.primaryLight }]}>You</Text>
            <Text style={[styles.voteColHeader, { color: COLORS.accent }]}>{otherName}</Text>
          </View>

          {summary.map((row) => (
            <View key={row.questionId} style={styles.qaBlock}>
              <Text style={styles.qaQuestion}>{row.text}</Text>
              <View style={styles.qaAnswerRow}>
                <View style={styles.qaAnswer}>
                  <Text style={styles.qaAnswerText}>
                    {row.user1Answer || <Text style={{ fontStyle: "italic", color: COLORS.textSubtle }}>No answer</Text>}
                  </Text>
                </View>
                <View style={styles.qaDivider} />
                <View style={styles.qaAnswer}>
                  <Text style={styles.qaAnswerText}>
                    {row.user2Answer || <Text style={{ fontStyle: "italic", color: COLORS.textSubtle }}>No answer</Text>}
                  </Text>
                </View>
              </View>
            </View>
          ))}

          {phase === "vote_saved" ? (
            <View style={styles.centeredSection}>
              <ActivityIndicator color={COLORS.primaryLight} />
              <Text style={styles.waitingText}>Waiting for {otherName}'s vote…</Text>
            </View>
          ) : (
            <View style={styles.voteButtons}>
              <Text style={styles.voteQuestion}>Want to keep talking?</Text>
              <View style={styles.voteRow}>
                <TouchableOpacity
                  style={[styles.voteBtn, styles.voteBtnNo]}
                  onPress={() => submitVote(false)}
                  activeOpacity={0.8}
                >
                  <Text style={styles.voteBtnText}>✕  Pass</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.voteBtn, styles.voteBtnYes]}
                  onPress={() => submitVote(true)}
                  activeOpacity={0.8}
                >
                  <Text style={styles.voteBtnText}>💜  Yes!</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
    );
  }

  // Result
  if (phase === "result" && result) {
    const { chatUnlocked } = result;
    return (
      <SafeAreaView style={styles.centered}>
        <Text style={styles.resultEmoji}>{chatUnlocked ? "💜" : "🫂"}</Text>
        <Text style={styles.resultTitle}>
          {chatUnlocked ? "It's a match!" : "Not this time"}
        </Text>
        <Text style={styles.resultSub}>
          {chatUnlocked
            ? `You and ${otherName} both said yes. Chat is unlocked!`
            : "One of you passed. No worries — on to the next."}
        </Text>
        <TouchableOpacity
          style={styles.resultBtn}
          onPress={() => navigation.goBack()}
          activeOpacity={0.8}
        >
          <Text style={styles.resultBtnText}>
            {chatUnlocked ? "Open Chat →" : "Back to Matches"}
          </Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.centered}>
      <ActivityIndicator size="large" color={COLORS.primaryLight} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.background },
  centered: {
    flex: 1,
    backgroundColor: COLORS.background,
    alignItems: "center",
    justifyContent: "center",
    padding: SPACING.xl,
    gap: SPACING.md,
  },
  bigEmoji: { fontSize: 56 },
  waitingTitle: { color: COLORS.text, fontSize: 22, fontWeight: "700", textAlign: "center" },
  waitingText: { color: COLORS.textMuted, fontSize: 15, textAlign: "center" },

  // Question phase
  questionContainer: {
    flex: 1,
    padding: SPACING.lg,
    gap: SPACING.lg,
  },
  questionHeader: { gap: SPACING.sm },
  questionCount: { color: COLORS.textMuted, fontSize: 13, fontWeight: "600" },
  questionCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    padding: SPACING.xl,
    gap: SPACING.md,
    alignItems: "center",
    flex: 1,
    justifyContent: "center",
  },
  questionEmoji: { fontSize: 36 },
  questionText: {
    color: COLORS.text,
    fontSize: 22,
    fontWeight: "700",
    textAlign: "center",
    lineHeight: 30,
    letterSpacing: -0.3,
  },
  answerSection: { gap: SPACING.sm },
  answerInput: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1.5,
    borderColor: COLORS.primaryLight,
    padding: SPACING.md,
    color: COLORS.text,
    fontSize: 16,
    minHeight: 80,
    textAlignVertical: "top",
  },
  submitBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.md,
    height: 50,
    alignItems: "center",
    justifyContent: "center",
  },
  submitBtnDisabled: { opacity: 0.4 },
  submitBtnText: { color: COLORS.white, fontSize: 16, fontWeight: "700" },
  answeredState: { alignItems: "center", gap: SPACING.xs, paddingVertical: SPACING.lg },
  answeredEmoji: { fontSize: 36, color: COLORS.success },
  answeredText: { color: COLORS.text, fontSize: 18, fontWeight: "700" },
  answeredSub: { color: COLORS.textMuted, fontSize: 14 },

  // Vote phase
  voteScroll: { padding: SPACING.lg, gap: SPACING.lg },
  voteTitle: { color: COLORS.text, fontSize: 24, fontWeight: "800", letterSpacing: -0.5 },
  voteSub: { color: COLORS.textMuted, fontSize: 15 },
  voteHeaderRow: { flexDirection: "row", justifyContent: "space-around" },
  voteColHeader: { fontSize: 15, fontWeight: "700", flex: 1, textAlign: "center" },
  qaBlock: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    gap: SPACING.sm,
  },
  qaQuestion: { color: COLORS.textMuted, fontSize: 13, fontWeight: "600" },
  qaAnswerRow: { flexDirection: "row", gap: SPACING.sm },
  qaAnswer: { flex: 1 },
  qaAnswerText: { color: COLORS.text, fontSize: 14, lineHeight: 20 },
  qaDivider: { width: 1, backgroundColor: COLORS.border },
  centeredSection: { alignItems: "center", gap: SPACING.sm, paddingVertical: SPACING.xl },
  voteButtons: { gap: SPACING.md, marginTop: SPACING.md },
  voteQuestion: { color: COLORS.text, fontSize: 18, fontWeight: "700", textAlign: "center" },
  voteRow: { flexDirection: "row", gap: SPACING.md },
  voteBtn: {
    flex: 1,
    height: 54,
    borderRadius: RADIUS.md,
    alignItems: "center",
    justifyContent: "center",
  },
  voteBtnNo: { backgroundColor: COLORS.surface, borderWidth: 1.5, borderColor: COLORS.border },
  voteBtnYes: { backgroundColor: COLORS.primary },
  voteBtnText: { color: COLORS.white, fontSize: 16, fontWeight: "700" },

  // Result
  resultEmoji: { fontSize: 72 },
  resultTitle: { color: COLORS.text, fontSize: 28, fontWeight: "800", letterSpacing: -0.5, textAlign: "center" },
  resultSub: { color: COLORS.textMuted, fontSize: 16, textAlign: "center", lineHeight: 24 },
  resultBtn: {
    marginTop: SPACING.md,
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.full,
    paddingHorizontal: SPACING.xl,
    paddingVertical: SPACING.md,
  },
  resultBtnText: { color: COLORS.white, fontSize: 16, fontWeight: "700" },
});
