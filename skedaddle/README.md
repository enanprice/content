# SKEDADDLE

**20 chambers. One run a day.**

You're a runner trapped in a stone maze. In every chamber two spike walls grind in from the sides, and the only way to push them back is to answer the trivia question before they meet. Guess as many times as you like: a wrong guess costs nothing but time. When the clock runs out, they close. Get all 20 and you escape.

- Same 20 questions for everyone each day; the day turns over at midnight UK time.
- Chambers 1–5 are easy, 6–10 medium, 11–15 hard, 16–20 brutal. It's general knowledge throughout, from things nearly everyone knows to things only keen quizzers know, asked from angles people haven't heard a hundred times. Every question is checked against half a million existing trivia questions (see *How difficulty is set*).
- Type the answer. 15 seconds per chamber for 1–10, then 10 seconds.
- Wrong guesses are free; keep going until you're right or the walls meet. The answer stays hidden until then.
- Small typos are forgiven, and numbers can be digits or words (see *How answers are judged*).
- Score = chambers survived (0–20). Ties go to the lower total answer time.
- One run per player per day. Refreshing or going offline doesn't buy you another go.

## Run it

Needs Node 20 or newer. There's nothing to install.

```bash
npm start
```

Then open http://localhost:8080.

| Command | What it does |
|---|---|
| `npm start` | Serves the game and its API on `PORT` (default 8080) |
| `npm test` | Unit and HTTP tests (`node --test`) |
| `npm run validate-questions` | Checks every question file. Run it before every deploy |
| `npm run research-questions` | Fact-checks every answer against its Wikipedia source, checks it isn't a worn-out quiz question, and scores how familiar it is (needs the network; the first run downloads about 80 MB) |
| `npm run question-stats` | After launch: how hard each question really played, from real runs |
| `npm run build-demo` | Builds a static, serverless copy in `dist/demo/` (see below) |

Optional environment variables:

- `PORT`: the port to listen on.
- `SKEDADDLE_SECRET`: signs player cookies. If unset, one is generated into `data/state/.secret`; keep it stable or everyone gets a new identity.
- `SKEDADDLE_DATA`: where `questions/`, `practice.json` and `state/` live (default `data/`).
- `SKEDADDLE_CLOCK_OFFSET_MS`: shifts the server clock, for testing midnight by hand.

Runs are saved in `data/state/runs.json`, which is gitignored.

### The demo build

`npm run build-demo` writes a static copy to `dist/demo/` for hosting with no server, such as a preview link. It bundles the questions and their answers and runs the same rules in the browser, so it says "Demo" on screen and is **not cheat-proof**. Never deploy `dist/` as the real game. The real server doesn't serve it.

## How it fits together

```
shared/     rules used everywhere: config, London dates, seeded RNG, question validation, the run engine, the service API
server/     Node http server: static files, JSON API, signed cookie identity, rate limits, JSON file store
client/     the page: state machine (main.js), canvas scene, procedural runner, Web Audio, API client
data/       questions/YYYY-MM-DD.json (one file per day), practice.json, TEMPLATE.json,
            research.json (the fact-check evidence), WRITING.md (how to write questions)
scripts/    validate-questions.js, research-questions.js, question-stats.js, build-demo.js
test/       node:test suites; fixtures/ holds a fixed question set so content edits never break tests
```

The server is the only thing that knows the answers. It stamps the time it serves each question, judges each answer against that stamp, and works out the score itself. The client sends what you typed and draws whatever the server says happened. The countdown on screen is only a display.

API (all JSON, identity via the `sk_pid` cookie): `GET /api/session`, `POST /api/run/start`, `POST /api/run/serve`, `POST /api/run/answer {round, text}`, `GET /api/run/state`, `GET /api/leaderboard`, `GET /api/stats`, `GET /api/practice`, `GET /api/health`.

## How answers are judged

`shared/match.js`, the same code on the server, in the tests and in the demo:

- Case, accents, punctuation, a leading "the/a/an" and a trailing plural "s" don't matter.
- Numbers can be digits or words, with or without units ("8", "eight", "8 legs", "fourteen ninety-two"), but must be exact.
- Typos: none allowed up to 3 letters, 1 up to 6, 2 up to 11, 3 beyond. Swapped neighbours count as one. The first letter must be right.
- If what you typed is at least as close to a `reject` entry as to the answer, it's wrong.
- The phone's own autocorrect is turned off so everyone gets the same rules.

