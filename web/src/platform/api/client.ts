import type { ApiErrorBody } from "@/shared/api/types";
import { apiUrl } from "@/shared/config/base";
import { getLang } from "@/shared/i18n";
import { t } from "./i18n";

export class ApiError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

type UnauthorizedHandler = () => void;
let onUnauthorized: UnauthorizedHandler | null = null;

/** Сессия подписывается сюда: любой 401 вне входа отправляет на страницу входа. */
export function setUnauthorizedHandler(fn: UnauthorizedHandler | null): void {
  onUnauthorized = fn;
}

const PUBLIC_PATHS = ["/api/session", "/api/login", "/api/setup", "/api/setup/account"];

interface Options {
  method?: "GET" | "POST" | "PUT" | "DELETE";
  body?: unknown;
  signal?: AbortSignal;
}

async function errorText(res: Response): Promise<string> {
  try {
    const data = (await res.json()) as Partial<ApiErrorBody>;
    if (data.error) return data.error;
  } catch {
    /* тела нет или не JSON */
  }
  if (res.status === 429) return t("Слишком много попыток, подождите несколько минут");
  return t("Ошибка {status}", { status: res.status });
}

export async function api<T = void>(path: string, { method = "GET", body, signal }: Options = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(apiUrl(path), {
      method,
      signal,
      credentials: "same-origin",
      headers: body === undefined ? { "X-Panel-Lang": getLang() } : { "Content-Type": "application/json", "X-Panel-Lang": getLang() },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (e) {
    if (e instanceof DOMException && e.name === "AbortError") throw e;
    throw new ApiError(0, t("Нет связи с панелью"));
  }
  if (res.status === 401 && !PUBLIC_PATHS.includes(path)) onUnauthorized?.();
  if (!res.ok) throw new ApiError(res.status, await errorText(res));
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export const apiGet = <T>(path: string, signal?: AbortSignal) => api<T>(path, { signal });
export const apiPost = <T = void>(path: string, body?: unknown) => api<T>(path, { method: "POST", body: body ?? {} });
export const apiPut = <T = void>(path: string, body: unknown) => api<T>(path, { method: "PUT", body });
export const apiDelete = (path: string) => api(path, { method: "DELETE", body: {} });

/** Загрузка файла сырым телом с ходом в процентах (fetch ход отправки не показывает). */
export function apiUpload(path: string, file: Blob, onProgress: (pct: number) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const x = new XMLHttpRequest();
    x.open("PUT", apiUrl(path));
    x.setRequestHeader("Content-Type", "application/octet-stream");
    x.setRequestHeader("X-Panel-Lang", getLang());
    x.upload.onprogress = (e) => { if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100)); };
    x.onload = () => {
      if (x.status >= 200 && x.status < 300) return resolve();
      let text = `HTTP ${x.status}`;
      try { text = (JSON.parse(x.responseText) as { error?: string }).error ?? text; } catch { /* не JSON */ }
      reject(new ApiError(x.status, text));
    };
    x.onerror = () => reject(new ApiError(0, t("Нет связи с панелью")));
    x.send(file);
  });
}
