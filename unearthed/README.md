# Unearthed

A daily history game. You get seven years since 1600 and name anything that happened in each one. The rarer the answer, the deeper the digger goes and the better the treasure:

| Find | Points | Meaning |
|---|---|---|
| Bottle Cap | 10 | What everyone says |
| Pocket Watch | 30 | Well known |
| Gold Coin | 60 | Rare |
| Treasure Chest | 85 | Deep cut |
| Enchanted Sword | 100 | Very rare, with a story worth telling |

Today's years: 1610, 1666, 1776, 1815, 1883, 1912, 1969.

## Files

- `index.html` – the game (open it directly in a browser; no build step)
- `engine.js` – answer normalising, autocorrect and lookup
- `data/years.txt` – hand-rated answers, accepted phrasings, stories and common wrong-year answers
- `research/*.txt` – Wikipedia year pages the answers were checked against
- `tools/build_data.py` – merges `years.txt` with the Wikipedia births/deaths into `data.js`

After editing `data/years.txt`, run `python3 unearthed/tools/build_data.py`.
