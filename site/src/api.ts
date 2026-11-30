// Typed client for docs/API.md. Same-origin cookie auth.

export interface User { id: number; name: string; is_mod: boolean }
export interface Room { id: number; name: string }
export interface Me { user: User; room: Room }

export type DialState =
  | "idle" | "year_selected" | "choose" | "choose_own" | "fact"
  | "listening" | "transcribing" | "structuring" | "leaf";

export interface Option { key: string; label: string; on: boolean }
export interface Fact { text: string; source_title: string; url: string }

export interface DeviceState {
  state: DialState;
  year: number;
  mode: string;
  sub: string;
  options: Option[];
  fact: Fact | null;
  prompt: string;
  device_online: boolean;
  mic_ok: boolean;
  listening_s: number;
  max_talk_s: number;
  last_story_id: number;
  error: string | null;
  device_room: number | string | null;
}

export type Status = "private" | "pending" | "approved" | "rejected";

export interface Story {
  id: number;
  room_id: number | string;
  persona: string;
  year: number;
  title: string;
  theme: string;
  lesson: string;
  kind: "world" | "personal";
  transcript: string;
  prompt: string;
  safe: boolean;
  moderation_note: string;
  shared: boolean;
  status: Status;
  photo_url: string | null;
  funding_url: string | null;
  keep_audio: boolean;
  audio_url: string | null;
  created: string;
}

export type Stage = "seed" | "sprout" | "sapling" | "young_tree" | "tree" | "ancient";
export interface Growth { stories: number; people: number; years_covered: number; shared: number; stage: Stage }

export type Scope = "room" | "global";

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

// Hosted copy (e.g. Vercel) has no Python server: read the community book from a bundled snapshot
// (public/snapshot.json) and explain that accounts and the dial run on the local server.
export const HOSTED = typeof location !== "undefined" && !["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);
let snap: Promise<{ stories: unknown; growth: unknown }> | null = null;
async function hosted<T>(path: string, init: RequestInit): Promise<T> {
  if ((init.method ?? "GET") === "GET" && path.includes("scope=global")) {
    snap ??= fetch("/snapshot.json").then((r) => r.json());
    const s = await snap;
    return (path.startsWith("/api/growth") ? s.growth : s.stories) as T;
  }
  if (path === "/api/me") throw new ApiError(401, "Not signed in");
  throw new ApiError(503, "Sign-in, rooms and the dial run on the local Roots server. This online copy shows the landing page and the community book.");
}

async function req<T>(path: string, init: RequestInit = {}): Promise<T> {
  if (HOSTED) return hosted<T>(path, init);
  const headers: Record<string, string> = {};
  if (init.body && !(init.body instanceof FormData)) headers["Content-Type"] = "application/json";
  let r: Response;
  try {
    r = await fetch(path, { credentials: "same-origin", ...init, headers: { ...headers, ...(init.headers as Record<string, string> | undefined) } });
  } catch {
    throw new ApiError(0, "Can't reach Roots right now. Check the connection.");
  }
  if (r.status === 204) return undefined as T;
  let data: unknown = null;
  try { data = await r.json(); } catch { /* non-JSON body */ }
  if (!r.ok) {
    const d = (data as { detail?: unknown } | null)?.detail;
    const msg = typeof d === "string" ? d : Array.isArray(d) ? "Please check the details and try again." : `Request failed (${r.status})`;
    throw new ApiError(r.status, msg);
  }
  return data as T;
}

const json = (method: string, body?: unknown): RequestInit => ({ method, body: body === undefined ? undefined : JSON.stringify(body) });

export const api = {
  register: (name: string, password: string, room_name: string) => req<Me>("/api/auth/register", json("POST", { name, password, room_name })),
  login: (name: string, password: string) => req<Me>("/api/auth/login", json("POST", { name, password })),
  logout: () => req<void>("/api/auth/logout", json("POST")),
  me: () => req<Me>("/api/me"),

  state: () => req<DeviceState>("/api/state"),
  claim: () => req<{ device_room: number | string }>("/api/device/claim", json("POST")),
  sim: (ev: { ev: "turn"; d: 1 | -1 } | { ev: "press" } | { ev: "long" } | { ev: "talk"; on: 0 | 1 }) =>
    req<unknown>("/api/sim", json("POST", ev)),

  stories: (scope: Scope, since = 0) => req<Story[]>(`/api/stories?scope=${scope}&since=${since}`),
  share: (id: number, funding_url: string | null, keep_audio: boolean) =>
    req<Story>(`/api/stories/${id}/share`, json("POST", { funding_url, keep_audio })),
  photo: (id: number, file: File) => {
    const fd = new FormData();
    fd.append("file", file);
    return req<Story>(`/api/stories/${id}/photo`, { method: "POST", body: fd });
  },
  keepVoice: (id: number, keep: boolean) => req<Story>(`/api/stories/${id}/voice`, json("POST", { keep })),
  remove: (id: number) => req<void>(`/api/stories/${id}`, { method: "DELETE" }),
  queue: () => req<Story[]>("/api/mod/queue"),
  moderate: (id: number, approve: boolean) => req<Story>(`/api/mod/${id}`, json("POST", { approve })),

  growth: (scope: Scope) => req<Growth>(`/api/growth?scope=${scope}`),
};

/** Only allow same-origin relative paths or https URLs into src/href. */
export function safeUrl(u: string | null | undefined): string | null {
  if (!u) return null;
  if (u.startsWith("/") && !u.startsWith("//")) return u;
  try { return new URL(u).protocol === "https:" ? u : null; } catch { return null; }
}
