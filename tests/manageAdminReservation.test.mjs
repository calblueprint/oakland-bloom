import "./support/registerServerTypes.mjs";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";

const kept = "44444444-4444-4444-a444-444444444444";
const declined = "55555555-5555-4555-a555-555555555555";
const booking = {
  id: kept,
  title: "Prep",
  start_time: "2027-01-05T18:00:00Z",
  end_time: "2027-01-05T19:00:00Z",
  amenities: ["oven"],
  num_people: 2,
  additional_contacts: [],
  approval_status: "pending",
  chef: { id: "11111111-1111-4111-a111-111111111111" },
};
const state = { lookups: [], emails: [], calls: [] };
globalThis.manageReservationTest = state;

// Replace the session/database/email boundary; no real network calls.
const mocks = {
  "@/actions/supabase/queries/account":
    "export async function getAccount() { return globalThis.manageReservationTest.account; }",
  "@/lib/supabase/server": `export async function getSupabaseServerClient() {
    return { rpc: async name => {
      globalThis.manageReservationTest.calls.push(name);
      return globalThis.manageReservationTest.response;
    }};
  }`,
  "next/cache": "export function revalidatePath() {}",
  "next/headers":
    "export async function headers() { return new Headers({ origin: 'https://app.example' }); }",
  "next/server": "export function after(callback) { callback(); }",
  "@/lib/email/notifyReservationDecisions": `
    const state = globalThis.manageReservationTest;
    export async function findPendingReservationIds(ids) {
      state.lookups.push(ids);
      return ids.filter(id => state.pending.includes(id));
    }
    export async function notifyReservationDecisions(ids, origin) {
      state.emails.push({ ids, origin });
    }`,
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
const { bookForChef, manageAdminReservation } =
  await import("../actions/reservations/manageAdminReservation.ts");

const origin = "https://app.example";
const details = {
  requestId: kept,
  title: "Prep",
  start: booking.start_time,
  end: booking.end_time,
  amenities: ["oven"],
  numPeople: 2,
  additionalContacts: [],
};

test("calendar decisions email the chefs they decide", async t => {
  t.beforeEach(() => {
    state.account = { isAdmin: true };
    state.response = { data: kept, error: null };
    state.pending = [kept, declined];
    state.lookups.length = 0;
    state.emails.length = 0;
    state.calls.length = 0;
  });

  await t.test("non-admins never reach the lookup", async () => {
    state.account = { isAdmin: false };
    const result = await manageAdminReservation(booking, { type: "approve" });
    assert.match(result.error, /Admin access/);
    assert.deepEqual(state.lookups, []);
    assert.deepEqual(state.calls, []);
  });

  await t.test("approve emails that chef", async () => {
    assert.deepEqual(
      await manageAdminReservation(booking, { type: "approve" }),
      { id: kept },
    );
    assert.deepEqual(state.emails, [{ ids: [kept], origin }]);
  });

  await t.test("resolve emails everyone who was pending", async () => {
    const resolve = { type: "resolve", decline: [declined] };
    await manageAdminReservation(booking, resolve);
    assert.deepEqual(state.emails, [{ ids: [kept, declined], origin }]);

    // keeping a booking that was already approved isn't news to its chef
    state.emails.length = 0;
    state.pending = [declined];
    await manageAdminReservation(booking, resolve);
    assert.deepEqual(state.emails, [{ ids: [declined], origin }]);
  });

  await t.test("a refused decision sends nothing", async () => {
    state.response = { data: null, error: { code: "55000" } };
    const result = await manageAdminReservation(booking, { type: "approve" });
    assert.match(result.error, /changed/);
    assert.deepEqual(state.emails, []);
  });

  await t.test("malformed ids are left out of the lookup", async () => {
    await manageAdminReservation(booking, {
      type: "resolve",
      decline: ["junk"],
    });
    assert.deepEqual(state.lookups, [[kept]]);
  });

  await t.test("cancel, edit and booking for a chef send nothing", async () => {
    const results = [
      await manageAdminReservation(booking, { type: "cancel" }),
      await manageAdminReservation(booking, {
        type: "edit",
        details,
        chefId: booking.chef.id,
      }),
      await bookForChef(details, booking.chef.id),
    ];
    // all three really went through
    assert.deepEqual(results, [{ id: kept }, { id: kept }, { id: kept }]);
    assert.deepEqual(state.emails, []);
  });
});
