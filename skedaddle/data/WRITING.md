# Writing SKEDADDLE questions

The game is 20 typed answers against a clock, with unlimited wrong guesses. That changes what makes a good question, so these rules come before taste.

## The shape of a day: "name one"

Every question asks for **one item from a list**, and any item on the list counts: "Name a planet in our Solar System." The difficulty comes from how hard it is to think of even one.

- **Chambers 1–5: lists everyone learned as a child.** Many answers, and most people know several. Planets, colours of the rainbow, continents, chess pieces, the Beatles, Santa's reindeer.
- **Chambers 6–10: lists most adults know.** Still several familiar answers, but you have to know which ones belong. G7 countries, James Bond actors, Henry VIII's wives, countries that border Germany, the Great Lakes.
- **Chambers 11–15: short or less obvious lists.** Fewer answers, or answers you have to dig for. Noble gases, the Galilean moons, the Baltic states, the bones of the middle ear, countries in Central America.
- **Chambers 16–20: hard to think of a single one.** Niche topics, but doable: one to five answers that a thoughtful person could reach. A country surrounded by just one other country (*Lesotho*, *San Marino*, *Vatican City*), a moon of Mars (*Phobos*, *Deimos*), a doubly landlocked country (*Liechtenstein*, *Uzbekistan*).

If nobody could reason or remember their way to any answer, the question doesn't belong in the game, even in chamber 20.

The game also still takes single-answer questions (`answer` and `accept`, as in earlier passes); see the README for the fields. Don't mix the two in one question.

## The list must be complete

This is the rule that matters most. With "name one", a missing answer means a player types something true and is told it's wrong. That's the worst thing the game can do.

- **Pick lists with hard edges.** "Name a country that borders Germany" has exactly nine answers. "Name a famous German" has no edge at all.
- **Word the question to close loopholes.** France borders Brazil through French Guiana, so "borders both France and Germany" became "...in mainland Europe". The UK borders Spain at Gibraltar, so it's not on the list of European countries with one neighbour, and the explanation says why.
- **When a list is genuinely disputed, accept every defensible answer.** The twelfth Olympian is Hestia or Dionysus depending on the source, so both count. The 1950s Rat Pack (Bogart and Bacall's circle) counts alongside Sinatra's.
- **Accept every common name for an answer:** `["Rook", "Castle"]`, `["Myanmar", "Burma"]`, `["Violet", "Purple"]`. The first spelling is the one shown to players.
- **Reject the near misses that ARE wrong**, so the typo forgiveness can't let them through. Without `"Australia"` in `reject`, "Australia" would be forgiven as a typo of *Austria* on the Germany question; without `"Iraq"`, it would pass as *Iran* on the Caspian Sea question. The validator runs every answer and every reject through the matcher, but only you can think of the near misses, so try typing the wrong answers you'd expect.

## How difficulty is measured

Before anyone has played, two measures are added into a **familiarity** score (`shared/difficulty.js`):

1. **How familiar the answers are as words.** Zipf frequency in film and TV subtitles: everyday words score 4–6, rare ones 2–3. For a name-one question it's the mean of the three most familiar answers, with missing places scored as rare (1.5). So a list with one famous answer among obscure ones still scores fairly hard, and a list with two answers can't score as easy as one with eight.
2. **How well known the topic is.** log10 of the topic's monthly English Wikipedia pageviews: 1,000 a month scores 3; 100,000 scores 5.

**This is a guard rail, not a ruler.** It separates easy from hard and brutal clearly. In the current set the median familiarity runs about 9.2 (easy), 9.1 (medium), 7.7 (hard) and 7.0 (brutal). It can't separate easy from medium. The measure sees whether the answers are common words, not whether you know which ones belong: G7 countries are as everyday as planets. So the tests only require each tier to look easier than the tier two above it, plus nothing a whole tier out of place. Where the measure is fooled, the question is placed by hand and its `tierNote` says why:

- *Hogwarts houses* score hard (Gryffindor isn't in the subtitle list), but anyone who has met Harry Potter knows them.
- *Countries bordering the US* score hard (only two answers), but everyone knows both.
- *The Brontë sisters* and *the Rat Pack* score easy (Charlotte, Sinatra), but knowing who belongs is the hard part.

For a single-answer question, the research script also looks it up in about 540,000 Jeopardy! clues and all of Open Trivia DB, and reports how hard those quiz writers rated it. That's evidence, not a gate. Quiz archives don't ask "name one", so the name-one questions have no quiz history.

## The house style

- **Gettable.** Every question should be answerable by *someone* thinking clearly. "Name a moon of Mars" is hard but fair; "name one of Mars's craters" isn't.
- **Short answers.** One to three words. Nobody can type "Saint Vincent and the Grenadines" in ten seconds, so the shorter "Saint Vincent" is accepted too.
- **No trick questions.** A loophole the player couldn't have known about is a bug, not difficulty.
- **The explanation must be true.** It's shown after every crush, and for a name-one question it's where players see the answers they missed. Name the famous ones, or all of them if the list is short. Only claim what the source says.

## The process

1. Write more candidates than you need, each with `source` set to an English Wikipedia article that contains **every** answer on its list. A list article ("List of sovereign states", "Moons of Saturn") is usually best.
2. Run `npm run research-questions -- path/to/file.json`. For a name-one question it checks that every answer appears in the source, tables included, and names any that don't. A missing answer usually means the source is wrong, sometimes the answer. Either way, fix it. "All found" doesn't prove the list is **complete**. Read the article for that.
3. Put each question in the tier your judgement says, then check the familiarity scores don't put it a whole tier out.
4. Where they do and you still disagree, keep your placement and say why in `tierNote`.
5. `npm run validate-questions`, then `npm test` (one test checks every shipped question is sourced, confirmed and in order).

## After launch: measure, don't guess

Word frequency and pageviews are loose proxies. Real difficulty comes from real players. `npm run question-stats` fits a Rasch model (the simplest item response theory model) to every run. It estimates each question's difficulty and each player's ability together, so the late questions aren't flattered by only strong players reaching them. It flags questions that played easier or harder than their tier. The owner's stats page (`/admin`) shows the same thing for today in plain numbers: how many players reached each chamber and how many got through it.

Give it at least 30 players per question before trusting a flag.

## Where these ideas come from

- **Difficulty as the share of people who recall an answer:** Nelson & Narens (1980), *Norms of 300 general-information questions*, updated by Tauber, Dunlosky, Rawson, Rhodes & Sitzman (2013), *General knowledge norms*, Behavior Research Methods.
- **Word frequency from subtitles as a measure of familiarity:** the SUBTLEX studies (New, Brysbaert and colleagues, from 2007; Brysbaert & New, 2009). Subtitle frequencies predict how readily people recognise words better than book frequencies do. The list used here is Hermit Dave's FrequencyWords, built from OpenSubtitles 2018.
- **Pageviews as a measure of how well known a topic is:** the PopQA dataset (Mallen et al., 2023).
- **"Name one" recall:** category-fluency tasks in memory research ("name as many animals as you can") show that people retrieve the typical, frequent members of a category first, which is why a list's most familiar answers drive its difficulty.
- **What's already been asked:** the Jeopardy! clue archive (seasons 1–42, compiled by jwolle1 from the J! Archive) and Open Trivia DB. Both are used only to check questions, never shipped.
- **Measuring difficulty from responses:** the Rasch model (Georg Rasch, 1960).
