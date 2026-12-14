# Answer audit: food.json, screen.json, history.json (SKEDADDLE open bank, 14 Dec 2026)

## Which correct answers and common alternative names were missing?

### Takeaway
All three sets were already long, so the work went into the forms players actually type and the matcher does not forgive. Every answer and alias in all 135 records was run through the live matcher (`shared/match.js`, `judgeAny`), and after the edits every listed form is accepted and no reject entry is accepted. The biggest gains are structural: "Battle of X" was being rejected for every battle answer, "X Castle" for every Edward I castle, bare Mr Men names ("Tickle") were not listed, and irregular plurals (mice, geese, wolves, oxen) were not forgiven. About 900 answers and aliases were added in total.

### Cited Findings
- The matcher forgives case, accents, punctuation, "&" vs "and", a leading "the/a/an", a trailing plural "s" and small typos, but has no rule for a leading "Battle of", a trailing "Castle", or irregular plurals. A test before editing showed "Battle of Verdun", "Battle of Waterloo", "Battle of Naseby", "Mice", "Geese", "Wolves", "Oxen", "Turtle", "Kenneth III" and "James VI and I" all marked wrong — local test against /home/user/content/skedaddle/shared/match.js
- The Super Mario Galaxy Movie (April 2026) adds Honey Queen, Wart, Fox McCloud as a cameo, and Ukiki — [TheWrap](https://www.thewrap.com/creative-content/movies/super-mario-galaxy-movie-cast-characters-voices/); [AOL/EW cameo list](https://www.aol.com/articles/big-super-mario-galaxy-movie-214542760.html); [Tribune](https://tribune.com.pk/story/2596776/super-mario-galaxy-movie-casts-donald-glover-as-yoshi-in-animated-sequel)
- Toy Story 5 (June 2026) new toys: Lilypad, Atlas, Smarty Pants, Dr Nutcase, Snappy, Blaze — [Deseret News](https://www.deseret.com/entertainment/2026/02/19/disney-pixar-release-new-toy-story-5-trailer); [Syfy](https://www.syfy.com/index%2Ephp/syfy-wire/toy-story-5-director-teases-tablet-antagonist-lilypad-voiced-by-greta-lee)
- Pixar's Hoppers (March 2026) antagonist is Mayor Jerry (Jerry Generazzo); Titus the caterpillar is the later villain — [Wikipedia: Hoppers](https://en.wikipedia.org/wiki/Hoppers_(film)); [Disney+ character guide](https://www.disneyplus.com/en-gb/explore/articles/hoppers-cast-character-guide)
- Disney's Hexed (25 Nov 2026) villain is Queen Celeste (Jodie Foster) — [D23](https://d23.com/meet-the-characters-of-disneys-hexed/); [ABC7](https://abc7.com/post/jodie-foster-gets-wicked-disney-animations-magical-hexed/20069920/)
- Gen 10 starters Browt, Pombon and Gecqua were officially named on Pokémon Day 2026, for games due in 2027 — [Kotaku](https://kotaku.com/pokemon-presents-wind-waves-starters-gecqua-browt-pombon-2000674400); [Siliconera](https://www.siliconera.com/pokemon-winds-and-waves-gen-10-starters-revealed/)
- Shaun the Sheep: The Beast of Mossy Bottom is a real 2026 Aardman feature (UK release 18 Sept 2026), so the existing answer stands — [Aardman](https://www.aardman.com/latest-news/2026/march/watch-the-trailer-for-shaun-the-sheep-the-beast-of-mossy-bottom)
- 2026 West End musical openings include The Unlikely Pilgrimage of Harold Fry, Beetlejuice, Sinatra: The Musical and The Enormous Crocodile — [London Theatre Direct](https://www.londontheatredirect.com/news/new-musicals-this-month-2026); [WhatsOnStage](https://www.whatsonstage.com/news/new-musicals-arriving-in-2026_1715000/)

### Inferences
- Answers added from general knowledge (UK food names, sitcoms, composers, Muppets, Transformers and so on) were not each checked against a source in this pass. They are well-known names, but treat the lists below as additions to spot-check, not as cited facts.

### Added answers and aliases, per set
#### food.json
- **A chocolate bar ever sold in the UK**: Marble; Old Jamaica; Snowflake; Wildlife Bar; Echo; Five Boys|Fry's Five Boys; Marabou; Golden Cup; Aero += Mint Aero/Aero Mint/Peppermint Aero
- **A brand of fizzy drink**: Orangina; Fresca; Tab|TaB; Thums Up; Highland Spring; Britvic; Ben Shaws; Corona; Cresta; Quatro; Buxton
- **A brand of crisps sold in the UK**: Snaps|Walkers Snaps; Pop Works|Popworks; Thai Bites
- **Part of a full English breakfast**: Gammon|Gammon steak; Fried slice; Marmalade; Sausage += Sausages/Cumberland sausage/Pork sausage/Lincolnshire sausage
- **A breakfast cereal sold in the UK**: Puffa Puffa Rice; Honey Nut Cornflakes; Cocoa Krispies; Coco Pops Moons and Stars; Country Store; Bran Buds
- **A fruit whose name ends in 'berry'**: Sunberry; Maqui berry; Wonderberry; Kiwiberry; Pineberry; Whinberry|Blaeberry; Goldenberry += Inca berry
- **An electrical kitchen appliance**: Waste disposal unit|Waste disposal|Garbage disposal; Steam oven; Electric kettle; Kenwood Chef
- **A kind of cheese**: Cotswold; Huntsman; Blacksticks Blue; Yorkshire Blue; Cornish Kern; Oxford Blue; Leicester; Brie de Meaux; Kraft Singles; Philly; Old Amsterdam; Délice de Bourgogne
- **A shape of pasta**: Manicotti; Lumaconi; Elicoidali; Mostaccioli; Tubetti; Gigli; Spaghetti alla chitarra|Chitarra; Tonnarelli
- **A way of cooking an egg**: Eggs Florentine; Eggs Royale; Turkish eggs|Çılbır; Spanish omelette
- **A kind of sweet biscuit**: Abbey Crunch; Choco Leibniz|Leibniz; Viscount; Echo; Sponge finger|Ladyfinger|Savoiardi; Ratafia; Cornish fairing; Bahlsen
- **A kind of nut**: Queensland nut|Bush nut; Goober; Piñon|Pinyon
- **A vegetable that grows underground**: Tatties|Tattie; Kumara; Mangelwurzel|Mangel|Mangold; Sugar beet; Yam bean; Chervil root|Turnip-rooted chervil
- **A citrus fruit**: Murcott; Nadorcott; Temple orange
- **A kind of bread**: Iced bun|Finger bun; Bánh mì|Banh mi; Khachapuri; Pain au chocolat; Pan loaf; Plain loaf; Morning roll|Rowie|Buttery|Aberdeen roll; Scuffler
- **A dish on a UK Indian takeaway menu**: Kulcha; Cheese naan; Jeera rice; Lemon rice; Mixed vegetable bhaji|Vegetable bhaji; Saag|Sag
- **A dish on a UK Chinese takeaway menu**: Beef with broccoli; Chicken with bamboo shoots|Bamboo shoots and water chestnuts; Crispy chicken; Plum sauce|Chicken in plum sauce; Mongolian lamb|Mongolian beef|Mongolian; Curry chips|Chips and curry sauce
- **A coffee drink you can order in a café**: Irish coffee|Liqueur coffee; Espresso tonic; Café crème; Café latte|Caffè latte
- **A plant-based milk**: Almond Breeze; Rice Dream
- **A traditional British pudding**: Parkin; Plum duff|Figgy duff; Pineapple upside-down cake|Upside-down cake; Angel Delight; Frumenty; Flummery; Lemon sponge|Lemon surprise pudding
- **A kind of flour**: Sauce flour; Tigernut flour; Plantain flour
- **A Spanish dish or food**: Pimentón|Spanish paprika; Marcona almonds; Cabrales; Caldereta; Pollo al ajillo|Garlic chicken
- **A kind of sausage**: Cumberland += Cumberland sausage/Cumberland ring; Lincolnshire += Lincolnshire sausage; Toulouse += Toulouse sausage; Lyoner
- **A cut of beef**: Thick rib; Thin rib; Top rib; Chuck += Stewing steak/Stewing beef/Diced beef
- **A variety of apple**: Rubinette; Jonagored
- **A variety of chilli pepper**: Hungarian wax += Hot wax
- **A vegetable in the cabbage family**: Chinese cabbage += Chinese leaf; Broccoli += Sprouting broccoli; Sprout tops|Brussels tops
- **A salad leaf**: Little Gem += Baby gem; Oak leaf += Red oak leaf/Green oak leaf
- **A Greek dish or food**: Koulourakia
- **An edible mushroom**: Oyster += King trumpet/Eryngii
- **A Thai dish**: Thai curry
- **A kind of squash or pumpkin**: Hokkaido|Hokkaido pumpkin; Golden nugget
- **A kind of pastry dough**: Shortcrust += Sweet pastry/Flan pastry
- **A food named after a real person (not a brand)**: King Edward|King Edward potato; Mazarin; Savarin|Brillat-Savarin; Lobster Newburg|Newburg; Bellini
- **A seed people eat (not a nut, bean or grain)**: Papaya seed; Passion fruit seeds|Passion fruit; Wattleseed

#### screen.json
- **A character in Stranger Things**: Sara Hopper|Sara; Virginia Creel; Alice Creel; Mr. Whatsit; Tammy Thompson|Tammy
- **A genre of music**: Waltz; Northern soul; Madchester; 2-step|Two-step garage; Rave; Ragga|Raggamuffin; Oi!; Screamo; Post-hardcore; Glam metal|Hair metal; Power metal; Speed metal; Djent; Southern rock; Folk rock; Blues rock; Pop rock; Noise rock; Experimental; Avant-garde; Free jazz; Cool jazz; Hard bop; Latin jazz; Honky-tonk; New jack swing; Hi-NRG; Italo disco; Nu-disco; French house; UK funky; Chiptune; Psytrance|Goa trance; Downtempo; Chill-out|Chillout; Mumble rap; Operetta; Show tunes; Orchestral; Tejano; Norteño; Banda; Corridos|Corridos tumbados; Regional Mexican; Latin pop; Sertanejo; Afropop; J-rock; Darkwave; Folk punk; Skate punk; Trad
- **A musical instrument you pluck or bow**: Banjolele; Jew's harp|Jaw harp|Mouth harp; Kalimba|Mbira|Thumb piano; Musical saw|Singing saw|Saw; Bandura; Qanun|Kanun; Mandola; Mandocello; Sanshin; Geomungo; Celtic harp|Irish harp|Clàrsach|Concert harp|Pedal harp
- **A character in the Super Mario games or films**: Honey Queen; Fox McCloud; Ukiki; Tiara; Polterpup; Prince Florian; Talking Flower|Talking Flowers; Fuzzy; Rex; Koopa Paratroopa|Paratroopa
- **A Pokémon species**: Browt; Pombon; Gecqua
- **A percussion instrument**: Bones; Wind chimes; Bell tree; Flexatone; Chime bars|Chime bar; Shekere; Daf; Floor tom
- **A character in the Toy Story films**: Snappy; Mr. Mike; Legs; Roller Bob; Jingle Joe; Evil Dr. Porkchop|Dr. Porkchop; One-Eyed Bart; Mrs. Nesbitt; Daisy; Dragon; Sox; Izzy Hawthorne|Izzy
- **A style of dance**: Robot; Cha Cha Slide; Mashed potato; Madison; Hand jive; Locomotion; Watusi; Bunny hop; Time Warp; Interpretive dance; Jumpstyle; Pogo; Skanking; Shimmy
- **A Disney or Pixar animated film villain**: Queen Celeste|Celeste; Mayor Jerry|Jerry Generazzo; Titus; Ercole Visconti|Ercole; Thunderclap; Nalo; Foxy Loxy; Kron; Jasper and Horace|Jasper|Horace; Zira; Morgana; Ripslinger; Oogie Boogie; Merlock
- **A character in SpongeBob SquarePants**: Smitty Werbenjagermanjensen|Smitty; Hash-Slinging Slasher; Hans; King Jellyfish
- **A character in the Shrek films**: Geppetto; Tinker Bell; Seven Dwarfs; Golden Goose; Mother Goose; Ethical Bug; Mama Luna
- **A character in Peppa Pig**: Zuzu Zebra|Zuzu; Zaza Zebra|Zaza; Doctor Hamster|Dr Hamster|Miss Hamster; Doctor Elephant|Dr Elephant
- **A character in Despicable Me or Minions**: Vicious 6|Vicious Six
- **A character in Winnie-the-Pooh**: Christopher Robin += Christopher; Owl += Wol
- **A Mr. Men or Little Miss character**: bare names without 'Mr.'/'Little Miss' added as aliases (152, e.g. Tickle, Greedy, Sunshine); where Mr and Little Miss share a word the alias sits on the Mr version
- **A Batman villain**: Solomon Grundy; Mister Bloom; Deacon Blackfire; Dr. Simon Hurt|Simon Hurt; Emperor Penguin
- **A spell in Harry Potter**: Protego Horribilis
- **A villain in an MCU film (before 2026)**: Shocker|Herman Schultz|Jackson Brice; Tinkerer|Phineas Mason; Scorpion|Mac Gargan; Eric Savin|Savin; Destroyer; Gargantos|Shuma-Gorath; Ten Rings; Hydra
- **A character in Friends**: Joanna; Bonnie; Russ; Danny; Aurora; Molly
- **A Jedi in Star Wars films or TV**: Sabine Wren|Sabine; Ky Narec; Cin Drallig; Kelleran Beq
- **A show that has been on CBeebies**: Mr Maker; Andy's Prehistoric Adventures; Ferne and Rory's Vet Tales; Maddie's Do You Know?|Do You Know?
- **A Muppet (incl. Sesame Street)**: Fraggles|Fraggle; Gobo|Gobo Fraggle; Red|Red Fraggle; Wembley|Wembley Fraggle; Mokey|Mokey Fraggle; Boober|Boober Fraggle; Uncle Travelling Matt|Uncle Traveling Matt|Traveling Matt; Sprocket; Doozers; Gorgs; Marjory the Trash Heap|Trash Heap; Lips; Mildred Huxtetter; Hilda; Nigel; George the Janitor; Dr. Strangepork; Denise; Yolanda; Annie Sue; Andy and Randy Pig|Andy Pig|Randy Pig; Skeeter; Newsman|Muppet Newsman; Grundgetta; Mumford; Roosevelt Franklin; Betty Lou; Fat Blue += Mr. Johnson
- **A woodwind instrument**: Accordion|Piano accordion; Concertina; Tenor recorder; Bass recorder; Highland bagpipes; Pipe and tabor|Tabor pipe; Irish flute|Wooden flute; Native American flute; Low whistle; Chalumeau; Musette; Oboe da caccia; Baroque flute|Traverso
- **A Looney Tunes character**: Duck Dodgers; Monstars|Nerdlucks; Mr. Swackhammer|Swackhammer; Tina Russo; Junior Bear += Mama Bear/Papa Bear/Henry Bear
- **A classical composer**: Malcolm Arnold; Arthur Bliss; Herbert Howells; John Ireland; George Butterworth; Ivor Gurney; Percy Grainger; Frank Bridge; Eric Coates; John Dowland; Orlando Gibbons; Thomas Morley; Thomas Arne; William Boyce; Judith Weir; James MacMillan; Mark-Anthony Turnage; George Benjamin; Darius Milhaud; Arthur Honegger; Carlo Gesualdo; Giuseppe Tartini; Luciano Berio; Erich Korngold; Bohuslav Martinů; John Philip Sousa; Anton Diabelli; Pablo de Sarasate; Fritz Kreisler; Émile Waldteufel; Franz Lehár; Charles-Marie Widor; Maurice Duruflé; Jacques Ibert; Gavin Bryars; Debbie Wiseman
- **A musical that has played in London's West End**: The Little Big Things; Annie Get Your Gun; The Pajama Game; The Lord of the Rings; Bend It Like Beckham; Viva Forever!; Made in Dagenham; From Here to Eternity; Dreamboats and Petticoats; Million Dollar Quartet; Let It Be; La Cage aux Folles; Pippin; Titanique; Why Am I So Single?; The Unlikely Pilgrimage of Harold Fry|Harold Fry; Beetlejuice|Beetlejuice the Musical; Sinatra: The Musical|Sinatra; The Enormous Crocodile
- **A British TV soap opera**: Machair; Brookie
- **An engine in Thomas & Friends (not Thomas)**: Vinnie; Carlos; Axel; Etienne; Frieda; Raul; Sandy
- **A character in Wicked**: Dulcibear; Tin Woodman; Nanny; Yackle; Liir; Turtle Heart; Shell; Ama Clutch; Sarima
- **A British girl group**: The Belle Stars; The Mo-Dettes; Savages; The Big Moon; Dream Wife; Honeyblood; Big Joanie; The Tuts; Nova Twins; The Staves
- **A British sitcom**: You Rang, M'Lord?; Grace & Favour; Pramface; Mount Pleasant; Moone Boy; My Hero; Saxondale; Pulling; Getting On; Grandma's House; The Wrong Mans; Boy Meets Girl; Josh; Crashing; Boarders; Mammoth; Henpocalypse!; We Might Regret This; Alma's Not Normal; The Change; Bloods; Code 404; The Duchess; Feel Good; Big Boys; Dreaming Whilst Black; Extraordinary; Everyone Else Burns; There She Goes; Brush Strokes; Only When I Laugh; Shelley; Agony; Dear John; Don't Wait Up; May to December; Love Thy Neighbour; Please Sir!; Doctor in the House; Father, Dear Father; Sykes; The Army Game; Going Straight; The Rag Trade; Robin's Nest; In Sickness and in Health; Filthy Rich & Catflap; Girls on Top; The Upper Hand; Joking Apart
- **A Lord of the Rings character who isn't a hobbit**: Anárion; Erestor; Lindir; Damrod; Mablung; Madril; Halbarad; Brego; Snowmane; Arod; Hasufel; Skinbark; Bombadil; Snaga; Mauhúr; Sharku; Army of the Dead|Oathbreakers|Dead Men of Dunharrow; Fell beasts; Oliphaunts|Mûmakil; Wargs; Trolls|Cave troll; Eagles|Great Eagles; Elves; Dwarves; Halbrand; Adar; Arondir; Bronwyn; Disa; Míriel|Queen Regent Míriel; Pharazôn|Ar-Pharazôn; The Stranger; Theo; The Dark Wizard; Alfrid; Master of Lake-town; Necromancer; Thrór; Thráin; Bain; Goblin King; Tom, Bert and William|Stone trolls; Quickbeam += Bregalad
- **A Doctor Who monster or villain**: Krotons; Terileptils; Tractators; Malus; Mandragora Helix|Mandragora; Monoids; Cyber Controller; Dalek Emperor|Emperor Dalek; Lady Cassandra|Cassandra; Max Capricorn; Madame Kovarian|Kovarian; The Teller; Ogri; The Barber; Kid; Chuldur; Roger ap Gwilliam; Plasmavores; Eight Legs|Spiders of Metebelis 3; The Master += Harold Saxon
- **A Transformers character**: Darkwing; Stratosphere; Trailbreaker; Bluestreak; Gears; Huffer; Brawn; Windcharger; Tracks; Red Alert; Grapple; Hoist; Powerglide; Seaspray; Beachcomber; Cosmos; Warpath; Buzzsaw; Ramjet; Thrust; Dirge; Octane; Sixshot; Sideways; Demolishor; Driller; Scorn; Mohawk; Shatter; Dropkick; Rattrap; Thrash; Heatwave; Chase; Boulder; Wreck-Gar; Sky Lynx; Fortress Maximus
- **A film or TV series by Aardman Animations**: Shaun the Sheep: Championsheeps; The Morph Files
- **A singing voice type, like in a choir**: Male alto; First soprano; First alto; Second alto; Oktavist
- **A ballet**: The Tales of Beatrix Potter; Theme and Variations; Chroma; Gloria; La Valse; Symphonic Variations; The Two Pigeons|Les Deux Pigeons; Rhapsody; Dorian Gray; Highland Fling; Dances at a Gathering; The Cage; Jeux; Stars and Stripes; Concerto Barocco; The Four Temperaments; In the Upper Room; The Green Table; Job; Jewels += Rubies/Emeralds/Diamonds; Swan Lake += Le Lac des Cygnes
- **A Studio Ghibli film**: Zen – Grogu and Dust Bunnies|Grogu and Dust Bunnies
- **A brand of guitar**: Gordon Smith; Brian May Guitars|BMG; Sigma; Fylde; Maton; LTD; Mosrite; Supro; G&L; Warwick; Spector; Kiesel|Carvin; Ernie Ball; Jazzmaster
- **A James Bond film villain**: Mischka and Grischka|Mischka|Grischka; Milton Krest|Krest; Scarpine; Marco Sciarra; Max Denbigh|Denbigh; Valdo Obruchev|Obruchev; Alex Dimitrios|Dimitrios; Hai Fat; Hans; Chang; Ed Killifer|Killifer; Miranda Frost|Frost; Fatima Blush; Emilio Largo += Maximilian Largo
- **A record label**: BMG; Rhino; Concord; Nonesuch; Naxos; Hyperion; Anjunabeats; Armada; Toolroom; Glassnote; Bella Union; One Little Independent|One Little Indian; Wall of Sound; Skint; Postcard; Go! Discs; Mo' Wax; Cherry Red; RAK|RAK Records; Beggars Banquet|Beggars Group; Cooking Vinyl; PIAS|[PIAS]; Sanctuary; 300 Entertainment
- **An Italian tempo marking in music**: Vivo; Largamente; Più lento; Tempo di marcia; Tempo di valse; Tempo di minuetto; Andante cantabile

#### history.json
- **An empire from history**: Sumerian Empire|Sumerian|Sumer; Maya Empire|Mayan Empire|Maya|Mayan; Central African Empire; Empire of Haiti|Haitian Empire; Sui Empire|Sui dynasty; Macedonian Empire += Greek Empire/Hellenistic Empire
- **A period of history called 'the ___ Age'**: Tudor Age|Tudor; Stuart Age; Edwardian Age; Georgian Age; Classical Age; Archaic Age; Vedic Age; Age of Chivalry; Age of Imperialism|Age of Empire
- **A part of a medieval castle**: Corner tower|Round tower|Drum tower|Mural tower|Wall tower; Yett; Bridge; Cistern; Larder; Wardrobe; Privy; Fireplace|Hearth; Window; Door; Roof; Prison|Gaol; Smithy|Forge
- **A character in a nursery rhyme**: Fiddlers three; Little lamb|Lamb|Mary's lamb; All the king's horses|All the king's men|King's men; Master|Dame|Little boy who lives down the lane; Spider; Sparrow; King of Spain's daughter; Baby Bunting|Bye Baby Bunting; Tom Thumb; Taffy; Crooked man|There was a crooked man; Man in the Moon; Curly Locks; Baker's man; Miss Polly; Three little kittens|Kittens; Mr Crocodile; Brother John|Frère Jacques
- **A Roman god or goddess**: Parcae|Fates|Nona|Decima|Morta; Priapus; Libitina; Clementia; Felicitas; Salus; Honos; Abundantia; Manes; Juturna; Cardea
- **A Norse god or goddess**: Hnoss; Gersemi; Rindr|Rind; Nerthus; Odin += Allfather/All-Father
- **A British era named after a monarch or royal house**: Queen Anne|Queen Anne period; William and Mary; Elizabethan += Second Elizabethan
- **A historical event with 'Great' in its name**: Great Proletarian Cultural Revolution; Great Molasses Flood; Great Chinese Famine; Great Bengal Famine; Great Sioux War; Great North Sea Flood|Great Flood of 1953; Great Compromise; Great Emu War|Emu War; Great Moon Hoax; Great Disappointment; Great Persecution; Great Turkish War; Great Fire of London += Great Fire of 1666
- **A piece of a medieval knight's armour**: Jupon; Culet; Gardbrace; Grand guard; Coat of plates; Breastplate += Chestplate/Chest plate; Visor += Faceplate
- **A creature from Greek myth**: Crommyonian Sow; Ismenian dragon|Dragon of Thebes; Laestrygonians; Campe|Kampe
- **An ancient Greek philosopher or mathematician**: Xenophon; Cratylus; Sextus Empiricus; Plutarch; Menelaus; Antiphon
- **A type of warrior from history**: Retiarius; Murmillo; Secutor; Thraex|Thracian; Thegn|Thane; Fyrd|Fyrdman; Sipahi|Spahi; Ghazi; Hashashin|Assassin; Bashi-bazouk; Condottiero|Condottieri; Gallowglass; Kern; Border reiver|Reiver; Cavalier|Royalist; Roundhead; Ironsides; Swiss Guard; Companion cavalry|Hetairoi; Phalangite; Hastatus|Hastati; Principes; Triarii; Equites; Kshatriya; Onna-musha|Onna-bushi; Hwarang; Buffalo Soldier; Dog Soldier; Agojie|Dahomey Amazons|Mino; Fianna; Ulfhednar|Úlfheðnar; Jomsviking|Jomsvikings; Pict; Vandal; Scythian; Paladin; Saracen; Buccaneer
- **A named dragon from fiction or legend**: Stormcloud; Vritra; Sindragosa; Onyxia; Malefor
- **A character in the Robin Hood legend, apart from Robin**: Merry Men; Mortianna; Wulf; Archer; Eleanor of Aquitaine|Queen Eleanor; Much += Midge/Midge the Miller
- **A character in the King Arthur legends, apart from Arthur**: Lynette|Lyonesse|Lyonors; Dindrane; King Pellam|Pellam; Lohengrin; Cabal; Hunith; Freya; Nimueh; Tim the Enchanter; Sir Robin|Brave Sir Robin; Patsy; Knights Who Say Ni; Rabbit of Caerbannog|Killer Rabbit; Knights of the Round Table
- **A war named after how long it lasted**: Three Hundred and Thirty-Five Years' War|335 Years' War; Ten-Day War|Ten Days' War; 44-Day War|Forty-Four Day War; Four-Day War|April War
- **A monarch of Scotland before 1707**: Kenneth MacAlpin += Kenneth II/Kenneth III; Constantine += Constantine III; James += James VI and I; Edmund
- **A battle of the English Civil War (1642–51)**: Lathom House|Siege of Lathom House; Chester|Siege of Chester; Lichfield|Siege of Lichfield; Corfe Castle|Siege of Corfe Castle; 'Battle of <name>' alias added to 81 answers (the matcher rejected e.g. 'Battle of Verdun', 'Battle of Waterloo', 'Battle of Naseby'); Bridgwater|Siege of Bridgwater|Battle of Bridgwater
- **A Viking leader, real or from the sagas**: Hvitserk; Harald Klak
- **A real pirate or privateer from history**: George Lowther; Zheng Zhilong; Cheung Po Tsai; Anne Dieu-le-Veut; Richard Hawkins
- **A Hindu god or goddess**: Ayyappa; Balaji; Kama; Shiv
- **An animal in one of Aesop's fables**: Tortoise += Turtle; Mouse += Mice; Goose += Geese; Wolf += Wolves; Ox += Oxen; Hyena; Whale
- **A type of sailing ship from history**: Collier; Sailing trawler|Brixham trawler; Three-master|Three-masted ship
- **An Impressionist or Post-Impressionist painter**: Eugène Boudin|Boudin; Henri Rouart|Rouart; Ludovic-Napoléon Lepic|Lepic; Victor Vignon|Vignon; George Clausen|Clausen; J. Alden Weir|Alden Weir; Frederick Carl Frieseke|Frieseke; Edmund Tarbell|Tarbell; Roderic O'Conor|O'Conor; Charles Ginner|Ginner; Robert Bevan|Bevan; Vanessa Bell
- **A battle of the Napoleonic Wars**: Austerlitz += Battle of the Three Emperors; 'Battle of <name>' alias added to 151 answers (the matcher rejected e.g. 'Battle of Verdun', 'Battle of Waterloo', 'Battle of Naseby')
- **A battle of the First World War**: 'Battle of <name>' alias added to 147 answers (the matcher rejected e.g. 'Battle of Verdun', 'Battle of Waterloo', 'Battle of Naseby')
- **A castle Edward I built or rebuilt in Wales**: '<name> Castle' alias added to 17 answers (e.g. 'Conwy Castle')


## Is any listed answer wrong, or is anything in reject actually right?

### Takeaway
Four reject entries were real answers and are now accepted. Two listed answers were wrong and were removed. One record (Stranger Things) had a matcher bug that rejected three of its aliases, and that is fixed. Three of my own unsourced additions were dropped before saving (Top Deck, Candine, Toffee Crisp biscuit).

### Cited Findings
- **Stranger Things "El"**: the reject list was not the cause. The canonical answer "Eleven" is read by the matcher as the number 11 (`numericAnswer`), and from then on that answer only accepts numbers, so "El", "Jane Hopper" and "Jane Ives" could never match. The fix moves them into their own answer, ["El", "Jane Hopper", "Jane Ives", "Jane"], with "Eleven" (and "11") kept separate. Now "El", "Eleven", "11" and "Jane Hopper" all pass — local test against shared/match.js
- **Sedgemoor Heath** has been removed from the English Civil War battles. No source shows an ECW action of that name: the Sedgemoor battle was in 1685 (it is in reject), and the nearby 1645 actions were Langport and Bridgwater, so Bridgwater has been added — [Wikipedia: Battle of Langport](https://Www.Wikipedia.org/wiki/Battle_of_Langport); [Wikipedia: Siege of Bridgwater (1645)](https://Www.wikipedia.org/wiki/Siege_of_Bridgwater_(1645)); [Historic England: Sedgemoor 1685](https://historicengland.org.uk/content/docs/listing/battlefields/sedgemoor)

### Inferences
- **Moved out of reject**:
  - "Irish coffee" (A coffee drink you can order in a café) is a standard coffee drink.
  - "Bellini" (food named after a real person) is named after the painter Giovanni Bellini. The list already accepts drinks such as Earl Grey, Shirley Temple and Arnold Palmer, so it fits.
  - "Waltz" (A genre of music) is a musical form as well as a dance.
  - "Fraggle" and "Gobo" (A Muppet): Fraggle Rock characters are Jim Henson Muppets. Red, Wembley, Mokey, Boober, Uncle Travelling Matt, Sprocket, the Doozers, the Gorgs and Marjory were added too.
  - "Accordion" (A woodwind instrument): the record already accepts the harmonica and melodica as free-reed wind instruments, so the accordion and concertina are accepted for the same reason.
  - "Tudor Age" (the ___ Age) is in common use, as are the Victorian and Elizabethan Ages, which are already accepted.
- **Removed**: "Great Western Railway" (historical event with 'Great') is a railway company, not an event.
- **Kept in reject after review**: Didgeridoo (a lip-buzzed instrument, not a woodwind), Peter and the Wolf (an orchestral tale), Happiness/Jealousy for Inside Out, Ramen for Korean dishes, Bloody Mary and Margarita (origins named after a person are unproven), Marcus Aurelius (a Roman, not a Greek philosopher), and the Worm and Moonwalk dance moves.

### Changes, per set
#### food.json
- **A coffee drink you can order in a café**: moved out of reject: Irish coffee
- **A food named after a real person (not a brand)**: moved out of reject: Bellini

#### screen.json
- **A character in Stranger Things**: Split El/Jane Hopper/Jane Ives into their own answer: the matcher reads the canonical 'Eleven' as the number 11 and then only accepts numbers, so these aliases were always rejected
- **A genre of music**: moved out of reject: Waltz
- **A Muppet (incl. Sesame Street)**: moved out of reject: Fraggle; moved out of reject: Gobo
- **A woodwind instrument**: moved out of reject: Accordion

#### history.json
- **A period of history called 'the ___ Age'**: moved out of reject: Tudor Age
- **A historical event with 'Great' in its name**: Great Western Railway (a railway company, not an event)
- **A battle of the English Civil War (1642–51)**: Sedgemoor Heath (no record of an ECW action of this name; Sedgemoor was 1685 and is in reject)


## Is any prompt broken (false premise, ambiguous, out of date, one obvious answer)?

### Takeaway
No record was marked "drop". The closed sets were checked and are still correct as of December 2026: BTS (7), Inside Out emotions (10), Parliament Square statues (12), Bank of England note figures since 1970, SI-unit scientists, Queen Victoria's children, the Twelve Labours and the Nine Worlds. None is out of date and none has only one obvious answer.

### Cited Findings
- Parliament Square still has twelve statues, with Millicent Fawcett (2018) the latest. Recorded in the existing completeness note and not contradicted by anything found in this pass.

### Inferences
- "A villain in an MCU film (before 2026)" accepts Doctor Doom from the 2025 teaser. Avengers: Doomsday opens 18 Dec 2026, so the wording still holds, but recheck it after release.
- "A Pokémon species" now includes the three officially named Gen 10 starters. Recheck in 2027 when Winds and Waves comes out.

### Gaps
- **Suggested matcher change (outside these files)**: add "battle of", "siege of" and "battle" to the filler words, add "castle", "apple", "cheese" and "pasta" as trailing fillers, and handle irregular plurals (mice, geese, oxen, wolves, children, teeth, feet). This fixes the same failures in every set, not only these three. I worked around it here with aliases only for the battles, the Edward I castles and the Aesop animals.
- Not individually source-checked: Thomas engine "Sandy" (a rail speeder in All Engines Go, accepted generously), the Wicked novel-only characters (Nanny, Yackle, Liir and others, accepted because the prompt does not say "musical"), Lightyear's Sox and Izzy under Toy Story, and the long sitcom, ballet, record-label and composer additions.
- The `surnames()` auto-acceptance only fires for prompts matching its PEOPLE regex ("composer", "painter", "leader", "monarch" and so on), so prompts like "A Batman villain" or "A Jedi" rely on the aliases written in the file.
