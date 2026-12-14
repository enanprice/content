# Wildcard set: 50 fresh, broad "type any one" prompts

File: `wildcard.json` (50 records; parses with node; every record has the 10 fields in the house format).
Bands by the `ease` field: **22 easy (80–97), 18 mid (50–74), 10 hard (22–46)**. Every prompt is under 60 characters. Every prompt has knowable ≥ 3, and every prompt with ease ≥ 70 has knowable ≥ 6. No topShare is above 0.55. A script checked that no answer string appears in two answer groups, and that no `reject` string is also an accepted answer.

## Which everyday, broad categories are not already covered?

### Takeaway
Everyday objects, food, clothes, jobs and "words for X" have plenty of room left. Ordinary UK teenagers know many answers in these areas, and the existing bank (10 category files, `places.json` and `_already-used-prompts.txt`) doesn't touch them. Geography, countries, screen franchises and animal species are already heavily covered, so this set avoids them.

### Cited Findings
- The set was checked against every prompt in all 12 bank .json files (`animals`, `brands`, `everyday`, `food`, `games`, `history`, `lateral`, `places`, `science`, `screen`, `sport`, `wildcard`) and `_already-used-prompts.txt`. There are no exact matches. One clash with the new `places.json` ("A UK theme park, past or present") was found and swapped out for "A brand of ice cream or ice lolly".
- Close siblings that were kept on purpose, because the owner asked for these areas:
  - "A job in a school" and "A job on a building site". The bank already has "A job in a hospital".
  - "A shade of green" and "A shade of red". The bank already has "A shade of blue".
  - "A car brand from Italy" and "A car brand from the USA". The bank already has Germany, Japan, Britain, France and China.
  - "A brass instrument". The bank already has string, percussion and woodwind.
  - "A music streaming service". The bank already has film/TV streaming.
  - "A coffee shop chain in the UK". The bank already has coffee drinks.
  - "A fruit that has its own emoji". The bank already has hand-gesture emoji.
