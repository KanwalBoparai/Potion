import { Alert } from "react-native";
import { api } from "@/services/api";
import { track, EVENTS } from "@/services/observability";

/**
 * Show the iOS-style "more actions" sheet for a user (block / report).
 * Hooked up wherever a profile is shown — chat header, card, attendee row.
 */
export function confirmBlock(userId: string, name: string, onDone?: () => void) {
  Alert.alert(
    `Block ${name}?`,
    "You won't see each other anywhere. Any existing match will be removed. This is reversible from Settings → Blocked users.",
    [
      { text: "Cancel", style: "cancel" },
      {
        text: "Block",
        style: "destructive",
        onPress: async () => {
          try {
            await api.post("/safety/block", { userId });
            track(EVENTS.USER_BLOCKED);
            onDone?.();
          } catch (e: any) {
            Alert.alert("Couldn't block", e?.message ?? "Try again.");
          }
        },
      },
    ]
  );
}

export async function unblockUser(userId: string): Promise<void> {
  await api.delete(`/safety/block/${userId}`);
}

export async function fetchBlockedUsers(): Promise<
  { userId: string; name: string; blockedAt: string }[]
> {
  return api.get("/safety/blocks");
}
