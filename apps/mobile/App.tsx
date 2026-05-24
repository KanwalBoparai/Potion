import { useEffect, useRef } from "react";
import { AppState, type AppStateStatus } from "react-native";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import * as Notifications from "expo-notifications";

import RootNavigator from "@/navigation";
import { useAuthStore } from "@/stores/authStore";
import { registerPushToken } from "@/services/notifications";
import { getSocket, disconnectSocket } from "@/services/socket";
import { initPurchases } from "@/services/purchases";
import { initObservability } from "@/services/observability";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

initObservability();

export default function App() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const userId = useAuthStore((s) => s.user?.id);
  const appState = useRef(AppState.currentState);

  // Register push token whenever the user becomes authenticated
  useEffect(() => {
    if (isAuthenticated && userId) {
      registerPushToken();
      getSocket();
      initPurchases(userId);
    } else if (!isAuthenticated) {
      disconnectSocket();
    }
  }, [isAuthenticated]);

  // Re-connect socket when app comes to foreground
  useEffect(() => {
    const sub = AppState.addEventListener("change", (next: AppStateStatus) => {
      if (
        appState.current.match(/inactive|background/) &&
        next === "active" &&
        isAuthenticated
      ) {
        getSocket();
      }
      appState.current = next;
    });
    return () => sub.remove();
  }, [isAuthenticated]);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <StatusBar style="light" />
        <RootNavigator />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