- Owner suggestions that were skipped because they're already in the bank: hairstyles, fabrics, dances, card/board games, school subjects (GCSE), social media apps, crisp brands (but crisp *flavours* are new), and kitchen appliances (but non-electrical *utensils* are new).
- Coffee market data: Costa (2,671 outlets), Greggs (2,610) and Starbucks (1,354) were the biggest UK branded coffee chains in early 2025 — [World Coffee Portal](https://www.worldcoffeeportal.com/news/value-in-the-spotlight-as-competition-heats-up-in-6-1bn-uk-branded-coffee-shop-market/). By September 2026 Greggs had overtaken Costa — [Retail Gazette](https://retailgazette.co.uk/blog/2026/09/greggs-overtakes-costa). That's why Greggs is accepted as a coffee chain.

### Inferences
- The best early-round prompts in the set are the ones where almost any sensible guess is right: room, pet, furniture, pizza topping, ice cream flavour, pencil case, car part, school uniform, superpower. Each has 30–90 accepted answer forms.
- The "word for X" prompts (friend, toilet, alleyway) and "fruit with its own emoji" have a twist but stay fair. They are new in kind for the bank.

### Gaps
- The ease numbers are my estimates, not panel ratings. They should go through the usual three-rater pass (`rater-14/16/17`). Some easy prompts may be easier still: pet, room and furniture are probably 95+.
- I found no UK market-share data (Kantar or YouGov) for toothpaste or cleaning brands. Those ease figures are judgement calls.

## What is the complete answer list for each prompt?

### Takeaway
Three prompts are closed sets and marked `exhaustive`: fruit emoji, car brands from Italy and brass instruments. The other 47 are open-ended and marked `broad`. For those, the lists were built from Wikipedia list or glossary articles, with aliases, UK/US names and slang added. Lists err on the side of accepting.

### Cited Findings
- **Fruit emoji.** The Unicode fruit group is grapes, melon, watermelon, tangerine, lemon, lime (added 2023), banana, pineapple, mango, red and green apple, pear, peach, cherries, strawberry, blueberries, kiwi, tomato, olive and coconut. Avocado sits in the vegetable group.
  - Botanical fruits that have emoji are also accepted: aubergine, chilli, pepper and cucumber.
  - Raspberry, plum, grapefruit and similar are in `reject`, because none of them has an emoji.
  - Emoji 18.0 came out in September 2026 with 19 new emoji (cracking face, eraser, net and others). I found no report of a new fruit in it — [Emojipedia](https://blog.emojipedia.org/whats-new-on-world-emoji-day-2026/).
- **Car brands from Italy and the USA** come from [Wikipedia: List of car brands](https://en.wikipedia.org/wiki/List_of_car_brands).
  - Model names are rejected (Mustang, Corvette).
  - Motorbike and scooter brands are rejected (Ducati, Vespa, Harley-Davidson).
  - Bugatti is rejected: it was founded in Molsheim and is French-based now.
- **Oakwood Theme Park** in Pembrokeshire closed for good in March 2025 — [Time Out](https://www.timeout.com/uk/news/wales-biggest-theme-park-has-closed-for-good-after-40-years-030525). That's why the theme-park prompt said "past or present". The prompt was later dropped because it clashed with `places.json`.
- **Crisp flavours** use the Walkers list on [Wikipedia: Walkers](https://en.wikipedia.org/wiki/Walkers_(snack_foods)), including limited editions and Do Us a Flavour. Crisp brand names (Walkers, Pringles, etc.) are rejected.
- **Shades of green and red** come from [Shades of green](https://en.wikipedia.org/wiki/Shades_of_green) and [Shades of red](https://en.wikipedia.org/wiki/Shades_of_red). Pink is accepted as a red because Wikipedia lists it there. Teal is accepted as a green; turquoise is accepted (not rejected) as borderline.
- **Phobias, ballet terms and alley words** come from [List of phobias](https://en.wikipedia.org/wiki/List_of_phobias), [Glossary of ballet](https://en.wikipedia.org/wiki/Glossary_of_ballet) and [Wikipedia: Alley](https://en.wikipedia.org/wiki/Alley) (the regional UK names section).
  - The phobia list also accepts the literal "-phobia" words for prejudice, such as homophobia and xenophobia. The prompt asks for a "-phobia name", and Wikipedia's list includes them.
- I checked every source URL in the JSON with curl, and each one returns HTTP 200.

### Inferences
- How "not a brand" and "past or present" are handled:
  - "A kind of shoe or boot (not a brand)" rejects Crocs, Uggs, Docs, Converse and Vans. Many UK players will try these first, but wrong guesses are free.
  - The clothes-shop prompt says "past or present" and accepts brand-run high-street stores (Levi's, Nike, North Face). It rejects online-only sellers (ASOS, Shein, Boohoo).
- Judgement calls that the owner may want to reverse:
  - Christmas pudding is not accepted for any prompt, because I dropped the Christmas-dinner prompt.
  - "YouTube" (without "Music") is rejected for music streaming, and "iTunes" is rejected too.
  - Hoodie is rejected for school uniform, but accepted for coat or jacket.
  - Kettle is rejected for "kitchen utensil (not electrical)".
  - Salt is rejected for herb or spice, but accepted as a table condiment.
  - Lightsaber is accepted as a type of sword.
  - Betting shop and off-licence are accepted as shop types. They are generic words, not brands.

### Gaps
- For the open lists, a missing correct answer is still possible, especially for these:
  - crisp flavours, because limited editions are endless
  - superpowers, because of fuzzy wording
  - make-up products, music festivals, and toilet and friend slang, because regional and teen slang keeps changing
- A batch of real-player wrong answers should be checked against these lists after the first week.
- The ice-cream-brand list, the coffee-chain list and the clothes-shop list were built from my own knowledge plus the cited pages. I didn't check each smaller name against a current store list.
