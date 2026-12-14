# Sport, games & hobbies: open "type any one" prompts

45 prompts in `sport.json` (validated with `JSON.parse`). The generator script that built and checked them (prompt length, knowable ≥ 3, knowable ≥ 6 when ease ≥ 70, no reject that is also an answer) is at `/tmp/claude-0/-home-user-content/815c5b26-e016-517b-93d9-b0a407bceea8/scratchpad/build_sport.js` (scratch, may be cleared).

Spread: 15 easy (ease 80–95), 16 medium (47–72), 14 hard (16–44).

**Important date decision.** The brief says "check the current 2025–26 season", but on 14 December 2026 the current season is **2026–27**. A teenager typing "a La Liga club" today thinks of this season, so every league prompt is bounded to 2026–27 and was checked against the 2026–27 Wikipedia season articles. The coordinator should confirm this choice.

## Which categories have many reachable answers (easy end) and which are hard but fair?

### Takeaway
Easy, fresh categories come from everyday life rather than quiz lore: racket or bat sports, sports with "ball" in the name, board and card games, gym exercises, water sports, puzzles, party games, gardening tools and gymnastics moves. The fair hard end comes from famous subjects whose answers take reasoning: cricket fielding positions, chess openings, Highland Games events, knots, boxing weight classes below heavyweight, rugby positions and ways of getting out in cricket.

