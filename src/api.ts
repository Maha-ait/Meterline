import type { Report } from "./engine";
export type Snapshot = { id: string; snapshot: Report; booking: string | null };
export async function api<T>(path: string, body?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch("/api/" + path, {
      signal: AbortSignal.timeout(
        path === "intake" ? 105000 : path === "compare" ? 30000 : 18000,
      ),
      ...(body
        ? {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
          }
        : {}),
    });
  } catch {
    throw Error("Could not connect. Check your connection and retry.");
  }
  const result = await response.json().catch(() => null);
  if (!response.ok || !result)
    throw Error(result?.error || "Service unavailable. Try again later.");
  return result;
}
export function read<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null") ?? fallback;
  } catch {
    return fallback;
  }
}
export function store(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* Browser storage may be disabled */
  }
}
export type Recent = { id: string; date: string; savings: number };
export const historyList = () => read<Recent[]>("reports", []);
export function remember({ id, snapshot }: Snapshot) {
  store(
    "reports",
    [
      { id, date: new Date().toLocaleDateString(), savings: snapshot.savings },
      ...historyList().filter((r) => r.id !== id),
    ].slice(0, 50),
  );
}
