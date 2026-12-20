// The API currently has no fields for artifacts, grades or meeting notes.
export type Artifact = { name: string; url: string };
export function localKey(account: number, kind: string, id: string | number) {
  return `vpike:${account}:${kind}:${id}`;
}
export function readLocal<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null") ?? fallback;
  } catch {
    return fallback;
  }
}
