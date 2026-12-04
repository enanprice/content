# Writing SKEDADDLE questions

The game is 20 typed answers against a clock, with unlimited wrong guesses. That changes what makes a good question, so these rules come before taste.

## The shape of a day

**Every topic is niche. What gets harder is the answer.**

- Chambers 1–5: an odd topic, an everyday answer you can reason your way to. "The Mpemba effect: hot water can sometimes do what faster than cold?" → *freeze*. "Tycho Brahe lost part of what in a duel?" → *his nose*.
- Chambers 6–10: answers are still familiar words, but more specific: places, animals, names (*Boston*, *Cincinnati*, *elephants*, *Colossus*).
- Chambers 11–15: the answer is a term you might have met: *MacGuffin*, *chiaroscuro*, *Dunning–Kruger*.
- Chambers 16–20: the answer is a specialist word most people have never needed: *tittle*, *emirp*, *sapodilla*.

So the topic is never the hard part on its own. A player who's never heard of the Mpemba effect can still get *freeze*; nobody gets *emirp* by reasoning.

## How difficulty is measured

1. **How familiar the answer is as a word.** The main measure. The Zipf frequency of the answer in film and TV subtitles: everyday words score 4–6, rare ones 2–3. A multi-word answer counts as its rarest word, and numbers count as everyday. Answers too rare for the list (it covers the 50,000 most common words) all count as "rare".
2. **How widely read the topic is.** The tie-breaker, mostly among the "rare" answers at the end: the topic's monthly English Wikipedia pageviews. Fewer readers means fewer people likely to have met the term.
3. **Judgement, written down.** Word frequency is fooled by names and jargon built from common words (*New College*, *golden duck*, *Greek fire*), and by rare words the question points straight at ('the Greek for which animal?' → *seahorse*). Those are placed by hand, and `tierNote` says why.

Two things the measures can't see, so watch them yourself:

- **How much the question gives away.** A hook you can reason from is good; a question that names its own answer belongs earlier than its measure says.
- **How many sensible answers there are.** Wrong guesses are free, so a question with five plausible answers (planets, primary colours, golf scores) falls to a panicked list. That's fine in chambers 1–5, where it's meant to be easy, and bad after that.

## The house style

- **Niche topics, always.** No capitals, no 'largest planet', no Eiffel Tower, even in chamber 1. Prefer named effects, words, ideas, phenomena, origins and oddities. Make chamber 1 easy through the answer, not the topic.
- **Gettable.** Every question should be answerable by *someone* thinking clearly, ideally with a hook in the wording. 'What was the name of X's dog?' is obscure, not hard; nobody can work it out.
- **One clear answer.** If two answers are defensible, accept both or rewrite.
- **Short answers.** One to three words. Nobody can type 'hippopotomonstrosesquippedaliophobia' in ten seconds.
- **Spelling forgiveness is automatic** (see the README), but list real alternatives in `accept` (Khipu/Quipu, Ockham/Occam) and near misses that are wrong in `reject` (Graphite for Graphene, Krakatoa for Tambora).
- **The explanation must be true too.** It's shown to every player who gets crushed. Only claim what the source says.

## The process

1. Write more candidates than you need, each with `source` set to the English Wikipedia article that states the fact.
2. Run `npm run research-questions -- path/to/file.json`. Every answer must be found in its source. Read the evidence sentence it prints; "found" only means the answer appears in the article, not that the question is right.
3. Order by the measures: the most familiar answers in chambers 1–5, the rarest in 16–20. The research script prints each answer's word frequency and topic readership.
4. Move any question the measures misjudge, and say why in `tierNote`.
5. `npm run validate-questions`, then `npm test` (one test checks every shipped question is sourced, confirmed and in order).

## After launch: measure, don't guess

Word frequency and pageviews are proxies. Real difficulty comes from real players. `npm run question-stats` fits a Rasch model (the simplest item response theory model) to every run. It estimates each question's difficulty and each player's ability together, so the late questions aren't flattered by only strong players reaching them. It flags questions that played easier or harder than their tier. Use it to:

- reorder questions that are still to come, and
- learn which kinds of question you misjudge, and adjust how you write.

Give it at least 30 players per question before trusting a flag.

## Where these ideas come from

- **Difficulty as the share of people who recall an answer:** Nelson & Narens (1980), *Norms of 300 general-information questions*, updated by Tauber, Dunlosky, Rawson, Rhodes & Sitzman (2013), *General knowledge norms*, Behavior Research Methods. Recall rates for their questions range from almost everyone to almost no one.
- **Word frequency from subtitles as a measure of familiarity:** the SUBTLEX studies (New, Brysbaert and colleagues, from 2007; Brysbaert & New, 2009, for American English) found that word frequencies counted from film and TV subtitles predict how quickly and reliably people recognise words better than frequencies from books. The list used here is Hermit Dave's FrequencyWords, built from OpenSubtitles 2018.
- **Pageviews as a measure of how well known a topic is:** the PopQA dataset (Mallen et al., 2023) used monthly Wikipedia pageviews in exactly this way. It's a rough measure, which is why the hand overrides and the after-launch stats exist.
- **Recall is harder than recognition:** a long-standing result in memory research, and the reason typed answers play harder than the same questions as multiple choice.
- **Measuring difficulty from responses:** the Rasch model (Georg Rasch, 1960), the basis of item response theory used in standardised testing.
