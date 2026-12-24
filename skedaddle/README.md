# SKEDADDLE

**20 questions. One giant stone head. One run a day.**

You're a burglar who tried to steal a museum statue. Its head came off and is rolling after you: a different historical figure every day. Every right answer is a burst of speed that leaves it behind for a moment; while you think, it gains. Guess as many times as you like: a wrong guess costs nothing but time. When the clock runs out, it catches you. The run goes through eight stretches, two or three questions each: out of a temple, through caves, into the jungle, across a river, in a jeep, over a rope bridge, down a mine in a cart, and onto an airstrip where stage 20 is the take-off.

- Same 20 questions for everyone each day; the day turns over at midnight UK time.
- Every question is a prompt with lots of right answers, and you need any one: **"A country that borders Germany"**, **"A film directed by Steven Spielberg"**. Stages 1–5 (easy) are subjects everyone knows with famous answers. By 16–20 (brutal) the subjects are niche and it's hard to think of a single one: "A member of Sonic Youth". (See *How difficulty is set*.)
- Type the answer. 15 seconds per stage for 1–10, then 10 seconds.
- Wrong guesses are free; keep going until you're right or the head catches you. The answer stays hidden until then.
- Small typos are forgiven, and numbers can be digits or words (see *How answers are judged*).
- Score = stages survived (0–20). Ties go to the lower total answer time.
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
| `npm run build-bank` | Rebuilds the question bank (`data/bank.json`, about a thousand questions) from Wikidata and the hand-written lists, with scores and checks (needs the network the first time; cached in `.cache/`) |
| `npm run schedule-bank` | Deals the bank into daily files, 20 a day, never rewriting a day that already has a file |
| `npm run research-questions` | Checks every answer on every list appears in the question's Wikipedia source, and scores how familiar each question is (needs the network; the first run downloads about 80 MB of trivia archives) |
| `npm run question-stats` | After launch: how hard each question really played, from real runs |
| `npm run build-demo` | Builds a static, serverless copy in `dist/demo/` (see below) |

Optional environment variables:

- `PORT`: the port to listen on.
- `SKEDADDLE_SECRET`: signs player cookies. If unset, one is generated into `data/state/.secret`; keep it stable or everyone gets a new identity.
- `SKEDADDLE_DATA`: where `questions/`, `practice.json` and `state/` live (default `data/`).
- `SKEDADDLE_CLOCK_OFFSET_MS`: shifts the server clock, for testing midnight by hand.
- `SKEDADDLE_ADMIN_KEY`: the key for the owner's stats page. If unset, one is generated into `data/state/.admin-key` and the startup log says where.

Runs and visits are saved in `data/state/runs.json`, which is gitignored.

### The owner's stats page

