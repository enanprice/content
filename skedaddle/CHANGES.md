# CHANGES: Unearthed → SKEDADDLE

The old game (Unearthed: name someone born in a given decade, dig for points) has been replaced by SKEDADDLE, a daily 20-question trivia run with a boulder behind you (spike walls until 8 December). This file records what existed before, what happened to each piece, every judgement call I made where the brief was ambiguous, and what's still missing.

## 1. Audit of the old site

Unearthed was a single static page (`unearthed/index.html`, about 1,000 lines of vanilla JS, no build step, no server) plus a 47 MB generated answer bank and the Python scripts that harvested it from Wikidata.

| Old feature | Where it lived | What it is now |
|---|---|---|
| Daily numbered set, the same for everyone | `DAY` counter from 1 Dec 2026, seeded draw | The daily maze: 20 questions per Europe/London date, from `data/questions/YYYY-MM-DD.json` |
| "Seven random drawers": unranked replay any time | `play("random", true)` | **Practice run**: 20 questions from the practice set plus finished days, same rules, never saved. On the start screen and the results screen |
| Resume after refresh | localStorage per day | Server-side run; a refresh mid-question resumes with the **server's** remaining time |
| Question timer (25 s, client-side) | `setInterval` | 15 s for chambers 1–10, 10 s for 11–20, enforced on the server (`shared/engine.js`) |
| Sound effects with a mute button, choice remembered | `Sound` object, `unearthed-muted` key | `client/audio.js`: same pattern (`skedaddle-muted` key), muted until the first tap, Web Audio synth with hooks for real files |
| Share: clipboard, textarea fallback, toast | `#share`, `#sharebox`, `toast()` | Same code path (`copyShare()` in `client/main.js`) with the emoji grid |
| Results: total, rank tier, per-answer ledger | `#screen-end` | Results sheet: score, average time, the question that ended the run with its answer and explanation, stats, leaderboard, countdown |
| Reduced-motion support | CSS media query + `REDUCED` flag | Kept in CSS and extended into the canvas (no shake, no camera glide, fewer particles, gentler flicker) |
| Keyboard play (Enter to submit) | form submit | Type the answer and press Enter (or Go). Enter starts, M mutes when you're not typing, full Tab order with visible focus |
| Toast messages | `.toast` | Kept, restyled as parchment |

**Not in the old site, so nothing to preserve:** accounts, a leaderboard, streaks, stats, settings, ads, analytics, legal pages. The brief asked for a leaderboard, streaks and stats, so those are new. There are still no accounts, ads, analytics or legal pages.

## 2. Decisions and assumptions

**Added a small Node server.** "Keep the existing stack" and "never send answers to the client" conflict: a static page can't hide answers or own a clock. I kept the stack (vanilla JS, ES modules, no framework, no build step) and added a dependency-free server using only Node's `http` module (`server/`). The game rules live in `shared/` and run unchanged on the server, in the tests and in the browser demo.

**Identity is an anonymous signed cookie.** There were no accounts. Each browser gets an HMAC-signed, HttpOnly `sk_pid` cookie (400 days). The obvious hole: clearing cookies or switching browser gives a new player and a second run. Closing it needs real accounts, which is out of scope.

**Storage is a JSON file** (`data/state/runs.json`, written atomically via rename). Fine for one server process. To scale out, replace `server/store.js`. Its interface is four functions: `get`, `put`, `forDate`, `forPlayer`.

**When the clock runs.** The server stamps `servedAt` when it hands out a question and accepts an answer up to the limit plus 300 ms of network grace. A correct answer that arrives late doesn't count: you're crushed. Questions are served only after the 3-2-1 countdown and after each sprint between chambers, so the animations are never on the clock. Time between chambers is unlimited, but the next question isn't visible yet, so waiting gains nothing.

**Display clock vs real clock.** The on-screen number is computed from the server's `remainingMs` minus half the request's round trip. When it reaches zero, the client waits out the grace period, then asks the server what happened. The device's clock is never used in the real game, so changing it does nothing.

**Midnight.** A run belongs to the London date it started on. A run started at 23:59 keeps its own questions after midnight. A run left untouched between chambers for 10 minutes past the date change ends where it stood (reason `abandoned`, score kept).

**Scoring and tie-breaks.** Score = chambers survived (0–20), derived on the server; the client never reports a score. Average answer time = the mean time to the right answer, wrong guesses included, so guessing wildly costs you on the tie-break. Leaderboard order: score, then lower total time over correct answers, then whoever finished first.

**Streak** = consecutive London days on which you started a run. Starting counts, since starting uses up the day's attempt.

**Missing days.** If a date has no file, the server builds a stand-in from questions that are already public (finished days and the practice set), seeded by the date, so everyone still gets the same 20. It never borrows from a future day; an earlier draft did, and that would have leaked tomorrow's questions. There's a test for this.

**Practice.** Practice draws only on public questions, so `/api/practice` sends them with answers and the browser judges the run. That's harmless because those answers are already public. Practice never touches stats or the leaderboard.

**Demo build for static hosting.** The shared preview link can't run a server, so `npm run build-demo` produces `dist/demo/`, which bundles the questions and runs the same rules in the browser. It's labelled as a demo on screen, and it is not cheat-proof. The real server never serves `dist/`, so the answers can't leak from a normal deployment.

**Score migration.** Old scores were "feet dug", 0 to about 700 a night, stored only in each player's browser (`unearthed-born2-*` keys). They're a different game in a different unit and nothing was stored server-side, so there is nothing meaningful to convert. New scores are 0–20 and start fresh. The old keys are left in place, unused, and are harmless.

