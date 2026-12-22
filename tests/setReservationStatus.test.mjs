import "./support/registerServerTypes.mjs";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";

const reservationId = "44444444-4444-4444-a444-444444444444";
const state = {
  account: { isAdmin: true, status: "approved" },
  response: { data: reservationId, error: null },
  calls: [],
  clientCalls: 0,
  paths: [],
  pending: [],
  lookups: [],
  emails: [],
};
globalThis.reservationStatusTest = state;

// Replace the session/database boundary; no credentials or real network calls.
const mocks = {
  "@/actions/supabase/queries/account":
    "export async function getAccount() { return globalThis.reservationStatusTest.account; }",
  "@/lib/supabase/server": `export async function getSupabaseServerClient() {
    globalThis.reservationStatusTest.clientCalls += 1;
    return { rpc: async (name, args) => {
      globalThis.reservationStatusTest.calls.push({ name, args });
      return globalThis.reservationStatusTest.response;
    }};
  }`,
  "next/cache":
    "export function revalidatePath(path) { globalThis.reservationStatusTest.paths.push(path); }",
  "next/headers":
    "export async function headers() { return new Headers({ origin: 'https://app.example' }); }",
  "next/server": "export function after(callback) { callback(); }",
  "@/lib/email/notifyReservationDecisions": `
    const state = globalThis.reservationStatusTest;
    export async function findPendingReservationIds(ids) {
      state.lookups.push({ ids, before: state.calls.length });
      return state.pending;
    }
    export async function notifyReservationDecisions(ids, origin) {
      state.emails.push({ ids, origin, after: state.calls.length });
    }`,
  "../logging": "export default { error: async () => {} };",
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
const { setReservationStatus } =
  await import("../actions/reservations/setReservationStatus.ts");

test("admin reservation status action", async t => {
  t.beforeEach(() => {
    state.account = { isAdmin: true, status: "approved" };
    state.response = { data: reservationId, error: null };
    state.calls.length = 0;
    state.clientCalls = 0;
    state.paths.length = 0;
    state.pending = [reservationId];
    state.lookups.length = 0;
    state.emails.length = 0;
  });

  await t.test(
    "refuses signed-out callers before touching the database",
    async () => {
      state.account = null;
      const result = await setReservationStatus(reservationId, "approved");
      assert.match(result.error, /Sign in/);
      assert.equal(state.clientCalls, 0);
      assert.deepEqual(state.paths, []);
    },
  );

  await t.test(
    "refuses non-admins, approved chefs included, before touching the database",
    async () => {
      for (const status of ["approved", "pending", "incomplete"]) {
        state.account = { isAdmin: false, status };
        for (const decision of ["approved", "denied"]) {
          const result = await setReservationStatus(reservationId, decision);
          assert.match(result.error, /Only admins/);
        }
      }
      assert.equal(state.clientCalls, 0);
      assert.deepEqual(state.calls, []);
      assert.deepEqual(state.lookups, []);
      assert.deepEqual(state.paths, []);
    },
  );

  await t.test("rejects bad ids and statuses without a request", async () => {
    for (const [id, status] of [
      ["not-a-uuid", "approved"],
      [undefined, "denied"],
      [reservationId, "cancelled"],
      [reservationId, "pending"],
      [reservationId, undefined],
    ]) {
      const result = await setReservationStatus(id, status);
      assert.ok(result.error);
    }
    assert.equal(state.clientCalls, 0);
  });

  await t.test(
    "an admin's decision goes to the checked database function",
    async () => {
      for (const decision of ["approved", "denied"]) {
        assert.deepEqual(
          await setReservationStatus(reservationId, decision),
          {},
        );
        assert.deepEqual(state.calls.at(-1), {
          name: "set_admin_reservation_status",
          args: { p_id: reservationId, p_status: decision },
        });
      }
      assert.ok(state.paths.includes("/admin/reservations"));
    },
  );

  await t.test(
    "maps database refusals to messages and skips revalidation",
    async () => {
      for (const [code, message] of [
        ["42501", /Only admins/],
        ["P0002", /couldn't be found/],
        ["55000", /already reviewed/],
        ["23P01", /approved reservation already uses/],
        ["XX000", /Couldn't save/],
      ]) {
        state.response = { data: null, error: { code, message: "refused" } };
        const result = await setReservationStatus(reservationId, "approved");
        assert.match(result.error, message);
      }
      assert.deepEqual(state.paths, []);
      assert.deepEqual(state.emails, []);
    },
  );

  await t.test("emails the chef once the decision is saved", async () => {
    for (const decision of ["approved", "denied"]) {
      state.calls.length = 0;
      state.lookups.length = 0;
      state.emails.length = 0;
      assert.deepEqual(await setReservationStatus(reservationId, decision), {});
      assert.deepEqual(state.lookups, [{ ids: [reservationId], before: 0 }]);
      assert.deepEqual(state.emails, [
        { ids: [reservationId], origin: "https://app.example", after: 1 },
      ]);
    }
  });

  await t.test("a repeated decision doesn't email again", async () => {
    state.pending = [];
    assert.deepEqual(await setReservationStatus(reservationId, "approved"), {});
    assert.deepEqual(state.emails, []);
  });
});
