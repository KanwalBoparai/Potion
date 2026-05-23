// Expo Push Notification service
// Docs: https://docs.expo.dev/push-notifications/sending-notifications/

interface PushMessage {
  to: string;
  title: string;
  body: string;
  data?: Record<string, unknown>;
  sound?: "default" | null;
  badge?: number;
}

interface PushTicket {
  status: "ok" | "error";
  id?: string;
  message?: string;
}

const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";

export async function sendPushNotification(
  message: PushMessage
): Promise<void> {
  if (!message.to || !message.to.startsWith("ExponentPushToken")) return;

  try {
    const res = await fetch(EXPO_PUSH_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({ ...message, sound: message.sound ?? "default" }),
    });

    const body = (await res.json()) as { data: PushTicket };
    if (body.data?.status === "error") {
      console.error("[Push] Expo error:", body.data.message);
    }
  } catch (err) {
    console.error("[Push] Failed to send notification:", err);
  }
}

export async function sendBatchPushNotifications(
  messages: PushMessage[]
): Promise<void> {
  if (messages.length === 0) return;

  try {
    await fetch(EXPO_PUSH_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(messages.map((m) => ({ ...m, sound: m.sound ?? "default" }))),
    });
  } catch (err) {
    console.error("[Push] Batch send failed:", err);
  }
}
