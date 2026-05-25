import { View, Text, StyleSheet } from "react-native";
import type { Message } from "@/hooks/useChat";
import { COLORS, SPACING, RADIUS } from "@/utils/theme";

interface Props {
  message: Message;
  isMe: boolean;
  showTimestamp: boolean;
}

function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function MessageBubble({ message, isMe, showTimestamp }: Props) {
  return (
    <View style={[styles.row, isMe ? styles.rowMe : styles.rowThem]}>
      {showTimestamp && (
        <Text style={styles.timestamp}>{formatTime(message.createdAt)}</Text>
      )}

      <View style={[styles.bubble, isMe ? styles.bubbleMe : styles.bubbleThem]}>
        <Text style={[styles.text, isMe ? styles.textMe : styles.textThem]}>
          {message.text}
        </Text>
      </View>

      {isMe && (
        <Text style={styles.receipt}>
          {message.pending
            ? "·"
            : message.readAt
              ? "✓✓"
              : "✓"}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    paddingHorizontal: SPACING.md,
    marginVertical: 2,
    gap: 3,
  },
  rowMe: { alignItems: "flex-end" },
  rowThem: { alignItems: "flex-start" },
  timestamp: {
    color: COLORS.textSubtle,
    fontSize: 11,
    textAlign: "center",
    marginVertical: SPACING.sm,
    alignSelf: "center",
  },
  bubble: {
    maxWidth: "78%",
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: RADIUS.xl,
  },
  bubbleMe: {
    backgroundColor: COLORS.primary,
    borderBottomRightRadius: 4,
  },
  bubbleThem: {
    backgroundColor: COLORS.surface,
    borderBottomLeftRadius: 4,
  },
  text: { fontSize: 16, lineHeight: 22 },
  textMe: { color: COLORS.white },
  textThem: { color: COLORS.text },
  receipt: {
    color: COLORS.textSubtle,
    fontSize: 11,
    paddingRight: SPACING.sm,
  },
});
