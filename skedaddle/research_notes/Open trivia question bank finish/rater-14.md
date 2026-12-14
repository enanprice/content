# Rater-14 notes (typical Year 9 UK pupil, not a quiz fan)

## Method
- Estimated, for each prompt, the % of typical 14-year-old UK pupils who would type at least one accepted answer within ~12 s, with free wrong guesses. Anchored to the brief: dog breed 93, seal 35, British butterfly 15 (colour ≈ 99).
- Judged recall, not recognition. I asked: what is the single most obvious answer, is it an everyday word, and does the pupil need to understand a term in the prompt ("marsupial", "Russell Group", "peerage", "vector") before they can start?
- Free wrong guesses raise prompts where a reflex guess usually lands (e.g. "Android version named after a sweet treat" → Cupcake/KitKat/Lollipop; "Nintendo Switch Sports" → tennis/bowling; "WSL club" → Arsenal/Chelsea; "wedding anniversary material" → gold/silver; "statue in Parliament Square" → Churchill). I rated these well above what pure knowledge would give.
- Lateral/maths prompts were rated lower than their knowledge content suggests, because the pupil has to work them out under time pressure (e.g. "three factors" 10, "digits add to 10" 15).
- Mixed-gender averaging: prompts that split sharply by gender or interest (Sidemen, EA FC positions, skill moves, make-up/skincare, Wicked, BTS) sit in the middle.
- The JSON has 448 keys for 452 rows, because 4 prompts appear twice in the TSV (fizzy drink, laptop, Apple device, Nintendo console). Each duplicate gets one shared score. Validated with node: every TSV row has a key, and all values are numbers from 0 to 100 (min 8, median 55, max 99).

## Light research used (about 6 tool calls, most of the work was judgement)
- Ofcom's 2025 children's media use report and its passive-measurement study confirm that YouTube, TikTok and Snapchat dominate for this age group. Snapchat use jumps between ages 10 and 12. ([Ofcom 2025 report](https://www.ofcom.org.uk/media-use-and-attitudes/media-habits-children/children-and-parents-media-use-and-attitudes-report-2025?language=en); [passive measurement](https://www.ofcom.org.uk/siteassets/resources/documents/online-safety/research-statistics-and-data/protecting-children/ofcom-childrens-passive-online-measurement-2025.pdf)). The 2026 Ofcom page returned 403, so I couldn't use it.
- KPop Demon Hunters was a big UK hit with younger children and tweens (UK No 1 single "Golden", UK cinema singalongs that topped the box office), but I found no UK teen survey data ([New Statesman](https://www.newstatesman.com/culture/2025/09/the-dark-heart-of-kpop-demon-hunters)).
- GamePigeon: I found no UK usage data. It is iMessage-only and the evidence for it is US-centric ([Wikipedia](https://en.wikipedia.org/wiki/GamePigeon)).
- Sidemen are the UK's most-subscribed YouTube channel (about 22.8M), but I found no teen survey that ranks them ([HypeAuditor](https://www.hypeauditor.com/top-youtube-all-united-kingdom)). One unverified snippet says KSI has left the group. That shouldn't matter if past members count.

## Leans
- Known unusually well at 14: Minecraft, Mario/Mario Kart, Pokémon, Smash, FNAF (films), Sonic, keyboard and Office apps (school computing), KS3 science (cells, organs, separating mixtures, Earth's layers), RE religions, PEGI, phone networks, energy drinks, Sidemen, North Face, Inside Out 2, Wicked, football clubs (boys).
- Known unusually badly: older TV (Friends 45, Bond villains 10, Doctor Who 40), adult brands (premium own-brand ranges 15, Chinese-owned car brands 20, tennis rackets 30, printers), British constitutional and history detail (peerage, honours, government departments, Civil War battles, Victoria's children, Edward I's castles), pre-decimal coins, cricket and rugby positions.

## Least-sure ratings
- **A game on GamePigeon (20)**: UK penetration unknown. Pupils who know the app would score highly, and guessing chess or darts often works.
- **A character in KPop Demon Hunters (40)**: hugely popular with under-12s and girls, but unclear with 14-year-old boys.
- **A member of the Sidemen (47)**: a very strong gender split.
- **An Android version named after a sweet treat (35)**: knowledge is near zero, but random sweet guesses hit often, so this could be 20–50.
- **A country that starts and ends with the same letter (40)**: easy once you spot the A…a trick (Australia, Austria, Argentina), otherwise stuck.
- **A sport at the 2026 Commonwealth Games in Glasgow (55)**: generic guesses (swimming, athletics) work, but the slimmed-down programme could trip people up.
- **A club in the EFL Championship in 2026–27 (30)** and **A Premier League stadium in 2026–27 (55)**: depend on how much football the pupil follows.
- **A Russell Group university (40)**: most pupils won't know the term, but "Oxford" is a natural guess.
- **A Tetris piece, by its letter (40)** and **A letter that's in no month's name (35)**: guessing letters is cheap. How quickly the pupil grasps the prompt matters more than knowledge.
- **A restaurant chain that started in the UK (45)**: many will guess Nando's (South African). Accepted answers such as Greggs, Wagamama or Pizza Express need checking.
- **A Shakespeare play with a one-word title (45)**: Macbeth is often studied in Year 9, so this could be higher.
