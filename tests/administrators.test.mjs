import "./support/registerServerTypes.mjs";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";
import { createClient } from "@supabase/supabase-js";

const CALLER = "11111111-1111-4111-a111-aaaaaaaaaaaa";
const OTHER = "22222222-2222-4222-a222-222222222222";
const INVITED = "33333333-3333-4333-a333-333333333333";
const CONFIRMED = "2026-12-01T00:00:00Z";

const state = {};
globalThis.administratorsTest = state;

function reset() {
  Object.assign(state, {
    account: { userId: CALLER, isAdmin: true },
    // public.users, and email_confirmed_at per Auth user
    users: [],
    confirmedAt: {},
    // "METHOD /path" -> { status, body } to answer with instead
    failures: {},
    requests: [],
    paths: [],
    logs: [],
  });
}
reset();

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      // makes auth-js read error codes from `code`
      "X-Supabase-Api-Version": "2024-01-01",
    },
  });

// a tiny in-memory Supabase. the real client builds every request, but nothing
// reaches the network
async function simulatedFetch(input, init = {}) {
  const url = new URL(String(input));
  const method = init.method ?? "GET";
  const body = init.body ? JSON.parse(init.body) : null;
  const key = `${method} ${url.pathname}`;
  state.requests.push({ key, url, body });
  if (state.failures[key]) {
    const { status, body: failure } = state.failures[key];
    return json(failure, status);
  }

  if (url.pathname === "/rest/v1/users") {
    const rows = state.users.filter(row =>
      ["userid", "email", "is_admin"].every(column => {
        const filter = url.searchParams.get(column);
        return !filter || filter === `eq.${row[column]}`;
      }),
    );
    if (method === "PATCH") rows.forEach(row => Object.assign(row, body));
    return json(rows);
  }
  if (key === "POST /auth/v1/invite") {
    // what the on_auth_user_created trigger does
    state.users.push(user(INVITED, "", body.email, false));
    state.confirmedAt[INVITED] = null;
    return json({ id: INVITED, email: body.email });
  }
  const id = url.pathname.match(/^\/auth\/v1\/admin\/users\/(.+)$/)?.[1];
  if (id && method === "GET") {
    return json({ id, email_confirmed_at: state.confirmedAt[id] });
  }
  if (id && method === "DELETE") {
    state.users = state.users.filter(row => row.userid !== id);
    return json({});
  }
  throw new Error(`Unexpected request: ${key}`);
}

state.client = createClient(
  "https://administrators.example.invalid",
  "test-service-role-key",
  {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: simulatedFetch },
  },
);

const logging =
  "export default { error: async message => { globalThis.administratorsTest.logs.push(message); } };";
const mocks = {
  "@/actions/supabase/queries/account":
    "export async function getAccount() { return globalThis.administratorsTest.account; }",
  "@/lib/supabase/admin":
    "export function getSupabaseAdminClient() { return globalThis.administratorsTest.client; }",
  "next/cache":
    "export function revalidatePath(path) { globalThis.administratorsTest.paths.push(path); }",
  "next/headers":
    "export async function headers() { return new Headers({ origin: 'https://app.example.invalid' }); }",
  "../logging": logging,
  "@/actions/logging": logging,
};
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier in mocks)
      return {
        url: `data:text/javascript,${encodeURIComponent(mocks[specifier])}`,
        shortCircuit: true,
      };
    // other app modules (e.g. @/lib/uuid) load as the real files
    if (specifier.startsWith("@/lib/"))
      return nextResolve(
        new URL(`../${specifier.slice(2)}.ts`, import.meta.url).href,
        context,
      );
    return nextResolve(specifier, context);
  },
});

const { inviteAdministrator, removeAdministrator } =
  await import("../actions/admin/manage-administrators.ts");
const { listAdministrators } =
  await import("../actions/supabase/queries/administrators.ts");

function user(userid, name, email, is_admin) {
  return { userid, name, email, is_admin };
}
const sent = key => state.requests.filter(request => request.key === key);
const INVITE = "POST /auth/v1/invite";
const UPDATE = "PATCH /rest/v1/users";
const REVALIDATED = ["/admin/administrators", "/admin/users"];