To check a tricky case: `node -e 'import("./shared/match.js").then(m => console.log(m.judge("Nigerai", {answer: "Nigeria", reject: ["Niger"]})))'`

## How difficulty is set

Read `data/WRITING.md` before writing questions. In short:

1. General knowledge throughout, from "what colour are 'black box' recorders?" (*orange*) to "which country is entirely surrounded by South Africa?" (*Lesotho*). Specialist trivia doesn't belong, even in chamber 20.
2. Every question cites the English Wikipedia article that states its fact. `npm run research-questions` checks the answer actually appears there and prints the sentence as evidence.
3. The same script checks each question hasn't been asked to death, by matching it against about 540,000 Jeopardy! clues and all of Open Trivia DB (`shared/freshness.js`). Five or more matches and it's WORN; the tests fail.
4. It also scores familiarity: how common the answer is as a word (subtitle frequency) plus how widely read the topic is (Wikipedia pageviews). Tier by tier the scores must fall, and no question may be a whole tier out of place unless its `tierNote` says why (`shared/difficulty.js`). It's a guard rail: it tells *orange* from *aphelion*, but not a famous fact from an obscure one about the same everyday word.
5. After launch, `npm run question-stats` fits a Rasch model to real runs and flags questions that played out of their tier. That's the real measure; the rest is the best guess before anyone has played.

`npm test` fails if any shipped question is unsourced, unconfirmed in its source, worn out, or out of order.

## Adding tomorrow's maze

1. Copy `data/TEMPLATE.json` to `data/questions/YYYY-MM-DD.json`, using the UK date it should run.
2. Fill in exactly 20 questions, one per round, in this shape:

```json
[
  {
    "id": "2026-12-06-r01",
    "date": "2026-12-06",
    "round": 1,
    "difficulty": "easy",
    "category": "geography",
    "question": "What is the capital of Canada?",
    "answer": "Ottawa",
    "accept": [],
    "reject": ["Toronto", "Montreal"],
    "explanation": "Ottawa was chosen in 1857, partly as a compromise between Toronto and Montreal.",
    "source": "https://en.wikipedia.org/wiki/Ottawa"
  }
]
```

| Field | Rule |
|---|---|
| `id` | Unique. Convention: `DATE-rNN` |
| `date` | Must match the file name |
| `round` | 1–20, each exactly once |
| `difficulty` | Must match the round: 1–5 `easy`, 6–10 `medium`, 11–15 `hard`, 16–20 `brutal` |
| `answer` | The answer as it should be shown to players. If it reads as a number ("8", "1492", "300,000"), the question is judged numerically |
| `accept` | Optional. Other spellings or names that count: `["Holland", "The Netherlands"]`, `["Au"]` |
| `reject` | Optional. Near misses that must be wrong: `["Niger"]` for Nigeria. Add one whenever a wrong answer is within a typo or two of the right one |
| `explanation` | One line, shown after a crush |
| `source` | The English Wikipedia article that states the fact. Required by the tests |
| `tierNote` | Optional. Why this question is placed against its measures (e.g. an everyday-word answer to a little-known fact) |
| `_check` | Optional note that a fact needs checking; the validator lists these |

3. Run `npm run research-questions -- data/questions/YYYY-MM-DD.json` and read every evidence line. Check the familiarity and freshness it reports.
4. Run `npm run validate-questions`. It checks the count, rounds and tiers, runs every `answer` and `accept` through the matcher (each must pass) and every `reject` (each must fail), and rejects any question used in the previous 60 days.
5. Commit `data/research.json` with the file, then deploy, or just drop the file in: the server rereads the folder every minute.

If a day has no file, the game builds a stand-in from finished days and the practice set, so it never breaks. But write the file.

## Tuning timers and difficulty

Everything lives in `shared/config.js`:

