# Writing SKEDADDLE questions

The game is 20 typed answers against a clock, with unlimited wrong guesses. That changes what makes a good question, so these rules come before taste.

## The shape of a day: prompts with many right answers

Every question is a bare prompt, and anything that fits it counts: **"A country that borders Germany"**, **"A film directed by Steven Spielberg"**, **"A moon of Uranus"**. No "Name a…": the prompt is the whole question. Difficulty comes from how hard it is to think of even one.

- **Chambers 1–5: you know several straight away.** A planet in our Solar System, a club in the Old Firm derby, a film starring Tom Hanks, an astronaut on Apollo 11.
- **Chambers 6–10: you know the subject, and have to dig a little.** A country that borders Austria, a base in DNA, a leader of the Soviet Union.
- **Chambers 11–15: a subject you've heard of, answers you have to reach for.** A President of Russia, a golfer who has won the career Grand Slam, an album by Guns N' Roses.
- **Chambers 16–20: hard, but everyone knows the subject.** A country that borders Kenya, a noble gas heavier than argon, a US state that borders Vermont.

The subject must always be famous. Late chambers get hard because the *answers* are hard to reach, never because the subject is obscure: "A film directed by Jordan Peele" works in chamber 18, "a film directed by Andrea Arnold" doesn't belong at all.

If nobody could reason or remember their way to any answer, the question doesn't belong, even in chamber 20.

## The bank

The daily questions come from a bank of about a thousand, in `data/bank.json`. Two scripts make it:

```bash
npm run build-bank
```

```bash
npm run schedule-bank
```

`build-bank` builds every question, scores it and checks it (details below). `schedule-bank` deals the bank into day files from 7 December 2026, twenty a day, never reusing a question, and puts twenty aside as the practice set. Days that already have a file are never rewritten, so it's safe to run again after adding questions: it fills the days after the last one.

Questions come from two places.

**Generated from Wikidata** (`scripts/bank/families.js`). A *family* is one prompt shape run over many subjects: countries bordering X, films by a director, members of a band, albums by an artist, books by an author, Oscar winners by decade, holders of an office, moons of a planet, rivers, languages, organisations. The subjects are hand-picked in `scripts/bank/subjects.js`. The answers are the query results, so a list is exactly as complete as Wikidata, which is very good but not perfect.

- Where Wikidata is wrong, the fix goes in `scripts/bank/fixes.js` with the source checked. It had Australia in ASEAN, Mexico in Mercosur and the Rhine skipping the Netherlands; those lists are now written out by hand there.
- Answers that just repeat the subject are dropped (the album *Queen* on "An album by Queen").
- People also count by surname ("Lennon"), and long titles by either half around the colon.

**Hand-written** (`data/bank/hand.js`): one row per question, with its tier, category, prompt, answers, near misses, source article and explanation. The build fetches the source article and **drops any question with an answer the article doesn't contain**, naming the missing answers, so a wrong list can't slip through quietly. "All found" doesn't prove the list is complete. Read the article for that.

## The list must be complete

This is the rule that matters most. A missing answer means a player types something true and is told it's wrong. That's the worst thing the game can do.

- **Pick prompts with hard edges.** "A country that borders Germany" has exactly nine answers. "A famous German" has no edge at all.
- **Bound anything that changes.** "A Formula One world champion before 2026", not "a Formula One world champion". Lists of current office-holders go stale on election night.
- **When a list is genuinely disputed, accept every defensible answer.** The twelfth Olympian is Hestia or Dionysus depending on the source, so both count.
- **Accept every common name:** `["Myanmar", "Burma"]`, `["Rook", "Castle"]`. The first is the one shown to players.
- **Reject the near misses that are wrong**, so typo forgiveness can't let them through. The build does most of this itself: for each question it types every other country, state, film or person from the same family into the real matcher, and anything that would be wrongly forgiven goes into `reject` (Australia on the Austria question, Iraq on the Iran one). For hand-written lists in other subjects, add the near misses you'd expect yourself.

## How difficulty is measured

Before anyone has played, each question gets a **familiarity** score (higher is easier):

> log10(monthly English Wikipedia readers of the subject) + how well known its answers are within its own family (0 to 1) − a reference allowance

