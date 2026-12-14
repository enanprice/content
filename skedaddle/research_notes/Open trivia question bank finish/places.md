# Places: 45 "type any one" prompts for SKEDADDLE (December 2026)

File: `places.json`. It has 45 records, sorted from easiest to hardest: 16 easy (ease 76–94), 15 mid (47–68) and 14 hard (22–42). Every record parses with node and uses exactly the 10 keys in the brief. Every prompt is under 60 characters, has knowable ≥ 3 (≥ 6 when ease ≥ 70) and topShare ≤ 0.6. I compared every prompt with `_already-used-prompts.txt` and every other `.json` in this folder (word overlap ≥ 0.5 flagged); the remaining flags are listed under Gaps.

How the lists were built: I pulled raw wikitext from Wikipedia list articles (`action=raw`). I ran Wikidata SPARQL for southern capitals, Spanish and Japanese municipalities and famous volcanoes. I parsed these with a script and added hand-written aliases (UK/US/local names, former names, "River X", "Mount X", "Loch X") and near-miss rejects. Some reject strings turned out to be correct answers (Key West and Hollywood, Florida, are US cities; Bermuda is a realm territory). The build drops those from `reject` automatically, so no correct answer is rejected.

## Which place prompts have many answers a UK teenager could actually type?

### Takeaway
The best easy prompts lean on places UK teens meet through holidays, school geography and football. Examples are UK seaside towns, theme parks, London landmarks, cities in holiday countries (Italy, Spain, France, US, Australia), Mediterranean islands, seas and flag colours. Each has dozens to hundreds of valid answers and no single answer that dominates.

