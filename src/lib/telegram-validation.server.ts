import { createHmac, timingSafeEqual } from "node:crypto";

/** Verify Telegram data without trusting the browser's parsed user or phone. */
export function validateTelegramData(raw: string, token: string): URLSearchParams | null {
  if (!raw || !token) return null;
  const params = new URLSearchParams(raw);
  const hash = params.get("hash");
  if (!hash || !/^[a-f0-9]{64}$/i.test(hash)) return null;
  // Duplicate fields are ambiguous and must never be used for identity.
  if (new Set(params.keys()).size !== [...params.keys()].length) return null;
  params.delete("hash");
  const secret = createHmac("sha256", "WebAppData").update(token).digest();
  const verify = (entries: [string, string][]) => {
    const check = entries.sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)
      .map(([key, value]) => `${key}=${value}`).join("\n");
    const expected = createHmac("sha256", secret).update(check).digest();
    return timingSafeEqual(expected, Buffer.from(hash, "hex"));
  };
  const entries = [...params.entries()];
  // Clients with the additional Ed25519 signature field use both signed
  // formats. Both branches still require an HMAC made with our bot token.
  if (verify(entries) || (params.has("signature") && verify(entries.filter(([key]) => key !== "signature")))) {
    return params;
  }
  return null;
}
