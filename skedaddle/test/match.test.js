import { test } from "node:test";
import assert from "node:assert/strict";
import { judge, parseNumber, normalize } from "../shared/match.js";

const ok = (q, ...inputs) => inputs.forEach(i => assert.equal(judge(i, q).correct, true, `"${i}" should count for ${q.answer}`));
const no = (q, ...inputs) => inputs.forEach(i => assert.equal(judge(i, q).correct, false, `"${i}" should not count for ${q.answer}`));

test("case, accents, punctuation and a leading article never matter", () => {
  ok({ answer: "The Beatles" }, "the beatles", "Beatles", "BEATLES!", "  beatles  ");
  ok({ answer: "Paraná" }, "parana", "Paraná");
  assert.equal(normalize("The  Peace of Westphalia."), "peace of westphalia");
});

test("plurals and listed alternatives count", () => {
  ok({ answer: "The Inca", accept: ["Inca Empire"] }, "Incas", "inca empire");
  ok({ answer: "Leonardo da Vinci", accept: ["Da Vinci"] }, "da vinci", "Leonardo da Vinci", "davinci");
});

test("typos are forgiven in proportion to length, and must start with the right letter", () => {
  ok({ answer: "Tokyo" }, "Tokio", "Tokoy");
  no({ answer: "Tokyo" }, "Tky", "Kyoto", "Pokyo");   // 2 slips in 5 letters; a different word; a wrong first letter
  ok({ answer: "Canberra" }, "Canbera", "Camberra");
  no({ answer: "Na" }, "Ne", "N");                    // 3 letters or fewer: exact only
  ok({ answer: "Ulaanbaatar", accept: ["Ulan Bator"] }, "Ulan-Bator", "ulaanbatar");
});

test("one missed letter is forgiven, even at the start; a wrong word never is", () => {
  ok({ answer: "Argentina" }, "Agentina", "Argentin", "rgentina", "rAgentina", "Argetnina");
  ok({ answer: "Beyoncé" }, "Beyonc", "beyonce");
  ok({ answer: "Ant" }, "an", "ants");                  // 3 letters: a missing letter (or a plural)...
  no({ answer: "Ant" }, "ana", "art", "nt", "aint");    // ...but never a different, extra or missing first letter
  no({ answer: "Denmark", accept: ["DNK"] }, "The Dink");
  ok({ answer: "Ed Sheeran" }, "ed sheran", "edsheeran", "Ed Shearan");
  ok({ answer: "Bob Dylan" }, "Rob Dylan", "Bob Dylna", "bobdylan");   // one slip, everything else exact
  no({ answer: "Bob Dylan" }, "Bob Dyson", "Rob Dylna", "Bob");        // a different surname; two slips; half the name
  ok({ answer: "Toy Story 3" }, "ToyStory 3", "Toy Stroy 3");
  no({ answer: "Toy Story 3" }, "Toy Story 4", "Toy Story");
  ok({ answer: "Leonardo da Vinci" }, "leonardo de vinci", "Leonard da Vinci", "leonardo da vinchi");
  no({ answer: "Henry VIII" }, "Henry VII", "Henry IX");
  ok({ answer: "McDonald's" }, "mc donalds", "mcdonals");
  no({ answer: "Lake Victoria" }, "Lake Geneva", "Lake Victoria Nile");
});

test("a near miss that is as close to a known wrong answer is wrong", () => {
  const nigeria = { answer: "Nigeria", reject: ["Niger"] };
  no(nigeria, "Niger", "Nigr");
  ok(nigeria, "Nigeria", "Nigerai");
  const co2 = { answer: "Carbon dioxide", reject: ["Carbon monoxide"] };
  no(co2, "carbon monoxide", "carbon monoxid");
  const richard = { answer: "Richard III", accept: ["Richard 3"], reject: ["Richard II"] };
  no(richard, "Richard II", "richard ii");
  ok(richard, "richard iii", "Richard 3");
});

test("numbers: digits or words, units ignored, no typo slack, one number only", () => {
  const eight = { answer: "8" };
  ok(eight, "8", "eight", "Eight legs", "8 legs");
  no(eight, "9", "18", "8 or 9", "eighty");
  ok({ answer: "1492" }, "1492", "fourteen ninety-two", "in 1492");
  ok({ answer: "300,000", accept: ["299,792"] }, "300000", "300 000", "300 thousand", "three hundred thousand", "299,792 km/s");
  ok({ answer: "147" }, "one hundred and forty-seven");
  assert.equal(parseNumber("nineteen oh five"), 1905);
  assert.equal(parseNumber("a hundred"), 100);
  assert.equal(parseNumber("no idea"), null);
});