test("administrator actions reject callers who aren't admins", async t => {
  for (const [name, account, message] of [
    ["signed out", null, /Sign in/],
    ["chef", { userId: CALLER, isAdmin: false }, /Only admins/],
  ]) {
    await t.test(name, async () => {
      reset();
      state.account = account;
      state.users = [user(OTHER, "Ana", "ana@x.com", true)];
      state.confirmedAt[OTHER] = CONFIRMED;
      assert.match((await inviteAdministrator("new@x.com")).error, message);
      assert.match((await removeAdministrator(OTHER)).error, message);
      assert.deepEqual(state.requests, []);
      assert.deepEqual(state.paths, []);
    });
  }
});

test("inviteAdministrator", async t => {
  t.beforeEach(reset);

  await t.test("rejects bad emails without a request", async () => {
    for (const email of ["", "nope", undefined, { a: 1 }, ["a@x.com"]]) {
      assert.match((await inviteAdministrator(email)).error, /valid email/);
    }
    assert.deepEqual(state.requests, []);
  });

  await t.test("never invites an email that already has a row", async () => {
    for (const [isAdmin, confirmedAt, message] of [
      [true, CONFIRMED, /already an administrator/],
      [true, null, /already pending/],
      [false, CONFIRMED, /already has a chef account/],
      // the pre-registered address: signed up, never confirmed
      [false, null, /already has a chef account/],
    ]) {
      reset();
      state.users = [user(OTHER, "Ana", "ana@x.com", isAdmin)];
      state.confirmedAt[OTHER] = confirmedAt;
      const { error } = await inviteAdministrator(" Ana@X.com ");
      assert.match(error, message);
      assert.equal(sent(INVITE).length, 0);
      assert.equal(sent(UPDATE).length, 0);
      assert.equal(state.users[0].is_admin, isAdmin);
    }
  });

  await t.test("sends no invite when the email check fails", async () => {
    state.failures["GET /rest/v1/users"] = {
      status: 400,
      body: { code: "XX000", message: "refused" },
    };
    assert.match((await inviteAdministrator("new@x.com")).error, /Couldn't/);
    assert.equal(sent(INVITE).length, 0);
  });

  await t.test("invites a new email and promotes only that user", async () => {
    state.users = [user(OTHER, "Ana", "ana@x.com", false)];
    assert.deepEqual(await inviteAdministrator(" New@X.com "), { error: null });

    const [invite] = sent(INVITE);
    assert.equal(invite.body.email, "new@x.com");
    assert.equal(
      invite.url.searchParams.get("redirect_to"),
      "https://app.example.invalid/accept-invite",
    );
    const [update] = sent(UPDATE);
    assert.deepEqual(update.body, { is_admin: true });
    assert.equal(update.url.searchParams.get("userid"), `eq.${INVITED}`);
    assert.deepEqual(
      state.users.map(row => row.is_admin),
      [false, true],
    );
    assert.deepEqual(state.paths, REVALIDATED);
  });

  await t.test("deletes the new login when promotion fails", async () => {
    for (const failure of [
      { status: 400, body: { code: "XX000", message: "refused" } },
      // no error, but no row changed either
      { status: 200, body: [] },
    ]) {
      reset();
      state.failures[UPDATE] = failure;
      assert.match((await inviteAdministrator("new@x.com")).error, /Couldn't/);
      assert.equal(sent(`DELETE /auth/v1/admin/users/${INVITED}`).length, 1);
      assert.deepEqual(state.users, []);
      assert.deepEqual(state.paths, []);
    }
  });

  await t.test("maps Supabase refusals, never logging the email", async () => {
    for (const [code, message] of [
      ["email_exists", /already has an account/],
      ["over_email_send_rate_limit", /Too many invites/],
      ["unexpected_failure", /Couldn't send/],
    ]) {
      reset();
      state.failures[INVITE] = {
        status: 422,
        body: { code, message: "new@x.com was refused" },
      };
      assert.match((await inviteAdministrator("new@x.com")).error, message);
      assert.equal(sent(UPDATE).length, 0);
      assert.equal(state.logs.length, 1);
      assert.doesNotMatch(state.logs[0], /new@x\.com/);
      assert.deepEqual(state.paths, []);
    }
  });
});

test("removeAdministrator", async t => {
  t.beforeEach(() => {
    reset();
    state.users = [
      user(CALLER, "Me", "me@x.com", true),
      user(OTHER, "Ana", "ana@x.com", true),
    ];
    state.confirmedAt = { [CALLER]: CONFIRMED, [OTHER]: CONFIRMED };
  });

  await t.test("refuses self-removal, in any letter case", async () => {
    for (const id of [CALLER, CALLER.toUpperCase()]) {
      assert.match((await removeAdministrator(id)).error, /yourself/);
    }
    assert.deepEqual(state.requests, []);
  });

  await t.test("rejects malformed ids without a request", async () => {
    for (const id of ["nope", undefined, [OTHER]]) {
      assert.match((await removeAdministrator(id)).error, /couldn't be found/);
    }
    assert.deepEqual(state.requests, []);
  });

  await t.test("only sets is_admin false, keeping the account", async () => {
    assert.deepEqual(await removeAdministrator(OTHER), { error: null });
    const writes = state.requests.filter(r => !r.key.startsWith("GET "));
    assert.equal(writes.length, 1);
    assert.equal(writes[0].key, UPDATE);
    assert.deepEqual(writes[0].body, { is_admin: false });
    assert.equal(writes[0].url.searchParams.get("userid"), `eq.${OTHER}`);
    assert.deepEqual(state.users, [
      user(CALLER, "Me", "me@x.com", true),
      user(OTHER, "Ana", "ana@x.com", false),
    ]);
    assert.deepEqual(state.paths, REVALIDATED);
  });

  await t.test("refuses chefs, unknown ids and pending invites", async () => {
    state.users[1].is_admin = false;
    assert.match((await removeAdministrator(OTHER)).error, /couldn't be found/);
    assert.match(
      (await removeAdministrator(INVITED)).error,
      /couldn't be found/,
    );
    state.users[1].is_admin = true;
    state.confirmedAt[OTHER] = null;
    assert.match((await removeAdministrator(OTHER)).error, /still pending/);
    assert.equal(sent(UPDATE).length, 0);
    assert.deepEqual(state.paths, []);
  });

  await t.test("changes nothing when the Auth lookup fails", async () => {
    state.failures[`GET /auth/v1/admin/users/${OTHER}`] = {
      status: 422,
      body: { code: "unexpected_failure", message: "refused" },
    };
    assert.match((await removeAdministrator(OTHER)).error, /Couldn't remove/);
    assert.equal(sent(UPDATE).length, 0);
  });
});

test("listAdministrators", async t => {
  t.beforeEach(reset);

  await t.test("active by name, then pending by email", async () => {
    state.users = [
      user("p2", "", "zed@x.com", true),
      user("a2", " Zoe ", "a@x.com", true),
      user("p1", "", "bo@x.com", true),
      user("a3", "", "mia@x.com", true),
      user("a1", "Diana", "z@x.com", true),
      user("c1", "Chef", "chef@x.com", false),
    ];
    state.confirmedAt = { a1: CONFIRMED, a2: CONFIRMED, a3: CONFIRMED };
    // auth-js only looks up uuids, so give the short ids real ones
    const ids = {};
    state.users.forEach((row, i) => {
      const id = `00000000-0000-4000-a000-00000000000${i}`;
      ids[id] = row.userid;
      state.confirmedAt[id] = state.confirmedAt[row.userid] ?? null;
      row.userid = id;
    });

    const list = await listAdministrators();
    assert.deepEqual(
      list.map(a => [ids[a.userId], a.name, a.email, a.status]),
      [
        ["a1", "Diana", "z@x.com", "active"],
        ["a3", "", "mia@x.com", "active"],
        ["a2", "Zoe", "a@x.com", "active"],
        ["p1", "", "bo@x.com", "pending"],
        ["p2", "", "zed@x.com", "pending"],
      ],
    );
  });

  await t.test("a failed Auth lookup still lists the admin", async () => {
    state.users = [user(OTHER, "Ana", "ana@x.com", true)];
    state.failures[`GET /auth/v1/admin/users/${OTHER}`] = {
      status: 422,
      body: { code: "unexpected_failure", message: "refused" },
    };
    assert.deepEqual(await listAdministrators(), [
      { userId: OTHER, name: "Ana", email: "ana@x.com", status: "active" },
    ]);
    assert.equal(state.logs.length, 1);
  });

  await t.test("throws when the users query fails", async () => {
    state.failures["GET /rest/v1/users"] = {
      status: 400,
      body: { code: "XX000", message: "refused" },
    };
    await assert.rejects(listAdministrators(), /Unable to load/);
  });
});
