"use client";
// Citizen login session (phone + OTP). The signed token is kept in this
// browser only; every read/write is guarded because storage can be blocked.
import { useEffect, useState } from "react";

const KEY = "jansuno.session";
const EVENT = "jansuno:session";

export interface Session {
  token: string;
  phone: string; // masked, e.g. 98xxxxxx10
}

export function getSession(): Session | null {
  try {
    const raw = window.localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Session) : null;
  } catch {
    return null;
  }
}

export function setSession(s: Session | null) {
  try {
    if (s) window.localStorage.setItem(KEY, JSON.stringify(s));
    else window.localStorage.removeItem(KEY);
  } catch {
    /* storage blocked — session lasts for this page only */
  }
  window.dispatchEvent(new Event(EVENT));
}

/** Current session; re-renders on login/logout in any component. */
export function useSession(): { session: Session | null; ready: boolean } {
  const [session, set] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const sync = () => set(getSession());
    sync();
    setReady(true);
    window.addEventListener(EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);
  return { session, ready };
}

/** fetch() that adds the login token when present and clears it if rejected. */
export async function authFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const s = getSession();
  const headers = new Headers(init.headers);
  if (!headers.has("content-type") && init.body) headers.set("content-type", "application/json");
  if (s) headers.set("authorization", `Bearer ${s.token}`);
  const res = await fetch(input, { ...init, headers });
  if (res.status === 401 && s && input.startsWith("/api/me")) setSession(null);
  return res;
}
