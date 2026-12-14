# Brands & products: open "type any one" prompts

The output is 45 prompts in `brands.json`, which parses. It is built by `scripts/build_brands.js`, which removes duplicate answers after normalising and drops any reject that matches an answer. Difficulty spread by `ease`:
- 17 easy (75–96)
- 17 medium (45–68)
- 11 hard (16–42)

This is slightly lighter at the hard end than the 15/15/15 asked for. Two "medium" prompts sit right on the boundary at ease 45 (restaurant chain started in the UK, animal on a car badge). Every prompt has knowable ≥ 3, and knowable ≥ 6 wherever ease ≥ 70. All topShare values are ≤ 0.55. No prompt or subject overlaps `_already-used-prompts.txt`. Its only nearby prompts are "A Formula One team in the 2025 season" and "A co-founder of Microsoft", and neither is reused.

Research was cut short by usage limits. The lists rest mainly on Wikipedia list articles and categories plus my own brand knowledge. I did live checks only for the time-sensitive items flagged below.

## Which categories work, and at what difficulty

### Takeaway
Everyday tech, food, drink and fashion categories give the easy end: Apple devices, phones, trainers, fast food, fizzy drinks, streaming, consoles, headphones, toys, laptops, deodorant, mobile networks, Google apps, make-up and energy drinks. These have many answers and no single dominant one.

Fair hard prompts come from two kinds of category:
- **Origin or ownership twists.** Car brands from France, car brands owned by a Chinese company, sportswear founded in the UK, Swiss watches.
- **Specialist kit everyone has seen.** Electric guitars, computer chips, bicycles, tennis rackets, printers, hair tools.

