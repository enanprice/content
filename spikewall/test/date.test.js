import { test } from "node:test";
import assert from "node:assert/strict";
import { londonDate, msUntilNextLondonMidnight, addDays } from "../shared/date.js";

test("UK date in winter (GMT) rolls over at midnight UTC", () => {
  assert.equal(londonDate(Date.parse("2026-12-03T23:59:59Z")), "2026-12-03");
  assert.equal(londonDate(Date.parse("2026-12-04T00:00:00Z")), "2026-12-04");
});

test("UK date in summer (BST) rolls over at 23:00 UTC", () => {
  assert.equal(londonDate(Date.parse("2026-07-10T22:59:59Z")), "2026-07-10");
  assert.equal(londonDate(Date.parse("2026-07-10T23:00:00Z")), "2026-07-11");
});

test("the day the clocks go forward (29 March 2026) and back (25 October 2026)", () => {
  // Spring forward at 01:00 UTC: 00:30 UTC is still 00:30 GMT on the 29th.
  assert.equal(londonDate(Date.parse("2026-03-28T23:59:00Z")), "2026-03-28");
  assert.equal(londonDate(Date.parse("2026-03-29T00:00:00Z")), "2026-03-29");
  // The 29th has 23 hours: next midnight is 23:00 UTC.
  assert.equal(msUntilNextLondonMidnight(Date.parse("2026-03-29T00:00:00Z")), 23 * 3600e3);
  // Autumn: the 25th has 25 hours (midnight BST = 23:00 UTC on the 24th, next midnight = 00:00 UTC on the 26th).
  assert.equal(londonDate(Date.parse("2026-10-24T23:00:00Z")), "2026-10-25");
  assert.equal(msUntilNextLondonMidnight(Date.parse("2026-10-24T23:00:00Z")), 25 * 3600e3);
});

test("countdown to the next maze from 23:59:55 is five seconds", () => {
  assert.equal(msUntilNextLondonMidnight(Date.parse("2026-12-03T23:59:55Z")), 5000);
});

test("addDays crosses month and year ends", () => {
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(addDays("2026-03-01", -1), "2026-02-28");
});
