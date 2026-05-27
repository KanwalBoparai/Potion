import { useEffect } from "react";
import { View, ActivityIndicator, StyleSheet } from "react-native";
import { useAuthStore } from "@/stores/authStore";
import { api } from "@/services/api";
import { COLORS } from "@/utils/theme";

export default function LoadingScreen() {
  const { initialize, isAuthenticated, setHasProfile, setUser } = useAuthStore();

  useEffect(() => {
    const boot = async () => {
      await initialize();
      // If tokens were found, fetch the user to check profile completion
      if (useAuthStore.getState().isAuthenticated) {
        try {
          const data = await api.get<{ profile: unknown | null }>("/auth/me");
          setHasProfile(!!data.profile);
          setUser(data as any);
        } catch {
          // Token may be expired — the api service will handle refresh or logout
        }
      }
    };
    boot();
  }, []);

  return (
    <View style={styles.container}>
      <ActivityIndicator size="large" color={COLORS.primary} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
    justifyContent: "center",
    alignItems: "center",
  },
});
