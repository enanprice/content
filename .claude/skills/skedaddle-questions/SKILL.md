---
name: skedaddle-questions
description: Research, write, rate and schedule new SKEDADDLE questions, and extend the question bank past its last day. Use when the owner asks for more questions or days, says the questions are too hard, easy, niche or repetitive, reports a wrong answer being rejected, or the bank is close to running out.
---

# SKEDADDLE questions

Read `skedaddle/data/WRITING.md` first. It is the rulebook; this skill is the routine.

## Check how much is left
`ls skedaddle/data/questions | tail -1` shows the last scheduled day. Tell the owner if fewer than 7 days remain.

## Add days
1. **Find out what's short.** The bank runs out of non-film, non-music, non-geography questions first, so new hand-written lists should mostly be history, science, sport, food, nature, words and maths. Check `data/bank.json` and the past day files: no subject and no theme may repeat, ever.
2. **Research each list** from a Wikipedia article (and a second source where the list can change). Lists need hard edges ("A country that borders Germany"), bounded dates for anything that changes, every common alternative name, and near misses in `reject`. For a big batch, use the deep-research skill or parallel research agents, one batch of topics each.
3. **Write the rows** in `data/bank/hand.js`: tier, category, prompt (a bare prompt, no "Name a…"), answers, reject, source article, explanation.
4. **Rate every new question** in `data/bank/ease.json`: three independent raters (a 14-year-old in Birmingham, a 16-year-old in Kent, a 17-year-old in Cardiff, none of them quiz fans) each estimate the % who type one right answer in 15 seconds, using the anchors in WRITING.md. Raw scores go in `ease-raters.json`, the average in `ease.json`. Below 8% is never scheduled.
5. **Build and deal:** `npm run build-bank` (it drops any list with an answer missing from its source article; read what it dropped), then `npm run schedule-bank`. Days that already have a file are never rewritten.
6. **Audit the new days:** read every new day file in order. Rounds must climb; no giveaways between questions on a day; nothing a UK teenager would call niche in rounds 1 to 10.
7. **Add the figure question:** each new day needs one question about that day's figure (`shared/figures.js`), marked `figure`, swapped in for one of about the same difficulty. See "The figure of the day" in WRITING.md.
8. `npm test`, commit, and tell the owner how many days were added and the new last date. The questions only reach players after `npm run deploy-worker` (see the skedaddle-deploy skill), so ask before deploying.

## Fixing a reported answer
A right answer marked wrong: add it to that question's `answers` (or a fix in `scripts/bank/fixes.js` for generated lists) for every day file that has it, then redeploy the worker with the owner's go-ahead. Never rewrite a day that has already been played except to add accepted answers.
