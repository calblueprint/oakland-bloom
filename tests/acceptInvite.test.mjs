import "./support/registerServerTypes.mjs";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";
import { createBrowserClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { parseInviteHash } from "../app/(account)/accept-invite/inviteLink.ts";
import { getAccountStatus, homePathFor } from "../lib/auth/accountStatus.ts";

const userId = "11111111-1111-4111-a111-111111111111";
const invited = {
  userId,
  email: "new@x.com",
  isAdmin: true,
  homePath: "/admin/accounts",
  saved: { firstName: "", lastName: "" },
};
const input = {
  firstName: " Diana ",
  lastName: "Wu",
  password: "Kitchen123",
};

const state = {
  account: invited,
  passwordError: null,
  passwords: [],
  adminClient: null,
};
globalThis.acceptInviteTest = state;

// Replace the session boundary; no credentials or real network calls.
const mocks = {
  "@/actions/supabase/queries/account":
    "export async function getAccount() { return globalThis.acceptInviteTest.account; }",
  "@/lib/supabase/server": `export async function getSupabaseServerClient() {
    return { auth: { updateUser: async attributes => {
      const state = globalThis.acceptInviteTest;
      state.passwords.push(attributes);
      return { error: state.passwordError };
    }}};
  }`,
  "@/lib/supabase/admin":
    "export const getSupabaseAdminClient = () => globalThis.acceptInviteTest.adminClient;",
  "next/cache": "export function revalidatePath() {}",
  "next/navigation":
    "export function redirect(path) { throw Object.assign(new Error('redirect'), { path }); }",
  "../logging": "export default { error: async () => {} };",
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
const { acceptInvite } = await import("../actions/auth/accept-invite.ts");

// the real query builder runs against a simulated fetch
const requests = [];
let nameResponse;
state.adminClient = createClient("https://invite.example.invalid", "test-key", {
  global: {
    fetch: async (url, init) => {
      requests.push({
        url: new URL(url),
        method: init.method,
        body: JSON.parse(init.body),
      });
      return nameResponse();
    },
  },
});
const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

const redirectsTo = path => err => err.path === path;
const assertNothingWritten = () => {
  assert.deepEqual(state.passwords, []);
  assert.deepEqual(requests, []);
};

test("accept invite action", async t => {
  t.beforeEach(() => {
    state.account = invited;
    state.passwordError = null;
    state.passwords.length = 0;
    requests.length = 0;
    nameResponse = () => json([{ userid: userId }]);
  });

  await t.test("refuses signed-out callers", async () => {
    state.account = null;
    assert.deepEqual(await acceptInvite(input), { error: "signed_out" });
    assertNothingWritten();
  });

  await t.test("sends non-admins home without writing", async () => {
    state.account = { ...invited, isAdmin: false, homePath: "/onboarding" };
    await assert.rejects(acceptInvite(input), redirectsTo("/onboarding"));
    assertNothingWritten();
  });

  await t.test("can't reset an admin who already has a name", async () => {
    for (const saved of [
      { firstName: "Diana", lastName: "Wu" },
      { firstName: "Diana", lastName: "" },
    ]) {
      state.account = { ...invited, saved };
      await assert.rejects(acceptInvite(input), redirectsTo("/admin/accounts"));
    }
    assertNothingWritten();
  });

  await t.test("rejects weak or missing passwords", async () => {
    for (const password of ["short1A", "alllower123", undefined, 12345678]) {
      assert.deepEqual(await acceptInvite({ ...input, password }), {
        error: "weak_password",
      });
    }
    assertNothingWritten();
  });

  await t.test("rejects blank names and missing input", async () => {
    const result = await acceptInvite({ ...input, firstName: "  " });
    assert.deepEqual(result, {
      error: "invalid_input",
      fieldErrors: { firstName: "Enter your first name." },
    });
    for (const bad of [undefined, null, { ...input, lastName: 5 }]) {
      assert.equal((await acceptInvite(bad)).error, "invalid_input");
    }
    assertNothingWritten();
  });

  await t.test("writes only the name, on the caller's own row", async () => {
    await assert.rejects(
      // extra fields from the network must be ignored
      acceptInvite({ ...input, userId: "other", is_approved: true }),
      redirectsTo("/admin/accounts"),
    );
    assert.deepEqual(state.passwords, [{ password: "Kitchen123" }]);
    assert.equal(requests.length, 1);
    assert.equal(requests[0].method, "PATCH");
    assert.equal(requests[0].url.pathname, "/rest/v1/users");
    assert.equal(requests[0].url.searchParams.get("userid"), `eq.${userId}`);
    assert.deepEqual(requests[0].body, { name: "Diana Wu" });
  });

  await t.test("a failed password never saves the name", async () => {
    for (const [code, error] of [
      ["weak_password", "weak_password"],
      ["unexpected_failure", "unknown"],
    ]) {
      state.passwordError = { code, message: "failed" };
      assert.deepEqual(await acceptInvite(input), { error });
    }
    assert.deepEqual(requests, []);
  });

  await t.test("can retry after the name fails to save", async () => {
    nameResponse = () => json({ message: "down", code: "XX000" }, 400);
    assert.deepEqual(await acceptInvite(input), { error: "unknown" });

    // Supabase refuses the password it already has
    state.passwordError = { code: "same_password", message: "same" };
    nameResponse = () => json([{ userid: userId }]);
    await assert.rejects(acceptInvite(input), redirectsTo("/admin/accounts"));
    assert.deepEqual(requests.at(-1).body, { name: "Diana Wu" });
  });

  await t.test("an update that matches no row is a failure", async () => {
    nameResponse = () => json([]);
    assert.deepEqual(await acceptInvite(input), { error: "unknown" });
  });
});

// is_admin is set just after the email goes out, so a fast click can beat it.
// /onboarding accepts exactly this state, so the redirect ends there
test("an invitee who isn't an admin yet goes to onboarding", () => {
  const user = { name: "", phone: "", is_approved: false };
  const restaurant = { name: null, address: null, cuisine: null };
  const status = getAccountStatus({ user, restaurant });
  assert.equal(status, "onboarding");
  assert.equal(homePathFor({ isAdmin: false, status }), "/onboarding");
});

test("invite hash", async t => {
  await t.test("reads the session", () => {
    assert.deepEqual(
      parseInviteHash("#access_token=a.b.c&refresh_token=r&type=invite"),
      { access_token: "a.b.c", refresh_token: "r" },
    );
  });

  await t.test("errors, partial and missing hashes have no session", () => {
    for (const hash of [
      "",
      "#",
      "#error=access_denied&error_code=otp_expired&error_description=x",
      "#access_token=a.b.c",
    ]) {
      assert.equal(parseInviteHash(hash), null);
    }
  });
});

// why the form parses the hash itself. fails if a library upgrade changes it
test("the installed browser client rejects a hash session", async t => {
  const hash =
    "#access_token=a.b.c&refresh_token=r&expires_in=3600&token_type=bearer&type=invite";
  const location = new URL(`https://app.example.invalid/accept-invite${hash}`);
  const document = { cookie: "", visibilityState: "hidden" };
  globalThis.document = document;
  globalThis.window = { location, document, addEventListener() {} };
  // the client opens one in browsers, and it would keep the test process alive
  const { BroadcastChannel } = globalThis;
  delete globalThis.BroadcastChannel;
  t.after(() => {
    globalThis.BroadcastChannel = BroadcastChannel;
    delete globalThis.window;
    delete globalThis.document;
  });

  let calls = 0;
  const client = createBrowserClient(
    "https://invite.example.invalid",
    "test-key",
    {
      isSingleton: false,
      auth: { autoRefreshToken: false },
      global: {
        fetch: async () => {
          calls += 1;
          return json({});
        },
      },
    },
  );
  const { error } = await client.auth.initialize();
  assert.equal(error?.name, "AuthPKCEGrantCodeExchangeError");
  assert.equal(calls, 0);
  assert.equal(location.hash, hash);
});