### Cited Findings
- Easy band (16): US city (94), London landmark (92), city in Italy (88), city in France (88), town/city in Spain (87), UK seaside town/resort (86), UK theme park past or present (85), red-white-blue flag (85), a sea not an ocean (82), city in Australia (82), island country (80), country with land in the Southern Hemisphere (80), UK place ending '-ham' (78), country with green on its flag (78), Mediterranean island (76), city with a metro, not London (76).
- UK seaside list: about 200 resorts from [List of seaside resorts in the UK](https://en.wikipedia.org/wiki/List_of_seaside_resorts_in_the_United_Kingdom), plus coastal towns and cities added by hand (Plymouth, Portsmouth/Southsea, Aberdeen, Dover, NI resorts). — [Source](https://en.wikipedia.org/wiki/List_of_seaside_resorts_in_the_United_Kingdom)
- Theme parks, past and present (Camelot, American Adventure, Frontierland, Pleasure Island and others) come from the [List of amusement parks in the UK](https://en.wikipedia.org/wiki/List_of_amusement_parks_in_the_United_Kingdom). Universal's UK park is still under construction, so it is rejected.
- Red, white and blue flags: 37 sovereign states, taken from the "White, red, blue" and "White, gold, red, blue" sections of [List of flags by color combination](https://en.wikipedia.org/wiki/List_of_flags_by_color_combination). Flags with a small emblem in another colour (Philippines, Malaysia, Cape Verde, Kiribati, Belize, Haiti) are accepted.
- Green flags: sections whose colour set includes green, checked against UN member states. I corrected this list by hand. Eswatini, DR Congo, Cape Verde, Timor-Leste, Bosnia and Micronesia were removed (no green). Syria (green since its December 2024 flag change), Iran, Tanzania, São Tomé and Príncipe, and coat-of-arms greens (Ecuador, Guatemala, Haiti and others) were added. Wales is accepted. — [Source](https://en.wikipedia.org/wiki/List_of_flags_by_color_combination)
- 48 countries have land in the Southern Hemisphere. France, Norway, the UK and the USA are also accepted, because they have land there through their territories. — [Source](https://en.wikipedia.org/wiki/Southern_Hemisphere)
- Island countries come from the sovereign section of [List of island countries](https://en.wikipedia.org/wiki/List_of_island_countries). I also accept Australia (an island continent), Greenland, the Cook Islands and Niue.
- Metro cities: the City column of [List of metro systems](https://en.wikipedia.org/wiki/List_of_metro_systems) (about 200 cities). I also accept cities with branded light metros or "Metro" trams that UK players will type (Newcastle/Tyne and Wear, Manchester, Birmingham, Liverpool's underground Merseyrail, Porto, German Stadtbahn cities, Melbourne's Metro Tunnel). London is rejected.
- Mid band (15): city in Germany (68), river in the UK (68), island of the British Isles (66), Caribbean island (64), city in Japan (62), UK airport outside London (62), UK place ending '-mouth' (62), town/city in Yorkshire (58), US state on the Atlantic coast (55), desert (55), city in India (53), Seven Wonders ancient or new (50), lake or loch in the UK (50), volcano (48), UK national park (47).
- The UK has 15 national parks. Galloway (proposed) is not designated in the current article, so it is rejected. — [Source](https://en.wikipedia.org/wiki/National_parks_of_the_United_Kingdom)
- 14 US states touch the Atlantic. Pennsylvania and Vermont are rejected. — [Source](https://en.wikipedia.org/wiki/East_Coast_of_the_United_States)
- Seven Wonders: the 7 New7Wonders plus the 7 ancient wonders. The Great Pyramid appears in both lists, so it is one answer. — [New 7 Wonders](https://en.wikipedia.org/wiki/New_7_Wonders_of_the_World); [Ancient](https://en.wikipedia.org/wiki/Seven_Wonders_of_the_Ancient_World)

### Inferences
- The '-ham', '-mouth', '-bury' and 'St' prompts form one family. The scheduler should keep them on different days.
- City-in-a-country prompts (US, Italy, France, Spain, Australia, Germany, Japan, India, China) are another family of 9. Their topShare is safe, but they should be spread out.

### Gaps
- No real player data. Ease, knowable and topShare are my judgement against the WRITING.md anchors.

## Which harder place prompts are fair?

### Takeaway
The fair hard prompts have a famous subject and answers a strong player can work out. Examples: recent hosts (Liverpool 2023 Eurovision, Birmingham 2022 and Glasgow 2026 Commonwealth Games), map reasoning (Arctic Circle, Indian Ocean, southern capitals, Thames towns), and "trick-free" twists on familiar facts (capital not the largest city, Charles III's realms).

### Cited Findings
- Hard band (14): Indian Ocean coastline (42), UK '-bury' (40), realm outside the UK (40), city in China (39), city of 10 million plus (38), UK place with 'St' (36), Commonwealth Games host city (34), southern capital (32), Arctic Circle country (32), Eurovision host city (30), Thames town not London (27), Midwest state (25), US national park (24), capital isn't the biggest city (22).
- Eurovision hosts through 2026: Basel hosted in 2025 and Vienna in 2026; Rotterdam counts for 2021 (its 2020 contest was cancelled). — [Source](https://en.wikipedia.org/wiki/List_of_Eurovision_Song_Contest_host_cities)
- Commonwealth Games hosts include Glasgow (2014 and 2026) and Birmingham (2022). Ahmedabad (2030) is in the future, Montreal's 1942 Games were cancelled and Durban was stripped of 2022, so all three are rejected. — [Source](https://en.wikipedia.org/wiki/Commonwealth_Games)
- There are 15 Commonwealth realms as of the December 2026 article, and Jamaica is still one. Barbados (a republic since 2021) is rejected. Overseas territories, Crown Dependencies, the Cook Islands and Niue are accepted, because Charles III is their monarch. — [Source](https://en.wikipedia.org/wiki/Commonwealth_realm)
- Eight countries have land inside the Arctic Circle; Iceland's share is the island of Grímsey. — [Source](https://en.wikipedia.org/wiki/Arctic_Circle)
- Southern capitals come from a Wikidata query of sovereign capitals south of latitude 0, about 46 of them. They include Nairobi, Quito, Jakarta and all three South African capitals. Kampala, Libreville and São Tomé are just north of the Equator and are rejected. — [Wikidata](https://www.wikidata.org/wiki/Property:P36)
- Cities of 10 million plus: 50 cities that pass 10 million on any measure (UN 2025 estimate, city proper, urban area or metro area). That is why London and Paris are included. — [Source](https://en.wikipedia.org/wiki/List_of_largest_cities)
- US national parks: the 63 parks. — [Source](https://en.wikipedia.org/wiki/List_of_national_parks_of_the_United_States)
- Midwest: the US Census Bureau's 12 states. — [Source](https://en.wikipedia.org/wiki/Midwestern_United_States)

### Inferences
- "Capital isn't the biggest city" is judgement-based (it depends on city proper versus metro). The list accepts every defensible case (Belgium, Ecuador, Cameroon, India and others) and is marked "broad".
- The Thames prompt accepts historic towns now inside Greater London (Kingston, Richmond, Greenwich and others), because a player reasonably sees them as towns. Only "London" itself is rejected.

### Gaps
- Indian Ocean "coastline" depends on whether marginal seas count. I count the Red Sea, Persian Gulf, Andaman Sea and Malacca Strait, so Israel, Jordan, Egypt, Iraq, Kuwait, Singapore and Malaysia are accepted. This follows IHO-style practice but is not one clean source.

## What is the complete list of correct answers for each prompt?

### Takeaway
The 20 prompts with a closed list (flags, island countries, Southern Hemisphere, seas, Med islands, national parks, Wonders, Atlantic and Midwest states, realms, hosts, Arctic, capitals, US parks, Indian Ocean, 10-million cities) are marked "exhaustive". The 25 open-ended ones are marked "broad". These include city, town, river, lake, island, landmark and suffix lists. They are large (up to about 1,000 answers) but cannot be truly complete.

### Cited Findings
- City lists: US cities over 100,000 plus all 50 state capitals and famous small towns ([US](https://en.wikipedia.org/wiki/List_of_United_States_cities_by_population)); Italy ([list](https://en.wikipedia.org/wiki/List_of_cities_in_Italy)); France communes over 20,000 ([list](https://en.wikipedia.org/wiki/List_of_communes_in_France_with_over_20,000_inhabitants)); Spain municipalities over 15,000 from Wikidata plus resorts such as Magaluf and Playa de las Américas; Germany ([list](https://en.wikipedia.org/wiki/List_of_cities_in_Germany_by_population)); all Japanese cities ([list](https://en.wikipedia.org/wiki/List_of_cities_in_Japan)); India ([list](https://en.wikipedia.org/wiki/List_of_cities_in_India_by_population)); China ([list](https://en.wikipedia.org/wiki/List_of_cities_in_China_by_population)).
- UK places for the suffix, Yorkshire and 'St' prompts come from the [towns in England](https://en.wikipedia.org/wiki/List_of_towns_in_England) list (with ceremonial county), [areas of London](https://en.wikipedia.org/wiki/List_of_areas_of_London), [towns in Wales](https://en.wikipedia.org/wiki/List_of_towns_in_Wales), [burghs in Scotland](https://en.wikipedia.org/wiki/List_of_burghs_in_Scotland), [NI towns and villages](https://en.wikipedia.org/wiki/List_of_towns_and_villages_in_Northern_Ireland) and [UK cities](https://en.wikipedia.org/wiki/List_of_cities_in_the_United_Kingdom), plus villages added by hand.
- Aliases covered include: Bombay/Calcutta/Madras/Bangalore; Peking/Canton/Nanking; Majorca/Mallorca, Zante/Zakynthos; Snowdonia/Eryri, Brecon Beacons/Bannau Brycheiniog; Big Ben/Elizabeth Tower; Millennium Dome/O2; Ceylon, Burma, Swaziland, Türkiye, Czechia, Cabo Verde; West Germany; Afon/River/Loch forms. The matcher's own forgiveness (case, accents, a leading "the", plurals) is not duplicated.
- Generous calls: Gatwick, Stansted, Luton and Southend count as "outside London" (outside Greater London); Heathrow, London City and Biggin Hill are rejected. Islands like Tenerife are rejected for "town or city in Spain", but Ibiza (also a town) is accepted. Bury St Edmunds counts for 'St' but is rejected for '-bury'.

### Inferences
- The biggest remaining risk is the long tail of the broad lists: a small village, a reservoir, or a less famous London building a player knows from home. Watch the stats page for rejected strings in rounds using seaside, landmark, lake, river and Yorkshire prompts.

### Gaps
- **Prompts left out on purpose.** "A country that drives on the left" is too close to the used "A European country that drives on the left". "A country that has hosted the men's World Cup" is too close to the folder's "has won the men's FIFA World Cup" and "played at the 2026 men's World Cup", so I replaced it with lakes and lochs. "A US state that borders Canada" repeats the used "A US state that borders X" pattern, so I replaced it with the Midwest prompt. Monopoly prompts were avoided (the classic board is already used).
- **Similarity flags still in the set:** "A UK airport outside London" against "A London airport" (they complement each other; decide whether that counts as close). "A UK theme park, past or present" shares only the phrase "past or present" with "A UK airline, past or present". "A US state in the Midwest" shares only "a US state" with "A US state capital".
- **Unverified items:** I did not separately confirm whether Oakwood Theme Park or Doncaster Sheffield Airport are operating in December 2026. Both are accepted either way ("past or present"; airports are listed regardless of current flights).
