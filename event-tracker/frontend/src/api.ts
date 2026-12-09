/// <reference types="vite/client" />

export const demoMode = import.meta.env.MODE === "demo";

export async function api<T>(path: string, options?: RequestInit): Promise<T> {
  if (demoMode) {
    const { demoRequest } = await import("./demo-api");
    return demoRequest(path, options) as T;
  }
  const response = await fetch(`/api${path}`, {
    ...options,
    headers: { "Content-Type": "application/json", ...options?.headers },
  });
  if (response.status === 204) return undefined as T;
  const body = await response.json();
  if (!response.ok)
    throw new Error(
      `${body.error?.code ?? response.status}: ${body.error?.message ?? "Request failed"}`,
    );
  return body as T;
}
export function json(method: string, body: unknown): RequestInit {
  return { method, body: JSON.stringify(body) };
}