**The runner is a procedural canvas skeleton, not a sprite sheet.** One rig of about 12 joint angles drives all six states (idle, run, panic, sprint, crushed, escape), plus a "ready" crouch for the countdown. States cross-fade, so nothing pops. The run cycle is continuous (infinitely many frames, not 8), and the scarf is a 10-point verlet chain that streams back at speed. There are no frame assets to draw or preload, and it stays crisp at any size. The cost: it has less hand-drawn character than a good sprite sheet. To swap one in later, replace `runner.draw()`; the state machine doesn't care.

**The crush stays non-graphic.** The walls slam, dust billows, a strip of scarf tears off and flutters down, the runner fades to a flat silhouette, and the screen goes to black. No blood and no squashing. The wall rust was redrawn as vertical run-off streaks after the first version looked like splatter under the red late-round grade.

**Flashing.** The red pulse in the last 3 seconds is a 1 Hz sine on a vignette, not a flash. Torch flicker is small-area and low-amplitude. Nothing alternates more than 3 times a second.

**Sound** is synthesised with Web Audio. Every effect is a named hook in `SOUND_FILES` (`client/audio.js`); give it a URL and the file plays instead.

**The name is one constant.** `GAME_NAME` in `shared/config.js`. The HTML contains `%GAME_NAME%` placeholders that the server and the demo build fill in, and the client also sets the title and logo from the constant. README and CHANGES name the game in prose; edit those by hand if it's ever renamed.

**Question quality.** The first 80 questions were replaced in the fourth pass (section 5). For the record, testing that first set caught one error of mine: "Frankly, my dear…" is not the last line of *Gone with the Wind*. Section 5 describes the fact-checking that now runs on every question.

## 3. Typed answers (second pass)

Multiple choice was replaced with typed answers, at the owner's request. Notes on how and why:

**How answers are judged** (`shared/match.js`, used by the server, the tests and the demo):

- Case, accents, punctuation and a leading "the/a/an" are ignored. So is a trailing plural "s" ("Incas" = "Inca").
- Numbers can be digits or words, with or without units: "8", "eight", "8 legs", "300,000", "300 thousand", "fourteen ninety-two", "nineteen oh five". Numbers get no typo slack. "1493" for 1492 is wrong, not a typo.
- Typos are forgiven by length: none up to 3 letters, 1 edit up to 6, 2 up to 11, 3 beyond. Swapped neighbours count as one edit. A fuzzy match must start with the right letter, which stops most "different word that happens to be close" accidents.
- Each question can list `accept` (other right answers: "Dutch" for the Netherlands, "Gold" for Au) and `reject` (near misses that are wrong). If what you typed is at least as close to a rejected answer as to a right one, it's wrong. Writing the converted questions turned up real cases where plain fuzzy matching would have wrongly passed an answer: Niger for Nigeria, carbon monoxide for carbon dioxide, Richard II for Richard III.
- The validator now judges every question's own answers against itself. Every `answer` and `accept` must pass and every `reject` must fail, so a bad `reject` list can't ship.

**Fairness over cleverness.** The input turns off the phone's own autocorrect, autocapitalise and spellcheck. Otherwise iPhone and Android players would get different "help", and autocorrect sometimes turns a right answer into a wrong one. Everyone gets the same matcher instead. A forgiven typo is labelled "Counted as X (typo forgiven)", so players can see what happened and nobody wonders whether they were robbed.

**The timer went up to 15 s / 10 s** (was 10 s / 5 s), the owner's choice. Five seconds is fine for tapping one of four buttons but not for typing "Mitochondria" on a phone.

**Option shuffle removed.** It only existed so that two players couldn't compare button positions. There are no buttons now. The client sends `{round, text}` and the answer still never leaves the server before you've answered.

**Mobile keyboard.** The input is focused inside the Start tap (iOS only opens the keyboard from a user gesture) and is never disabled between chambers, only locked, so the keyboard stays up for the whole run. The page sizes itself to `visualViewport` and squeezes the HUD and plaque when the visible height drops under 600 px, so the question, the runner and the answer box all stay on screen above the keyboard.

**Questions were rewritten where typing broke them.** Anything that only made sense with options in front of you ("Which of these…") was reworded. Two needed real changes: the speed of light now asks "roughly how many km/s" and accepts 300,000 or 299,792, and saffron now asks which part of the crocus it comes from.

## 4. Wrong guesses are free, and the name is SKEDADDLE (third pass)

**Wrong guesses no longer kill you**, at the owner's request. You keep guessing until you're right or the clock runs out. The trivia part needed a few rules to survive that:

- **The answer stays secret until the run is over.** A wrong guess gets back "wrong" and a count, nothing else. The answer and explanation only appear when the walls close. There's a test for this.
- **Time is the cost.** Your time for a chamber runs from serving to the right answer, misses included, and ties are broken on total time. So spraying guesses still loses to knowing.
- **No machine-gunning.** The server refuses guesses closer together than `GUESS_GAP_MS` (400 ms). No person types that fast, but it stops a script trying every number from 1 to 40 in a 15-second window. The page waits out the gap itself, so nobody sees an error.
- **Repeats don't count.** Typing the same wrong thing twice (after normalising) is caught on the page ("Already tried") and not counted twice on the server.
- **The share grid shows it.** 🟩 first guess, 🟨 got there after wrong guesses, 🟥 the walls won. Without this, a lucky spammer's 20/20 would look identical to a clean one.
- **Results list your guesses**, so the screen explains what happened: "Out of time. Your guesses: seven, nine".
- A wrong guess gives a small wall jolt, a dull thud and a shake of the answer box (no shake with reduced motion). The walls don't jump closer; only the clock moves them.

**Renamed to SKEDADDLE.** That covers the game name, the folder, the package, the env vars (`SKEDADDLE_SECRET`, `SKEDADDLE_DATA`, `SKEDADDLE_CLOCK_OFFSET_MS`), the cookie (`sk_pid`) and the browser storage keys. Nothing had been deployed, so nobody loses an identity or a setting. If it ever had been, changing the cookie name would have given every player a new identity and a second run that day.

