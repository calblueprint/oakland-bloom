import assert from "node:assert/strict";
import { test } from "node:test";
import { startsInPast } from "../lib/calendarTime.ts";

test("startsInPast: a time that has started can't be booked", () => {
  const now = Date.now();
  assert.equal(startsInPast(now - 60_000), true);
  assert.equal(startsInPast(new Date(now - 60_000).toISOString()), true);
  // starting right now has already started
  assert.equal(startsInPast(now), true);
  assert.equal(startsInPast(now + 30 * 60_000), false);
  assert.equal(startsInPast(new Date(now + 30 * 60_000).toISOString()), false);
});