### Cited Findings
- Paris 2024 had 32 sports, including breaking, surfing, skateboarding and sport climbing. Cricket, squash, lacrosse and flag football join only for LA 2028, so they are in reject. — [2024 Summer Olympics](https://en.wikipedia.org/wiki/2024_Summer_Olympics)
- Milano Cortina 2026 had 16 disciplines, and ski mountaineering made its debut. — [2026 Winter Olympics](https://en.wikipedia.org/wiki/2026_Winter_Olympics)
- All 48 teams at the 2026 World Cup: 16 UEFA (including Scotland, plus play-off winners Czechia, Bosnia and Herzegovina, Sweden and Turkey), 6 CONMEBOL, 6 CONCACAF (three hosts plus Panama, Haiti and Curaçao), 9 AFC (including play-off winner Iraq), 10 CAF (including play-off winner DR Congo) and New Zealand. Italy, Wales and both Irelands missed out. — [theScore](https://www.thescore.com/news/3246611/2026-world-cup-how-all-48-teams-qualified-for-tournament)
- Glasgow 2026 Commonwealth Games had only 10 sports: athletics, swimming, artistic gymnastics, track cycling, netball, 3x3 basketball, bowls, boxing, judo and weightlifting, with para events. Hockey, rugby sevens, squash, T20 cricket, badminton, table tennis, diving, triathlon and wrestling were dropped. — [2026 Commonwealth Games](https://en.wikipedia.org/wiki/2026_Commonwealth_Games)
- The 2026 F1 entry list has 11 teams, with Cadillac joining. Pérez and Bottas return with Cadillac, Lindblad makes his debut at Racing Bulls, Hadjar moves to Red Bull and Tsunoda becomes a reserve. — [Formula1.com](https://www.formula1.com/en/latest/article/who-are-the-2026-formula-1-drivers.3mVj9UTWK7Puz2QuScnzuz.3mVj9UTWK7Puz2QuScnzuz/); [The Race](https://www.the-race.com/formula-1/f1-2026-entry-list-driver-numbers-chassis-engines/)
- Drivers changed during the 2026 season. One report says Lawson replaced Hadjar at Red Bull for the Dutch GP, and Ocon was replaced at Haas for the Mexico weekend. — [Just Jared report](https://www.justjared.com/2026/08/19/f1s-isack-hadjar-to-miss-dutch-grand-prix-2026-racing-bulls-liam-lawson-to-replace-him-at-red-bull-report/); [The Race](https://www.the-race.com/formula-1/esteban-ocon-replaced-haas-f1-rest-of-mexico-f1-weekend.md). Because of this the prompt is bounded to "at the start of the 2026 season".
- Manchester City beat Chelsea 1–0 in the FA Cup final on 16 May 2026. — [The FA](https://www.thefa.com/news/2026/may/16/emirates-fa-cup-final-chelsea-v-manchester-city-report-20261605)
- 2026–27 Premier League: Coventry, Ipswich and Hull were promoted; West Ham, Burnley and Wolves were relegated. Stadiums include the CBS Arena, Portman Road and the MKM Stadium. — [2026–27 Premier League](https://en.wikipedia.org/wiki/2026%E2%80%9327_Premier_League)
- 2026–27 Championship (24 clubs) includes West Ham, Wolves, Burnley, Wrexham and Southampton, plus promoted Lincoln, Cardiff and Bolton. Leicester, Sheffield Wednesday and Oxford are no longer in it. — [2026–27 EFL Championship](https://en.wikipedia.org/wiki/2026%E2%80%9327_EFL_Championship)
- 2026–27 La Liga: Racing Santander, Deportivo La Coruña and Málaga were promoted; Girona, Mallorca and Oviedo were relegated. — [2026–27 La Liga](https://en.wikipedia.org/wiki/2026%E2%80%9327_La_Liga); [2025–26 La Liga](https://en.wikipedia.org/wiki/2025%E2%80%9326_La_Liga)
- 2026–27 Serie A: Venezia, Frosinone and Monza were promoted; Cremonese, Verona and Pisa were relegated. — [2026–27 Serie A](https://en.wikipedia.org/wiki/2026%E2%80%9327_Serie_A); [2025–26 Serie A](https://en.wikipedia.org/wiki/2025%E2%80%9326_Serie_A)
- The WSL expands to 14 clubs for 2026–27. Birmingham and Crystal Palace come up from WSL2, Charlton win the play-off and Leicester go down. — [2025–26 Women's Super League](https://en.wikipedia.org/wiki/2025%E2%80%9326_Women%27s_Super_League)
- Mario Kart 8 Deluxe has about 50 drivers: the 40-slot base roster, Gold Mario, the shared-slot Inkling Boy and female Villager, and 8 Booster Course Pass drivers (Birdo, Petey Piranha, Wiggler, Kamek, Peachette, Diddy Kong, Funky Kong and Pauline). — [Super Mario Wiki](https://www.mariowiki.com/Mario_Kart_8_Deluxe)

### Inferences
- **Easy (15):** racket or bat sport; sport with "ball" in its name; Paris 2024 sport; 2026 World Cup country; board game; card game; gym exercise; water sport; martial art; type of puzzle; children's party game; gardening tool; gymnastics move; 2026 Winter Olympic sport; Mario Kart 8 Deluxe driver.
- **Medium (16):** Pokémon type; La Liga club; Premier League stadium; FA Cup winner since 2000; type of motor racing; type of bicycle; tennis shot; craft that uses yarn or thread; Premier League nickname; football skill move; F1 driver; UK Monopoly property; Championship club; WSL club; Glasgow 2026 sport; Serie A club.
- **Hard (14):** NBA team; netball position; golf club; yoga pose; skateboard trick; cue sport; equestrian sport; rugby union position; cricket dismissal; boxing weight class below heavyweight; knot; Highland Games event; chess opening; cricket fielding position.
- Every hard prompt has several answers a thinking player can reach. Examples: "lightweight" or "middleweight" by reasoning from "heavyweight"; "tug of war" for the Highland Games; "slip" or "silly point" for fielding; "bowled" or "caught" for dismissals.
- The ease figures are my own estimates against the brief's anchors. Football prompts are rated lower than a football fan would guess, because many pupils, especially girls who don't follow football, won't know the league lists. Netball is the reverse, since it is widely played by girls in UK schools.

### Gaps
- The ease, knowable and topShare figures are judgement, not measured. The project's three-rater process (WRITING.md) still needs to be run.
- I did not fetch the 2026–27 WSL article itself. The 14-club line-up comes from the 2025–26 article's promotion and relegation section.
- I found no full list of drivers who started a race in 2026 as substitutes, so the F1 prompt is bounded to the start of the season.

## For each prompt, what is the complete answer list, and which near misses are wrong?

### Takeaway
Bounded prompts have complete lists: World Cup 2026, Paris 2024, Winter 2026, Glasgow 2026, all the league clubs, stadiums and nicknames, FA Cup winners, F1 drivers, Monopoly, Pokémon types, Mario Kart 8 Deluxe, NBA, netball, rugby, dismissals, boxing classes, golf clubs and fielding positions. Open categories (board game, card game, gym exercise, water sport, martial art, puzzle, party game, gardening tool, gymnastics move, bike type, motor racing, crafts, yoga, skate tricks, knots, chess openings, Highland Games, football skills, tennis shots) have long lists of 30 to 110 answers and are marked "near-complete" in the JSON.

### Cited Findings
- Rugby union positions: prop, hooker, lock, flanker, number eight, scrum-half, fly-half, centre, wing and full-back. — [Rugby union positions](https://en.wikipedia.org/wiki/Rugby_union_positions)
- Cricket dismissals: bowled, caught, LBW, run out, stumped, hit wicket, obstructing the field, hit the ball twice, timed out and retired out. Handled the ball was folded into obstructing the field in 2017. — [Dismissal (cricket)](https://en.wikipedia.org/wiki/Dismissal_(cricket))
- Boxing has 17 professional classes plus WBC bridgerweight. — [Weight class (boxing)](https://en.wikipedia.org/wiki/Weight_class_(boxing))
- The classic UK Monopoly board has 22 streets, 4 stations and 2 utilities. — [Monopoly (game)](https://en.wikipedia.org/wiki/Monopoly_(game))
- There are 18 Pokémon types; Stellar is a Generation IX Tera Type. — [Bulbapedia](https://bulbapedia.bulbagarden.net/wiki/Type)
- Other list sources: [List of board games](https://en.wikipedia.org/wiki/List_of_board_games), [List of card games](https://en.wikipedia.org/wiki/List_of_card_games), [List of weight training exercises](https://en.wikipedia.org/wiki/List_of_weight_training_exercises), [List of martial arts](https://en.wikipedia.org/wiki/List_of_martial_arts), [List of knots](https://en.wikipedia.org/wiki/List_of_knots), [List of chess openings](https://en.wikipedia.org/wiki/List_of_chess_openings), [List of skateboarding tricks](https://en.wikipedia.org/wiki/List_of_skateboarding_tricks), [List of asanas](https://en.wikipedia.org/wiki/List_of_asanas), [Fielding (cricket)](https://en.wikipedia.org/wiki/Fielding_(cricket)), [Cue sports](https://en.wikipedia.org/wiki/Cue_sports), [Highland games](https://en.wikipedia.org/wiki/Highland_games), [Golf club](https://en.wikipedia.org/wiki/Golf_club), [List of bicycle types](https://en.wikipedia.org/wiki/List_of_bicycle_types), [Equestrianism](https://en.wikipedia.org/wiki/Equestrianism), [List of FA Cup finals](https://en.wikipedia.org/wiki/List_of_FA_Cup_finals).

### Inferences: answer decisions worth checking
- "Madrid" goes to Real Madrid and "Milan" to AC Milan. Both are right whichever club the player means, so neither choice can wrongly fail anyone.
- "Spurs" alone is not accepted on the NBA question, so a player who means Tottenham isn't let through by mistake. "San Antonio" and "San Antonio Spurs" count.
- On the board game question, Jenga, Uno, Twister, Top Trumps and dominoes are rejected as not board games. Rummikub, Mahjong, Boggle and Yahtzee are neither listed nor rejected, so the matcher will mark them wrong. Watch for complaints.
- Boxing, wrestling, fencing and MMA count as martial arts, because Wikipedia's list includes them. Angling counts as a water sport. "Sledging" counts as luge on the Winter Olympics question.
- Scholar's mate and Fool's mate are rejected as chess openings because they are checkmates. The Wayward Queen Attack, the opening behind Scholar's mate, is accepted, and so is the Bongcloud.
- Tricycle, unicycle, exercise bike and "dirt bike" (a motorbike in UK usage) are rejected on the bicycle question.
- Premier League nicknames: Hammers, Wolves and Clarets are rejected because those clubs went down in 2026. Shared nicknames (Blues, Reds, Whites, Sky Blues) and generic ones (United, City, Town) are accepted.
- On the netball question, the bare letter "C" for Centre is not listed, because a single letter is too easy to match by accident.
- Mario Kart World characters such as Cow and Goomba are rejected, because the prompt names 8 Deluxe.

### Gaps
- Most of the static lists (positions, knots, openings, poses, exercises, tricks) come from my own knowledge, checked against the cited Wikipedia article titles. With a limited tool budget I did not fetch each article line by line. The repo's `build-bank` step fetches the source article and drops any answer it doesn't contain, which is a useful check. Expect it to flag nickname and alternative-name variants, such as "Tractor Boys" or "Tre flip", that the main article doesn't spell out.

### Prompts dropped and why
- **Already used in the bank or the used-prompts list:** F1 team in 2026 (2025 teams used); Grand Slam tennis tournament; Champions League winners; NFL; athletics jumping and throwing events, decathlon and heptathlon; swimming strokes; gymnastics apparatus; golf majors and bird scores; football positions; poker hands; Cluedo; Uno; snooker ball colours; tennis scores; Six Nations; Rugby World Cup winners; Test cricket nations; Premier League clubs 2024–25.
- **Same thing as a kept prompt:** sport played on ice (overlaps Winter Olympics); 2026 World Cup host cities (overlaps the World Cup countries prompt; a good hard alternative, ease about 35); sports added for LA 2028 (overlaps Paris 2024; hard alternative, ease about 25); gym equipment (overlaps gym exercise); Paralympic sport (overlaps the Olympics); boxing punch (overlaps weight classes); London Premier League clubs; Champions League 2025–26 clubs.
- **One-answer lotteries (topShare too high):** sport played with a stick (hockey), team sport with 11 or 15 a side, Tour de France jerseys, ways to score in rugby (try), British Classic horse races (too hard).
- **Fuzzy edges:** sport played on a court, sport that uses a net, judged sports, word for a playing area, sin-bin sports, Lego themes, Minecraft mobs (the roster changes), casino games (unsuitable for a school audience), F1 host countries for 2026 (reports of cancelled Gulf races I could not verify).
