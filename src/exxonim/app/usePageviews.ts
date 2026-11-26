import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import { resolveApiBaseUrl } from "@/exxonim/shared/api/baseUrl";

/**
 * Counts visits for the admin dashboard's Visitors card.
 *
 * Every page a visitor opens is reported once to POST /api/v1/pageview: the
 * path, where they came from, and a random id kept only for this browser tab
 * (sessionStorage, no cookie) so the dashboard can count unique visitors. The
 * backend keeps a salted hash of the IP, never the IP itself.
 *
 * Fire-and-forget: sendBeacon (or a keepalive fetch) never blocks the page,
 * and a failure is ignored, because counting must never get in a visitor's way.
 * Automated browsers (navigator.webdriver: prerendering, test robots) are not
 * counted.
 */

const SESSION_KEY = "exx-visit";

function tabSessionId(): string | undefined {
  try {
    let id = sessionStorage.getItem(SESSION_KEY);
    if (!id) {
      id = typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`;
      sessionStorage.setItem(SESSION_KEY, id);
    }
    return id;
  } catch {
    return undefined; // storage blocked: the view still counts, just not as unique
  }
}

function send(url: string, payload: Record<string, unknown>) {
  const body = JSON.stringify(payload);
  try {
    if (navigator.sendBeacon?.(url, new Blob([body], { type: "application/json" }))) return;
  } catch {
    /* fall through to fetch */
  }
  fetch(url, { method: "POST", body, headers: { "Content-Type": "application/json" }, keepalive: true })
    .catch(() => undefined);
}

// One report per path change, even when React runs an effect twice in development.
let lastSent = { path: "", at: 0 };

export function usePageviews() {
  const { pathname } = useLocation();
  const previous = useRef<string | null>(null);

  useEffect(() => {
    if (typeof window === "undefined" || navigator.webdriver) return;
    const now = Date.now();
    if (lastSent.path === pathname && now - lastSent.at < 1500) return;
    lastSent = { path: pathname, at: now };

    // The first page carries the outside referrer; later pages came from the
    // page before them on this site.
    const referrer = previous.current === null
      ? document.referrer || undefined
      : `${window.location.origin}${previous.current}`;
    previous.current = pathname;

    const url = `${resolveApiBaseUrl(import.meta.env.VITE_API_URL || undefined)}/pageview`;
    send(url, { path: pathname, referrer, sessionId: tabSessionId() });
  }, [pathname]);
}
