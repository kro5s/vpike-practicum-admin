import {
  createContext,
  useContext,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api, sessionEvent, sessionKey, setToken } from "../../data/api";

function useSession() {
  const client = useQueryClient();
  const token = useSyncExternalStore(
    (refresh) => {
      function sync() {
        client.clear();
        refresh();
      }
      function storage(e: StorageEvent) {
        if (!e.key || e.key === sessionKey) sync();
      }
      window.addEventListener(sessionEvent, sync);
      window.addEventListener("storage", storage);
      return () => {
        window.removeEventListener(sessionEvent, sync);
        window.removeEventListener("storage", storage);
      };
    },
    () => localStorage.getItem(sessionKey),
  );
  const logout = useMutation({
    mutationFn: () => api("/auth/logout", "POST"),
    onSettled: () => {
      if (localStorage.getItem(sessionKey) === token) setToken(null);
    },
  });
  return {
    isAuthenticated: !!token,
    signOut: () => logout.mutate(),
    pending: logout.isPending,
  };
}
const AuthContext = createContext<ReturnType<typeof useSession> | null>(null);
export function AuthProvider({ children }: { children: ReactNode }) {
  const session = useSession();
  return (
    <AuthContext.Provider value={session}>{children}</AuthContext.Provider>
  );
}
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}
