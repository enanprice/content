# Film, TV, music & characters: 45 "type any one" prompts

## Which categories work at each difficulty level?

### Takeaway
I built 45 prompts, one per franchise or subject, all in screen.json. 16 are easy (ease 76–96), 14 are medium (48–72) and 15 are hard (15–44). Every prompt meets the rules: knowable is at least 3, knowable is at least 6 wherever ease is 70 or more, topShare is 0.5 or less, and prompts are under 60 characters. Ease, knowable and topShare are my judgement. None of them comes from measured data.

### Cited findings
- There are 1,025 Pokémon species in the National Pokédex (API count: 1025) — [PokeAPI](https://pokeapi.co/api/v2/pokemon-species?limit=2000)
- Inside Out 2 added Anxiety, Envy, Ennui and Embarrassment to the first film's five emotions, with Nostalgia in a cameo. That makes a closed list of 10 — [Wikipedia: Inside Out 2](https://en.wikipedia.org/wiki/Inside_Out_2)
- KPop Demon Hunters cast: Rumi, Mira, Zoey, Jinu, Celine, Romance/Mystery/Abby/Baby Saja, Healer Han, Bobby and Gwi-Ma — [Wikipedia](https://en.wikipedia.org/wiki/KPop_Demon_Hunters); [Netflix Tudum](https://www.netflix.com/tudum/articles/kpop-demon-hunters-cast)
- Toy Story 5 (June 2026) added Lilypad (the villain, a tablet), Atlas, Blaze, Dr Nutcase, Smarty Pants and Evil Bullseye — [TheWrap](https://www.thewrap.com/creative-content/movies/toy-story-5-characters-cast-voice-actors/); [SYFY](https://www.syfy.com/index.php/syfy-wire/toy-story-5-director-teases-tablet-antagonist-lilypad-voiced-by-greta-lee)
- Zootopia 2's villains are Pawbert Lynxley (the twist villain) and his father Milton. Sources disagree on which of them is the main antagonist, so both are accepted — [The Direct](https://thedirect.com/article/disney-zootopia-2-villain); [Zootopia wiki](https://zootopia.fandom.com/wiki/Zootopia_2)
- Shaun the Sheep: The Beast of Mossy Bottom is Aardman's 2026 film — [Wikipedia: Aardman](https://en.wikipedia.org/wiki/Aardman_Animations)
- The Mr. Men and Little Miss names come from the section headings of the two lists, about 90 and 80 characters — [Mr. Men list](https://en.wikipedia.org/wiki/List_of_Mr._Men); [Little Miss list](https://en.wikipedia.org/wiki/List_of_Little_Miss_characters)
- The CBeebies programmes (2002–2026, current and former, including acquired shows like Bluey and Pingu) were extracted from — [Wikipedia](https://en.wikipedia.org/wiki/List_of_programmes_broadcast_by_CBeebies)
- The Thomas & Friends engines (steam, diesel and electric, including the All Engines Go era) were extracted from — [Wikipedia](https://en.wikipedia.org/wiki/List_of_The_Railway_Series_and_Thomas_%26_Friends_characters)
- Stranger Things season 5 added Dr Kay, Derek Turnbow and others — [Wikipedia](https://en.wikipedia.org/wiki/List_of_Stranger_Things_characters)
- The Studio Ghibli filmography goes up to The Boy and the Heron (2023) — [Wikipedia](https://en.wikipedia.org/wiki/List_of_Studio_Ghibli_works)
- The MCU film list was checked. The next films after 2025 are Avengers: Doomsday (opening 18 Dec 2026) and Phase 7 (2028) — [Wikipedia](https://en.wikipedia.org/wiki/List_of_Marvel_Cinematic_Universe_films)
- The base list of British sitcom titles comes from — [Wikipedia: British sitcom](https://en.wikipedia.org/wiki/British_sitcom)

### Inferences
- **Easy end (ease 76–96).** Music genre, string instruments, Mario, Pokémon, percussion, Toy Story, dance style, Disney/Pixar villain, SpongeBob, Shrek, Peppa Pig, Despicable Me, Winnie-the-Pooh, Mr. Men/Little Miss, Inside Out emotions and Batman villains. All have 6 or more answers a typical teenager knows, and none relies on one answer.
- **Middle (48–72).** Harry Potter spell, MCU film villain, Friends, Stranger Things, Jedi, CBeebies show, Muppet, woodwind, Looney Tunes, classical composer, West End musical, British soap, Thomas & Friends engine (excluding Thomas) and Wicked.
- **Hard end (15–44).** British girl group, KPop Demon Hunters, British sitcom, Lord of the Rings non-hobbit, Doctor Who monster, Transformers, Aardman, voice type, ballet, BTS member, Ghibli film, guitar brand, Bond villain, record label and Italian tempo marking. Each one gives a strong player something to work from: SATB for voice types, Goldfinger and Dr. No being both films and villains, fairy-tale ballets, "Sony" or "Universal" for record labels, school-music Italian for tempo markings.
- **Bounding decisions.** MCU villains are limited to films before 2026. Two mild leniencies there: Doctor Doom is accepted, and so are Sony villains who crossed into No Way Home. Leia, Ben Solo and Grogu count as Jedi. Darth Vader and Kylo Ren are rejected. Gollum is accepted on the Lord of the Rings question. Piano is rejected for pluck-or-bow but accepted for percussion. Saxophone is woodwind. Harmonica and melodica are accepted as woodwind (lenient). Casualty and Holby City count as soaps. Fraggles are rejected from the Muppet question.

### Gaps
- Some lists were built from memory with no source fetched. They are marked near-complete: Mario, SpongeBob, Shrek, Peppa, Despicable Me, Batman, Harry Potter spells, Friends, Jedi, Muppets, Looney Tunes, composers, West End, girl groups, Lord of the Rings, Doctor Who, Transformers, ballet, guitar brands, Bond villains, record labels and the extra modern British sitcoms.
- The KPop Demon Hunters pet names (Derpy, Sussie) were not checked against a source.
- Peppa Pig and some long lists contain minor names I could not verify one by one. They are harmless if wrong, since they only widen what is accepted.
- The open-ended categories (genre, dance, composer, sitcom, record label, guitar brand, musical) can never be fully complete, so their completeness notes say to accept genuine answers on appeal.

## Which prompts were dropped, and why?

### Takeaway
I dropped candidates that broke the freshness or one-franchise rules, or whose answers lean too heavily on one name.

### Cited findings
- The used-prompt list includes the Simpsons family, the 2012 Avengers, Snow White's dwarfs, the Fellowship hobbits, the Scooby-Doo gang, the Addams Family, Fawlty Towers characters and Spider-Man actors — `_already-used-prompts.txt` (local file)

### Inferences
- **Dropped:**
  - Simpsons character: the subject is already used.
  - MCU superhero: overlaps the Avengers and Spider-Man questions.
  - Disney princess, Frozen and Disney Channel: same franchise as the Disney villains question.
  - Pixar film: I kept Toy Story and Inside Out as franchises instead.
  - Hogwarts teacher: only one Harry Potter question is allowed.
  - Brass instrument: trumpet dominates and few answers are knowable.
  - Keyboard instrument: piano is the only answer most players know.
  - Music streaming service: Spotify's topShare would be over 0.6.
  - K-pop group: list too open, and BTS would dominate.
  - Pirates of the Caribbean: Jack Sparrow would dominate.
  - Family Guy: unsuitable for 13-year-olds.
  - Christmas film and anime series: impossible to make complete, with a trap (Die Hard).
  - BBC Gladiators: the current roster was unverified.
  - Minecraft mob and Sonic: too video-game heavy for a film and TV bank.
  - PAW Patrol, Teletubbies and Bluey: too many preschool questions already.
  - Hunger Games: Sunrise on the Reaping (November 2026) cast unverified.
- **Remaining overlap risks:**
  - The Pokémon, Mario and Transformers questions draw on games and toys.
  - The Toy Story and Inside Out questions are both Pixar, though they are different franchises.
  - The Wicked question touches the used Wizard of Oz companions subject through Dorothy, Scarecrow, Tin Man and the Lion. If that matters, swap Wicked for another medium prompt.

### Gaps
- None of the ease figures has been playtested.
