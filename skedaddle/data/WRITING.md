# Writing SKEDADDLE questions

The game is 20 typed answers against a clock, with unlimited wrong guesses. That changes what makes a good question, so these rules come before taste.

## The shape of a day

**General knowledge, getting harder, asked in ways people haven't heard a hundred times.**

- Chambers 1–5: things nearly everyone knows. "What colour are an aircraft's 'black box' recorders actually painted?" → *orange*. "Velcro was inspired by burrs stuck to the fur of its inventor's what?" → *dog*.
- Chambers 6–10: things most adults know, or can work out. "The Titanic had two sister ships: Britannic and which other?" → *Olympic*. "Hawaiian pizza was invented in which country?" → *Canada*.
- Chambers 11–15: things a keen quizzer knows. Bluetooth's king (*Denmark*), the universal donor (*O negative*), the dodo's island (*Mauritius*).
- Chambers 16–20: hard general knowledge, still not specialist trivia. *Lesotho*, *Laika*, *Aphelion*, *MacGuffin*.

If a question needs a specialist ("which fungus causes noble rot?"), it doesn't belong in the game at all, even in chamber 20.

## Fresh, not worn

General knowledge doesn't have to mean the questions everyone has already heard: the city of the Eiffel Tower, the largest planet, the number of bones in the body. Those test memory of other quizzes, not knowledge.

`npm run research-questions` checks every question against about 540,000 Jeopardy! clues (42 seasons) and every Open Trivia DB question. A clue counts as the same question when it has the same answer and shares either a distinctive word with yours (rarer than everyday vocabulary, like "Ferrari" or "marzipan") or at least half of your question's ordinary words (clichés are often all everyday words: "largest planet"). Five or more matches makes a question WORN, and the tests fail. For scale: "In which city is the Eiffel Tower?" scores 6, "Which is the largest planet?" 41, and "Which Shakespeare play has 'Out, damned spot'?" 98.

Expect it to catch you. Half of my own "fresh" easy ideas were worn: Thor → *Thursday* (8), Granny Smith → *apple* (17), the pencil that isn't lead → *graphite* (19), horse height in *hands* (12), the country inside South Africa → *Lesotho* (12).

It's a rough test. A worn fact asked with new words slips through, and a fresh question can be flagged because it shares a word with an unrelated clue. So:

- **Find the angle nobody uses.** Not "what's the capital of Australia" but "which city was Australia's seat of government before Canberra?". Not "who invented the microwave" but "what melted in Percy Spencer's pocket?".
- **Use your own ear too.** If you've heard it in a pub quiz, so has everyone else, whatever the score says.

## How difficulty is measured

Before anyone has played, two measures are added together into a **familiarity** score (`shared/difficulty.js`):

1. **How familiar the answer is as a word.** Its Zipf frequency in film and TV subtitles: everyday words score 4–6, rare ones 2–3. A multi-word answer counts as its rarest word, a compound is read by its parts ("crossbones"), and the easiest accepted form counts ("Clue" for "Cluedo"). Numbers count as everyday. Answers too rare for the list count as 1.5.
2. **How well known the topic is.** log10 of the topic's monthly English Wikipedia pageviews: 1,000 a month scores 3; 100,000 scores 5.

Each tier's median familiarity must fall from easy to brutal, and the tests fail if any question is a whole tier out of place.

**This is a guard rail, not a ruler.** It reliably separates "orange" from "aphelion". It can't tell a famous fact about an everyday word from an obscure one: "What does a numismatist collect?" → *coins* scores as easy. So neighbouring tiers overlap on purpose. Where the measure is fooled by a whole tier, the question is placed by hand and its `tierNote` says why (*coins*, *116*, *hands*).

Watch two things the measure can't see:

- **How much the question gives away.** A hook you can reason from is good; a question that names its own answer belongs earlier.
- **How many sensible answers there are.** Wrong guesses are free, so a question with five plausible answers (planets, primary colours, a short list of countries) falls to a panicked list. That's fine in chambers 1–5, where it's meant to be easy. After that, narrow it ("which *major European* country…").

## The house style

- **General knowledge, fresh angles.** See above.
- **Gettable.** Every question should be answerable by *someone* thinking clearly, ideally with a hook in the wording. 'What was the name of X's dog?' is obscure, not hard; nobody can work it out.
- **One clear answer.** If two answers are defensible, accept both or rewrite. The fact-checker caught one of mine: Spain's anthem has no words, but nor do Bosnia and Herzegovina's and Kosovo's.
- **Short answers.** One to three words. Nobody can type 'hippopotomonstrosesquippedaliophobia' in ten seconds.
- **Spelling forgiveness is automatic** (see the README), but list real alternatives in `accept` (Clue/Cluedo, Gray/Grey, USSR/Soviet Union) and near misses that are wrong in `reject`.
- **The explanation must be true too.** It's shown to every player who gets crushed. Only claim what the source says.

## The process

1. Write more candidates than you need, each with `source` set to the English Wikipedia article that states the fact.
2. Run `npm run research-questions -- path/to/file.json`. Every answer must be found in its source, and nothing may be WORN. Read the evidence sentence it prints: "found" only means the answer appears somewhere in the article, not that the question is right. (It once "confirmed" Bluetooth's Denmark with a sentence about burial mounds.)
3. Put each question in the tier your judgement says, then check the familiarity scores agree within a tier.
4. Where the measure is a whole tier out and you still disagree, keep your placement and say why in `tierNote`.
5. `npm run validate-questions`, then `npm test` (one test checks every shipped question is sourced, confirmed, fresh and in order).

## After launch: measure, don't guess

Word frequency and pageviews are proxies, and loose ones. Real difficulty comes from real players. `npm run question-stats` fits a Rasch model (the simplest item response theory model) to every run. It estimates each question's difficulty and each player's ability together, so the late questions aren't flattered by only strong players reaching them. It flags questions that played easier or harder than their tier. Use it to:

- reorder questions that are still to come, and
- learn which kinds of question you misjudge, and adjust how you write.

Give it at least 30 players per question before trusting a flag.

## Where these ideas come from

- **Difficulty as the share of people who recall an answer:** Nelson & Narens (1980), *Norms of 300 general-information questions*, updated by Tauber, Dunlosky, Rawson, Rhodes & Sitzman (2013), *General knowledge norms*, Behavior Research Methods. Recall rates for their questions range from almost everyone to almost no one.
- **What's already been asked:** the Jeopardy! clue archive (seasons 1–42, compiled by jwolle1 from the J! Archive) and Open Trivia DB. Both are only used to check questions, never shipped.
- **Word frequency from subtitles as a measure of familiarity:** the SUBTLEX studies (New, Brysbaert and colleagues, from 2007; Brysbaert & New, 2009, for American English) found that word frequencies counted from film and TV subtitles predict how quickly and reliably people recognise words better than frequencies from books. The list used here is Hermit Dave's FrequencyWords, built from OpenSubtitles 2018.
- **Pageviews as a measure of how well known a topic is:** the PopQA dataset (Mallen et al., 2023) used monthly Wikipedia pageviews in exactly this way. It's a rough measure, which is why the hand overrides and the after-launch stats exist.
- **Recall is harder than recognition:** a long-standing result in memory research, and the reason typed answers play harder than the same questions as multiple choice.
- **Measuring difficulty from responses:** the Rasch model (Georg Rasch, 1960), the basis of item response theory used in standardised testing.
