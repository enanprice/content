# Games, internet & tech: research notes

The output is 45 prompts in `games.json`. It parses with `node -e "JSON.parse(...)"`. The answer lists were built by a script (`build_games.js`, in the session scratchpad) from downloaded source data where possible. That data was the PokéAPI species CSV, the IANA TLD list, the Minecraft Wiki and raw Wikipedia wikitext. 62 sample guesses were run through the real matcher (`shared/match.js`): right answers, typos, near misses and rejects. All 62 behaved as expected.

Difficulty spread: 14 easy (ease 75–97), 16 medium (45–74) and 15 hard (14–42). Every prompt has knowable ≥ 3, and every prompt with ease ≥ 70 has knowable ≥ 6. topShare is ≤ 0.55 everywhere.

## Which categories work at each difficulty level

### Takeaway
The easy end is everyday tech that teenagers use: apps, devices, Minecraft, Pokémon and consoles. The hard end is in two groups:
- Franchise detail that strong gamers can reason towards: enchantments, Zelda games, Pokémon regions, Kongs and Valve games.
- School computing that pupils can work out: logic gates, malware types and storage units.

### Cited Findings
- Pokémon: there are 1,025 species up to Gen 9 ([PokéAPI CSV](https://github.com/PokeAPI/pokeapi/blob/master/data/v2/csv/pokemon_species_names.csv)). The Gen 10 starters Browt, Pombon and Gecqua were revealed on 27 Feb 2026, and Winds and Waves is due in 2027. Its region has no official name yet ([GamesRadar](https://www.gamesradar.com/games/pokemon/pokemon-winds-waves-starters), [Kotaku](https://kotaku.com/pokemon-winds-waves-pokedex-region-starters-leaks-rumors-2000719174)).
- Minecraft mobs include the 2025 additions: Happy Ghast, Copper Golem, Nautilus, Zombie Nautilus, Camel Husk and Parched ([Minecraft Wiki: Mob](https://minecraft.wiki/w/Mob)).
- Minecraft enchantments include Density, Breach, Wind Burst and Lunge (2025), and the experimental Cleaving ([Minecraft Wiki: Enchantment](https://minecraft.wiki/w/Enchantment)).
- Super Smash Bros. Ultimate has 89 fighters, counting Pokémon Trainer's Pokémon, Pyra/Mythra and the three Mii Fighters ([SmashWiki](https://www.ssbwiki.com/Super_Smash_Bros._Ultimate)).
- Nintendo Switch Sports added golf in November 2022 and basketball on 10 July 2025 ([Wikipedia](https://en.wikipedia.org/wiki/Nintendo_Switch_Sports)).
- macOS 27 "Golden Gate" was released on 14 September 2026 ([Wikipedia: macOS version history](https://en.wikipedia.org/wiki/MacOS_version_history)). **This is recent and should be confirmed.**
- Android 16 is Baklava, and Android 17 "Cinnamon Bun" was released on 16 June 2026. Android 18 is in beta (4 Dec 2026) and its codename isn't in the list ([Wikipedia: Android version history](https://en.wikipedia.org/wiki/Android_version_history)).
- GamePigeon: the App Store description lists 24 games. Wikipedia also lists Paintball, and Poker was removed after launch ([App Store](https://apps.apple.com/gb/app/gamepigeon/id1124197642), [Wikipedia](https://en.wikipedia.org/wiki/GamePigeon)).
- YouTube's Creator Awards are Silver, Gold, Diamond, Custom ("Ruby") and Red Diamond, plus one-off 200M–500M awards for MrBeast ([Wikipedia](https://en.wikipedia.org/wiki/YouTube_Creator_Awards)).
- The Sidemen are KSI, Miniminter, Zerkaa, TBJZL, Behzinga, Vikkstar123 and W2S ([Wikipedia](https://en.wikipedia.org/wiki/Sidemen)).
- Zelda games include Hyrule Warriors: Age of Imprisonment (2025). Wikipedia also mentions an Ocarina of Time 2026 release ([Wikipedia: The Legend of Zelda](https://en.wikipedia.org/wiki/The_Legend_of_Zelda)).
- PEGI ratings are 3, 7, 12, 16 and 18. Portugal also used 4 and 6 ([Wikipedia: PEGI](https://en.wikipedia.org/wiki/PEGI)).
- Plants vs. Zombies has 49 plants. The remaster, Replanted, came out on 23 Oct 2025 ([Wikipedia](https://en.wikipedia.org/wiki/Plants_vs._Zombies_(video_game))).
- The web-address question uses the IANA root zone, version 2026121201: 1,436 TLDs ([IANA](https://data.iana.org/TLD/tlds-alpha-by-domain.txt)).
- Fortnite added Freddy, Bonnie, Chica and Foxy as skins on 1 Oct 2026, and Wikipedia calls them "the four core animatronic characters since the first game" ([Wikipedia: FNAF](https://en.wikipedia.org/wiki/Five_Nights_at_Freddy%27s)).

### Inferences
- The ease, knowable and topShare figures are my estimates against the brief's anchors, not measurements.
- I rated school computing items (storage units, input devices, logic gates, malware) a little easier than their adult fame suggests, because they are on the GCSE Computer Science syllabus. The WRITING.md raters found the same effect for school science subjects.
- These prompts are guessable, so they score higher than knowledge alone would suggest: the Tetris letter, PEGI rating, YouTube play button, Switch Sports and Android dessert questions. A clear thinker can reason "Gold", "L" or "Tennis". That is by design, not a flaw.

### Gaps
- Fandom wikis and Super Mario Wiki were blocked by Cloudflare, and Bulbapedia was too. The Mario Kart items, Angry Birds characters, Kongs, PvZ plants and Valve games therefore come from Wikipedia plus my own knowledge. Each has a "near-complete" note where I was unsure.
- I didn't check whether an "iPhone Fold" or a "Mac Neo" launched in 2026. Both are accepted, in case they did.
- I didn't check whether PvZ: Replanted added new plants.

## Answer lists, near misses and decisions

### Takeaway
I accepted generously wherever the category's edge is fuzzy: social media, Google services, laptop and phone brands, and GPU makers. The answer is strict where the prompt is precise: FC position abbreviations, Switch Sports and FNAF 1.

### Cited Findings
- Decisions on the near-miss lists:
  - "Google" is rejected for web browsers, and the prompt says "(not a search engine)".
  - HTML and CSS are rejected for programming languages, and the prompt says so.
  - PDF is rejected for image formats. Reviewers may want to accept it.
  - Hi-Fi Rush (sold to Krafton in 2025) and Indiana Jones (licensed from Lucasfilm) are rejected for the Microsoft question.
  - Baseball and Boxing are rejected for Switch Sports, because they were only in Wii Sports.
  - LF and RF are rejected for EA Sports FC, because they were removed in FC 25. They could be accepted for older players.
- The matcher doesn't accept "iPhone 15 Pro" as "iPhone", because the extra number blocks it. So the Apple, Nintendo and Windows lists spell out the model names players type, such as "Switch 2" and "Windows 10". This is in `shared/match.js`.
- Players who type colours for Angry Birds ("yellow bird") are rejected. You could map them to Chuck, Bomb and Matilda if that feels fairer.
- Retro Studios (US-based, owned by Nintendo) is accepted on the Japanese companies question. Apple, Qualcomm, Arm and Imagination are accepted on graphics cards. Both are generous calls, flagged in the `completeness` field.

### Inferences
- Several questions overlap with existing bank items. "A Pokémon" and "A region in the Pokémon games" sit alongside the bank's Pokémon starter and Pokémon type questions. "A social media app" overlaps with "An app owned by Meta". The scheduler's same-subject rule should stop two of these landing on the same day.
- Some questions in this set share a company: three Microsoft questions (Office, Windows, game series) and two Apple ones (device, macOS). Each is about a different thing.

### Gaps
- No questions have been tested on real players yet. The topShare figures are guesses.

## Prompts dropped and why
- **A Fortnite weapon** and **a Roblox game**: the lists change every season, so they can't be bounded.
- **A battle royale game**: Fortnite would dominate (topShare about 0.7).
- **A Grand Theft Auto game** and **a Call of Duty game**: PEGI 18.
- **A search engine**: Google would take over 0.8 of answers.
- **A Brawl Stars brawler** and **a Clash Royale card**: no full list was reachable (fandom was blocked), and both change monthly.
- **A Fortnite named location** and **an Animal Crossing character**: the lists were too large to check without fandom access.
- **A PlayStation console**, **an Among Us colour**, **a heart emoji colour** and **a colour in the Google logo**: too easy to guess, or knowable is too low for the ease.
- **A Pokémon type**, **one of the three Pokémon Red/Blue starters**, **an app owned by Meta**, **a PlayStation button symbol**, **a ghost in Pac-Man** and **a co-founder of Apple/Microsoft**: already in `data/bank/hand.js` or `_already-used-prompts.txt`.
- **An evolution of Eevee**: it would be a third Pokémon question.
- **A sport in the original Wii Sports**: knowable is 5 at ease 70 or more, and it overlaps Switch Sports.
- **A video game published by EA** and **a Ubisoft series**: no complete list is feasible.
- **A Minecraft biome** and **a Minecraft ore**: anyone can guess an ore, and a third Minecraft question would be too many.
- **A number base used in computing**: Binary would take about 0.75 of answers.
- **A company in the 'Big Five' of tech**: the definition is disputed.
