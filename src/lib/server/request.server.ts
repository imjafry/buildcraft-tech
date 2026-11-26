import { getRequestHeader } from "@tanstack/react-start/server";

/** A salted hash of the visitor IP, used only for throttling public forms. The raw IP is never stored. */
export async function visitorFingerprint() {
  const ip =
    getRequestHeader("cf-connecting-ip") ||
    getRequestHeader("x-real-ip") ||
    getRequestHeader("x-forwarded-for")?.split(",")[0]?.trim() ||
    "";
  const salt =
    (typeof process !== "undefined" ? process.env["FORM_HASH_SALT"] : "") || "buildcraft-forms";
  const data = new TextEncoder().encode(`${salt}:${ip}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  const ipHash = ip
    ? Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("")
    : "";
  const userAgent = (getRequestHeader("user-agent") ?? "").slice(0, 300);
  return { ipHash, userAgent };
}

export function siteUrl() {
  return (
    (typeof process !== "undefined" ? process.env["SITE_URL"] : "") || "https://buildcraft.tech"
  ).replace(/\/+$/, "");
}
