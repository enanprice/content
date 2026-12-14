# Animals & nature: "type any one" prompts

The output is `animals.json` in this folder: 45 prompts, and it parses with `node -e "JSON.parse(...)"`. Bands: 16 easy (ease 75–96), 15 mid (45–70), 14 hard (15–42). Every prompt is under 60 characters, and every one meets the rules: knowable ≥ 3, knowable ≥ 6 when ease ≥ 70, and topShare ≤ 0.6.

Ease, knowable and topShare are my own estimates against the brief's anchors. No players or raters have tested them. Each one still needs the three-rater pass in `data/bank/ease.json`.

## Which categories work, and at what difficulty

### Takeaway
Broad categories like "a kind of X" and "a breed of X" work at every level. The easy ones are subjects a UK teenager knows widely: dogs, dinosaurs, snakes, British wildlife, whales, rodents, sharks, birds of prey, flightless birds and monkeys. The hard ones have many fair answers that most players can't reach quickly, but that a strong player can reason towards. Examples are sheep, cattle and rabbit breeds (where place names help), flatfish (from the chip-shop menu), British butterflies, seals, waders, corvids, ducks and antelopes.

### Cited Findings
- Answer lists for these prompts were taken from Wikipedia's list articles, fetched as raw wikitext on 13 December 2026:
  - Dog breeds (629 entries) — [List of dog breeds](https://en.wikipedia.org/wiki/List_of_dog_breeds)
  - Dinosaur genera (about 1,600 after removing non-dinosaurs) — [List of dinosaur genera](https://en.wikipedia.org/wiki/List_of_dinosaur_genera)
  - Horse breeds (about 470) — [List of horse breeds](https://en.wikipedia.org/wiki/List_of_horse_breeds)
  - Cattle breeds (about 460) — [List of cattle breeds](https://en.wikipedia.org/wiki/List_of_cattle_breeds)
  - Sheep breeds (about 380) — [List of sheep breeds](https://en.wikipedia.org/wiki/List_of_sheep_breeds)
  - Rabbit breeds (about 130) — [List of rabbit breeds](https://en.wikipedia.org/wiki/List_of_rabbit_breeds)
  - Pig breeds (about 140) — [List of pig breeds](https://en.wikipedia.org/wiki/List_of_pig_breeds)
  - Cetaceans — [List of cetaceans](https://en.wikipedia.org/wiki/List_of_cetaceans)
  - Shark species (common names) — [List of sharks](https://en.wikipedia.org/wiki/List_of_sharks)
  - Parrots — [List of parrots](https://en.wikipedia.org/wiki/List_of_parrots)
  - Monkeys — [List of primates](https://en.wikipedia.org/wiki/List_of_primates)
  - Deer — [List of cervids](https://en.wikipedia.org/wiki/List_of_cervids)
  - Birds of prey — [List of Accipitriformes species](https://en.wikipedia.org/wiki/List_of_Accipitriformes_species) and [List of owl species](https://en.wikipedia.org/wiki/List_of_owl_species)
  - Ducks — [List of Anatidae species](https://en.wikipedia.org/wiki/List_of_Anatidae_species) and [List of duck breeds](https://en.wikipedia.org/wiki/List_of_duck_breeds)
  - Crow family — [Corvidae](https://en.wikipedia.org/wiki/Corvidae)
  - Flightless birds — [Flightless bird](https://en.wikipedia.org/wiki/Flightless_bird)
  - Seals and sea lions — [List of pinnipeds](https://en.wikipedia.org/wiki/List_of_pinnipeds)
  - British butterflies — [List of butterflies of Great Britain](https://en.wikipedia.org/wiki/List_of_butterflies_of_Great_Britain)
  - British trees — [List of trees of Great Britain and Ireland](https://en.wikipedia.org/wiki/List_of_trees_of_Great_Britain_and_Ireland)
  - British mammals — [List of mammals of Great Britain](https://en.wikipedia.org/wiki/List_of_mammals_of_Great_Britain)
  - Young animals and collective nouns — [List of animal names](https://en.wikipedia.org/wiki/List_of_animal_names)
- The British trees list separates native trees, naturalised ones (for example sycamore, horse chestnut, sweet chestnut, Turkey oak and Norway maple) and widely planted conifers (for example Sitka spruce and Douglas fir) — [Wikipedia](https://en.wikipedia.org/wiki/List_of_trees_of_Great_Britain_and_Ireland)
- The British mammals list includes reintroduced European bison and Eurasian beaver, red-necked wallaby, wild boar, and the regular whales and dolphins in British waters — [Wikipedia](https://en.wikipedia.org/wiki/List_of_mammals_of_Great_Britain)
- The British butterfly list has the resident species, then regular and rare migrants, then extinct residents (large copper, mazarine blue, black-veined white). After those come accidental imports, which I did not use — [Wikipedia](https://en.wikipedia.org/wiki/List_of_butterflies_of_Great_Britain)
- The flightless-bird list includes all penguins, ratites, the dodo, moas, the kakapo, the takahe, steamer ducks, the Galápagos cormorant and many island rails. It does not include chickens or turkeys — [Wikipedia](https://en.wikipedia.org/wiki/Flightless_bird)
- Wikipedia's horse breed list includes colour registries (Palomino, Pinto, Buckskin) and Przewalski's horse, so those are accepted. Piebald, skewbald, bay and the other plain coat colours are rejected — [Wikipedia](https://en.wikipedia.org/wiki/List_of_horse_breeds)

### Inferences
- **Easy band** (ease 75–96): dog breed, baby-animal word, dinosaur, snake, wild British mammal, hibernator, whale/dolphin, rodent, plant that's also a girl's name, sea creature with tentacles, wild British tree, collective noun, shark, bird of prey, flightless bird, monkey.
- **Mid band** (ease 45–70): spider, cat breed, deer, lizard, cereal crop, marsupial, parrot, fungus, crustacean, horse breed, turtle/tortoise, frog/toad, seabird, beetle, ant.
- **Hard band** (ease 15–42): bulb flower, pig (wild or breed), mollusc, antelope, cattle breed, duck, crow family, wader, seal, British freshwater fish, British butterfly, rabbit breed, flatfish, sheep breed.

#### Decisions on ambiguous cases
I accepted every defensible answer, and used a clarifier only where a common belief would otherwise be marked wrong.
- **Monkeys:** the prompt says "(apes don't count)". Gorillas, chimps and gibbons are rejected, and so are lemurs, lorises and tarsiers. "Barbary ape" is accepted because it is a macaque.
- **Rodents:** the prompt says "(rabbits don't count)". Rabbits, hares, pikas, shrews, moles and hedgehogs are rejected.
- **Whales and dolphins:** the orca is accepted under both names, and porpoises are accepted because they are cetaceans. Whale sharks, manatees and the bare words "whale" and "dolphin" are rejected.
- **Tentacles:** octopus is accepted. Its limbs are strictly "arms", but dictionaries and everyday usage call them tentacles.
- **Hibernation:** bears are accepted. So are reptiles, amphibians and insects that sit out winter dormant, which UK wildlife charities call hibernating. "Squirrel" is accepted because ground squirrels hibernate. Badgers and foxes are rejected.
- **Dinosaurs:** pterosaurs, plesiosaurs, mosasaurs, Dimetrodon and megalodon are rejected. Archaeopteryx is accepted. Modern birds, though technically dinosaurs, are not listed.
- **Snakes and lizards:** the slow worm is a lizard. It is rejected on the snake question and accepted on the lizard one. On the lizard question, newts, salamanders, axolotls and the tuatara are rejected.
- **Wild British trees:** naturalised and widely planted trees count (sycamore, horse chestnut, larch, spruce, "Christmas tree"). "Palm tree" is rejected, but the Cornish "cabbage palm" is accepted.
- **Wild British mammals:** reintroduced bison and beaver count, as do free-roaming ponies, feral goats, the Cairngorm reindeer, wallabies and regular whales and dolphins. Wolves, bears and lynx are rejected because they are extinct here.
- **Dog breeds:** popular designer crossbreeds count (cockapoo, labradoodle, cavapoo and others), because UK teenagers think of them as breeds. So do type words like "spaniel" and "terrier". Mongrel and mutt are rejected.
- **Cat breeds:** tabby, ginger, tortoiseshell, calico and "domestic shorthair" are rejected.
- **Deer:** musk deer and mouse deer are rejected because they belong to other families. "Elk" is accepted in both its British (moose) and American (wapiti) meanings.
- **Antelope:** pronghorn and chamois are rejected.
- **Seals:** sea lions and fur seals are accepted because they are eared seals. The walrus is rejected.
- **Crow family:** the prompt says "other than a crow", so every true crow is rejected. The Australian magpie is rejected because it is not a corvid.
- **Crustaceans:** horseshoe crabs are rejected because they are related to spiders. Woodlice are accepted.
- **Molluscs:** barnacles are rejected because they are crustaceans.
- **Flatfish:** skates and rays are rejected. They are flat, but they are not flatfish.
- **Cereal crops:** quinoa, buckwheat and amaranth are accepted because FAO groups them with cereals. Breakfast cereals are rejected.
- **Fungi:** the bare word "mushroom" is rejected because it repeats the prompt. Yeast and mould are accepted. Lichen and slime mould are rejected.
- **Bulb flowers:** this follows the RHS meaning of "bulbs", so corms and tubers count (crocus, gladiolus, dahlia). Onions and garlic are rejected as vegetables.

#### Overlaps the scheduler should keep apart
None of these pairs should share a day, because one would give away answers to the other:
- British mammal / rodent / deer / hibernation
- Sea creature with tentacles / mollusc
- Bird of prey / crow family / seabird / wader / flightless bird / duck
- Frog or toad / hibernation
- Trees / plant girl's names (Holly, Hazel, Willow, Rowan)
- The six breed questions (dog, cat, horse, cattle, sheep, rabbit), plus the pig question, which includes breeds

#### Existing-bank conflicts avoided
I left out subjects already in `data/bank.json` or `_already-used-prompts.txt`: big cats (Panthera), great apes, bear species, penguin species, the camel family, egg-laying mammals, the Big Five and dinosaur periods. The flightless-bird question does include penguins, so it shouldn't share a day with "A species of penguin".

#### Prompts I dropped, and why
- **Big cat:** already used.
- **Kind of owl / kind of eagle:** these overlap the bird-of-prey question.
- **Amphibian:** "frog" would be the answer for more than 60% of players.
- **Carnivorous plant:** almost everyone would say Venus flytrap.
- **Insect, wild flower, moth, any fish, prehistoric animal:** too open to list completely.
- **Animal with a pouch:** fuzzy edges (seahorse, pelican, hamster cheek pouches). I used "A marsupial" instead.
- **Terrier breeds:** this overlaps the dog question.
- **Conifer:** this overlaps the wild-trees question.
- **Primate that isn't a monkey or ape:** almost everyone would say lemur.
- **Bee, hamster or jellyfish types:** too few answers, or one answer dominates.
- **Chicken breeds:** too many breed questions already.
- **Flower that's also a colour:** the edges are too fuzzy.

### Gaps
- Several lists are marked "near-complete". These are snakes, sharks, spiders, lizards, frogs, beetles, ants, fungi, molluscs, crustaceans, parrots, turtles and birds of prey. Each has thousands of species, so I listed every group name and the well-known and British species. A player typing an obscure regional common name might be marked wrong. Each entry's `completeness` field says what might be missing.
- I could not fetch the Wikipedia pages for marsupials, lizards, spiders, frogs, turtles or British freshwater fish (404 or redirect). Those lists were compiled by hand from general knowledge, so they have no list-article check.
- The plant-name girls' names list is deliberately lenient. I did not check each name against ONS baby-name counts.
- A few source URLs are topic pages that I did not fetch. These are the RSPB, Woodland Trust, Butterfly Conservation, NHM, RHS, Rare Breeds Survival Trust and ONS pages. Check them before relying on them as proof of the list.
- The data build (`scripts/build-bank`) checks that every answer appears in its source article. Large hand lists will likely fail that check, because nicknames and alternative names don't all appear in one article. To use them, either split the sources or exempt this batch from the check.
- I did not run the answer matcher against the long lists. Typo forgiveness against 1,600 dinosaur names or 650 dog names could let through some near misses that aren't in `reject`.
