# Unearthed

A daily history game. Each day draws seven questions from a bank. Name anything that fits. The less anyone remembers it, the deeper the explorer digs, and every foot dug is a point:

| Find | Depth = points |
|---|---|
| Bottle Cap | 10 ft |
| Pocket Watch | 30 ft |
| Gold Coin | 60 ft |
| Treasure Chest | 85 ft |
| Enchanted Sword | 100 ft |

## Modes

- **Decades**: "What happened in the 1920s?" A bank of 14 decades, about 42,000 answers.
- **Centuries**: a topic and a century, e.g. "Medicine in the 1800s" or "The World Cup since 2000". A bank of 32 questions, about 51,000 answers.

Each mode gives a different seven questions every day (numbered from 1 December 2026). "Random dig" plays any seven from the bank.

## Where the answers come from

1. **Hand-rated** (`data/decades.txt`, `data/centuries.txt`): the famous answers and the ways people phrase them, every Enchanted Sword and its story, and wrong-date traps ("Wrong dig site. The Mayflower sailed in 1620.").
2. **Wikipedia year pages** (Decades): every event, birth and death on the pages for each year in the decade (`research/raw/`).
3. **Wikidata** (Centuries): everything of the right kind in that century, e.g. every battle and siege for War, every physician and epidemic for Medicine, every World Cup player for the World Cup (`tools/topic_harvest.py`, saved in `research/topics/`).

Rarity for everything outside the hand-rated list comes from how many language editions of Wikipedia cover it: covered in 200 languages means common knowledge, covered in 3 means a deep cut.

## Files

- `index.html`: the game; open it in a browser
- `engine.js`: answer cleanup, typo correction and lookup
- `world.js`: the background panorama
- `gen/`: generated question bank and one answer file per question (loaded only when played)
- `tools/build_data.py`: rebuilds `gen/` (`--offline` uses only cached ratings)
- `tools/topic_harvest.py`: pulls Centuries answers from Wikidata
- `tools/import_raw.py`: stores downloaded Wikipedia pages in `research/raw/`