```js
TIMER_EARLY: 15,        // seconds per question before LATE_ROUND_START
TIMER_LATE: 10,         // seconds per question from LATE_ROUND_START
LATE_ROUND_START: 11,   // also when the red grade and frantic runner kick in
NETWORK_GRACE_MS: 300,  // how late an answer may arrive and still count
GUESS_GAP_MS: 400,      // the fastest anyone may guess again (stops scripts cycling through numbers)
TIERS: [...]            // which rounds are easy / medium / hard / brutal
ANSWER_RATE, API_RATE   // rate limits (token buckets: capacity, refills per second)
```

The server, the client and the validator all read this file, so a change applies everywhere. Changing the tiers invalidates existing question files, and the validator will tell you which ones.

## Manual QA checklist

Run through these before a release. DevTools device mode on a phone size is fine for most.

- [ ] **Slow network.** DevTools → Network → "Slow 3G". Start a run and answer with about 1 second left. It should count; the display subtracts half the round trip and the server allows 300 ms. Answer right at 0: crushed, with the right answer shown.
- [ ] **Tab backgrounding.** Mid-question, switch tabs for longer than the time left, then come back. You should be crushed immediately, not handed a fresh timer.
- [ ] **Double submit.** Type an answer and hit Enter twice fast, or Enter then Go. Only the first counts.
- [ ] **Phone keyboard.** On a real phone, tap Start: the keyboard opens straight away, the question and answer box stay visible above it, and it stays open between chambers. Autocorrect doesn't touch what you type.
- [ ] **Wrong guesses.** Guess wrong: the box shakes, says "Not …", clears and keeps focus, and the clock keeps going. Type the same wrong thing again: "Already tried". Guess right after a miss: that chamber shows 🟨 in the share grid. Let the clock run out after guessing: the results list your guesses.
- [ ] **Typos.** Answer a long one with two letters swapped. It counts and says "Counted as … (typo forgiven)". A number off by one digit is wrong.
- [ ] **Refresh mid-question.** Refresh with about 6 seconds left. The same question comes back with about 6 seconds, not 15, and a "the walls kept moving" toast.
- [ ] **Refresh between chambers.** Refresh during the sprint. You get "Continue: chamber N", and the clock only starts after the countdown.
- [ ] **Close and reopen after finishing.** The results come back. No new run until tomorrow.
- [ ] **Device clock change.** Move the phone's clock forward an hour mid-run. Nothing changes, because the game only uses the server's clock.
- [ ] **First visit at 23:59:55.** Start the server with `SKEDADDLE_CLOCK_OFFSET_MS` set to put it just before midnight, e.g. `SKEDADDLE_CLOCK_OFFSET_MS=$(node -e 'console.log(Date.parse("2026-12-03T23:59:55Z")-Date.now())') npm start`. Start a run. It keeps 3 December's questions after midnight. The results then say "The next maze is open", and the button takes you to 4 December. In summer, use 22:59:55Z, because London is on BST.
- [ ] **Offline mid-run.** Turn on airplane mode, answer, turn it back off. You see "Lost the connection", then "Reconnected", and the server's verdict stands.
- [ ] **Keyboard only.** Tab to Start, press Enter, type answers and press Enter, and Tab through the results. M mutes only when you're not in the answer box. Focus is always visible.
- [ ] **Screen reader.** Each question is announced and focus lands in the labelled answer box, then "5 seconds" and "3 seconds" warnings, then the result.
- [ ] **Reduced motion.** Turn on "reduce motion" in the OS. No shake, no camera glide; the walls still close, because they're the timer.
- [ ] **Sound.** Silent until the first tap, then on. Mute, reload: still muted.
- [ ] **Share.** Copy the result and paste it somewhere. It reads `SKEDADDLE YYYY-MM-DD`, then `N/20` with 20 squares (🟩 first guess, 🟨 after wrong guesses, 🟥 the walls won, ⬛ not reached), then the time line.
- [ ] **Landscape tablet and desktop.** The layout centres, and the walls still start at the screen edges.

## Accessibility notes

The answer is a labelled text field with a real submit button. Right and wrong are marked with ✓/✗ and words, never colour alone. Text meets WCAG AA contrast. Live regions announce questions, warnings and results. The last-3-seconds pulse is 1 Hz, well under the 3-flashes-a-second limit. See CHANGES.md for the reasoning behind every design and anti-cheat decision.