Open `/admin` on the real server (for example http://localhost:8080/admin) and enter the admin key. It shows:

- **today:** visitors (and how many are new), how many played, median chambers survived, escapes, median time in a run, median time on the site, and total time played;
- **the last 30 days:** a chart and a table of the same numbers;
- **today's hours:** when people play (UK time);
- **today's chambers:** how many players reached each question, how many got through, and the median time and wrong guesses it took (the quickest way to spot a question in the wrong tier);
- **all time:** visitors, players, returning players, runs and total time played.

Players are anonymous. A player is a random ID in a cookie, so one person on two devices counts twice, and there are no names or emails to see. "Time on the site" is from someone's first request of the day to their last, so a tab left open and returned to counts the gap. Wrong keys are rate-limited (five tries, then one a minute). The key is kept in that browser until you press *Forget key*. The page only works on the real server: the static demo has no stats to show.

### The demo build

`npm run build-demo` writes a static copy to `dist/demo/` for hosting with no server, such as a preview link. It bundles the questions and their answers and runs the same rules in the browser, so it says "Demo" on screen and is **not cheat-proof**. Never deploy `dist/` as the real game. The real server doesn't serve it.

The demo also has `answers.html`, linked from the start and results screens: every question for any day with its answers, behind a password. Only a PBKDF2 hash of the password is in the code (`client/answers.js`), so the public repo doesn't give it away. It's a curtain, not a lock: the demo already sends every answer to the browser, so anyone who reads the page's code can find them. To change the password, run this and paste the output over `PASSWORD` in `client/answers.js`, then rebuild:

```bash
node -e 'const c=require("crypto"),s=c.randomBytes(16),i=310000;console.log({salt:s.toString("hex"),iterations:i,hash:c.pbkdf2Sync(process.argv[1],s,i,32,"sha256").toString("hex")})' 'NEW PASSWORD'
```

## How it fits together

```
shared/     rules used everywhere: config, London dates, seeded RNG, question validation, the run engine, the service API
server/     Node http server: static files, JSON API, signed cookie identity, rate limits, JSON file store
client/     the page: state machine (main.js), the 3D chase (scene3d.js, gl-*.js), the lite picture version (scene.js), sound, API client
data/       questions/YYYY-MM-DD.json (one file per day), practice.json, TEMPLATE.json,
            research.json (the fact-check evidence), WRITING.md (how to write questions)
scripts/    validate-questions.js, research-questions.js, question-stats.js, build-demo.js
test/       node:test suites; fixtures/ holds a fixed question set so content edits never break tests
```

The server is the only thing that knows the answers. It stamps the time it serves each question, judges each answer against that stamp, and works out the score itself. The client sends what you typed and draws whatever the server says happened. The countdown on screen is only a display.

API (all JSON, identity via the `sk_pid` cookie): `GET /api/session`, `POST /api/run/start`, `POST /api/run/serve`, `POST /api/run/answer {round, text}`, `GET /api/run/state`, `GET /api/leaderboard`, `GET /api/stats`, `GET /api/practice`, `GET /api/health`. The Cloudflare worker adds `POST /api/owner/stats {key}` for the in-game owner panel.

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

1. **Every question is a prompt with many answers.** Any one counts. Difficulty comes from how hard it is to think of one: famous subjects with famous answers early (planets, Tom Hanks films), niche subjects late (members of Sonic Youth, buildings by Oscar Niemeyer). Even the late ones name something you've probably heard of.
2. **Every list must be complete**, or a player types something true and is told it's wrong. Generated lists are Wikidata query results, corrected by hand where Wikidata is wrong (`scripts/bank/fixes.js`). Hand-written lists are checked against a Wikipedia article: the build drops any question with an answer the article doesn't contain.
3. **An ease rating sets the order.** Every question in the bank has a rating in `data/bank/ease.json`: the percentage of players expected to type one right answer before the clock runs out. It is the average of three independent AI raters picturing typical 18-to-35-year-olds in the UK (see `data/WRITING.md`). Questions under 8% are never used. Wikipedia readership only breaks ties between equal ratings. Each tier is cut into five bands and every day takes one from each, so every day has the same slope, and within a day the questions run strictly from easiest to hardest. No day has more than four questions from one category, or repeats a family or a subject. A new question needs a rating before `schedule-bank` will run.
4. **After launch**, `npm run question-stats` fits a Rasch model to real runs and flags questions that played out of their tier, and the `/admin` page shows how many players got through each chamber today. That's the real measure; the rest is the best guess before anyone has played.

`npm test` fails if any shipped question is unsourced, has an answer missing from its source, or is out of order.

## Adding tomorrow's maze

The bank fills the days to 23 December 2026. No subject or theme is ever used twice, so new days need new subjects. To add more, add subjects to `scripts/bank/subjects.js` or rows to `data/bank/hand.js`, then run `npm run build-bank` and `npm run schedule-bank`: it writes the days after the last existing file. To write a day by hand instead:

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
    "question": "A Baltic state",
    "answers": ["Estonia", "Latvia", "Lithuania"],
    "reject": ["Finland", "Belarus"],
    "explanation": "Estonia, Latvia and Lithuania.",
    "source": "https://en.wikipedia.org/wiki/Baltic_states"
  }
]
```

| Field | Rule |
|---|---|
| `id` | Unique. Convention: `DATE-rNN` |
| `date` | Must match the file name |
| `round` | 1–20, each exactly once |
| `difficulty` | Must match the round: 1–5 `easy`, 6–10 `medium`, 11–15 `hard`, 16–20 `brutal` |
| `answers` | Every right answer, any one of which counts. Each is a string, or a list of spellings with the one shown to players first: `["Myanmar", "Burma"]`. The list must be complete |
| `answer`, `accept` | Instead of `answers`, for a question with one right answer: the answer as shown, and optional other spellings (`["Holland", "The Netherlands"]`). If the answer reads as a number ("1492"), it's judged numerically. A question uses `answers` or `answer`, never both |
| `reject` | Optional. Near misses that must be wrong: `["Niger"]` for Nigeria. Add one whenever a wrong answer is within a typo or two of the right one |
| `explanation` | One line, shown after a crush. For a list, name the answers players might have missed (the game also shows up to 12 of them) |
| `source` | The English Wikipedia article that states the fact. Required by the tests |
| `tierNote` | Optional. Why this question is placed against its measures (e.g. an everyday-word answer to a little-known fact) |
| `_check` | Optional note that a fact needs checking; the validator lists these |

3. Run `npm run research-questions -- data/questions/YYYY-MM-DD.json`. Every answer must be found in its source. Check the familiarity it reports.
4. Run `npm run validate-questions`. It checks the count, rounds and tiers, runs every answer and spelling through the matcher (each must pass) and every `reject` (each must fail), and rejects any question used in the previous 60 days.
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
- [ ] **Any one.** On a prompt, answer with the least obvious item on the list: it counts, and the verdict names that answer. Let the clock run out: "Any of these would have done" lists the answers (up to 12, then "and N more").
- [ ] **Stats page.** Open `/admin`, enter a wrong key: "That key isn't right". Enter the right one: today's tiles and the chambers table match a run you just played. Reload: still logged in. *Forget key*: back to the login.
- [ ] **Typos.** Answer a long one with two letters swapped. It counts and says "Counted as … (typo forgiven)". A number off by one digit is wrong.
- [ ] **Refresh mid-question.** Refresh with about 6 seconds left. The same question comes back with about 6 seconds, not 15, and a "the head kept rolling" toast.
- [ ] **Refresh between chambers.** Refresh during the sprint. You get "Continue: stage N", and the clock only starts after the countdown.
- [ ] **Close and reopen after finishing.** The results come back. No new run until tomorrow.
- [ ] **Device clock change.** Move the phone's clock forward an hour mid-run. Nothing changes, because the game only uses the server's clock.
- [ ] **First visit at 23:59:55.** Start the server with `SKEDADDLE_CLOCK_OFFSET_MS` set to put it just before midnight, e.g. `SKEDADDLE_CLOCK_OFFSET_MS=$(node -e 'console.log(Date.parse("2026-12-03T23:59:55Z")-Date.now())') npm start`. Start a run. It keeps 3 December's questions after midnight. The results then say "The next maze is open", and the button takes you to 4 December. In summer, use 22:59:55Z, because London is on BST.
- [ ] **Offline mid-run.** Turn on airplane mode, answer, turn it back off. You see "Lost the connection", then "Reconnected", and the server's verdict stands.
- [ ] **Keyboard only.** Tab to Start, press Enter, type answers and press Enter, and Tab through the results. M mutes only when you're not in the answer box. Focus is always visible.
- [ ] **Screen reader.** Each question is announced and focus lands in the labelled answer box, then "5 seconds" and "3 seconds" warnings, then the result.
- [ ] **Reduced motion.** Turn on "reduce motion" in the OS. No shake, slower scrolling, and fades instead of wipes between zones; the head still closes in, because it's the timer.
- [ ] **Sound.** Silent until the first tap, then on. Mute, reload: still muted.
- [ ] **Share.** Copy the result and paste it somewhere. It reads `SKEDADDLE YYYY-MM-DD`, then `N/20` with 20 squares (🟩 first guess, 🟨 after wrong guesses, 🟥 the walls won, ⬛ not reached), then the time line.
- [ ] **Landscape tablet and desktop.** The layout centres, and the burglar, the vehicles and the head are sized to fit the width.

## Accessibility notes

The answer is a labelled text field with a real submit button. Right and wrong are marked with ✓/✗ and words, never colour alone. Text meets WCAG AA contrast. Live regions announce questions, warnings and results. The last-3-seconds pulse is 1 Hz, well under the 3-flashes-a-second limit. See CHANGES.md for the reasoning behind every design and anti-cheat decision.
