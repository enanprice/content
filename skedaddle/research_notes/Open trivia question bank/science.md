# Science, the body & space: open "type any one" prompts

Output: `science.json`, 46 prompts, sorted by ease from high to low. It parses with `node -e "JSON.parse(...)"`. A build script checked each prompt against these rules: under 60 characters; knowable ≥ 3; knowable ≥ 6 whenever ease ≥ 70; topShare ≤ 0.6; no reject term repeated in the answers; no duplicate prompts.

Spread: 16 easy (ease 78–95), 16 medium (47–73), 14 hard (14–42).

## Which categories work at the easy end and which at the hard end?

### Takeaway
The easy end works best with body and everyday-measurement categories that have dozens of right answers (bones, organs, units of length, metals, lab kit, storms). The hard end works best with GCSE-adjacent categories that a strong pupil can reason through (element symbols, elements named after places, vector quantities, star life cycle, layers of the atmosphere, strong acids).

### Cited Findings
- **Easy (78–95):** an organ (95), a bone (94), a metal on the periodic table (93), a unit of length (93), school lab equipment (91), a kind of object in space that isn't a planet (90), a unit of mass or weight (89), a three-letter body part (88), a renewable energy source (88), a joint (86), a kind of storm (86), a force in physics (85), a part of a flower (84), a part of the eye (82), a muscle (80), a circuit component (78).
- **Medium (47–73):** a part of a cell (73), the respiratory system (71), a kind of tooth (70), a disease caused by a virus (66), a blood vessel (66), a layer inside the Earth (66), a kind of precipitation (63), an EM wave (58), a weather instrument (58), a kind of rock (55), a unit named after a scientist (52), an element with a one-letter symbol (52), a method of separating a mixture (52), a hormone (52), a metric prefix (50), an alloy (47).
- **Hard (14–42):** a constellation (42), a kind of cloud (40), a gemstone other than the big four (36), a simple machine (36), a part of the brain (35), a kind of plastic (33), a stage in a star's life cycle (33), a layer of the atmosphere (30), a strong acid (30), a pH indicator (28), an element whose symbol and name start with different letters (26), a vector quantity (24), an element named after a place on Earth (16), a subatomic particle other than the proton, neutron or electron (14).
- There are 10 cloud genera in 3 height bands, and the Met Office uses these names. — [Met Office](https://weather.metoffice.gov.uk/learn-about/weather/types-of-weather/clouds)
- There are 88 IAU constellations, the 12 zodiac constellations among them. — [Wikipedia: IAU designated constellations](https://en.wikipedia.org/wiki/IAU_designated_constellations)
- There are 24 SI prefixes; ronna, quetta, ronto and quecto were added in 2022. — [BIPM](https://www.bipm.org/en/measurement-units/si-prefixes)
- 19 SI units and about 29 non-SI units are named after scientists. — [Wikipedia: units named after scientists](https://en.wikipedia.org/wiki/List_of_scientists_whose_names_are_used_as_units)
- About 30 elements are named after places on Earth. Indium is named after indigo, not India. Planets and other celestial bodies give helium, selenium, tellurium, uranium, neptunium, plutonium, cerium and palladium. — [Wikipedia: element name etymologies](https://en.wikipedia.org/wiki/List_of_chemical_element_name_etymologies)
- The five main layers of the atmosphere are troposphere, stratosphere, mesosphere, thermosphere and exosphere. The ionosphere and the ozone layer are named regions within them. — [UCAR](https://scied.ucar.edu/learning-zone/atmosphere/layers-earths-atmosphere)
- The named stages of stellar evolution are nebula, protostar, main sequence, red giant, supergiant, planetary nebula, white dwarf, black dwarf, supernova, neutron star and black hole. — [Wikipedia: Stellar evolution](https://en.wikipedia.org/wiki/Stellar_evolution)
- In modern use the four precious stones are diamond, ruby, sapphire and emerald, and every other gemstone is "semi-precious". The trade no longer uses the distinction. — [Wikipedia: Gemstone](https://en.wikipedia.org/wiki/Gemstone)

### Inferences
- The easy prompts each have more than 6 answers a pupil can reach, and no single answer dominates. The highest topShare is the flower prompt at 0.6, where "petal" is the obvious answer.
- I put the hard prompts at the low end because each has several reachable answers. For example, pupils know Na, K and Fe from GCSE, and they can reach americium, europium, francium, germanium and polonium by reading place names in element names. A strong player can reason a way in, so none of them is a lottery.
- The ease and knowable numbers are my own estimates against the anchors in the brief. I have no player data, so the first live days should be used to recalibrate them.

### Gaps
- BBC Bitesize URLs are given as sources, but the fetcher was blocked from bbc.co.uk, so I could not check those specific guide URLs. They may have moved. The facts come from Wikipedia, the Met Office, BIPM and UCAR.
- I found no data on which answers UK teenagers actually give, so every topShare is a judgement.

## Complete answer lists and near misses (decisions)

### Takeaway
Every prompt has a full list or a deliberately broad one, with everyday and scientific names grouped together. Where a common belief is defensible, I accepted it.

### Cited Findings
- **Bones:** the list covers every bone in the standard list, from the skull down to the sesamoids, with lay names such as collarbone, kneecap, tailbone and heel bone. — [Wikipedia: List of bones](https://en.wikipedia.org/wiki/List_of_bones_of_the_human_skeleton)
- **Alloys:** the 73 named alloys in Wikipedia's list are all accepted; the pure metals are rejected. — [Wikipedia: List of alloys](https://en.wikipedia.org/wiki/List_of_alloys)
- **pH indicators:** all the indicators in Wikipedia's table count, plus the natural ones it names: red cabbage, turmeric, hydrangea and the berries. — [Wikipedia: pH indicator](https://en.wikipedia.org/wiki/PH_indicator)

### Inferences (fairness decisions)
- **Heart as a muscle:** accepted. It is a muscular organ, and KS2/KS3 teach "the heart is a muscle". Tongue and diaphragm are accepted too.
- **Organs:** skin, muscle, bone, blood vessels and nerves are accepted, since the standard organ lists include them. Blood, hair and skeleton are rejected.
- **Weight:** the prompt says "mass or weight", so newtons count because GCSE treats weight as a force.
- **Metals:** germanium and antimony are accepted as metalloids that are often called metals. Boron, silicon, arsenic and tellurium are rejected. Steel and brass are rejected as alloys, not elements.
- **Constellations:** the Plough/Big Dipper, the Little Dipper and Orion's Belt are accepted for their parent constellations. Strictly they are asterisms, but typing them shows the same knowledge. Star-sign spellings (Scorpio, Capricorn) are accepted. The Pleiades and the Summer Triangle are rejected.
- **Clouds:** fog is accepted, because the WMO classes it as cloud at the surface. Mist and smog are rejected. Everyday names (rain cloud, thundercloud) are accepted, along with contrails and special clouds.
- **Flower parts:** "stalk" is accepted for the pedicel. "Stem", "leaf" and "seed" are rejected because they are parts of the plant, not the flower. Nectar and pollen are accepted.
- **Viral diseases:** "-itis" illnesses that are commonly viral are accepted: meningitis, tonsillitis, bronchitis, conjunctivitis, gastroenteritis and pneumonia. Malaria, TB, cholera and fungal infections are rejected. Diseases that might upset players are not featured in the explanation.
- **Units named after scientists:** the Richter, Beaufort, Mohs and Scoville scales are accepted, for consistency with Mach and decibel. Einsteinium is rejected because it is an element, not a unit.
- **Elements named after places:** "on Earth" was added so that planet-named elements are clean rejects. Indium, rhodium and iridium are rejected as near misses. Beryllium and cadmium were excluded because their links to places are indirect.
- **Symbol/name mismatch:** I checked all 118 symbols. Copper (Cu) and caesium (Cs) are not right answers, because each symbol starts with the same letter as the name. There are exactly 10 right answers. Latin names (ferrum, aurum and so on) are accepted as alternatives.
- **Subatomic particle:** the main three are excluded in the prompt. The graviton, alpha particle and beta particle are accepted as defensible.
- **Gemstones:** the prompt is the complement of the used "precious gemstone" prompt and excludes the big four by name. Organic gems (pearl, amber, jet, coral) are accepted.
- **Rock:** the clarifier "(not igneous, sedimentary etc.)" avoids overlap with the used "three main types of rock" prompt. Minerals such as quartz and mica are rejected. Clay and coal are accepted.

### Gaps
- Muscles (about 600 in the body), plastics, lab equipment, viral diseases, storms and blood vessels are marked "near-complete". The lists cover everything a pupil plausibly types, but rare technical names may be missing.

## Prompts dropped and why

### Takeaway
I dropped several prompts because they repeated a used subject, were dominated by one answer, or could not be bounded.

### Cited Findings
- The `_already-used-prompts.txt` file already covers noble gases, elements in water, chambers of the heart, middle-ear bones, SI base units, DNA bases, vitamins, precious gemstones, magnetic elements, the three main rock types, planets, dwarf planets, moon phases and the moons of Saturn and Jupiter. — local file

### Inferences
- **Element that's a gas at room temperature:** dropped because 6 of its 11 answers are the used noble gases. Halogens and alkali metals were dropped for the same reason: group-based prompts repeat the noble-gas prompt.
- **Blood type:** single letters (A, O) can be guessed blind, and free wrong guesses make that trivial.
- **Gas in the air:** oxygen would dominate (topShare above 0.6), and knowable would be under 6 for an easy ease.
- **Subatomic particle without the clarifier:** proton, neutron and electron would be the only answers, so knowable would be 3 at an easy ease. I reworked it as a hard prompt.
- **Inventions:** "invention by a Scot/Brit", "invention named after its inventor" and "something Edison invented" were all dropped because they are unbounded or disputed (Hoover, Phillips screw, the guillotine and so on), or because one answer dominates (Edison's light bulb). The brief allowed this.
- **Person who walked on the Moon, space agency, comet, galaxy, space telescope:** dropped because one answer dominates (Armstrong, NASA, Halley's, the Milky Way, Hubble).
- **Named star:** the IAU list has more than 500 names, too many to verify completely.
- **Mohs scale mineral:** diamond would dominate.
- **Greenhouse gas:** carbon dioxide would dominate.
- **Deficiency disease:** too close to the used vitamin prompt.
- **Gland:** too close to the hormone prompt (pituitary and thyroid in both).
- **Human cell type and part of a leaf:** overlapped with "a part of a cell" and the blood/flower prompts.
- **Body fluid:** some answers are awkward for a school audience.
- **Digestive system and ear parts:** overlapped with the organ prompt and the used middle-ear bones prompt.
- **Type of energy:** players would type sources such as "solar", which would turn it into a trap alongside the renewable-sources prompt.
- **Unit of volume and unit of energy:** dropped to avoid having too many unit prompts. Four remain: length, mass/weight, units named after scientists and metric prefixes.

### Gaps
- Some answer sharing remains between prompts that are about different things: gamma rays (EM wave), black hole (space object / star stage), forces (force / vector quantity), lungs (organ / respiratory system), pituitary (brain / hormone context) and K and W (one-letter symbol / symbol mismatch). Schedulers should avoid putting these pairs on the same day.
