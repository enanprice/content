# Writing SKEDADDLE questions

The game is 20 typed answers against a clock, with unlimited wrong guesses. That changes what makes a good question, so these rules come before taste.

## What makes a question hard

Three things, roughly in order of how much they matter:

1. **How familiar the fact is.** General-knowledge norms studies measure a question's difficulty as the share of people who can recall the answer. We can't survey people before publishing, so we use a proxy: the topic's monthly English Wikipedia pageviews. Fewer readers means fewer people likely to know it. `npm run research-questions` measures this.
2. **How much the question gives away.** A clue you can reason from ('named after the Greek for seahorse', 'from the Latin for nail') makes a niche fact gettable. A question that names its own answer ('people were thrown out of what?') is easy whatever the topic. Pageviews can't see this, so these get placed by hand, with a `tierNote` saying why.
3. **How many sensible answers there are.** Wrong guesses are free, so a question with five plausible answers (planets, primary colours, the Himalayan countries, golf scores, numbers from 1 to 10) falls to a panicked list. Avoid small answer spaces, especially past chamber 10.

Typing also makes everything harder than multiple choice: recall is harder than recognition. Don't compensate by making questions trivial. Compensate with good `accept` lists.

## The house style

- **Niche, not basic.** No capitals, no 'largest planet', no Eiffel Tower. Prefer named effects, words, ideas, phenomena, origins and oddities: things a curious person might have read about, not things everyone learned at school.
- **Gettable.** Every question should be answerable by *someone* thinking clearly, ideally with a hook in the wording. 'What was the name of X's dog?' is obscure, not hard; nobody can work it out.
- **One clear answer.** If two answers are defensible, accept both or rewrite.
- **Short answers.** One to three words. Nobody can type 'hippopotomonstrosesquippedaliophobia' in ten seconds.
- **Spelling forgiveness is automatic** (see the README), but list real alternatives in `accept` (Khipu/Quipu, Ockham/Occam) and near misses that are wrong in `reject` (Graphite for Graphene, Krakatoa for Tambora).
- **The explanation must be true too.** It's shown to every player who gets crushed. Only claim what the source says.

## The process

1. Write more candidates than you need, each with `source` set to the English Wikipedia article that states the fact.
2. Run `npm run research-questions -- path/to/file.json`. Every answer must be found in its source. Read the evidence sentence it prints; "found" only means the answer appears in the article, not that the question is right.
3. Order by the measured pageviews: the most-read topics in chambers 1–5, the least-read in 16–20. Within a tier, order by pageviews too.
4. Move any question whose wording makes it much easier or harder than its topic, and say why in `tierNote`.
5. `npm run validate-questions`, then `npm test` (one test checks every shipped question is sourced, confirmed and in obscurity order).

## After launch: measure, don't guess

Pageviews are a proxy. Real difficulty comes from real players. `npm run question-stats` fits a Rasch model (the simplest item response theory model) to every run. It estimates each question's difficulty and each player's ability together, so the late questions aren't flattered by only strong players reaching them. It flags questions that played easier or harder than their tier. Use it to:

- reorder questions that are still to come, and
- learn which kinds of question you misjudge, and adjust how you write.

Give it at least 30 players per question before trusting a flag.

## Where these ideas come from

- **Difficulty as the share of people who recall an answer:** Nelson & Narens (1980), *Norms of 300 general-information questions*, updated by Tauber, Dunlosky, Rawson, Rhodes & Sitzman (2013), *General knowledge norms*, Behavior Research Methods. Recall rates for their questions range from almost everyone to almost no one.
- **Pageviews as a measure of how well known a topic is:** the PopQA dataset (Mallen et al., 2023) used monthly Wikipedia pageviews in exactly this way. It's a rough measure, which is why the hand overrides and the after-launch stats exist.
- **Recall is harder than recognition:** a long-standing result in memory research, and the reason typed answers play harder than the same questions as multiple choice.
- **Measuring difficulty from responses:** the Rasch model (Georg Rasch, 1960), the basis of item response theory used in standardised testing.
