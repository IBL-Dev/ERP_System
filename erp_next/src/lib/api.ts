import { API_BASE_URL } from "@/config/app";

/** status 0 means the request never reached the backend (network error or missing configuration). */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

type RequestOptions = { method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE"; body?: unknown };

function messageFrom(data: unknown): string | undefined {
  const message = (data as { message?: unknown } | null)?.message;
  if (Array.isArray(message)) return message.join(" ");
  return typeof message === "string" ? message : undefined;
}

/**
 * The one way the frontend calls the backend. `credentials: "include"` makes the browser send and
 * store the session cookie by itself; no token or cookie is ever handled in frontend code.
 * Throws ApiError for any non-2xx answer.
 */
export async function apiFetch<T>(path: string, { method = "GET", body }: RequestOptions = {}): Promise<T> {
  if (!API_BASE_URL) throw new ApiError(0, "NEXT_PUBLIC_API_URL is not set.");

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      credentials: "include",
      cache: "no-store",
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, "The server could not be reached.");
  }

  const data: unknown = await response.json().catch(() => null);
  if (!response.ok) throw new ApiError(response.status, messageFrom(data) ?? response.statusText);
  return data as T;
}
