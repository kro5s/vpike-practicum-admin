import { createContext, useContext, useState } from "react";
import type { ReactNode } from "react";

const TOKEN_KEY = "token";
const TEST_TOKEN = "test-access-token";

type AuthContextValue = {
  isAuthenticated: boolean;
  signIn: () => void;
  signOut: () => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

function getStoredToken() {
  return typeof window === "undefined"
    ? null
    : window.localStorage.getItem(TOKEN_KEY);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState(getStoredToken);

  function signIn() {
    window.localStorage.setItem(TOKEN_KEY, TEST_TOKEN);
    setToken(TEST_TOKEN);
  }

  function signOut() {
    window.localStorage.removeItem(TOKEN_KEY);
    setToken(null);
  }

  return (
    <AuthContext.Provider
      value={{ isAuthenticated: Boolean(token), signIn, signOut }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}
