import test from "node:test";
import assert from "node:assert/strict";
import { judgeAny } from "../shared/match.js";

const floyd = { question: "A member of Pink Floyd", answers: ["David Gilmour", "Roger Waters", "Syd Barrett", "Nick Mason", "Richard Wright"] };
const oasis = { question: "A member of Oasis", answers: ["Noel Gallagher", "Liam Gallagher", "Paul Arthurs"] };

test("a unique surname counts for a person, typos forgiven as usual", () => {
  assert.equal(judgeAny("Gilmour", floyd).correct, true);
  assert.equal(judgeAny("gilmore", floyd).correct, true);
  assert.equal(judgeAny("Gilmour", floyd).matched, "David Gilmour");
});
test("a surname two answers share doesn't count on its own", () => {
  assert.equal(judgeAny("Gallagher", oasis).correct, false);
  assert.equal(judgeAny("Liam Gallagher", oasis).correct, true);
});
test("surnames only apply to questions about people", () => {
  assert.equal(judgeAny("Stone", { question: "A book by J. K. Rowling", answers: ["Philosopher Stone Book"] }).correct, false);
});
test("a person named in the question doesn't make the answers people", () => {
  const king = { question: "A book by Stephen King", answers: ["Harvey's Dream", "Misery"] };
  assert.equal(judgeAny("Dream", king).correct, false);
});
