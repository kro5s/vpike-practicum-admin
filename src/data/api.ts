import { apiError } from "./errors";
import {
  type QueryClient,
  useMutation,
  useQueryClient,
  useSuspenseQuery,
  useQuery,
  type QueryFunctionContext,
} from "@tanstack/react-query";

const base = (import.meta.env.VITE_API_URL || "/api/v1").replace(/\/$/, "");
export type Account = {
  id: number;
  full_name: string;
  email: string;
  system_role: "admin" | "curator";
  is_active: boolean;
};
export type University = { id: number; name: string };
export type Page<T> = { items: T[]; total: number };
export const sessionKey =
  import.meta.env.DEV && import.meta.env.MODE === "demo"
    ? "vpike.demo.token"
    : "vpike.token";
export const sessionEvent = "vpike:session";
export function setToken(token: string | null) {
  if (token) localStorage.setItem(sessionKey, token);
  else localStorage.removeItem(sessionKey);
  window.dispatchEvent(new Event(sessionEvent));
}

export async function api<T>(
  path: string,
  method = "GET",
  body?: unknown,
  signal?: AbortSignal,
): Promise<T> {
  const token = localStorage.getItem(sessionKey);
  const response = await fetch(base + path, {
    method,
    signal,
    headers: {
      ...(token && path !== "/auth/login"
        ? { Authorization: `Bearer ${token}` }
        : {}),
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
    },
    body: JSON.stringify(body),
  }).catch((error) => {
    if (signal?.aborted) throw error;
    throw new Error(
      "Не удалось связаться с сервером. Проверьте подключение и повторите попытку.",
    );
  });
  if (!response.ok) {
    if (response.status === 401) {
      if (path === "/auth/login") throw new Error("Неверная почта или пароль");
      if (path === "/auth/change-password") {
        // The API also returns 401 for a wrong current password. Distinguish
        // it from an expired/revoked session before keeping the user logged in.
        await api<Account>("/auth/me");
        throw new Error("Проверьте текущий пароль");
      }
      if (token && token === localStorage.getItem(sessionKey)) setToken(null);
      throw new Error("Войдите заново");
    }
    const detail = (await response.json().catch(() => null))?.detail;
    throw new Error(apiError(path, response.status, detail));
  }
  return response.status === 204 ? (undefined as T) : response.json();
}

export function useResource<T>(path: string) {
  return useSuspenseQuery({
    queryKey: ["api", path],
    queryFn: ({ signal }) => api<T>(path, "GET", undefined, signal),
  }).data;
}

export async function collect<T>(path: string, signal?: AbortSignal) {
  const result: T[] = [];
  while (true) {
    const page = await api<Page<T> | T[]>(
      path +
        (path.includes("?") ? "&" : "?") +
        "limit=100&offset=" +
        result.length,
      "GET",
      undefined,
      signal,
    );
    const rows = Array.isArray(page) ? page : page.items;
    result.push(...rows);
    if (
      !rows.length ||
      (Array.isArray(page) ? rows.length < 100 : result.length >= page.total)
    )
      return result;
  }
}
function listQuery<T>(path: string) {
  return {
    queryKey: ["api", path, "all"],
    queryFn: ({ signal }: QueryFunctionContext) => collect<T>(path, signal),
  };
}
export function useList<T>(path: string) {
  return useSuspenseQuery(listQuery<T>(path)).data;
}
// Lists with their own loading rows share the same cache as modal forms.
export function useRows<T>(path: string, enabled = true) {
  return useQuery({ ...listQuery<T>(path), enabled, throwOnError: true }).data;
}
export function useRecordData<T>(path: string) {
  return useQuery({
    queryKey: ["api", path],
    queryFn: ({ signal }) => api<T>(path, "GET", undefined, signal),
    throwOnError: true,
  }).data;
}
export const useUniversities = () => useList<University>("/universities");
export const useMe = () => useResource<Account>("/auth/me");
export const useToday = () => useResource<string>("/lookups/today");

// Invalidation alone lets a remounted screen render its previous snapshot
// while the GET is in flight. Drop inactive screens before navigating to them.
export function refreshAfterWrite(client: QueryClient) {
  client.removeQueries({ queryKey: ["api"], type: "inactive" });
  return client.invalidateQueries({ queryKey: ["api"] });
}

export function useSave<T, R>(
  mutationFn: (value: T) => Promise<R>,
  done: (result: R) => void,
) {
  const client = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: async (result) => {
      await refreshAfterWrite(client);
      done(result);
    },
  });
}

// Overview endpoints paginate nested collections, sometimes with independent offsets.
export function useOverview<T>(
  path: string,
  collections: Partial<Record<keyof T, string>>,
) {
  return useSuspenseQuery({
    queryKey: ["api", path, "overview"],
    queryFn: async ({ signal }) => {
      const params = new URLSearchParams({ limit: "100" });
      const load = () =>
        api<T>(
          path + (path.includes("?") ? "&" : "?") + params,
          "GET",
          undefined,
          signal,
        );
      const result = await load();
      const keys = Object.keys(collections) as (keyof T)[];
      const page = (data: T, key: keyof T) => data[key] as Page<unknown>;
      while (
        keys.some((k) => page(result, k).items.length < page(result, k).total)
      ) {
        for (const k of keys)
          params.set(collections[k]!, String(page(result, k).items.length));
        const next = await load();
        if (keys.every((k) => !page(next, k).items.length)) break;
        for (const k of keys)
          page(result, k).items.push(...page(next, k).items);
      }
      return result;
    },
  }).data;
}
