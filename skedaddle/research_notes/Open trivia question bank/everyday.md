# Everyday life & society: open trivia prompts

46 prompts are in `everyday.json`, next to this file. The file parses with `JSON.parse` and every prompt is under 60 characters. Rules checked by script: knowable ≥ 3 everywhere; knowable ≥ 6 whenever ease ≥ 70; topShare ≤ 0.6; nothing appears in a prompt's answers and its reject list at once; no prompt repeats `_already-used-prompts.txt`. Some lists still carry entries I couldn't verify (see Gaps).

The generator script is at `/tmp/claude-0/-home-user-content/815c5b26-e016-517b-93d9-b0a407bceea8/scratchpad/everyday.js`. It lives in the session scratchpad, which may be cleared, so edit the JSON directly if it's gone.

## Which categories work at each end of the difficulty curve?

### Takeaway
At the easy end, everyday things UK teenagers live with work best: school, home, phones, shops and hair. At the hard end, famous subjects whose answers have to be reasoned out work best: banknotes, old coins, peerage ranks, London termini, government departments and own-brand ranges. The spread is 17 easy (ease 75–98), 14 medium (46–74) and 15 hard (18–45).

### Cited findings
- GCSE subjects: Ofqual/DfE subject content plus WJEC and CCEA. The British Sign Language GCSE content was published on 21 Dec 2023, but first teaching slipped past its September 2025 target. It is accepted, with a flag. — [DfE press release](https://www.gov.uk/government/news/british-sign-language-gcse-moves-one-step-closer-to-the-classroom); [Tes](https://tes.com/magazine/news/secondary/british-sign-language-gcse-delayed)
- Bank holidays: 8 in England and Wales; Scotland adds 2 January and St Andrew's Day; Northern Ireland adds St Patrick's Day and 12 July. — [gov.uk/bank-holidays](https://www.gov.uk/bank-holidays)
- BBC channels: in October 2026 the BBC confirmed that BBC Three, BBC Scotland and Radio 4 Extra linear services close in spring 2027. CBBC and BBC Four linear closures were announced in 2022 and reprieved in December 2024. So the prompt says "past or present". — [Advanced Television, 20 Oct 2026](https://www.advanced-television.com/2026/10/20/linear-channels-axed-in-latest-round-of-bbc-cuts/); [Wikipedia: CBBC](https://en.wikipedia.org/wiki/CBBC)
- Government departments: gov.uk lists 24 ministerial and 20 non-ministerial departments. The page fetched on 14 Dec 2026 names a "Department for Business, Innovation, Science and Trade" and a "Department for Digital, Culture, Media & Sport" (it no longer lists DBT or DSIT separately). Older names are accepted as aliases. — [gov.uk organisations](https://www.gov.uk/government/organisations); [October 2026 List of Ministerial Responsibilities](https://assets.publishing.service.gov.uk/media/6ad0eb6267af5c09d0479688/October_2026_-_List_of_Ministerial_Responsibilities.pdf)
- Wilko: CDS (owner of The Range) bought the brand, and standalone Wilko stores reopened, so Wilko counts as a discount chain. — [Retail Week](https://www.retail-week.com/stores/wilko-returns-to-the-high-street-as-the-range-owner-plans-aggressive-store-rollout/7044859.article)
- Russell Group: 24 members. — [russellgroup.ac.uk](https://russellgroup.ac.uk/about/our-universities/)
- Bank of England reverse-side figures since Series D (1970): Shakespeare, Wellington, Nightingale, Newton, Wren; then Stephenson, Faraday, Dickens, Houblon; then Fry, Darwin, Elgar; then Adam Smith, Boulton & Watt; then Churchill, Austen, Turner, Turing. — [BoE withdrawn banknotes](https://www.bankofengland.co.uk/banknotes/withdrawn-banknotes)
- Each JSON entry cites its own list sources. These are mostly Wikipedia list articles and official pages: army.mod.uk ranks, legislation.gov.uk (Weights and Measures Act 1985 Sch. 1), the gov.uk honours page, the Royal Mint pre-decimal page, Kantar grocery share, the Charity Retail Association and Network Rail's London stations.

### Inferences (difficulty)
- Easy prompts have topShare 0.15–0.45 and knowable 6–15: GCSE subject, kitchen appliance, hospital job, supermarket, bike part, hairstyle, type of home, star sign, RE religions, hat, fabric, coffee drink, mobile network, BBC channel, bank holiday, shade of blue, bank or building society.
- Medium prompts: Army rank, Japanese car brand, fabric pattern, font, imperial unit, discount shop, UK airline, money slang, currency (not £/$/€), Russell Group, national newspaper, "-ician" job, charity shop, "&" shop chain.
- Hard prompts: London terminus, Twelve Days gift, peerage rank, church part, tax, Jewish festival, "-ologist" specialist, anniversary material, note length, pre-decimal coin (penny excluded), honours award, government department, BoE note figure, degree letters, premium own-brand range.
- Free wrong guesses make some prompts easier than recall alone suggests. A player can just try "gold" for anniversaries, "BA" for degrees or "Oxford" for the Russell Group, so I raised those ease figures a little. I excluded the penny from the coin prompt so it can't be a free guess.

### Gaps
- Ease, knowable and topShare are my estimates, not measured. They need the three-rater pass.
- Bulgarian lev: I'm confident Bulgaria adopted the euro on 1 Jan 2026, but I didn't re-verify it this session. Check before scheduling the currency prompt, where the lev is rejected.
- Government department names changed during 2026, so re-check gov.uk before scheduling.
- Ofwat's abolition was announced in 2025, but Ofwat is still on gov.uk, so it's accepted.

## Are the answer lists complete, and which near misses are rejected?

### Takeaway
14 prompts are marked "complete": closed sets such as star signs, the six RE religions, bank holidays, Army ranks, Japanese car brands, imperial units, currencies, Russell Group, London termini, Twelve Days gifts, peerage ranks, Jewish holy days, note lengths and BoE note figures. Government departments are complete as of the 14 Dec gov.uk fetch, but the names may move. The other 32 are "near-complete" open everyday categories, each with a large alias list and a note on what might be missing.

### Decisions
- Anything that changes is bounded: supermarkets "trading in 2026"; BBC channels, newspapers and airlines "past or present"; tax "today"; departments "as of 2026"; currency "in use today".
- Generous on purpose: leather and fur count as clothing materials (the prompt says "or material"); branches of Christianity count as Christianity; Ryanair and Wizz Air count as UK airlines because of their UK subsidiaries; the TV licence fee counts as a tax (the ONS classifies it as one); Primark, TK Maxx and Matalan count as discount shops; female peerage titles are accepted.
- Strict on purpose: Ophiuchus (not one of the twelve horoscope signs); GP (not a hospital job, so it's neither accepted nor rejected); Count (continental); Evening Standard and City AM (not national); executive agencies such as the DVLA; Easter Sunday, Christmas Eve and St George's Day (not bank holidays); same-city non-Russell universities (Oxford Brookes and others); value own-brand ranges; Scottish-bank note figures; motorbike makers on the car-brand question.
- Matcher risks to test: Schilling (rejected) vs Shilling (accepted) on the currency prompt; two-letter degree codes (BA, MA, MD, DD); "&" names, since the matcher turns "&" into "and" and alias variants were added.

### Dropped prompts and why
- Car parts, toolbox tools, pencil-case items, a room in a house: too open to list completely, or too close to kept prompts.
- Emergency services, Christmas cracker contents, pedals in a manual car: fewer than 6 answers but easy, which breaks the knowable ≥ 6 rule.
- UK motorways and coins/notes in UK money: trivially gameable with free guesses (M1, 1p).
- "Of-" regulators: Ofsted dominates (topShare far above 0.6).
- UK train operators: still changing because of 2025–26 nationalisation.
- Police ranks and Royal Navy ranks: the same shape as the Army question.
- Second shade or car-country question, Hindu deity, Holy Week: avoided repeating a subject and limited religion to two prompts plus church architecture.
- EU non-euro currencies: overlapped with the currency prompt.
- Months, days, the NATO alphabet, rainbow colours, London airports and Tube lines: already used or already in the bank.

### Gaps
- The open lists (fonts, hairstyles, money slang, charity shops, "&" chains, hats, patterns) can't be guaranteed complete. Players' "wrong" answers on these should be reviewed after the first plays.
- I compiled many aliases from knowledge rather than fetching every source page. Some marginal entries were pruned for that reason.
