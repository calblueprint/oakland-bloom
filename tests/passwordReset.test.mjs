import "./support/registerServerTypes.mjs";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";

const state = { requests: [], passwords: [], signOuts: [], logs: [] };
globalThis.passwordResetTest = state;

// Replace the session boundary; no credentials or real network calls.
const mocks = {
  "@supabase/supabase-js": `export function createClient(url, key, options) {
    const state = globalThis.passwordResetTest;
    return { auth: { resetPasswordForEmail: async (email, { redirectTo }) => {
      state.requests.push({ email, redirectTo, flowType: options.auth.flowType });
      return { error: state.requestError };
    }}};
  }`,
  "@/lib/supabase/env":
    "export const getSupabaseEnv = () => ({ url: 'https://x.invalid', key: 'k' });",
  "@/actions/supabase/queries/account":
    "export async function getAccount() { return globalThis.passwordResetTest.account; }",
  "@/lib/supabase/server": `export async function getSupabaseServerClient() {
    const state = globalThis.passwordResetTest;
    return { auth: {
      getClaims: async () => state.claims,
      updateUser: async attributes => {
        state.passwords.push(attributes);
        return { error: state.passwordError };
      },
      signOut: async options => {
        state.signOuts.push(options);
        return { error: state.signOutError };
      },
    }};
  }`,
  "next/headers":
    "export async function headers() { return new Headers({ origin: 'https://app.example' }); }",
  "next/cache": "export function revalidatePath() {}",
  "next/navigation":
    "export function redirect(path) { throw Object.assign(new Error('redirect'), { path }); }",
  "../logging":
    "export default { error: async message => { globalThis.passwordResetTest.logs.push(message); } };",
};
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier in mocks)
      return {
        url: `data:text/javascript,${encodeURIComponent(mocks[specifier])}`,
        shortCircuit: true,
      };
    if (specifier.startsWith("@/lib/"))
      return nextResolve(
        new URL(`../${specifier.slice(2)}.ts`, import.meta.url).href,
        context,
      );
    return nextResolve(specifier, context);
  },
});
const { requestPasswordReset } =
  await import("../actions/auth/request-password-reset.ts");
const { resetPassword } = await import("../actions/auth/reset-password.ts");

const secondsAgo = seconds => Math.floor(Date.now() / 1000) - seconds;
const claims = (method, timestamp = secondsAgo(60)) => ({
  data: { claims: { amr: [{ method, timestamp }] } },
  error: null,
});
const goHome = err => err.path === "/chef";

function reset() {
  state.account = { homePath: "/chef" };
  state.claims = claims("otp");
  state.requestError = null;
  state.passwordError = null;
  state.signOutError = null;
  for (const key of ["requests", "passwords", "signOuts", "logs"])
    state[key].length = 0;
}

test("requesting a password reset", async t => {
  t.beforeEach(reset);

  await t.test("sends a link that works on any device", async () => {
    assert.deepEqual(await requestPasswordReset(" Chef@X.com "), {});
    assert.deepEqual(state.requests, [
      {
        email: "chef@x.com",
        redirectTo: "https://app.example/reset-password",
        flowType: "implicit",
      },
    ]);
  });

  await t.test("rejects bad input without a request", async () => {
    for (const email of ["", "nope", undefined, { email: "a@b.co" }]) {
      assert.deepEqual(await requestPasswordReset(email), {
        error: "invalid_email",
      });
    }
    assert.deepEqual(state.requests, []);
  });

  await t.test("maps errors and keeps the address out of logs", async () => {
    for (const [code, error] of [
      ["over_email_send_rate_limit", "rate_limited"],
      ["over_request_rate_limit", "rate_limited"],
      ["unexpected_failure", "unknown"],
    ]) {
      state.requestError = { code, message: "chef@x.com failed" };
      assert.deepEqual(await requestPasswordReset("chef@x.com"), { error });
    }
    assert.doesNotMatch(state.logs.join(), /chef@x\.com/);
  });
});

test("setting the new password", async t => {
  t.beforeEach(reset);

  await t.test("needs a recent emailed link", async () => {
    for (const refused of [
      claims("password"),
      claims("otp", secondsAgo(2 * 60 * 60)),
      claims("otp", null),
      { data: { claims: {} }, error: null },
      { data: { claims: { amr: ["otp"] } }, error: null },
      { data: null, error: { code: "bad_jwt" } },
      { data: null, error: null },
    ]) {
      state.claims = refused;
      assert.deepEqual(await resetPassword("Kitchen123"), {
        error: "invalid_link",
      });
    }
    state.claims = claims("otp");
    state.account = null;
    assert.deepEqual(await resetPassword("Kitchen123"), {
      error: "invalid_link",
    });
    assert.deepEqual(state.passwords, []);
  });

  await t.test("rejects weak or malformed passwords", async () => {
    for (const password of ["short1A", "alllower123", undefined, 12345678]) {
      assert.deepEqual(await resetPassword(password), {
        error: "weak_password",
      });
    }
    assert.deepEqual(state.passwords, []);
  });

  await t.test("explains why Supabase refused", async () => {
    for (const [code, error] of [
      ["weak_password", "weak_password"],
      ["same_password", "same_password"],
      ["unexpected_failure", "unknown"],
    ]) {
      state.passwordError = { code };
      assert.deepEqual(await resetPassword("Kitchen123"), { error });
    }
    assert.deepEqual(state.signOuts, []);
  });

  await t.test("saves, signs out other sessions and goes home", async () => {
    for (const method of ["otp", "recovery"]) {
      state.claims = claims(method);
      await assert.rejects(resetPassword("Kitchen123"), goHome);
    }
    assert.deepEqual(state.passwords[0], { password: "Kitchen123" });
    assert.deepEqual(state.signOuts[0], { scope: "others" });
  });

  await t.test("a failed sign-out doesn't undo the reset", async () => {
    state.signOutError = { code: "unexpected_failure" };
    await assert.rejects(resetPassword("Kitchen123"), goHome);
    assert.equal(state.logs.length, 1);
  });
});