### Cited findings
- HBO Max launched in the UK on 26 March 2026, so it counts in the 2026 streaming question — [WBD press release](https://press.wbd.com/us/media-release/hbo-max-now-streaming-uk-and-ireland-major-international-expansion); [IBC](https://www.ibc.org/distribution-consumption/news/hbo-max-to-launch-in-uk-and-ireland-on-march-26/23013)
- Chick-fil-A has UK restaurants (Kingston opened March 2026; earlier Northern Ireland sites) — [Restaurant Online](https://www.restaurantonline.co.uk/Article/2026/03/04/us-fried-chicken-restaurant-group-chick-fil-a-to-open-in-kingston-this-week); [Chick-fil-A press room](https://www.chick-fil-a.com/press-room/international-expansion-in-uk-and-singapore-2025)
- Wendy's came back to the UK in 2021 (Reading) and is still expanding in 2026 — [Wendy's](https://www.wendys.com/blog/wendys-50th-UK-restaurant)
- Raising Cane's first UK restaurant (Piccadilly Circus) is due in spring 2027, so it is **rejected** for 2026. A November 2026 report adds UK pipeline sites — [Restaurant Online](https://www.restaurantonline.co.uk/Article/2026/11/18/raising-canes-adds-four-more-sites-to-uk-pipeline/); [Restaurant Dive](https://www.restaurantdive.com/news/raising-canes-chicken-fingers-london-piccadilly-first-uk/759229/)
- Popeyes has about 110 UK and Ireland sites, and Dave's Hot Chicken is in the UK — [The Caterer](https://www.thecaterer.com/news/popeyes-uk-hits-100th-restaurant-milestone)
- UK mobile virtual networks and their host networks:
  - EE hosts BT Mobile, Lyca and Utility Warehouse.
  - O2 hosts giffgaff, Sky Mobile and Tesco Mobile.
  - Three hosts iD Mobile and Smarty.
  - Vodafone hosts Voxi, Lebara, Talkmobile and Asda Mobile.

  Sources: [Which?](https://www.which.co.uk/reviews/mobile-phone-providers/article/best-mobile-networks-overview); [Wikipedia list of UK MVNOs](https://en.wikipedia.org/wiki/List_of_mobile_virtual_network_operators_in_the_United_Kingdom)
- Chinese car brands on sale in the UK in 2026 include BYD, MG, Omoda, Jaecoo, Chery, Changan/Deepal, Ora/GWM, Lynk & Co, XPeng and Leapmotor. Skywell's UK importer has withdrawn — [Auto Express](https://www.autoexpress.co.uk/best/chinese-car-brands); [Carwow](https://www.carwow.co.uk/editorial/choosing-a-car/makes-by-country/who-are-these-chinese-car-brands); [Top Gear](https://topgear.com/car-news/electric/33-chinese-brands-who-are-selling-cars-uk-now-or-soon-will-be)
- The Lego theme list was taken in full from Wikipedia, read in December 2026. It includes 2025–26 themes such as Wednesday, Wicked, KPop Demon Hunters, Pokémon, Bluey, Fortnite, Dune and Stranger Things — [List of Lego themes](https://en.wikipedia.org/wiki/List_of_Lego_themes)
- Other lists rest on Wikipedia list or category pages named in each question's `sources`: car brands, Ford vehicles, Nintendo consoles, home and handheld consoles, Google products, Meta, watch, guitar, motorcycle and bicycle makers, energy drinks, bottled water, and soft drinks.

### Inferences
- Estimates I am least sure of:
  - **Make-up (75) and hair tools (38):** I expect a large gender split, with girls far higher than boys.
  - **Energy drinks (82):** there is high teen familiarity, but see the welfare flag below.
  - **Meta apps (68):** teens know the apps, but not all know Meta owns them.
- Families that repeat a prompt shape should be spaced apart by the scheduler:
  - Car brand by country: Germany, Japan, Britain, France.
  - Fashion by country: Italy, France.
  - Beauty: make-up, skincare, shampoo, deodorant.
- Shared-answer giveaways to keep off the same day:
  - fizzy drink / energy drink
  - Nintendo console / console maker
  - Apple device / smartphone / laptop
  - fast food / UK-started restaurant chains
  - Germany cars / France cars (Bugatti)
  - trainers / UK sportswear

### Gaps
- I could not fetch Honest John's A–Z of Chinese brands (403). The Chinese-ownership list comes from the search summaries above plus my own knowledge.
- I could not confirm whether Little Caesars and Dunkin' have UK restaurants in 2026. Both are in `reject` on the fast-food question; check before scheduling.
- I could not check whether Virgin Mobile still trades as its own brand in 2026, after Virgin Media O2 moved customers. It is accepted.

## Completeness decisions and traps (answers vs reject)

### Takeaway
Every prompt that changes over time is bounded ("(2026)"), or worded as "started in" or "founded in". Ownership traps are settled in the prompt wording, and genuinely ambiguous cases are accepted.

### Decisions
- **Germany cars ("started in Germany").**
  - Rejected because they are German-owned but did not start in Germany: Mini, Rolls-Royce, Bentley, Lamborghini, Skoda, Seat.
  - Accepted: Bugatti (founded 1909 in Molsheim, then German territory) and Smart.
- **Britain cars ("whoever owns it now").** Mini, Rolls-Royce, Bentley, MG, Jaguar, Land Rover and Vauxhall are accepted. DeLorean (a US company with a Belfast factory) is rejected.
- **France cars.** Bugatti is accepted (Alsace, still based in Molsheim). Dacia (Romanian, Renault-owned) is rejected.
- **Japan cars.** Yamaha and Kawasaki are rejected (motorbikes, not cars), as are Korean brands. Afeela (Sony-Honda) is accepted.
- **Chinese-owned cars.** Majority or joint control counts: Volvo, Polestar, Lotus, MG, LEVC, Smart (50:50). Minority stakes are rejected: Proton (Geely 49.9%) and Aston Martin. This is the hardest prompt (ease 20).
- **Animal on a car badge (past or present).**
  - Mythical animals count: Vauxhall, Saab and Scania griffins, and Alfa Romeo's serpent.
  - Truck makers count: MAN, Mack, Scania.
  - Mustang is rejected because it is a Ford model, not a brand.
  - Winged badges with no animal (Bentley, Aston Martin, Mini) are rejected.
- **Restaurant chain started in the UK.**
  - Nando's (South Africa) and TGI Fridays are rejected.
  - Wimpy is accepted: J. Lyons founded the UK chain in 1954, although the name began in the US in 1934.
  - Frankie & Benny's, Café Rouge and Côte are accepted because, despite their foreign themes, they were founded in Britain.
  - Pub chains are accepted but never named in the explanation, because of the no-alcohol rule.
- **Fast food (2026).**
  - Costa, Starbucks, Caffè Nero and Pret are accepted as food-to-go chains.
  - Raising Cane's is rejected (opens 2027).
  - US-only chains (In-N-Out and others) are rejected.
- **Streaming (2026).** Rejected: BritBox (closed in the UK), Viaplay and Lionsgate+ (left the UK), and US-only Hulu and Peacock.
- **Sportswear founded in the UK.**
  - Reebok is accepted (founded in Bolton).
  - Rejected: Ellesse (Italian), Speedo (Australian), Hummel (Danish), Canterbury (New Zealand).
- **Swiss watches.**
  - Accepted: Cartier (French house, but its watches are made in Switzerland by Swiss Richemont), Hamilton, Panerai and Movado.
  - Rejected: Seiko, Casio, Citizen, the German brands, and Christopher Ward (British).
- **Fashion from Italy and from France.** I dropped "luxury" from both prompts because it has no hard edge, so any fashion brand from that country counts (Benetton, Diesel, Kappa, Kiabi). Specific calls:
  - Balenciaga counts for France (a Paris house since 1937).
  - Moncler counts for both (founded in France, Milan-based).
  - Maison Margiela counts for France (a Paris house).
- **Model and product-line names are accepted with their maker:**
  - Stratocaster, Les Paul (guitars)
  - Air Max, Samba (trainers)
  - Henry (vacuum cleaners)
  - Airwrap (hair tools)
  - Instax (cameras)
  - Pro Staff (tennis rackets)
  - Frixion (pens)
  - "Biro" with Bic, and "Chromebook" on laptops
- **Shops are rejected** wherever they are not brands (JD, Smyths, Boots as a make-up answer, Halfords, Currys). Shop own-labels are accepted: Carrera and Apollo, No7, Peter Storm, Mountain Warehouse, Quechua. The outdoor-clothing prompt accepts Blacks, Millets and Cotswold Outdoor because each sells its own label. **This may clash with the UK-shops researcher's bank.**

### Flags for the owner
- **Energy drinks:** England is bringing in a ban on selling energy drinks to under-16s, so a question about them for a teen audience may be unwelcome. Consider dropping it.
- **Change-prone lists:** fast food (2026), streaming (2026), mobile networks (Vodafone and Three merged in 2025 but both brands still trade) and Chinese-owned cars. Re-check these before scheduling in 2027.
- **Open categories:** about 30 prompts are marked "near-complete". Brand categories have no hard edge (headphones, make-up, skincare, trainers, bikes). Lists run to 60–160 entries, but small online-only brands will be missing. Watch the reported-answer fixes for these first.

## Prompts considered and dropped
- **Car brand from Italy:** Ferrari or Lamborghini dominate, and knowable is about 4 at ease above 80.
- **Car brand from Sweden or South Korea:** knowable is 2, and one answer dominates.
- **Company that makes electric cars, or electric-only brands:** no hard edge, the field changes monthly, and Tesla dominates.
- **Car brand owned by Volkswagen Group / Stellantis / BMW:** dropped to avoid too many car prompts. Stellantis is not a famous name, and BMW gives knowable 2.
- **Brand of cola:** effectively Coke versus Pepsi; Dr Pepper is a trap.
- **Construction toy:** Lego would be about 85% of answers.
- **Video game company:** thousands of studios, so the list cannot be complete.
- **Social media app, music streaming service, coffee chain:** likely covered by other researchers or shops, and Spotify dominates music.
- **Kit maker in the Premier League this season:** the 2026–27 kit deals could not be verified.
- **Board game made by Hasbro:** the Scrabble trap (Mattel outside the US) and a very long catalogue.
- **Clothing brand with an animal logo:** too open, and it repeats the car-badge theme.
- **Brands of crisps, chocolate, cereal or sweets:** food is left to the food researcher.
- **Sunglasses, toothpaste, razor, calculator, smartwatch:** a single answer dominates each (Ray-Ban, Colgate, Gillette, Casio, Apple Watch).
- **TV brand, gaming accessories, graphics-card makers:** too much overlap with phones, headphones and chips.
- **Streetwear founded in London, jeans brands:** no hard edge, and they change too fast.
- **Fast-food chain named after a real person:** a fact lottery with trap answers (Wendy's, KFC).