## 5. Harder, researched questions (fourth pass)

The owner asked for questions that get progressively harder on evidence, and that are niche and abstract rather than general knowledge ("not the one about the Eiffel Tower"). That was fair: the first 80 were pub-quiz basics, and the tiers were my guesses. The "brutal" tier included the atomic number of carbon, what an acronym is, and which country Kilimanjaro is in.

**All 80 questions are new.** They're about named effects, words, ideas, origins and oddities: the Mpemba effect, the tittle, eggcorns, Goodhart's law, the Zeigarnik effect, Greek fire, chicle, zugzwang. The old set now lives in `test/fixtures/`, so tests no longer break when content changes.

**How they were made:**

- I wrote 103 candidates, each citing the Wikipedia article that states its fact.
- A new script, `scripts/research-questions.js`, fetched every article. It confirmed each answer appears in its source and printed the sentence as evidence; I read all of them. Checking the *explanations* the same way turned up five claims of mine the sources didn't support (an anatomist's name, a barnacle example, an etymology, an inventor, a nickname), so those were rewritten or cut.
- 23 candidates were dropped. Some had small answer spaces that free guesses would make trivial (a "Himalayan country", golf scores, a two-option calendar question). Others were school-level basics.
- The remaining 80 were ordered by the average monthly pageviews of their topic, over the last 12 months. Each day takes five questions from each quarter of that ranking, with categories mixed. In every set, each tier's median readership is below the last; across the four sets the tier medians are roughly 49k, 28k, 14k and 5k views a month.
- Six questions were moved against the measure because their wording changes the difficulty. Each has a `tierNote` saying why. For example, "the Defenestrations of Prague threw people out of what?" is an obscure topic but an easy question.

**Real calibration comes after launch.** Pageviews measure how familiar a topic is, not how hard a question is. `npm run question-stats` fits a Rasch model to real runs. It estimates question difficulty and player ability together, because raw "% solved" is fooled by the fact that only strong players reach chamber 18. A test simulates 1,500 players under the game's real stopping rule and checks that the model recovers the true difficulty order and catches a misplaced question.

**A matcher fix this turned up.** "panagram", the commonest misspelling of "pangram", was being judged wrong because it was as close to the decoy "anagram". Decoys now only compete with typos that share their first letter, the same rule typos already follow.

