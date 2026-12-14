# Rater 16: notes

Persona: a typical 16-year-old UK pupil in Year 11, December 2026, not a quiz fan. Each score is my estimate of the percentage who would type at least one accepted answer within about 12 seconds, with wrong guesses free.

## Output
- `rater-16.json` has one object with 448 keys and covers all 452 rows. Four prompts appear in two sets each and get the same score in both: "A brand of fizzy drink", "A brand of laptop", "A device made by Apple" and "A games console made by Nintendo".
- Spread: lowest 8, median 65, highest 98, mean 62. By band: 16 prompts at 0–19, 72 at 20–39, 109 at 40–59, 103 at 60–79 and 148 at 80–100.
- Anchors used: dog breed 94, seal 38, British butterfly 16. "A colour" is not in this batch.
- I did not open any of the other raters' .json files.

## Method
1. I started from the anchors and placed each prompt by asking three things. How many valid answers are there? Are they everyday words a 16-year-old says or sees often? Does the prompt contain a jargon word ("mollusc", "peerage", "vector") that has to be understood before any answer comes to mind?
2. Free wrong guesses raise prompts where a player can guess their way in. Examples are typing small numbers or letters (prime numbers, Tetris letters, a letter in no month's name, three-factor numbers) and listing sweet treats for Android versions. These score above what the knowledge alone would suggest.
3. Spelling cuts recall under time pressure (Harry Potter spells, Tutankhamun, Elphaba, Peugeot). I took off a few points, assuming the game's autocorrect forgives near-misses.
4. Year 11 boosts. These are subjects every pupil has met at GCSE or KS3:
   - Combined Science: cell parts, hormones, separating methods, the electromagnetic spectrum, strong acids, renewables, alloys, vectors, newtons
   - Maths: squares, cubes, primes
   - English Literature: Macbeth is a very common set text, which lifts "Shakespeare play with a one-word title"
   - RE: the six religions
   - Geography: Earth layers, precipitation, clouds
   - KS3 Computing: storage units, input devices, Python and Scratch

   Content that only appears in triple science, GCSE History or GCSE Computer Science was lifted only a little. Examples are star life cycle stages, pH indicators, parts of the brain, First World War battles and logic gates.
5. Teen-culture boosts:
   - Short-video and social apps: Ofcom finds YouTube and Snapchat take over half the time 8–14s spend online ([Ofcom, 2025](https://www.ofcom.org.uk/media-use-and-attitudes/online-habits/from-apps-to-ai-search-how-the-uk-goes-online-in-2025)), and 96% of 13–17s use social media.
   - Gaming: Minecraft, Mario Kart, PEGI, FC position codes, FNAF (films in 2023 and 2025).
   - Things this age grew up on: CBeebies, Peppa Pig, Despicable Me, Inside Out 2.
   - Skincare and make-up (CeraVe, The Ordinary), Gymshark, The North Face and Arc'teryx.
   - Wicked and KPop Demon Hunters. KPop Demon Hunters was Netflix's most-watched animated film and topped the UK Netflix chart for weeks in 2025 ([T3](https://www.t3.com/us/entertainment/streaming/with-159-million-viewers-netflixs-no-1-has-quietly-broken-a-major-record), [Scotsman](https://www.scotsman.com/whats-on/kpop-demon-hunters-break-netflix-record-5238030)).
   - The Sidemen, often called Britain's most popular YouTubers ([The Day](https://theday.co.uk/sidemen-makes-youtubers-millionaires)).
6. Teen-culture penalties:
   - Older TV and film: Bond villains and films, Friends, British sitcoms, Doctor Who, Muppets, Looney Tunes.
   - Adult-life topics: wedding anniversaries, government departments, peerage ranks, honours, supermarket premium ranges, bank-note figures, tax.
   - Countryside and hobby knowledge: breeds of sheep, cattle and rabbit, ducks, wading birds, knots, Highland Games, cricket fielding, chess openings.
   - Apple-only niches: macOS names, and GamePigeon, which needs iMessage while UK teens mostly message on WhatsApp and Snapchat.
7. "Typical" means a blend of boys and girls. Several prompts split sharply by gender or hobby, and I scored them at the blended middle: make-up, skincare, Wicked, KPop Demon Hunters, BTS and netball positions lean girls; Sidemen, FC positions, football clubs, Smash Bros and graphics cards lean boys.

## Research limits
- I found no UK data on what 16–17-year-olds specifically know or follow (YouTubers, games, films). The Ofcom figures I could reach cover 8–14s or 13–17s and do not break down by platform for this age. The children's report page returned 403.
- I found no UK or teen usage data for GamePigeon (only App Store pages and a US anecdote from 2017), so its score of 20 is a judgement call.
- Most scores are judgement calibrated to the anchors, not measured figures.

## Prompts I was least sure about
- **A game on GamePigeon (20).** Its use in the UK is unclear. Guessable answers like darts, basketball and archery could push it up.
- **A character in KPop Demon Hunters (40).** It was huge in 2025, but by December 2026 it may have faded for 16-year-old boys, and character names like Rumi, Mira, Zoey and Jinu need real familiarity.
- **A member of the Sidemen (60) and a member of BTS (32).** The audiences are strongly split, and I am unsure whether the Sidemen still hold Year 11 attention in 2026.
- **The football prompts for 2026–27**:
  - EFL Championship club (35)
  - Women's Super League club (55)
  - Serie A club (50)
  - La Liga club (75)

  I did not check the 2026–27 line-ups. The scores assume obvious answers work, such as Arsenal for the WSL and Juventus for Serie A. The Championship is the weakest guess.
- **A sport at the 2026 Commonwealth Games in Glasgow (70).** The programme is cut to about 10 sports, so a first guess like football or rugby fails. Athletics and swimming still succeed quickly.
- **"A person on the back of a Bank of England note since 1970" (25) against "A person on a Bank of England note since 1970" (45).** The second one lets the Queen or King count if the answer list includes the fronts of notes. If it does not, the second score should drop to about 25.
- **Number and letter puzzles:** primes between 100 and 150 (45), two-digit primes still prime reversed (40), Tetris letter (55), letter in no month (50), capital letter that looks the same upside down (55). Fast trial-and-error makes these much easier than they look, and the size of that effect is uncertain.
- **Android version named after a sweet treat (25).** Guessing sweets could reach Cupcake, Donut, KitKat or Lollipop, but few players would think to try.
- **A Russell Group university (55).** Many Year 11 pupils will not know the term, but those who do can type Oxford or Cambridge instantly.
- **A food named after a real person (18) and a country whose name contains another country's (18).** Both are lateral prompts where a 12-second limit may matter more than I allowed for.
- **A monarch of Scotland before 1707 (30).** Macbeth is a GCSE set text, but few pupils know he was a real king.
