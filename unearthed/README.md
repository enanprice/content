# Unearthed

A daily museum game. You're the night curator. Each night brings seven decades from the archive; name someone born in each one. The more forgotten they are, the deeper you drill into the museum's basement, and every foot drilled is a point:

| Find | Depth = points |
|---|---|
| Bottle Cap | 10 ft |
| Pocket Watch | 30 ft |
| Gold Coin | 60 ft |
| Treasure Chest | 85 ft |
| Enchanted Sword | 100 ft |

Each question has a 25-second clock. If it runs out, the drawer stays shut and scores nothing.

The bank holds 779 questions: the 41 decades from the 1600s to the 2000s ("Name someone born in the 1920s"), plus every decade-and-niche pair with at least 40 people in it ("Name a painter born in the 1880s", "a footballer born in the 1990s", "a woman born in the 1700s"). There are 33 niches, from painters, composers and scientists to footballers, chess players and astronauts. Each night draws seven questions with no decade or niche repeated (numbered from 1 December 2026), and "seven random drawers" plays any seven.

## Where the people come from

- **Wikidata** (`tools/harvest_births.py`): everyone born in each year from 1600 to 2009 who has an English Wikipedia article plus articles in several other languages. The bar rises over time (4 languages before 1700, up to 14 from 1950) so "well known" stays meaningful. Saved in `research/births/`.
- **Hand-picked** (`data/births.txt`): two Enchanted Swords per decade, people born then with a great story, plus nicknames like MLK, JFK and Princess Diana.

- **Occupations and gender** (`tools/harvest_occupations.py`): looked up for everyone on Wikidata and saved in `research/occupations/`; they decide who counts for each niche.

Rarity is ranked within each decade (and within each niche) by how many Wikipedia languages cover the person: the top 20 are Bottle Caps, the next 100 Pocket Watches, the next 580 Gold Coins, and everyone else a Treasure Chest. A famous name typed in the wrong decade gets "Close, but Albert Einstein was born in 1879." Someone from the right decade but the wrong niche gets "Right decade, but I don't have them down as a painter."

## Files

- `index.html`: the game; open it in a browser
- `engine.js`: name cleanup, typo correction and lookup
- `world.js`: the museum's galleries, one per century
- `gen/`: generated bank, one file of people per decade and one of niches per decade (loaded only when played), and the famous-names index
- `tools/harvest_births.py`, `tools/harvest_occupations.py`, `tools/build_births.py`: fetch and build the data
