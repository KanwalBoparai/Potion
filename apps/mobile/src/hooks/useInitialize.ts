import { useEffect } from "react";
import { useAuthStore } from "@/stores/authStore";

export function useInitialize() {
  const initialize = useAuthStore((s) => s.initialize);

  useEffect(() => {
    initialize();
  }, []);
}
