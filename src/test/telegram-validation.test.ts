import { describe, test } from "node:test";
import { strict as assert } from "node:assert";
import { createHmac } from "node:crypto";
import { validateTelegramData } from "../lib/telegram-validation.server";

const token = "test-only-bot-token";
function signed(fields: Record<string, string>, omitSignature = false) {
  const params = new URLSearchParams(fields);
  const check = Object.keys(fields).filter(key => !omitSignature || key !== "signature")
    .sort().map(key => `${key}=${fields[key]}`).join("\n");
  const secret = createHmac("sha256", "WebAppData").update(token).digest();
  params.set("hash", createHmac("sha256", secret).update(check).digest("hex"));
  return params.toString();
}

describe("Telegram registration verification", () => {
  const user = JSON.stringify({ id: 1234, first_name: "O‘ktam", username: "test_user" });
  test("accepts verified Telegram identity including Unicode names", () => {
    assert.equal(validateTelegramData(signed({ auth_date: "123", user }), token)?.get("user"), user);
  });
  test("accepts the additional signature field in both signed formats", () => {
    for (const omit of [false, true]) {
      assert.equal(validateTelegramData(signed({ auth_date: "123", user, signature: "telegram-signature" }, omit), token)?.get("user"), user);
    }
  });
  test("accepts a signed shared contact", () => {
    const contact = JSON.stringify({ user_id: 1234, phone_number: "998900000000" });
    assert.equal(validateTelegramData(signed({ contact }), token)?.get("contact"), contact);
  });
  test("rejects altered identities, wrong tokens, missing hashes and duplicate fields", () => {
    const raw = signed({ user });
    const changed = new URLSearchParams(raw);
    changed.set("user", JSON.stringify({ id: 5678 }));
    assert.equal(validateTelegramData(changed.toString(), token), null);
    assert.equal(validateTelegramData(raw, "wrong-token"), null);
    assert.equal(validateTelegramData("user=123", token), null);
    assert.equal(validateTelegramData(raw + "&user=other", token), null);
  });
});
