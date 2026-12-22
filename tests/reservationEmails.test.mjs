import "./support/registerServerTypes.mjs";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";
import { createClient } from "@supabase/supabase-js";

const id = "44444444-4444-4444-a444-444444444444";
const otherId = "55555555-5555-4555-a555-555555555555";
const state = { logs: [] };
globalThis.reservationEmailTest = state;

const mocks = {
  "@/actions/logging":
    "export default { error: async message => { globalThis.reservationEmailTest.logs.push(message); } };",
  "@/lib/supabase/admin":
    "export const getSupabaseAdminClient = () => globalThis.reservationEmailTest.client;",
};
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier in mocks)
      return {
        url: `data:text/javascript,${encodeURIComponent(mocks[specifier])}`,
        shortCircuit: true,
      };
    if (specifier.startsWith("@/"))
      return nextResolve(
        new URL(`../${specifier.slice(2)}.ts`, import.meta.url).href,
        context,
      );
    if (
      specifier.startsWith("./") &&
      context.parentURL?.includes("/lib/email/")
    )
      return nextResolve(`${specifier}.ts`, context);
    return nextResolve(specifier, context);
  },
});
const { findPendingReservationIds, notifyReservationDecisions } =
  await import("../lib/email/notifyReservationDecisions.ts");
const { reservationDecisionEmail } =
  await import("../lib/email/reservationDecision.ts");

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

// the real query builder runs against a simulated fetch
const queries = [];
let databaseResponse;
state.client = createClient("https://db.example.invalid", "test-key", {
  global: {
    fetch: async url => {
      queries.push(new URL(url).searchParams);
      return databaseResponse();
    },
  },
});
// everything else on global fetch is Brevo
const sent = [];
let brevoResponse;
globalThis.fetch = async (url, init) => {
  const body = JSON.parse(init.body);
  sent.push({ url, headers: init.headers, method: init.method, body });
  return brevoResponse(body);
};

const row = {
  id,
  title: "Sauce prep",
  amenities: ["oven"],
  // 10 AM in Oakland, 6 PM UTC
  start_time: "2027-01-05T18:00:00+00:00",
  end_time: "2027-01-05T19:30:00+00:00",
  num_people: 2,
  approval_status: "approved",
  chef: { name: "Diana Wu", email: "diana@example.com" },
};

test("reservation decision emails", async t => {
  t.beforeEach(() => {
    process.env.BREVO_API_KEY = "test-brevo-key";
    process.env.BREVO_SENDER_EMAIL = "kitchen@example.com";
    delete process.env.BREVO_SENDER_NAME;
    databaseResponse = () => json([row]);
    brevoResponse = () => json({ messageId: "1" }, 201);
    queries.length = 0;
    sent.length = 0;
    state.logs.length = 0;
  });

  await t.test("sends the approval through Brevo", async () => {
    await notifyReservationDecisions([id], "https://app.example");
    assert.equal(sent.length, 1);
    const { url, method, headers, body } = sent[0];
    assert.equal(url, "https://api.brevo.com/v3/smtp/email");
    assert.equal(method, "POST");
    assert.equal(headers["api-key"], "test-brevo-key");
    assert.deepEqual(body.sender, {
      name: "Oakland Bloom",
      email: "kitchen@example.com",
    });
    assert.deepEqual(body.to, [
      { email: "diana@example.com", name: "Diana Wu" },
    ]);
    assert.match(body.subject, /is approved: Sauce prep/);
    // kitchen-local time, not the server's
    assert.match(body.textContent, /10:00\sAM – 11:30\sAM/);
    const link = `https://app.example/chef/reservations?reservation=${id}`;
    assert.ok(body.textContent.includes(link));
    assert.ok(body.htmlContent.includes(link));
    assert.deepEqual(state.logs, []);
  });

  await t.test("denied has its own wording", async () => {
    databaseResponse = () => json([{ ...row, approval_status: "denied" }]);
    await notifyReservationDecisions([id], null);
    assert.match(sent[0].body.subject, /wasn't approved/);
    assert.match(sent[0].body.textContent, /wasn't approved/);
    assert.doesNotMatch(sent[0].body.htmlContent, /<a /);
  });

  await t.test("skips bookings that are no longer decided", async () => {
    databaseResponse = () =>
      json([
        { ...row, approval_status: "cancelled" },
        { ...row, approval_status: "pending" },
      ]);
    await notifyReservationDecisions([id], null);
    assert.deepEqual(sent, []);
  });

  await t.test("one failure doesn't stop the others or leak", async () => {
    databaseResponse = () =>
      json([
        row,
        { ...row, id: otherId, chef: { name: "", email: "b@example.com" } },
      ]);
    brevoResponse = body =>
      body.to[0].email === "diana@example.com"
        ? json({ code: "unauthorized", message: "diana@example.com" }, 401)
        : json({}, 201);
    await notifyReservationDecisions([id, otherId], null);
    assert.equal(sent.length, 2);
    // Brevo rejects blank names
    assert.deepEqual(sent[1].body.to, [{ email: "b@example.com" }]);
    assert.equal(state.logs.length, 1);
    assert.match(state.logs[0], new RegExp(`${id}.*401 \\(unauthorized\\)`));
    assert.doesNotMatch(state.logs[0], /diana|test-brevo-key/);
  });

  await t.test("network and lookup failures never throw", async () => {
    brevoResponse = () => {
      throw new Error("offline");
    };
    await notifyReservationDecisions([id], null);
    databaseResponse = () => json({ message: "down", code: "XX000" }, 400);
    await notifyReservationDecisions([id], null);
    assert.equal(state.logs.length, 2);
  });

  await t.test("logs once and sends nothing when not set up", async () => {
    delete process.env.BREVO_API_KEY;
    await notifyReservationDecisions([id, otherId], null);
    assert.deepEqual([sent, queries], [[], []]);
    assert.equal(state.logs.length, 1);
  });

  await t.test("finds which requests are still pending", async () => {
    databaseResponse = () => json([{ id }]);
    assert.deepEqual(await findPendingReservationIds([id, otherId]), [id]);
    assert.equal(queries[0].get("approval_status"), "eq.pending");
    assert.deepEqual(await findPendingReservationIds([]), []);
    assert.equal(queries.length, 1);

    // unsure, so the chef still gets an email
    databaseResponse = () => json({ message: "down", code: "XX000" }, 400);
    assert.deepEqual(await findPendingReservationIds([id]), [id]);
  });
});

test("chef-supplied text can't inject HTML or mail headers", () => {
  const email = reservationDecisionEmail({
    decision: "approved",
    chefName: "<b>Di</b>",
    title: 'Prep\r\nBcc: x@example.com <img src="x">',
    start_time: row.start_time,
    end_time: row.end_time,
    amenities: ["oven"],
    numPeople: 1,
    reservationsUrl: null,
  });
  assert.doesNotMatch(email.subject, /[\r\n]/);
  assert.doesNotMatch(email.html, /<img|<b>/);
  assert.match(email.html, /&lt;img src=&quot;x&quot;&gt;/);
});