The reasoning and sources (general-knowledge norms studies, PopQA's use of pageviews, the Rasch model) are in `data/WRITING.md`.

## 6. Easy answers first, niche topics throughout (fifth pass)

The owner clarified what "niche" meant: start easy, but with unusual topics rather than pub-quiz ones, and make the *answers* get harder. The fourth pass had made the topic the difficulty instead, so chamber 1 was about Dunning–Kruger and chamber 20 about emirps, with specialist answers all the way down.

**What changed:**

- **The measure.** Difficulty is now ranked mainly by how familiar the answer is as a word: its Zipf frequency in film and TV subtitles (`shared/difficulty.js`). Topic pageviews only break ties, mostly among the rare specialist answers at the end. Subtitle frequencies were chosen because the SUBTLEX studies found they predict word familiarity better than book corpora.
- **40 new easy and medium questions.** Each has a niche topic and an everyday answer: the Mpemba effect → *freeze*, kintsugi → *gold*, Tycho Brahe's duel → *his nose*, Goodhart's law → *target*, the Great Molasses Flood → *Boston*. 40 of the fourth pass's specialist-answer questions stay on as chambers 11–20. One question per topic.
- **Four hand placements**, each with a `tierNote`. *New College*, *golden duck* and *Greek fire* are jargon made of everyday words, so they're harder than their word frequency says. *Seahorse* is rare in subtitles but easy when the question says "Greek for which animal".
- **The fact-checker found more of my errors.**
  - "Colossus was one of the first programmable computers" is wrong: the source says it was *not fully* programmable.
  - "Hummingbirds are the only birds that fly backwards" appeared only in a citation title, not the article, so that question was dropped.
  - "Xenon means stranger" had only been "confirmed" by a paper titled *Will xenon be a stranger or a friend?*. The article's real etymology ("foreign(er), strange(r) or guest") is now the evidence, and all three are accepted.
- **Two bugs in the checker itself**, both of which hid real evidence. A stray `<` made the tag stripper swallow paragraphs. A section wrapped in a template was deleted as markup. Both are fixed.

## 7. General knowledge, asked freshly (sixth pass)

The owner played the fifth pass and found it far too hard. They wanted general knowledge, starting easy, just not the questions everyone has heard a thousand times. I'd misread "niche" twice: first as obscure topics, then as obscure topics with easy answers. Chamber 1 asked about the Mpemba effect and chamber 19 about emirps. Neither is general knowledge.

**What changed:**

- **All 80 questions rewritten or re-placed.** It runs from things nearly everyone knows (*orange* black boxes, Velcro's *dog*) to hard general knowledge (*Laika*, *aphelion*, *MacGuffin*). Specialist answers (*tittle*, *emirp*, *botrytis*, *foehn*, *bottarga*, *neoteny*) are gone entirely. 25 questions from earlier passes survive, moved to where they belong.
- **A freshness check** (`shared/freshness.js`). Every question is matched against about 540,000 Jeopardy! clues and all 5,250 Open Trivia DB questions; five or more matches fails the tests. It flagged a third of my candidates, including ones I'd have sworn were fresh (Thor → *Thursday*, *Lesotho*, horse height in *hands*, anchovies in Caesar dressing).
- **Difficulty as familiarity of the answer *and* the topic.** Answer word frequency is now added to topic pageviews, rather than pageviews only breaking ties, since general knowledge means knowing the thing as well as the word. Compounds are read by their parts (*crossbones*), and the easiest accepted form counts (*Clue* for *Cluedo*).
- **A looser ordering test, deliberately.** The measure tells *orange* from *aphelion*, but not a famous fact from an obscure one about an everyday word: numismatist → *coins* looks easy. So the tests now require only falling tier medians and nothing a whole tier out of place. Six questions are placed by hand with a `tierNote`.
- **The fact-checker earned its keep again.** Spain's anthem isn't the only one without words (Bosnia and Herzegovina's and Kosovo's have none either); the Emu War "loss" isn't in the source; Madagascar shares the vanilla lead with Indonesia; Percy Spencer's chocolate was a "candy bar"; and one "confirmation" of Bluetooth's Denmark was a sentence about burial mounds.

## 8. Many right answers, and an owner's stats page (seventh pass)

- **Every question has many right answers, and any one counts** (`answers` in place of `answer`). Difficulty comes from how hard it is to think of one, which lets late chambers go niche without becoming impossible. The judge takes an exact match with any answer first, then the closest forgiven typo, and `reject` still blocks near misses.
- **`/admin`**: a private page, behind the admin key (`SKEDADDLE_ADMIN_KEY`), showing players per day, runs started and finished, time played, and how many players reached and got through each chamber.

## 9. Bare prompts and a thousand-question bank (eighth pass)

The owner wanted prompts, not instructions ("A country that borders Germany", not "Name a country that borders Germany"), about a thousand new questions, a different set every day, and the same climb from easy to niche.

- **Prompts.** Every question is now a bare prompt; the answer box says "Type any one". The three days already played were reworded to match.
- **The bank** (`npm run build-bank`, `data/bank.json`). Most questions are generated from Wikidata in families: one prompt shape over many hand-picked subjects (countries bordering X, films by a director, films starring an actor, albums, band members, books, paintings, buildings, Oscar winners by decade, office holders, moons, rivers, official languages, organisations, US states). The rest are hand-written lists (`data/bank/hand.js`), each checked against a Wikipedia article. The build drops any list with an answer its article doesn't contain; it caught eight, five of them pointing at the wrong article.
- **Wikidata needed correcting.** It had Australia in ASEAN, Mexico in Mercosur, the Rhine skipping the Netherlands and undated terms of office (Trump among 19th-century presidents). Organisation lists are now written out by hand, and the other fixes are in `scripts/bank/fixes.js`. Many items keep their name only in the new language-neutral label, which silently halved some lists until the queries read both.
- **Near misses are found automatically.** For each question, every other country, state, film or person in its family is typed into the real matcher; anything that typo forgiveness would wrongly accept goes into `reject`. Answers that merely repeat the subject (the album *Queen* by Queen) are dropped.
- **Difficulty** = log10(monthly readers of the subject's Wikipedia article), plus how well known the answers are within their family, minus an allowance for subjects read as reference. My first version added the answers' reach across families and put "A country that borders Mauritania" in chamber 2 and Pink Floyd albums in chamber 11, because every country has a page in every language. Hand-written lists keep the tier they were written for.
- **Hemingway was in chamber 2.** The owner caught it: subject fame isn't the same as being able to name a work, so a famous author with famous books still played hard. The fix is three parts: the best-known answer's own readership now counts for questions about someone's works; families where recall is the hard part (authors, directors, Oscar decades) carry a penalty; and about 45 generated questions are placed by hand after reading every easy question (`PLACE` in `scripts/bank/fixes.js`). The schedule from 7 December was regenerated.
- **Albums credited to a backing group count** ("Prince and the Revolution"): without that, *Purple Rain* was marked wrong.
- **Scheduling** (`npm run schedule-bank`). Each tier is cut into five bands; every day takes one question per band, so every day climbs the same way. No day gets more than two questions of one family, two about the same subject, or (where the bank allows) more than eight from one category. Twenty questions go to the practice set. Prompts that already ran (3–5 December) are held back. Days that already have a file are never rewritten.

## 10. Fewer niche names, less film and books (ninth pass)

The owner: "these niche names are way too niche… its all about literature and films." Both true. Half the bank was film, music, books and art, and the generated subjects ran down to arthouse directors and cult bands because pageviews said they were "brutal", not because anyone could answer them.

- **A fame floor for the arts.** Directors, actors, bands, albums, authors, painters, architects, studios and opera composers need at least 100,000 English Wikipedia readers a month to be asked about at all. That cut most of the cult names.
- **Category caps per day:** at most 5 film and music, 1 book, 1 art. Other categories stay at 6. The bank is trimmed to fit those caps before it's tiered, so the leftover arts questions don't pile up at the end.
- **Borders only for countries people can place.** `FAMILIAR_COUNTRIES` in `scripts/bank/fixes.js` lists about 100; "A country that borders Burkina Faso" is gone. Best Director and other Oscar decades only from 1990 on.
- **About 190 new hand-written lists outside the arts**, in two batches: Chinese zodiac, Greek letters, US state capitals, English counties, eight-thousanders, the triathlon, football positions, the Big Three in tennis, Apollo 11, DNA bases, Soviet leaders, Labour prime ministers, cocktails, penguins, the Fantastic Four, perfect numbers and so on. Each passed the Wikipedia check; the British hibernating mammals and the royal houses didn't, and were dropped rather than forced.
- **The result over 34 days:** geography 199, film and music 167 (about 5 a day), history 66, sport 66, science 56, words 36, ideas 23, books 21, food 21, maths 13, nature 7, art 5. Today, 7 December, was dealt again.

## 11. Rated difficulty and a stricter mix (9 December onwards)

The owner asked for each day to climb in difficulty on real evidence, with a spread of general knowledge.

- **One scale for every question.** Pageviews measured fame, not whether someone can type an answer in 15 seconds, and hand-written and generated questions sat on scales that didn't agree. Every one of the 1,213 bank questions now has an ease rating from 1 to 9 (`data/bank/ease.json`), judged one question at a time for a typical UK adult. "A country that borders Germany" is 9; "A Mayor of London" is 9; "An album by Led Zeppelin" is 6; "A member of Metallica" is 3; "One of the Three Graces" is 1. Rated 1 means hardly anyone could, so those are dropped. Readership now only breaks ties. The hand tiers and the `PLACE` overrides no longer decide anything.
- **Strictly ascending days.** Question 1 is the easiest of the day and question 20 the hardest.
- **At most four questions a day from any category,** geography and film/music included. Before, those two took 11 of every 20.
- **The cost:** that cap means the bank now runs to 2 January rather than 10 January. The bank has plenty of geography and film; it's short of everything else. More hand-written lists in history, science, food, sport, nature and words are what extend it.
- **Self-titled albums are right answers again.** The build had been dropping any album named after its band, so "Led Zeppelin IV" was being marked wrong.
- 8 December is untouched. The days from 9 December were re-dealt.

## 12. The boulder chase (from 9 December)

The owner asked for a more detailed, more realistic look, with the whole site about an explorer running, and each stretch of the 20 questions fleeing something constant in a different way: a cave chased by a boulder, then the jungle, a river, a car and so on.

- **One pursuer, eight ways of fleeing.** The boulder is always there. Temple (stages 1–3) and caves (4–5) on foot, jungle (6–7), swimming the river (8–9), a jeep (10–12), a rope bridge (13–14), a mine cart (15–17), and an airstrip where the explorer is already in a biplane (18–20). Getting stage 20 right is the take-off.
- **The boulder is the clock.** Its distance behind the explorer is the time left, so the old spike walls' job is unchanged. A right answer is a burst of speed that leaves it behind; between stages it rolls back into view. A wrong guess is a stumble, not a step closer.
- **Losing stays non-graphic.** The explorer turns to look, goes to a silhouette, and the boulder rolls over the spot; the sun helmet flutters down (or floats, in the river), a jeep or cart wheel bounces away, and the screen goes dark.
- **What "realistic" means here.** It's a painted, layered look, not photographs: every zone has four or five parallax layers drawn in code (stone with grain, carved friezes, foliage built leaf by leaf, mist, strata, water with moving ripples, a waterfall, torch and lantern light), plus live flames, sun rays, dust, spray and sparks. Photographs would need licensed images and wouldn't move.
- **Original characters only.** The explorer wears a sun helmet and the red scarf from before; no fedora, no whip, nothing lifted from a film.
- **Nothing in the foreground covers the explorer.** The first version had dark pillars sweeping past that could hide them mid-question; they're gone.
- **Performance.** A zone takes 50–90 ms to paint on a laptop CPU, and the browser rasterises tiles the first time they're drawn, which is the slow part. So the next zone is painted during the sprint one question ahead, and its layers are rasterised one per frame. The worst stall in a full run in software rendering was 100 ms, during a transition. Only two zones are kept in memory.
- **Phones.** On narrow screens the explorer is sized to the width, and vehicles shrink further, so the boulder always has room to close in.
- **Words.** Chambers are stages, the maze is the run, and the walls are the boulder throughout, including the page description and the share image.
- **Preview.** Add `?preview` to the address and the start screen offers *Preview the whole route*: every zone, the take-off and a crash in under a minute, with no questions.

## 13. AI-rated difficulty, bigger practice, fairer answers (9 December, reset)

Players found the order wrong: "A book by Jane Austen" came second on 9 December but was harder than questions near the end.

- **Rated by AI, three times over.** Each of the 1,213 bank questions was rated by three independent AI raters. Each rater estimated the percentage of a typical UK 18-to-35-year-old who would get it. The average replaces the old 1-to-9 single pass. Every day now climbs without a single step back, from about 98% in round 1 to about 15% in round 20.
- **Reset.** Every day from 9 December was re-dealt. Runs already saved for those days are cleared once per browser, as with the earlier resets.
- **Practice.** `practice.json` is now a pool of 170 questions, the old 20 plus 150 that no day uses. Each browser remembers which practice questions it has seen and doesn't repeat them until a tier runs out. Practice runs climb in difficulty too.
- **Surnames count.** For questions about people, a surname on its own is accepted when no other answer shares it ("Gilmour", but not "Gallagher").
- **Answer lists checked by AI.** Every question from 9 December, and the practice pool, was audited by AI for missing right answers and common alternative names. A second, independent AI pass verified each proposal, and only additions both passes agreed on were added.

## 14. Rated for teenagers, no giveaways, no repeats (10 December, reset)

The 18-to-35 ratings still put questions in the wrong order for the people actually playing, who are at school. The Bennet sisters came 17th, but they were harder than the middle-ear bones in 19th, which every GCSE pupil has learned.

- **Re-rated.** All 1,213 questions were rated again by three independent AI raters, each picturing a UK pupil aged 14, 16 or 17. Every day from 10 December was re-dealt on the new ratings, and runs saved for 10 December are cleared once per browser.
- **No repeats, ever.** The first teen deal put an Oasis album on 9 December and an Oasis member on the 10th, and the Bennet sisters before a Jane Austen book. Now no subject appears on two days ("Oasis", "Pride and Prejudice"). Two questions also count as repeats when nearly all of one's answers answer the other (Labour PMs inside UK PMs), or when one names an answer to the other. Themes count too: "car maker", "prime minister", "chemical element" and the like appear once, ever. Formats such as "A country that borders…" or "A film starring…" still recur, always with a new subject. 167 near-duplicates were dropped from the pool, so the bank now runs to 23 December.
- **No giveaways.** Two questions on the same day can no longer share an answer when either has twelve answers or fewer. On 9 December "A book in The Chronicles of Narnia" (round 7) hands you "A book by C. S. Lewis" (round 12). That can't happen on later days.
- **Leaderboard ready.** The game, a Cloudflare server and a site build for a daily top 10 with a percentile chart are written and tested. They are not live yet: they're waiting on a Cloudflare account.

## 15. Player stats for the owner, inside the game (11 December)

- "Player stats (owner)" sits under the answers-page link on the start and results screens. It opens a panel behind the same password as the answers page; unlocking one unlocks the other for that browser session.
- It shows players today, playing now and the last 7 days; players per day for 14 days; a by-day table (played, finished, escaped, average score); and today's rounds, with how many players got through each one.
- The numbers come from the Cloudflare game server (`POST /api/owner/stats`, which takes the stretched password and is rate-limited like the answers page). The static site sends nothing anywhere, so until the server is deployed the panel only explains that.
- A "player" is one browser that started that day's run. One person on a phone and a laptop counts twice; a class sharing one computer counts once.

## 16. Expedition redesign (from 13 December)

- Look: the start screen is an expedition map of the 20 stages; the results screen is an expedition log with the route run in red and an X where the boulder caught you (a star if you escaped). Panels are framed game windows (dark wood, a brass line, brass corner brackets) with their labels as tabs on the frame; buttons are bronze or wood plates that press down. Fonts: IM Fell English SC for titles, Special Elite for labels, Alegreya for reading. Vines hang over the map and the log. It's a generic pulp-adventure style, not any film's logo or character.
- The chase: more ground detail (cracks, pebbles, ferns, bones, cobwebs), birds or bats overhead, and obstacles the explorer jumps on their own: falling blocks in the temple, stalactites in the caves, falling trees in the jungle, ramps for the jeep, rocks in the mine. The boulder smashes through or bounces off them. The camera pushes in slightly as time runs out.
- Timing fix: the boulder now reaches the runner exactly when the clock hits zero, and "Caught" appears on impact, not before. The gap between guesses dropped from 0.4s to 0.25s so a last-second guess isn't swallowed.
- Fairer typos: a missing or wrong first letter now counts on longer words ("rgentina", "Okyo"), and one slip is allowed in one word of a longer name ("Rob Dylan") as long as the rest is right. Short words, numbers and Roman numerals still have to be exact, and a wrong word still doesn't count ("Bob Dyson"). On 8,000 sampled typos per kind: dropped letter 86% to 94% accepted, missing first letter 1% to 81%, swapped letters 84% to 93%; wrong answers let through stayed at about 11 in 8,000.

## 17. Lifelike running and a daily easter egg (from 13 December)

- Running: each foot is planted and moves back with the ground exactly until it pushes off, and the leg is solved to reach it, so nothing skates or flicks. Heel strike, roll onto the toe, heel kick, knee drive; stride length and cadence follow the real speed. Hips dip on each landing, the torso leans in, arms swing a beat behind the legs, the head stays level. Run and sprint are one stride at different efforts, so a right answer no longer cuts between poses. Jumps go through take-off, tuck and reach, with a squash on landing. The satchel and hat ride on springs; glances back ease in and out.
- Easter egg: on one or two questions a day (never the first two; the same for everyone, fixed by the date in `shared/clues.js`), one right answer drifts past in the scenery about 2.5 seconds in: a carved temple tablet, red ochre in the caves, a hanging jungle sign, a chalked plank in the mine, or a biplane banner wherever there's open sky. It's never announced, it doesn't appear in practice, and an unshown clue is dropped when the question ends. The game server sends it with the question, so it works the same once the leaderboard is live.

## 18. The game server goes live (from 13 December)

- The live site now talks to the Cloudflare game server at https://skedaddle.skedaddle-game.workers.dev (one Worker and one Durable Object, free plan). The server holds the answers and the clock, so the site no longer ships them: the answers can't be dug out of the page any more.
- With it come the daily leaderboard (top 10, your row, the spread of how far everyone got), the owner's player stats behind the answers password, and your standing right under the result headline ("Ahead of 64% of today's runners · 12th of 48"), which is also added to the shared result.
- Streaks start again from the switch: until now they lived in each player's own browser.
- The questions are bundled into the server, so adding questions means redeploying it: `npm run deploy-worker` (needs the Cloudflare token), then `npm run build-site` for the pages.
- Free plan limit: 100,000 requests a day, about 2,000 full runs.

## 18a. A solid explorer and a physical world (demo, not live yet)

- The explorer is no longer drawn as round-ended sticks. `client/figure.js` builds each limb as a tapered, shaded form over the same skeleton: thighs, calves and forearms with real profiles, a torso with chest and back curves that breathes and turns with the arms, boots with soles and toe caps, fists, a rolled-sleeve shirt with pocket, placket and folds, cargo trousers, belt and buckle.
- His face turns: a profile with brow, nose, lips and chin, which swings through three-quarter and front views when he glances back at the boulder. The eyes widen and the brows pinch as it closes; he gasps when flat out.
- Lighting per zone: each place has its own key light, tint and rim light (torchlight in the temple, cold crystal light in the caves, dappled sun that changes as he passes under the canopy, sunset on the airstrip). Torches and lanterns flicker on him.
- Secondary physics: the satchel is a true pendulum driven by the hips' motion and the air; the scarf is a twisting ribbon.
- `client/world.js` adds live props with physics at true scale: stones he kicks back as each foot pushes off, which the boulder flings ahead or crushes, and which bounce and roll to rest; grass on damped springs that bends under feet, wheels and the boulder; vines, roots and mine lanterns on verlet ropes that he shoves through and the boulder's wind swings; splashes where the swimmer's hands hit the water; splinters falling off the rope bridge.
- A camera lens over every zone: far layers are blurred and hazed by distance (depth of field and air), the near foreground is slightly soft, the boulder has spin blur, and heavy landings rock the camera on a spring.
- Measured: 61 fps through a full 20-round run in headless Chromium, no errors, all 62 tests pass. Reduced-motion players get fewer props and no lens or roll.

- New logo: the wordmark now sits over the game itself, a hatched sandstone boulder carved with a squared temple key, right on the heels of a running explorer in a red scarf, on a red ground line that fades out at both ends. (The first version had a zig-zag rune that read as an "M" and a long gap between the two; the owner asked for both to go.) On load the boulder rolls in and the runner dashes off (skipped for reduced motion). The favicon is the same boulder and runner on a dark tile, readable at 16 px, and `og.png` (the link preview) is regenerated with the new logo.

## 18b. Names on the leaderboard (14 December)

- After a finished daily run, the results screen offers "Put a name on your run". The name replaces the anonymous tag on that day's board only; leaving it empty clears it. The server refuses a name until the run is over.
- Names are 3–16 characters, must contain a letter, and are unique per day (ignoring case and punctuation), so nobody can pose as the leader. `shared/names.js` refuses slurs and swears, including leetspeak, spacing and repeated letters ("f.u.c.k", "fuuuck", "N1gga"), plus phone numbers, links and the game's own name. Place names like Scunthorpe, Essex and Middlesex pass. One known false positive: "cumbersome".
- The last name used is remembered on the device and prefilled the next day, but never saved without a tap.

## 18c. Privacy policy and data deletion (14 December)

- New `privacy.html`, linked from the start screen and the How to play page and listed in the sitemap. It describes what the game actually does: no cookies, no ads, no analytics; a random signed player ID and four settings in local storage; runs (typed guesses, times, score, chosen name) kept on Cloudflare; IP used only for rate limiting; GitHub Pages, Cloudflare and Google Fonts named as third parties.
- No cookie banner, on purpose: the game sets no cookies, and its local storage is strictly necessary, so UK PECR doesn't require consent. A banner would cost every player a tap and protect nobody. If ads or analytics are ever added, a real consent prompt has to come first.
- "Delete my data" on the privacy page (two taps): `POST /api/forget` deletes every run for that player ID from the server, then the page wipes every `skedaddle-` key from the browser. If the server can't be reached, nothing is wiped locally, so the ID is never lost while the runs survive.
- Contact is currently a GitHub issues link. Replace it with an email address when one exists.

## 18d. Fonts self-hosted (14 December)

- Every page used to load its lettering from Google Fonts, which handed every visitor's IP address to Google. The fonts now live in `fonts/` (15 woff2 files, 472 KB; a page downloads only the faces it uses, 3–6 files) with `fonts/fonts.css`, and each family's licence sits beside them (SIL OFL; Apache 2.0 for Special Elite), as the licences require.
- Only Latin and Latin Extended are kept: the game is in English, and that covers accented names like Zoë.
- To change fonts, edit `FAMILIES` in `scripts/self-host-fonts.py` and run it from `skedaddle/`, then update the pages' `font-family` rules.
- Checked in a browser: index, about, privacy and answers contact no host but the site itself and the game server.
- The privacy policy no longer lists Google, and says so.

## 18e. Tip button (14 December)

- Daily results show "Enjoyed today's run? Buy the explorer a coffee" under Copy result. It's a plain link to the owner's Ko-fi page, not Ko-fi's widget script, so nothing from Ko-fi loads unless a player taps it. Not shown on practice runs or the demo build.
- Set `TIP_URL` in `shared/config.js` to the Ko-fi page (`https://ko-fi.com/<name>`). While it's empty, or anything other than a ko-fi.com page, the button stays hidden.
- The privacy policy mentions the link and Ko-fi's own policy.

## 18f. Kinder answer checking (14 December)

What now counts that didn't before:
- Spelt the way it sounds: "Filipines", "Phillipines", "rotweiler", "Austrailia" (ph/f, c/k, z/s, y/i and doubled letters are treated as the same sound).
- Words of 6+ letters forgive one wrong letter anywhere, including the first; 3-letter words forgive two swapped letters ("dgo").
- Plurals beyond a trailing s: "strawberries", "tomatoes", "boxes".
- A generic word tacked on or left off: "pug dog", "Thames river", "Everest" for Mount Everest, "Tottenham" for Tottenham Hotspur, "Leicester" for Leicester City, as long as the short form can only mean one answer ("Manchester" still doesn't count when both Manchester clubs are answers).
- Common abbreviations: Utd, Mt, St, Ft, Pt; and "n" for "and" ("rock n roll").
- Long names forgive one more slip (15+ letters: 4).

Checked against wrong answers: every day file's questions were fed 70,415 answers belonging to other questions. Before, 81 were wrongly accepted (0.115%); now 88 (0.125%). A first attempt that also gave 6–8 letter words a second slip let "Seven" count as Sweden and "Vienna" as Vietnam, so that part was dropped. Roman numerals and digits are never fuzzy: "Henry VII" is still not "Henry VIII". Three old reject entries ("The Remixes", "The Remix", "True Stories") were removed because the kinder rules rightly count them.

## 18g. The open bank goes live from 15 December

- 15–24 December are dealt from the open bank (10 research sets, 452 prompts, 385 usable) by `scripts/deal-open.js`, replacing the old banked days from that date. Each question's ease is the mean of the researcher's estimate and three independent ratings (pupils aged 14, 16 and 17, not quiz fans; `data/bank/open-raters.json`, which agree closely with each other at r ≈ 0.96).
- Fixed a dealer bug: each round took the easiest questions still left, so a 10-day deal only ever used the easiest half of the bank and round 20 sat at about 60% ease. Each round now aims at its own point on the whole bank's difficulty curve. Typical day: round 1 ≈ 95%, round 10 ≈ 62%, round 20 ≈ 13–21%.
- The sport and science answer lists had been part-audited (widened) when the research hit the usage limit; those edits are in. Places, a set of fresh broad prompts and the remaining audits are still to come and will be dealt from the next unplayed day.
- The question-file test now checks open-bank days by their own evidence: a source link, an ease rating, and ease falling round by round with a real climb (round 1 to 20 at least 40 points apart). The Wikipedia single-article fact check still applies to the old single-answer days.

## 19. Removed

- `unearthed/`: the old page, engine, museum world, the 779-question generated bank, the Wikidata harvest scripts and their research data (about 47 MB). It's all in the history of the original `content` repository (last commit `f9b52f1`) if anyone wants it back; the standalone skedaddle repo starts after it.

## 20. Known limits

- No real accounts, so the one-run-a-day rule is per browser, not per person.
- Performance was measured in headless Chromium, which draws canvas in software: about 14 ms per frame at 1.5× density (16 ms in the red late rounds). With the CPU throttled 4×, it runs at about 30 fps. Phones composite canvas on the GPU, so they should do better, but I haven't tested on a physical mid-range phone. If frames run long anyway, the game drops itself to 1× rendering.
- The demo build and practice runs judge answers in the browser. That's fine for what they are, and both are labelled.
- Free retries make the easy chambers trivially survivable by guessing ("Which planet is the Red Planet?" has about eight possible answers). If that turns out to be a problem, the fix is a time penalty per wrong guess, not a guess limit. It would be one config value and a few lines in `submitAnswer`.
- Typed answers are harder than multiple choice. Expect fewer escapes and more "I knew that!" moments. If players feel cheated, the first things to tune are the `accept` lists and the brutal-tier questions, not the matcher's tolerance.
- Generated lists are as complete as Wikidata plus the fixes. A missing film or album means a right answer marked wrong; a wrong one Wikidata includes (Planes as a Pixar film) is accepted. Both are fixed in `scripts/bank/fixes.js`, and `/admin` is where reports would show up.
- Lists that can change (filmographies, band line-ups, office holders) are correct as of December 2026; rebuild the bank occasionally.
- The bank covers the days to 23 December 2026, and every new day needs questions on subjects and themes not used before. The limit is no longer the size of the bank but the supply of non-film, non-geography questions: the category caps stop a day filling up with directors. Every 20 hand-written lists outside film and music add roughly 4 days. Add them and run the two bank scripts before it runs out; if it does run out, the game falls back to reusing finished days rather than breaking.
- The matcher is English-only: number words, plurals and articles are English rules.
- Question difficulty before launch rests on two loose proxies (answer word frequency and topic pageviews) plus my judgement, and the freshness check only catches clichés that reuse the same answer and some of the same words. Until a few hundred people have played, the order of chambers 6–15 especially is an educated guess.


## 18h. Harder late rounds, fewer UK-only openers (16 Dec 2026)
- Rounds 14–20 from 17 Dec to 2 Jan were too easy for adults: the difficulty scores came from imagined teenage raters, and "name any one" questions like a cut of beef or a golf club are easy whatever the rating says.
- Each day now keeps its three hardest existing late questions (rounds 14–16) and gets four new hand-written ones (rounds 17–20), such as a moon of Uranus, a Mughal emperor, a lanthanide or a heraldic tincture. The new set is `data/bank/open/hard.json`, made by `scripts/hard-batch.py`. 24 drafts were dropped because they repeated an earlier theme. Late-round ease is now an adult estimate: 40, 35, 30, 24, 19, 14, 10.
- UK-only questions were taken out of rounds 1–5 (BBC channel, UK supermarket, UK house type, UK theme park) and one of 18 Dec's three UK-only mid-round questions (charity shops) was swapped.
- 73 displaced questions were never played and are back in `open-unused.json` (153 unused).

## 18i. Christmas edition (17 Dec 2026 to 1 Jan 2027)
- `client/festive.js` dresses every zone while it's painted: snow settles on the top edge of everything (frost underground), the path is snow-covered, fir trees with baubles and stars line the route, a snowman in a red scarf and presents stand by the path, and fairy lights and wreaths hang in the temple, caves and mine.
- Live in `scene.js`: falling snow (lighter underground, off with reduced motion) and Santa's sleigh with four reindeer crossing the sky in the outdoor zones.
- Screens: snowdrifts and holly on the panels, a Santa hat on the logo, snowflakes either side of the map title.
- It switches on by the player's date, 17 Dec to 1 Jan, and off by itself afterwards. `?festive` / `?nofestive` (or `data-festive="1"` on `<html>`) force it.
- Smoother take-off: the climb is now worked out every frame instead of on a 16 ms timer (which juddered on 90/120 Hz phones), follows a curve with no sudden stop at the top, and the propeller's blade no longer flickers at random. `?trace` exposes the scene state for checking it.

## 18j. Owner screens removed (16 Dec 2026)
- The "Today's answers (password)" page (`answers.html`, `client/answers.js`) and the "Player stats (owner)" dialog (`client/owner.js`) are gone from the site, with their buttons. Players still see every answer on their results screen. The password-protected server endpoints behind them are left in place but unused.

## 18k. End-of-run poll

- After a daily run, the results screen asks "Should niche answers be rewarded?" with two buttons: Keep the same, Reward niche answers.
- One vote per player (first vote stands), and only after finishing today's run. The server sends the split only to players who have voted.
- Votes live in a new `polls` table on the game server and are deleted with the rest of a player's data. The privacy page says so.
- Read the tally any time: `GET /api/poll` from a browser that has voted, or query the `polls` table.
