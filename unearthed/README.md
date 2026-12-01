# Unearthed

A daily history game. Seven digs, each a year (Years mode) or a whole decade (Decades mode). Name anything that happened. The less anyone remembers it, the deeper the explorer digs and the better the loot:

| Find | Points |
|---|---|
| Bottle Cap | 10 |
| Pocket Watch | 30 |
| Gold Coin | 60 |
| Treasure Chest | 85 |
| Enchanted Sword | 100 |

- Years: 1610, 1666, 1776, 1815, 1883, 1912, 1969
- Decades: 1620s, 1690s, 1780s, 1860s, 1920s, 1940s, 1980s

## Where the answers come from

1. **Hand-rated** (`data/years.txt`, `data/decades.txt`): the well-known answers with their accepted phrasings, every Enchanted Sword and its story, and common wrong-year answers ("The Mayflower sailed in 1620").
2. **Wikipedia**: every event, birth and death on the Wikipedia page for each year involved (`research/raw/`). Anything not already hand-rated becomes an answer. Its tier comes from how many language editions of Wikipedia cover it (via Wikidata): something covered in 200 languages is common knowledge, something covered in 3 is a deep cut. Events are only rated by an article about the event itself; lines that just mention a famous person or topic are left out. In Decades mode, births and deaths come from the hand-rated list only (rating the ~20,000 on Wikipedia is opt-in with `--decade-people`, and slow).

## Files

- `index.html`: the game; open it in a browser
- `engine.js`: answer cleanup, typo correction and lookup
- `world.js`: the background panorama
- `data-years.js`, `data-decades.js`: generated answer files
- `tools/build_data.py`: rebuilds the answer files (`--offline` uses only cached ratings)
- `tools/import_raw.py`: stores downloaded Wikipedia pages in `research/raw/`
