# Rater 17: method and notes

Persona: a typical 17-year-old in the UK (Year 12 or college), not a quiz fan, December 2026. Each number is my estimate of the percentage who would type at least one accepted answer within about 12 seconds, with wrong guesses free.

## Method

- I rated independently and did not open any of the other .json files in this folder.
- Anchors used: dog breed 95, seal species 40, British butterfly 17 ("A colour" ≈ 99 is not itself in the list).
- I rated recall under time pressure, not recognition. Prompts with many everyday answers score high even if the category sounds technical. Prompts where the player must first decode the rule (syllables, letter counts, "contains another country") or know a single technical term ("peerage", "vector", "alloy") score lower than the underlying knowledge suggests.
- Because wrong guesses are free, prompts where an obvious guess is usually right got a boost. Examples: "Mario" for Smash Bros. or Mario Kart drivers, "Chelsea"/"Arsenal" for WSL clubs, "swimming" for the Glasgow 2026 Commonwealth Games, "Lightweight" for boxing weights, "Z"/"X" for letters in no month, "121" for the palindromic square.
- Duplicate prompts: the TSV has 452 rows but only 448 unique strings. "A brand of fizzy drink", "A brand of laptop", "A device made by Apple" and "A games console made by Nintendo" each appear twice. The JSON has 448 keys, and each duplicate gets one value, which covers all 452 rows. Near-duplicates got matching ratings, for example "A UK mobile phone network" with and without "(2026)", and the two coffee-drink prompts.
- Spread of ratings: mean 59, median 62, range 6–99. By band: 24 prompts at 0–19, 83 at 20–39, 101 at 40–59, 115 at 60–79, 125 at 80–100.

## Where a 17-year-old leans (vs the 14 and 16 raters)

I rated these higher than a younger teen would get:
- University and UCAS: Russell Group 65, degree letters 55. Year 12 is when students research universities.
- Work, money and driving: coffee drinks 92, tax or duty 62 (payslips from part-time jobs), car brands, Ford models 60, energy drinks 95.
- Gym and fitness: gym exercise 92, muscles 72, chia and other seeds 55.
- Football and EA FC: a strong pull from boys, but girls drag the average down. EFL Championship 35, skill moves 45.
- GCSE content still fresh: separation methods, EM waves, Macbeth or Hamlet, Python.

I rated these low because they belong to older generations, niche hobbies or history:
- Pre-decimal coins 18 and people on Bank of England notes 25 (teens rarely handle cash).
- Bond villains 15, Bond one-word titles 25, Friends 50.
- Civil War battles 8, Edward I's Welsh castles 6, children of Victoria 10, Parliament Square statues 12.
- Cricket fielding positions 10, chess openings 15, Highland Games events 15, Italian tempo markings 12.

## Least sure

- **A member of the Sidemen (50)**: this splits heavily by gender. A British Council survey of 16–24s found 24.6% recognition of the Sidemen and 27.6% of KSI as digital creators, but I could not get the full report to check how that was asked.
- **A game on GamePigeon (25)**: it only works on iPhone, and the usage evidence is all from the US. UK teen iPhone share is unknown (the US figure is 88%, from Piper Sandler).
- **A character in KPop Demon Hunters (38)**: a huge Netflix hit, but it skews younger and towards girls. The names (Rumi, Mira, Zoey, Jinu) are short and easy to type.
- **A character in Wicked (45)**: both films are recent, but "Elphaba" is hard to spell at speed, so it depends on how forgiving the autocorrect is.
- **A restaurant chain that started in the UK (40)**: there are traps here. Nando's is South African, and many people assume Wagamama is Japanese. Whether Greggs, Pret or Wetherspoons count also matters.
- **A car brand owned by a Chinese company (20)**: BYD and MG are now visible in the UK, and learner drivers may know Volvo's ownership. It could be higher.
- **A club in the 2026–27 Women's Super League (50)**: a high score only if players think to guess big men's club names.
- **A collective noun for a group of animals (62)**: it depends on whether bare answers like "herd" or "flock" are accepted.
- **A British slang word for money (75)**: it depends on whether youth slang such as "P's", "bread" or "bands" is accepted.
- **Number and letter puzzles in the lateral set**: these are very sensitive to whether a player calms down and guesses. Primes, cubes, palindromic squares and "three factors" are in the 18–50 range.
- **A Pokémon (88) and other gaming prompts**: this cohort grew up with Minecraft, Pokémon Go and Mario Kart. I assumed broad crossover even among non-gamers.

## Sources consulted

- Ofcom: children's passive online measurement and media lives reports (2025–26). These cover only 8–14s in detail, with 16–17 AI use at 66%. https://www.ofcom.org.uk/media-use-and-attitudes/media-habits-children/childrens-passive-online-measurement
- British Council, *Gen Z perspectives on British cultural influence* (16–24s, n=2,500): Sidemen 24.6%, KSI 27.6%. Taken from a search snippet; the PDF returned 503. https://www.britishcouncil.org/sites/default/files/gen_z_perspectives_on_british_cultural_influence.pdf
- Piper Sandler, Spring 2025 teen survey: 88% of US teens own an iPhone (via MacRumors). https://www.macrumors.com/2025/04/09/teen-iphone-ownership-continues-to-soar/
- KPop Demon Hunters' reach: weeks at number 1 on the Netflix UK film chart, and UK cinema sing-alongs (T3, Guardian). https://www.t3.com/us/entertainment/streaming/with-159-million-viewers-netflixs-no-1-has-quietly-broken-a-major-record
- I found no UK-specific data on GamePigeon use, or YouGov age breakdowns for the Sidemen.
