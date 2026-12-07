import "./support/registerServerTypes.mjs";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";
import { createClient } from "@supabase/supabase-js";
import { authState } from "./fixtures/reservationAuth.mjs";

// only the service-role client is simulated; the real query builder runs
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "@/lib/supabase/admin") {
      return {
        url: new URL("./fixtures/reservationAuth.mjs", import.meta.url).href,
        shortCircuit: true,
      };
    }
    return nextResolve(specifier, context);
  },
});

const { listActiveUsers } =
  await import("../actions/supabase/queries/users.ts");

const requests = [];
let users = [];
let restaurants = [];
const originalFetch = globalThis.fetch;
globalThis.fetch = async input => {
  const url = new URL(
    typeof input === "string" ? input : (input.url ?? input.toString()),
  );
  requests.push(url);
  const body = url.pathname.endsWith("/restaurants") ? restaurants : users;
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
};
authState.adminClient = createClient(
  "https://users.example.invalid",
  "test-service-role-key",
);

await test("listActiveUsers", async t => {
  t.after(() => {
    globalThis.fetch = originalFetch;
  });

  await t.test("asks only for admins and approved chefs", async () => {
    requests.length = 0;
    users = [];
    assert.deepEqual(await listActiveUsers(), []);
    assert.equal(requests.length, 1);
    assert.equal(
      requests[0].searchParams.get("or"),
      "(is_admin.eq.true,is_approved.eq.true)",
    );
  });

  await t.test(
    "lists admins first, then chefs with their restaurant, by name",
    async () => {
      users = [
        { userid: "c2", name: "Zoe ", email: "z@x.com", is_admin: false },
        { userid: "a1", name: "Diana Wu", email: "d@x.com", is_admin: true },
        { userid: "c1", name: "Amir", email: "a@x.com", is_admin: false },
      ];
      restaurants = [{ userid: "c1", name: " Naan & Curry House " }];
      assert.deepEqual(await listActiveUsers(), [
        {
          userId: "a1",
          name: "Diana Wu",
          email: "d@x.com",
          role: "admin",
          restaurantName: "",
        },
        {
          userId: "c1",
          name: "Amir",
          email: "a@x.com",
          role: "chef",
          restaurantName: "Naan & Curry House",
        },
        {
          userId: "c2",
          name: "Zoe",
          email: "z@x.com",
          role: "chef",
          restaurantName: "",
        },
      ]);
      // restaurants are looked up for chefs only
      assert.equal(requests.at(-1).searchParams.get("userid"), "in.(c2,c1)");
    },
  );
});