- **The subject's readership does most of the work.** Brad Pitt (millions a month) is easy; Andrea Arnold (thousands) is brutal.
- **The answers break ties within a family.** Pink Floyd's albums are better known than Sade's, measured by how many language editions of Wikipedia cover the three best-known ones (Wikidata "sitelinks"). This only compares like with like, because every country is in every language: compared across families, "A country that borders Mauritania" outscored "An album by Pink Floyd". (Pageviews for every answer would be better, but the pageview service allows about a request a second, which is hours for thirty thousand answers.)
- **The reference allowance** (0.2 to 0.5) is taken off subjects people read as reference rather than because they know them well: countries as neighbours, rivers, US states. Mauritania's article gets 100,000 readers a month, but few of them could name its neighbours.
- **Recall penalties** (judgement, in `scripts/schedule-bank.js`): naming a book by a famous author, a film by a director or an Oscar winner from a decade is harder than the subject's fame suggests, so those families lose 0.15 to 1.0; actors' films gain 0.2. For questions about someone's works, the best-known answer's own readership is averaged in, weighted toward the weaker of subject and answer.
- **Placement by hand** (`PLACE` in `scripts/bank/fixes.js`): after every rebuild, read the easy tier. Anything you wouldn't put in chambers 1 to 5 (Hemingway's books, Paul Thomas Anderson's films, members of the Eagles) goes in `PLACE` with the tier it belongs in. Language prompts that give the answer away ("A country where Swedish is…") go to easy automatically.
- **Letter prompts** ("A country whose name begins with Z") have no subject, so they rank by how many answers there are.

`schedule-bank` turns that into tiers. Hand-written questions keep the tier they were written for; the generated ones fill the rest of each tier in order of familiarity, best known first. Each tier is then cut into five bands, and every day takes one question from each band in order, so every day has the same steady slope from chamber 1 to chamber 20. No day gets more than two questions from the same family, two about the same subject, more than five from film and music, more than one book or art question, or more than six from any other category.

Three filters keep names familiar: arts subjects (directors, actors, bands, albums, authors, painters, architects) need 100,000 monthly readers to be used at all; "A country that borders X" is only asked about countries in `FAMILIAR_COUNTRIES` (`scripts/bank/fixes.js`); and Oscar questions start in 1990. The arts are capped because they generate easily and would otherwise crowd everything out. **The bank runs out of days when it runs out of questions that aren't about film, music or geography**, so that's where new hand-written lists help most.

**It's a proxy, not a ruler.** Pageviews measure how many people look something up, which tracks fame but also tracks news. A director with a film out this year is temporarily "easier". Real difficulty comes from players (below).

## The house style

- **Gettable.** Someone thinking clearly should be able to reach an answer. "A moon of Mars" is hard but fair; "a crater on Mars" isn't.
- **Short answers.** One to three words where possible. Long titles are accepted by either half, and people by surname.
- **No trick questions.** A loophole the player couldn't have known about is a bug, not difficulty.
- **The explanation must be true.** It's shown after every crush, with the answers players missed. The build writes one for generated questions ("Nine neighbours: …", "40 answers, including…").

## After launch: measure, don't guess

`npm run question-stats` fits a Rasch model (the simplest item response theory model) to every run. It estimates each question's difficulty and each player's ability together, so the late questions aren't flattered by only strong players reaching them, and it flags questions that played easier or harder than their tier. The owner's stats page (`/admin`) shows the same for today in plain numbers. Give it at least 30 players per question before trusting a flag.

## Where these ideas come from

- **Pageviews as a measure of how well known something is:** the PopQA dataset (Mallen et al., 2023), which found that how often a subject's page is read predicts whether people (and language models) know facts about it.
- **"Name one" recall:** category-fluency tasks in memory research ("name as many animals as you can") show people retrieve the typical, frequent members of a category first, which is why a list's best-known answers drive its difficulty.
- **Difficulty as the share of people who recall an answer:** Nelson & Narens (1980), updated by Tauber et al. (2013), *General knowledge norms*.
- **Data:** Wikidata (CC0) and English Wikipedia; land borders from GeoDataSource's country-borders list, built from the CIA World Factbook.
- **Measuring difficulty from responses:** the Rasch model (Georg Rasch, 1960).
