# History, myths & people: 45 open prompts

Output: `history.json` in this folder (45 prompts, parses, category "people & history"). Ease bands: 14 at 75–92, 16 at 45–72, 15 at 12–42. Every prompt is under 60 characters. Knowable is at least 3 everywhere and at least 6 wherever ease is 70 or more.

On a tight budget, I verified three lists against live Wikipedia pages on 14 December 2026: Grimms' Fairy Tales (full tale list), List of solar deities, and List of people known as "the Great". The other lists come from standard reference knowledge and the sources cited in each JSON entry. They were not fetched one by one, so any list that is open-ended or unverified is marked "near-complete".

## Which categories work at each end of the difficulty curve?

### Takeaway
At the easy end, use school-and-culture categories with many answers: empires, the "___ Age", castle parts, nursery rhymes, Roman and Norse gods, Greek monsters, Robin Hood and Arthur characters. The hard end works best with bounded lists where several answers can be worked out: Titans, the labours of Hercules, Norse worlds, Edward I's Welsh castles, Parliament Square statues, Victoria's children and Civil War battles.

### Cited Findings
- The Grimms' collection runs to 210 tales in the final edition. The Wikipedia page also links earlier-edition tales (Puss in Boots, Bluebeard, The Pea Test) and the Pied Piper from the Grimms' German Legends, so all of these are accepted — [Grimms' Fairy Tales](https://en.wikipedia.org/wiki/Grimms'_Fairy_Tales)
- The solar-deity list includes Ra, Aten, Khepri, Helios, Apollo, Sol, Sól, Surya, Amaterasu, Inti, Tonatiuh, Huitzilopochtli, Shamash/Utu, Lugh, Belenos, Saulė, Dažbog and many more. The sun-god answers are taken from it — [List of solar deities](https://en.wikipedia.org/wiki/List_of_solar_deities)
- The "the Great" list goes well beyond Alexander, Alfred, Peter and Catherine. It includes Louis XIV, Henry IV of France, Thutmose III, Xerxes, Nebuchadnezzar, Gustavus Adolphus and Yu the Great — [List of people known as the Great](https://en.wikipedia.org/wiki/List_of_people_known_as_the_Great)
- The Bank of England figures since 1970 run from Series D (Shakespeare, Wellington, Nightingale, Newton, Wren) through Series E and F (Stephenson, Dickens, Faraday, Houblon, Fry, Darwin, Elgar, Adam Smith, Boulton & Watt) to the polymer notes (Churchill, Austen, Turner, Turing). The monarch appears on all of them, and Charles III notes began in 2024 — [Bank of England withdrawn banknotes](https://www.bankofengland.co.uk/banknotes/withdrawn-banknotes)
- SI units named after people: the 17 named derived units, including the degree Celsius, plus the ampere and the kelvin — [BIPM SI derived units](https://www.bipm.org/en/measurement-units/si-derived-units)
- Parliament Square has 12 statues, and Millicent Fawcett (2018) was the latest. Pankhurst stands in Victoria Tower Gardens and Cromwell outside Westminster Hall, so both are rejected — [Parliament Square](https://en.wikipedia.org/wiki/Parliament_Square)

### Inferences
- Pop culture lifts several myth categories for teenagers, so their ease is set higher than an adult rating would give: Marvel for Norse gods, Percy Jackson for Greek creatures, heroes and Titans, Disney for Hercules and Robin Hood, the Ninja Turtles for Renaissance artists, Frozen for the Snow Queen, and Vikings/Assassin's Creed for Viking leaders.
- The hard questions keep their honesty by having several routes in. Examples: Victoria's children can be guessed from common royal names; Edward I's castles are well known in Wales; Scottish monarchs reach GCSE pupils through Macbeth and Duncan.
- Rough topShare risks are 0.6 for "Asgard", "Hundred Years' War" and the WWI "Somme". All three are kept because each has several other well-known answers.

### Gaps
- These lists were not fetched live: WWI battles, Napoleonic battles, Hindu deities, pharaohs, pirates, Viking leaders, dragons, warrior types, nursery rhymes, Aesop animals, Andersen tales and wars named after their length. All are marked near-complete.
- The ease figures are single-rater estimates. They are not the three-rater average the bank uses.

## Complete answer lists and near misses: decisions

### Takeaway
I accepted every defensible answer and rejected cross-mythology swaps and confusions between fiction and history.

### Cited Findings
- Greek names are rejected on the Roman question, except Apollo, which both used. Faun (Roman) and Kraken (Norse, via Clash of the Titans) are rejected on the Greek-creature question — [List of Roman deities](https://en.wikipedia.org/wiki/List_of_Roman_deities), [Theoi bestiary](https://www.theoi.com/greek-mythology/bestiary.html)
- Nefertiti is accepted as a pharaoh because many Egyptologists identify her with the pharaoh Neferneferuaten. Nefertari and Imhotep are rejected — [List of pharaohs](https://en.wikipedia.org/wiki/List_of_pharaohs)
- The Napoleonic question also accepts battles of the French Revolutionary Wars (the Nile, Marengo, the Pyramids). The English Civil War question accepts the Scottish and Irish battles of the Wars of the Three Kingdoms.
- Pop-culture fiction is rejected: Jack Sparrow and Barbossa (Barbarossa, a real corsair, is accepted), Eivor and Uhtred, the Elder Wand and the One Ring, Icarus as a "hero", William Wallace and Bonnie Prince Charlie as Scottish monarchs.
- Some looser answers are accepted on purpose: "rabbit" on Aesop (retellings often make the hare a rabbit), "shield" and "surcoat" on armour, "soldier" and "pirate" on warrior types, and Pokémon Dragon types on dragons.

### Inferences
- The two open easy questions ("A type of warrior from history" and "A named dragon from fiction or legend") have the highest risk of rejecting a true answer. If players report one, add to the list rather than drop the question.

### Gaps
- Matching depends on the game's typo forgiveness. Several entries add bare keywords as alternatives ("Stone" for Stone Age, "lion" and "stables" for the labours) because players may type fragments.

## Freshness, overlaps and what was dropped

### Takeaway
I avoided everything in `_already-used-prompts.txt` and also everything already in `data/bank.json`. The bank already holds the Olympians, Muses, Three Graces, Julio-Claudian emperors, the Five Good Emperors, Tudor, Stuart and Plantagenet monarchs, the Heptarchy, the periods of the dinosaur age, Chinese dynasties, 1066 battles, Columbus's ships, Axis and Central Powers, Confederate states, the Seven Wonders and US presidents.

### Cited Findings
- I checked `data/bank.json` (1,213 questions) for history and myth prompts before choosing topics (local file).

### Inferences
These were dropped, with the reason for each:
- **A Roman emperor; A monarch of England since 1066; A US president since 1945; A country that fought in WWI; A geological/dinosaur period; A Wonder of the Ancient World.** They repeat subjects already in the bank or used.
- **A famous ship.** I found no bounded list that teenagers could answer beyond "Titanic" (a one-answer lottery). The nearest replacement is "A type of sailing ship from history".
- **A famous explorer.** It is unbounded, and bounded versions collapse to Columbus or Scott (topShare too high).
- **A knight of the Round Table.** It is folded into the broader Arthurian-character question, because Lancelot would dominate.
- **A famous painter; a famous scientist.** Too open. They are bounded instead as Impressionist/Post-Impressionist, Renaissance, and SI-unit scientists.
- **A suffragette; a Manhattan Project scientist; a Mongol khan; a Surrealist; a Wars of the Roses battle; a Hundred Years' War battle.** One answer dominates each (Pankhurst, Oppenheimer, Genghis, Dalí, Bosworth, Agincourt).
- **An Aztec god; a Mughal emperor; a Celtic tribe; a Roman road.** Too obscure for UK teenagers.
- **A famous wall; an ancient Greek city.** Each has only about three answers a teenager could produce, which is too few at an easy rating.
- **A person in the Old Testament.** The list would be enormous and hard to make complete, and it is close to the apostles question already in the bank.
- **Wars Britain fought since 1945.** Politically live (Iraq, Afghanistan, Northern Ireland).
- **Things the Romans brought to Britain; parts of a pyramid or tomb.** Too fuzzy to make complete.

Two pairs overlap a little in subject but are different questions: castle parts (easy) and Edward I's castles (hard); Greek creatures and the labours of Hercules. The scheduler's rule against two questions on the same subject in one day should keep each pair apart.

### Gaps
- The "Twelve-Day War" (Iran–Israel, 2025) and the "Five-Day War" (Russia–Georgia, 2008) are accepted on the war-length question so that true answers aren't rejected, but the explanation leaves them out to avoid present-day politics.
