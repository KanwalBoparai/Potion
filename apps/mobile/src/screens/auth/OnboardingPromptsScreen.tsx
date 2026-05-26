import { useState } from "react";
import { View, Text, TextInput, StyleSheet, Pressable } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { AuthStackParamList } from "@/navigation/AuthNavigator";
import OnboardingShell from "@/components/ui/OnboardingShell";
import BrutalistButton from "@/components/ui/BrutalistButton";
import StickerCard from "@/components/ui/StickerCard";
import { COLORS, FONTS, RADIUS } from "@/utils/theme";

type Props = NativeStackScreenProps<AuthStackParamList, "OnboardingPrompts">;

const PROMPT_POOL = [
  "Currently obsessed with",
  "A green flag I look for",
  "My simple pleasure",
  "Two truths and a lie",
  "Don't hate me if I",
  "We'll get along if",
  "Last show I binged",
  "I take pride in",
  "An unpopular opinion I hold",
  "The way to win me over is",
  "I'm overly competitive about",
  "Worst idea I've ever had",
];

const MIN_PROMPTS = 3;

export default function OnboardingPromptsScreen({ navigation }: Props) {
  const [open, setOpen] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});

  const filledCount = Object.values(answers).filter((a) => a.trim().length > 0).length;
  const canContinue = filledCount >= MIN_PROMPTS;

  const setAnswer = (q: string, v: string) =>
    setAnswers((a) => ({ ...a, [q]: v }));

  return (
    <OnboardingShell
      step={6}
      totalSteps={8}
      eyebrow={`Step 6 of 8 · ${filledCount}/${MIN_PROMPTS} answered`}
      title="answer"
      accent="three prompts"
      subtitle="The best profiles aren't lists — they're little stories. Pick three to start."
      footer={
        <BrutalistButton
          label={canContinue ? "Continue" : `Answer ${MIN_PROMPTS - filledCount} more`}
          variant="primary"
          full
          disabled={!canContinue}
          onPress={() => navigation.navigate("OnboardingVoice")}
        />
      }
    >
      <View style={{ gap: 12 }}>
        {PROMPT_POOL.map((q) => {
          const isOpen = open === q;
          const answer = answers[q] ?? "";
          const isAnswered = answer.trim().length > 0;
          return (
            <StickerCard
              key={q}
              accent={isAnswered ? "primary" : "default"}
              padding={14}
            >
              <Pressable onPress={() => setOpen(isOpen ? null : q)}>
                <View style={styles.promptHeader}>
                  <Text style={styles.promptQ}>{q}</Text>
                  <Text style={styles.toggle}>{isOpen ? "−" : "+"}</Text>
                </View>
                {!isOpen && isAnswered ? (
                  <Text style={styles.answerPreview} numberOfLines={2}>
                    "{answer}"
                  </Text>
                ) : null}
              </Pressable>
              {isOpen ? (
                <TextInput
                  style={styles.input}
                  value={answer}
                  onChangeText={(v) => setAnswer(q, v)}
                  placeholder="type your answer…"
                  placeholderTextColor={COLORS.textSubtle}
                  multiline
                  autoFocus
                  maxLength={140}
                />
              ) : null}
            </StickerCard>
          );
        })}
      </View>
    </OnboardingShell>
  );
}

const styles = StyleSheet.create({
  promptHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  promptQ: {
    flex: 1,
    fontFamily: FONTS.display,
    fontSize: 13,
    fontWeight: "700",
    letterSpacing: 1.2,
    textTransform: "uppercase",
    color: COLORS.primary,
  },
  toggle: {
    fontFamily: FONTS.display,
    fontSize: 22,
    fontWeight: "700",
    color: COLORS.text,
    marginLeft: 12,
  },
  answerPreview: {
    marginTop: 8,
    fontFamily: FONTS.serif,
    fontStyle: "italic",
    fontSize: 15,
    color: COLORS.text,
    lineHeight: 20,
  },
  input: {
    marginTop: 12,
    minHeight: 70,
    backgroundColor: COLORS.surface2,
    borderRadius: RADIUS.sm,
    padding: 12,
    color: COLORS.text,
    fontFamily: FONTS.body,
    fontSize: 15,
    lineHeight: 20,
    textAlignVertical: "top",
  },
});
