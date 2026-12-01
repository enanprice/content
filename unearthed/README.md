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
2. **Wikipedia**: every event, birth and death on the Wikipedia page for each year involved (`research/raw/`). Anything not already hand-rated becomes an answer. Its tier comes from the size of its Wikipedia article: long, heavily edited articles are the famous topics, so they score lower. Tiny articles (under 2.5 KB) are left out.

## Files

- `index.html`: the game; open it in a browser
- `engine.js`: answer cleanup, typo correction and lookup
- `world.js`: the background panorama
- `data-years.js`, `data-decades.js`: generated answer files
- `tools/build_data.py`: rebuilds the answer files (`--offline` skips the network)
- `tools/import_raw.py`: stores downloaded Wikipedia pages in `research/raw/`
