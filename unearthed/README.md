# Unearthed

A daily museum game. You're the night curator. Each night brings seven decades from the archive; name someone born in each one. The more forgotten they are, the deeper you drill into the museum's basement, and every foot drilled is a point:

| Find | Depth = points |
|---|---|
| Bottle Cap | 10 ft |
| Pocket Watch | 30 ft |
| Gold Coin | 60 ft |
| Treasure Chest | 85 ft |
| Enchanted Sword | 100 ft |

The bank holds 41 decades, from the 1600s to the 2000s, and about 236,000 people. Each day draws a different seven (numbered from 1 December 2026), and "seven random drawers" plays any seven.

## Where the people come from

- **Wikidata** (`tools/harvest_births.py`): everyone born in each year from 1600 to 2009 who has an English Wikipedia article plus articles in several other languages. The bar rises over time (4 languages before 1700, up to 14 from 1950) so "well known" stays meaningful. Saved in `research/births/`.
- **Hand-picked** (`data/births.txt`): two Enchanted Swords per decade, people born then with a great story, plus nicknames like MLK, JFK and Princess Diana.

Rarity is ranked within each decade by how many Wikipedia languages cover the person: the top 20 are Bottle Caps, the next 100 Pocket Watches, the next 580 Gold Coins, and everyone else a Treasure Chest. A famous name typed in the wrong decade gets "Close, but Albert Einstein was born in 1879."

## Files

- `index.html`: the game; open it in a browser
- `engine.js`: name cleanup, typo correction and lookup
- `world.js`: the museum's galleries, one per century
- `gen/`: generated bank, one file of people per decade (loaded only when played), and the famous-names index
- `tools/harvest_births.py`, `tools/build_births.py`: fetch and build the data