test("you can't hedge by typing several answers", () => {
  no({ answer: "Tokyo", reject: ["Kyoto", "Osaka"] }, "Tokyo Kyoto Osaka", "tokyo or kyoto");
});

test("a decoy only competes with typos that share its first letter", () => {
  const q = { answer: "Pangram", reject: ["Anagram"] };
  assert.equal(judge("panagram", q).correct, true);     // misspelt pangram, not anagram
  assert.equal(judge("anagram", q).correct, false);
  const n = { answer: "Nigeria", reject: ["Niger"] };
  assert.equal(judge("Nigre", n).correct, false);       // still as close to Niger: wrong
});

test("kinder autocorrect: sound-alike spellings, swaps, extra words and short forms count", async () => {
  const { judgeAny } = await import("../shared/match.js");
  const yes = (q, ...ins) => ins.forEach(i => assert.equal(judgeAny(i, q).correct, true, `"${i}" should count`));
  const nah = (q, ...ins) => ins.forEach(i => assert.equal(judgeAny(i, q).correct, false, `"${i}" should not count`));
  const dogs = { question: "A breed of dog", answers: ["Pug", "Labrador", "Dachshund", "Chihuahua", "Rottweiler", "Dog"] };
  yes(dogs, "dgo", "pug dog", "Labradors", "dashund", "Chiuahua", "rotweiler", "rottwieler");
  nah(dogs, "cat", "pig", "lab rat", "poodle");
  const places = { question: "A mountain or river", answers: ["Mount Everest", "River Thames", "Ben Nevis", ["Mount Kilimanjaro", "Kilimanjaro"]] };
  yes(places, "Everest", "Thames", "thames river", "Mt Everest", "Kilimanjaro");
  nah(places, "Nevis Ben", "Mount", "River");
  const clubs = { question: "A Premier League club", answers: ["Tottenham Hotspur", "Manchester United", "Manchester City", "Leicester City"] };
  yes(clubs, "Tottenham", "Tottenham Hotspurs", "Leicester", "Manchester Utd");
  nah(clubs, "Manchester", "Chelsea");
  const misc = { question: "A country", answers: ["Philippines", "Iran", "Iraq", "Austria", "Australia"] };
  yes(misc, "Filipines", "Phillipines", "Austrailia", "Iraq");
  nah(misc, "Peru", "Germany");
  yes({ question: "A fruit", answers: ["Strawberry", "Blueberry", "Tomato"] }, "strawberries", "blueberries", "tomatoes");
  nah({ question: "A monarch", answers: ["Henry VIII"] }, "Henry VII", "Henry IX");
});

test("number answers keep their text aliases; irregular plurals, battles, castles and maker names", async () => {
  const { judgeAny } = await import("../shared/match.js");
  const yes = (q, ...ins) => ins.forEach(i => assert.equal(judgeAny(i, q).correct, true, `"${i}" should count`));
  const nah = (q, ...ins) => ins.forEach(i => assert.equal(judgeAny(i, q).correct, false, `"${i}" should not count`));
  const st = { question: "A character in Stranger Things", answers: [["Eleven", "El", "Jane Hopper"], "Mike Wheeler"] };
  yes(st, "Eleven", "11", "El", "Jane Hopper", "jane hoper");
  nah(st, "12", "Twelve", "Elf");
  yes({ question: "A skateboard trick", answers: [["180", "One-eighty"], "Ollie"] }, "180", "one eighty", "one-eighty");
  nah({ question: "A skateboard trick", answers: [["180", "One-eighty"], "Ollie"] }, "18", "810");
  yes({ question: "An animal in Aesop's fables", answers: ["Mouse", "Goose", "Wolf", "Ox"] }, "mice", "geese", "wolves", "oxen");
  yes({ question: "A battle of the English Civil War", answers: ["Naseby", "Battle of Marston Moor"] }, "Battle of Naseby", "Marston Moor", "battle of marston moor");
  yes({ question: "A castle Edward I built in Wales", answers: ["Conwy Castle", "Harlech"] }, "Conwy", "Harlech Castle");
  yes({ question: "A Ford model", answers: ["Fiesta", "Focus", "Mondeo"] }, "Ford Fiesta", "ford focus", "Fiesta");
  nah({ question: "A Ford model", answers: ["Fiesta", "Focus", "Mondeo"] }, "Ford", "Vauxhall Corsa");
});
