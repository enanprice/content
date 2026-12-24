---
name: skedaddle-deploy
description: Put the current SKEDADDLE branch live on https://enanprice.github.io/skedaddle/ (and redeploy the Cloudflare game server when questions or shared code changed). Use when the owner says publish, deploy, put it live, ship it, or schedules a deploy for a time.
---

# Deploy SKEDADDLE

Source: `skedaddle/` in enanprice/content, branch `claude/modest-franklin-5tgvh2`.
Live site: enanprice/skedaddle, branch `main` (GitHub Pages), cloned at `/home/user/skedaddle` (clone it there if missing).
Game server: Cloudflare Worker at https://skedaddle.skedaddle-game.workers.dev/.

## Rules
- Only deploy when the owner has said to, in this conversation or in the scheduled task that fired. A demo approval is not a deploy approval.
- Never play a run on the live site: it writes to the real leaderboard. Checks stop at the start screen.
- Never put the answers password, the Cloudflare token or any key in a file, a commit or a command. The token is proxy-injected; if it's missing, ask with request_credential.
- If the auto-mode safety check blocks the copy or push, don't work around it. Tell the owner the exact command to approve.

## Steps
1. In `skedaddle/`: pull the branch head, `npm test` (every test must pass, or stop and report), then `npm run build-site`.
2. Server: `git diff --stat <last deployed commit> -- worker/src shared data/questions data/practice.json`. If anything changed, `npm run deploy-worker` and check `GET /api/health` returns 200. Otherwise leave the worker alone.
3. Live repo: fetch and fast-forward `main`; `rm -rf client shared index.html answers.html favicon.svg assets3d fonts`; `cp -r <source>/skedaddle/dist/site/. .`. Keep `google5d830a679a34290b.html`, `README.md` and `91379f75dc2b2aa93a7b0f5f5a6c2ebe.txt` (IndexNow key). Commit with the session's attribution lines and push with `git -c push.negotiate=true push -q origin main`.
4. Wait until the live `index.html` serves the same `main.js?v=` hash as `dist/site/index.html` (Pages takes 30 to 90 seconds).
5. Phone-sized Playwright check, without pressing Start: the `skedaddle-api` meta tag is present, the Demo badge is hidden, no `demo-data.js` loads, Start is enabled, `#logo` text is SKEDADDLE, there are no console errors. `api/health`, `api/session` and `api/leaderboard` return 200.
6. Ping IndexNow: `https://api.indexnow.org/indexnow?url=https://enanprice.github.io/skedaddle/&key=91379f75dc2b2aa93a7b0f5f5a6c2ebe&keyLocation=https://enanprice.github.io/skedaddle/91379f75dc2b2aa93a7b0f5f5a6c2ebe.txt`.
7. Report in plain words: the live commit, each check passed or failed, anything skipped.

## Scheduling a deploy
Use `create_trigger` with `run_once_at` in `Europe/London` local time and `initiation: human_request`, bound to this session. Write these steps into its prompt.
