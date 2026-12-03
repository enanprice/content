// Anonymous players: the server hands out a random ID in a signed, HTTP-only cookie.
// The signature stops anyone inventing someone else's ID; clearing cookies does make a new player.
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export function makeIdentity(secret) {
  const sign = id => createHmac("sha256", secret).update(id).digest("base64url").slice(0, 22);
  return {
    issue() { const id = randomBytes(12).toString("base64url"); return { id, cookie: `${id}.${sign(id)}` }; },
    verify(cookie) {
      if (!cookie) return null;
      const [id, sig] = cookie.split(".");
      if (!id || !sig) return null;
      const want = Buffer.from(sign(id)), got = Buffer.from(sig);
      return want.length === got.length && timingSafeEqual(want, got) ? id : null;
    }
  };
}

export function readCookie(header, name) {
  for (const part of String(header || "").split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === name) return decodeURIComponent(v.join("="));
  }
  return null;
}
