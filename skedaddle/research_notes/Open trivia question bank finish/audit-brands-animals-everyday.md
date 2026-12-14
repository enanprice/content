# Answer-list audit of brands.json, animals.json and everyday.json (SKEDADDLE open bank, December 2026)

## Method and overall result

### Takeaway
All 136 records were audited: 45 in brands, 45 in animals and 46 in everyday. About 1,320 accepted strings were added across the three sets, either as new answers or as aliases nested under an existing canonical answer: brands +527, animals +356, everyday +439. Five answers were removed as wrong or out of date. About 20 valid answers were moved from reject to accepted. No record was marked "drop". The prompt, ease, knowable, topShare, category and explanation fields are unchanged in every record. No records were removed, and all three files parse as valid JSON. Each record that changed has a dated "Audit Dec 2026" line appended to its completeness note.

### Cited Findings
- The current-affairs checks behind each removal or addition are cited in the per-set sections below.

### Inferences
- Edits were made with a script that normalises text the same way the game matcher does (`skedaddle/shared/match.js`: case, accents, punctuation, "&"/"and", a leading "the", a trailing "s"). An addition that already matched an existing answer was folded in as an alias of it rather than added as a duplicate. A reject string that matched a newly accepted answer was removed from reject automatically.
- I did not add case, accent, punctuation, plural or "and"/"&" variants, because the matcher already forgives them.
- The matcher does not strip brand or maker prefixes, so "Ford Fiesta" will not match "Fiesta". I added prefixed forms only where people commonly type them (for example "Dunlop Green Flash", "Toyota Century", "Parker Jotter"). Other prefixed forms will still be marked wrong.
- After the scripted pass I removed a few aliases that were too loose: "550" and "990" (New Balance), "Chromebook (HP)" and "Nano Banana".

### Gaps
- Most additions are well-established names (product lines, breeds, species, UK chains) taken from general knowledge, not from a fresh web source for each one. I spent web checks only on the items that are time-sensitive or disputed.


## brands.json: what changed

### Takeaway
527 strings added. Fixes: Vencer removed from British car brands (Dutch). Kanada-Ya removed from UK-founded restaurant chains (Japanese). EE, Jessops, Rotary, Bell & Ross and Hohner moved from reject to accepted. Apple list updated for the September 2026 launches. Toyota Century and Austin (SAIC) added where 2026 facts call for them.

### Cited Findings
- Apple announced its first foldable, the iPhone Duo, alongside the iPhone 18 Pro and Pro Max at its September 2026 event. So "iPhone Duo" was added, and iPhone 18 names were added as iPhone aliases. [Source](https://www.techradar.com/tech-events/15-things-we-learned-from-apples-big-iphone-duo-and-iphone-18-pro-launch-from-its-first-ever-foldable-to-new-airpods) [Source](https://www.foxbusiness.com/technology/apple-unveils-first-foldable-iphone-iphone-18-pro-lineup-new-watches-annual-launch-event.amp)
- Toyota made Century a standalone brand at the October 2025 Japan Mobility Show, so it was added to the Japanese car brands. [Source](https://paultan.org/2025/10/29/century-one-of-one-concept-toyotas-flagship-now-a-standalone-brand-to-rival-rolls-royce-and-bentley/) [Source](https://pressroom.toyota.com/toyota-group-previews-future-products-and-brand-direction-at-2025-japan-mobility-show/)
- The Austin trademark is owned by the Chinese firm SAIC Motor, so Austin was added to the Chinese-owned car brands. [Source](https://en.wikipedia.org/wiki/Austin_Motor_Company)
- Kanada-Ya was founded in Yukuhashi, Japan, in 2009, so it is not a UK-founded chain. It was removed and added to reject. [Source](https://www.timeout.com/london/restaurants/kanada-ya) [Source](https://www.mrporter.com/en-my/journal/travel/the-best-ramen-in-london-and-new-york-467790)

### Inferences
- EE has sold own-brand handsets (Kestrel, Harrier, Hawk), so I accepted it as a make of smartphone. Jessops sold own-brand cameras. Rotary and Bell & Ross make Swiss-made watches. Hohner makes guitars as well as harmonicas. All of these were wrongly in reject.
- Vencer is a Dutch maker, so I removed it from British car brands.

Per-prompt changes (alias lists give the canonical answer, then the new aliases in brackets):

- **A device made by Apple**: Added: iPhone Duo / Foldable iPhone; Xserve; Apple III / Apple 3; iPod Hi-Fi; Cinema Display / Apple Cinema Display; Thunderbolt Display; QuickTake / Apple QuickTake; Pippin / Apple Pippin; iSight. New aliases: iPhone (iPhone 18, iPhone 18 Pro, iPhone 18 Pro Max, iPhone 16e, iPhone Plus, iPhone 5c, iPhone 3G); Apple Watch (Apple Watch Ultra, Apple Watch SE); iPod (iPod Mini); iMac (iMac Pro); Power Mac (Power Macintosh, Power Mac G4 Cube, Mac Cube); AirPort (AirPort Express).
- **A make of smartphone**: Added: EE / EE Kestrel / EE Harrier / EE Hawk; Razer; Sonim; AGM; Unihertz; Yota / YotaPhone; Emporia; INQ; Land Rover Explore. New aliases: Google (Nexus, Google Nexus). Moved from reject to accepted: EE.
- **A brand of trainers**: Added: Emerica; Globe; Osiris; Airwalk; Lakai; Dunlop / Green Flash / Dunlop Green Flash; Kangaroos; Patrick. New aliases: Nike (Nike SB, Air Max 90, Air Max 95, Cortez, Blazer, Vapormax); Adidas (Handball Spezial, Forum); Asics (Gel-Kayano, Gel-Lyte); Vans (Old Skool); Converse (Chucks).
- **A film or TV streaming service in the UK (2026)**: Added: Arrow / Arrow Player; HIDIVE. New aliases: Channel 4 (Channel 4 Streaming); Now (Sky Now).
- **A fast-food chain with UK restaurants (2026)**: Added: Chaiiwala; PFC / Perfect Fried Chicken; SFC / Southern Fried Chicken; Kebabish Original. New aliases: McDonald's (Mickey D's, Macdonalds); Domino's (Domino's Pizza).
- **A company that has made a games console**: Added: RCA; Epoch; Pioneer; JVC; Zeebo; Mad Catz; Razer; Tapwave; Interton; GCE / General Consumer Electronics; AtGames; Sinclair / ZX Spectrum Vega; APF Electronics.
- **A brand of headphones**: Added: Urbanista; Jaybird; Harman Kardon; Realme. New aliases: Beats (Powerbeats, Beats Studio, Beats Solo); Bose (QuietComfort).
- **A games console made by Nintendo**: Added: Game Boy Light; iQue Player; Panasonic Q; 64DD; Famicom Disk System. New aliases: SNES (Super Famicom Jr, SNES Jr).
- **A brand of fizzy drink**: Added: R Whites / R. White's / R White's Lemonade; Purdey's; Hartridges; Ben Shaws; Cresta; Quatro; Corona; Moxie; Cheerwine. New aliases: Tango (Cherry Tango, Apple Tango).
- **A toy brand**: Added: Dinky / Dinky Toys; Britains; Subbuteo; Plasticine; He-Man / Masters of the Universe; Kenner; Tamiya; Revell; Wham-O / Frisbee / Hula Hoop; Early Learning Centre / ELC; Chad Valley; Peppa Pig; Bluey; X-Shot; Flair; Golden Bear; Vivid; Bachmann; Tri-ang; Pedigree; Palitoy; Waddingtons; MB Games / Milton Bradley; Jenga; Connect 4 / Connect Four; Buckaroo; Hungry Hippos; Mouse Trap; Guess Who; Twister; Step2; Razor. New aliases: Little Tikes (Cozy Coupe); Fisher-Price (Little People).
- **A car brand that started in Germany**: Added: Goliath; Hansa; Amphicar; StreetScooter; Carlsson; ABT / ABT Sportsline.
- **A brand of laptop**: Added: Advent; Time / Time Computers; Mesh; Novatech; Zoostorm; Viglen; Apricot; RM / Research Machines; Pine64 / Pinebook. New aliases: Schenker (XMG); Huawei (MateBook); HP (EliteBook, ProBook).
- **A brand of deodorant**: Added: Nuud; Denim; Insignia; Blue Stratos; Dr Squatch / Dr. Squatch. New aliases: Lynx (Lynx Apollo, Lynx Excite).
- **A UK mobile phone network (2026)**: New aliases: giffgaff (Giff Gaff).
- **An app made by Google**: Added: Google Wave; Google Buzz; Google Talk / GTalk; SketchUp / Google SketchUp; Google Go; Google Shopping; Google Vids; Google Play Games; Health Connect / Google Health Connect; Live Transcribe; Google AI Studio.
- **A brand of make-up**: Added: Sephora Collection; Dermacol; Kryolan; Snazaroo; Erborian; Nudestix; L.A. Girl / LA Girl; Constance Carroll; Lisa Eldridge; Mary Kay; Oriflame; The Body Shop / Body Shop; KKW Beauty. New aliases: Revolution (I Heart Revolution, Revolution Pro).
- **A brand of energy drink**: Added: Amp / Mountain Dew Amp.
- **An app owned by Meta**: Added: Supernatural; Beat Saber; Onavo; Facebook Moments / Moments; Facebook Camera; Facebook Home; Hello / Facebook Hello; Hobbi. New aliases: Meta AI (Meta AI app).
- **A brand of skincare**: Added: Pond's; Altruist; Neal's Yard Remedies; Dr. Dennis Gross / Dr Dennis Gross; Beauty Pie; Fenty Skin; Botanics / Boots Botanics; Soap & Glory; Banana Boat; Ultrasun; Oilatum; Diprobase; Cetraben. New aliases: The Ordinary (Deciem); La Roche-Posay (LRP); Nivea (Nivea Sun).
- **A brand of shampoo**: Added: Alpecin; Plantur 39 / Plantur; label.m; Selsun; Polytar. New aliases: Pantene (Pantene Pro-V); Head & Shoulders (H&S).
- **A car brand from Japan**: Added: Century / Toyota Century; GR / Gazoo Racing / Toyota Gazoo Racing; Nismo; Dome; Hinomaru.
- **A fashion brand from Italy**: Added: Max&Co / Max and Co; Marella; Falconeri; Isaia; Pomellato; Gas Jeans. New aliases: Kappa (Robe di Kappa); Moschino (Love Moschino).
- **A fashion brand from France**: Added: Dim; Jacadi; Bonpoint; Façonnable; Cacharel; Chevignon; Daniel Hechter; Ted Lapidus; Azzaro.
- **A car brand that started in Britain (whoever owns it now)**: Added: Commer; Karrier; Albion; AEC; Thornycroft; Clyno; Napier; Crossley; Arrol-Johnston; Argyll; Caparo; Riversimple; Arrival. New aliases: Jaguar (Jaguar Land Rover, JLR). Removed: Vencer. Added to reject: Vencer.
- **A Lego theme**: Added: Town / Lego Town; Trains / Lego Trains; Scala / Lego Scala; Paradisa / Lego Paradisa; Galaxy Squad / Lego Galaxy Squad; Alien Conquest / Lego Alien Conquest; Space Police / Lego Space Police; Mars Mission / Lego Mars Mission; Life on Mars / Lego Life on Mars; Blacktron / Lego Blacktron; Ice Planet / Lego Ice Planet / Ice Planet 2002; M-Tron / Lego M-Tron; Kingdoms / Lego Kingdoms; Knights' Kingdom / Lego Knights' Kingdom; Model Team / Lego Model Team; Modular Buildings / Lego Modular Buildings / Modulars; Seasonal / Lego Seasonal; Primo / Lego Primo; Explore / Lego Explore; Factory / Lego Factory; Bricks & More / Lego Bricks & More. New aliases: Minifigures (Collectible Minifigures, CMF); Harry Potter (Wizarding World, Lego Wizarding World, Fantastic Beasts); Space (Classic Space, Lego Classic Space); Wild West (Western, Lego Western).
- **A brand of camera**: Added: Diana; Graflex; Bolex; Hanimex; Prinz; Jessops; SJCAM; Garmin; Minox; Zorki; Exakta / Ihagee; Bell & Howell. New aliases: Sony (Cyber-shot); Canon (PowerShot, IXUS); Nikon (Coolpix, Nikkormat); Kodak (Brownie, Box Brownie, Instamatic); Polaroid (Impossible Project). Moved from reject to accepted: Jessops.
- **A car model made by Ford**: Added: P100; Taunus. New aliases: Fiesta (XR2, Fiesta XR2); Escort (XR3i, XR3, Escort XR3i, RS Turbo, Escort Mexico); Sierra (Sapphire, Sierra Sapphire, XR4i, XR4x4); Cortina (Lotus Cortina); F-150 (F-250, F-350); Model T (Tin Lizzie).
- **A make of motorbike**: Added: Yezdi; Lifan; Zongshen; Loncin; Haojue; Garelli; Motobécane / Mobylette; Solex / VéloSolex. New aliases: SYM (Sanyang).
- **A brand of vacuum cleaner**: Added: Polti; Rainbow. New aliases: Henry (Charles, Harry); Ecovacs (Deebot).
- **A brand of pen**: Added: Fisher / Fisher Space Pen; Montegrappa; Omas. New aliases: Parker (Parker Jotter).
- **A brand of bottled water**: Added: Aqua Pura; Thirsty Planet; One Water; Ashbeck; Saskia.
- **A restaurant chain that started in the UK**: Added: The Ivy / Ivy / Ivy Collection; Cosy Club; Loungers; Giggling Squid; Comptoir Libanais; Pho; Boston Tea Party; BrewDog; Revolution; Chaiiwala; Creams; Kaspa's; Heavenly Desserts; Strada; Chick King. Removed: Kanada-Ya. Added to reject: Kanada-Ya.
- **A car brand with an animal on its badge (past or present)**: Added: Morris; Baojun; Iso / Iso Rivolta; GAZ / Volga; Eagle.
- **A brand of outdoor clothing (for hiking or camping)**: Added: Go Outdoors. New aliases: Quechua (Forclaz).
- **A brand of printer**: Added: Casio; Seiko; Fujitsu; NEC. New aliases: Canon (Pixma, Selphy); HP (LaserJet, DeskJet, OfficeJet); Epson (EcoTank, Stylus).
- **A brand of squash (the drink)**: Added: Quosh; Thorncroft.
- **A sportswear brand founded in the UK**: Added: Gray-Nicolls; Gunn & Moore / GM; Grays; Rapha; Le Col; dhb; Endura; Glenmuir; Prostar; Rhino.
- **A watch brand from Switzerland**: Added: Rotary; Bell & Ross; Ball; Chronoswiss; Ernest Borel; Zodiac. Moved from reject to accepted: Rotary; Bell & Ross.
- **A brand of hairdryer or hair straighteners**: Added: Pifco; Valera.
- **A car brand from France**: Added: Mobilize; Secma. New aliases: Panhard (Panhard et Levassor); Talbot (Talbot-Lago).
- **A brand of electric guitar**: Added: Hohner; Vigier. New aliases: Fender (Jazzmaster, Jaguar, Mustang, Precision Bass, Jazz Bass); Gibson (ES-335, Firebird). Moved from reject to accepted: Hohner.
- **A company that designs or makes computer chips**: Added: ATI; 3dfx; S3; Matrox; MOS Technology; Signetics; Freescale; LSI; Nexperia; Alphawave; Pragmatic Semiconductor; XMOS; Espressif; YMTC / Yangtze Memory; CXMT / ChangXin Memory; Winbond; Mobileye.
- **A car brand owned by a Chinese company (2026)**: Added: Austin.
- **A brand of bicycle**: Added: On-One; Calibre; Voodoo; Pendleton; Time; BH; Falcon. New aliases: Raleigh (Chopper, Grifter, Burner).
- **A brand of tennis racket**: Added: Ektelon; Grays. New aliases: Dunlop (Maxply).

### Gaps
- Vencer being Dutch is from my own knowledge; I did not verify it on the web this session.
- O2 is still rejected as a phone make, even though O2 sold XDA-branded handsets. Arguably it should be accepted in the same way as EE.
- I did not re-check who owns Morris and Wolseley in 2026, so they were not added to the Chinese-owned car brands.
- Small kit-car makers and niche Lego themes may still be missing.

## animals.json: what changed

### Takeaway
356 strings added. The collective-noun list now includes every term in Wikipedia's list of terms of venery. Several valid answers were moved out of reject: "daddy long legs" (spider), musk deer, mouse deer, chevrotain, and "bunch" and "crowd" (collective nouns). Breed and species lists were widened with common names and short forms, such as Camargue, Doxie and Pewit. No wrong answers needed removing.

### Cited Findings
- Terms such as cauldron (bats), scold (jays), nuisance (cats), rafter (turkeys), clattering (choughs), pitying (doves), badling (ducks) and kit (pigeons), and about 90 more, are attested in Wikipedia's list of terms of venery. All of them were added. [Source](https://en.wikipedia.org/wiki/List_of_English_terms_of_venery,_by_animal)

### Inferences
- "Daddy long legs" is a common UK name for the cellar spider (Pholcus), so I accepted it as a spider. It was in reject, presumably to catch crane flies.
- I made Musk deer, mouse deer and chevrotain acceptable on the deer prompt. They are deer-like ruminants that are widely called deer.
- I accepted "Norwegian Blue" nowhere and added it to reject as a parrot: it is the fictional bird from the Monty Python sketch.
- Racehorse and Hunter were added to reject for the horse-breed prompt, because they are types of horse, not breeds.
- Three Wikitext artefacts in existing answers were split into a clean canonical name plus alias ("Somali crow (dwarf raven)", "Husumer or Danish Protest pig", "Chiangmai Blackpig a.k.a. MooDum Chiangmai").

Per-prompt changes (alias lists give the canonical answer, then the new aliases in brackets):

- **A breed of dog**: Added: Chug; Xoloitzcuintli / Xolo / Mexican Hairless; Jackahuahua; Gun dog; Sighthound. New aliases: Jack Russell Terrier (JRT); Dachshund (Doxie); Greyhound (Iggy); Scottish Deerhound (Deerhound); Pointer (GSP); Bedlington Terrier (Bedlington); Old English Sheepdog (Dulux dog); Australian Kelpie (Kelpie); Pyrenean Mountain Dog (Great Pyrenees); Nova Scotia Duck Tolling Retriever (Toller); Miniature Pinscher (Min Pin); Chinese Crested Dog (Chinese Crested).
- **A word for a baby animal**: Added: Puffling; Peachick; Eft; Grilse; Shearling; Stirk; Cosset; Wriggler; Naiad; Cheeper; Flapper. New aliases: Hogget (Hogg, Teg).
- **A kind of dinosaur**: Added: Ankylosaur; Dromaeosaur; Stegosaur.
- **A kind of snake**: Added: Constrictor. New aliases: Grass snake (Ringed snake).
- **A wild mammal found in Britain**: Added: Alcathoe bat. New aliases: Wood mouse (Long-tailed field mouse); Pipistrelle (Nathusius' pipistrelle); Long-eared bat (Grey long-eared bat).
- **An animal that hibernates**: Added: Pygmy possum / Mountain pygmy possum. New aliases: Dormouse (Garden dormouse).
- **A kind of whale or dolphin**: New aliases: Bottlenose dolphin (Bottlenose); Amazon river dolphin (Pink dolphin); Risso's dolphin (Grampus); Beluga (Sea canary).
- **A rodent (rabbits don't count)**: Added: Acouchi; Anomalure / Scaly-tailed squirrel; Spiny rat; Chinchilla rat; Grasshopper mouse. New aliases: Gerbil (Mongolian gerbil); Hamster (Chinese hamster, Russian dwarf hamster).
- **A plant that's also a girl's name**: Added: Angelica; Tansy; Maple; Cassia; Rue; Liana.
- **A sea creature with tentacles**: Added: Tube worm / Christmas tree worm. New aliases: Squid (Bobtail squid).
- **A tree that grows wild in Britain**: Added: Tree of heaven. New aliases: Willow (Sallow); Strawberry tree (Arbutus).
- **A collective noun for a group of animals**: Added: Cauldron; Gulp; Scold; Nuisance; Rafter; Peep; Quiver; Clattering; Deceit; Desert; Pitying; Piteousness; Badling; Plump; Confusion; Cowardice; Kit; Horde; Flutter; Grist; Cluster; Pit; Slither; Fling; Squadron; Clutch; Bunch; Crowd; Family; Armoury; Bike; Bivouac; Protection; Coffle; Flange; Camp; Erst; Radiance; Conclave; College; Pillow; Menace; Rangale; Comedy; Arc; Cote; Waddling; Safe; Sore; Embarrassment; Corps; Chevron; Whoop; Rasp; Flick; Aerie; Boil; Staff; Field; Stable; Shadow; Fluther; Smuth; Court; Tyranny; Coronation; Convergence; Lepe; Sawt; Suit; Delegation; Eclipse; Busyness; Passel; Roost; Scoop; Tuxedo; Aurora; Celebration; Town; Grumble; Wrack; Nursery; Escargatoire; Rout; Ball; Asteroid; Galaxy; Volt; Sneak; Improbability; Wisdom; Cohort; Lamentation; Dam; Fluffle; Harem. Moved from reject to accepted: Bunch; Crowd.
- **A kind of shark**: New aliases: Cookiecutter shark (Cookiecutter); Sixgill shark (Bluntnose sixgill shark, Sixgill); Smoothhound (Smooth-hound); Sand tiger shark (Grey nurse); Whitetip shark (Whitetip); Sevengill shark (Sevengill, Broadnose sevengill shark); Dogfish (Rough hound, Huss, Rock salmon).
- **A bird of prey**: New aliases: White-tailed eagle (Ern); Kestrel (Windhover).
- **A bird that can't fly**: New aliases: Kakapo (Owl parrot); Yellow-eyed penguin (Hoiho).
- **A kind of monkey (apes don't count)**: Added: Golden monkey; Organ grinder monkey. New aliases: Patas monkey (Patas); Crested macaque (Crested black macaque); Baboon (Hamadryas, Chacma); Proboscis monkey (Proboscis); Silvery lutung (Silvered leaf monkey); Howler monkey (Red howler).
- **A kind of spider**: Added: St Andrew's cross spider; Long-jawed orb weaver / Stretch spider; Happy face spider; Assassin spider / Pelican spider; Funnel weaver; Arrowhead spider; Spiny-backed orb weaver. New aliases: Daddy long-legs spider (Daddy long legs, Daddy longlegs); False widow (Cupboard spider). Moved from reject to accepted: Daddy long legs.
- **A breed of cat**: Added: Scottish Straight; Seychellois. New aliases: Scottish Fold (Highland Fold); Persian (Chinchilla, Chinchilla Persian).
- **A kind of deer**: Added: Musk deer; Mouse deer / Chevrotain. New aliases: Roe deer (Roebuck). Moved from reject to accepted: Musk deer; Mouse deer; Chevrotain.
- **A kind of lizard**: Added: Sungazer; Perentie; Crocodile skink; Galliwasp; Spiny-tailed iguana / Ctenosaur; Leopard lizard. New aliases: Thorny devil (Moloch); Skink (Blue-tongued lizard, Sleepy lizard).
- **A cereal crop grown for its grain**: New aliases: Maize (Popcorn); Rice (Brown rice, Jasmine rice, Arborio, Black rice); Emmer (Farro); Barley (Pearl barley).
- **A marsupial**: New aliases: Bettong (Woylie, Boodie); Wallaby (Mala); Dunnart (Marsupial mouse).
- **A kind of parrot**: New aliases: Salmon-crested cockatoo (Moluccan cockatoo); White cockatoo (Umbrella cockatoo); Pink cockatoo (Major Mitchell); Jandaya parakeet (Jenday conure); Bourke's parrot (Bourke's parakeet). Added to reject: Norwegian Blue.
- **A kind of mushroom or other fungus**: Added: Snow fungus / Tremella; Webcap / Deadly webcap; Dry rot; Wet rot; Cramp balls / King Alfred's cakes; False morel; Blusher; Cloud ear. New aliases: King oyster (King trumpet).
- **A crustacean**: Added: Water louse / Hoglouse; Sea slater; Cyclops.
- **A breed of horse or pony**: Added: Oldenburg; KWPN; Belgian; Brabant; Ardennes; Drum horse; Spotted pony. New aliases: Gypsy cob (Tinker); Mongolian Horse (Mongolian); Camargue horse (Camargue); Criollo horse (Criollo); Noriker horse (Noriker); Barb horse (Barb); Shetland pony (Mini Shetland, Miniature Shetland); Welsh pony (Section A). Added to reject: Racehorse; Hunter.
- **A kind of turtle or tortoise**: Added: Padloper / Speckled padloper; Reeves' turtle; Chicken turtle; Spider tortoise. New aliases: Alligator snapping turtle (Alligator snapper).
- **A kind of frog or toad**: Added: Yellow-bellied toad; Fowler's toad; Asian toad. New aliases: Cane toad (Giant toad); Poison dart frog (Poison frog).
- **A kind of beetle**: Added: Mountain pine beetle / Pine beetle; Drugstore beetle / Biscuit beetle; Thick-legged flower beetle; Green tiger beetle. New aliases: Soldier beetle (Sailor beetle).
- **A kind of ant**: Added: Meat ant; Green-head ant; Amazon ant; Cornfield ant. New aliases: Army ant (Soldier ant).
- **A flower that grows from a bulb**: Added: Tigridia / Tiger flower; Eremurus / Foxtail lily; Lachenalia / Cape cowslip; Haemanthus / Blood lily. New aliases: Daffodil (Paperwhite); Nerine (Guernsey lily); Triteleia (Brodiaea); Star of Bethlehem (Ornithogalum); Crocus (Saffron crocus); Agapanthus (Lily of the Nile); Scilla (Siberian squill); Bluebell (Spanish bluebell, English bluebell).
- **A kind of pig (wild or farm breed)**: New aliases: Oxford Sandy and Black (Plum pudding pig, OSB); Wild boar (Wild pig).
- **A mollusc**: Added: Moon snail. New aliases: Sea butterfly (Sea angel); Squid (Vampire squid, Giant squid).
- **A breed of cattle**: Added: North Devon. New aliases: Highland (Highland cattle, Hairy cow).
- **A kind of duck**: New aliases: Eider (Eider duck).
- **A bird in the crow family, other than a crow**: New aliases: Jay (Whisky jack).
- **A wading bird**: Added: Spotted redshank; Curlew sandpiper; Wood sandpiper. New aliases: Lapwing (Pewit); Stork (Adjutant stork).
- **A kind of seal**: New aliases: Leopard seal (Sea leopard); Elephant seal (Sea elephant); Hooded seal (Bladdernose).
- **A freshwater fish found wild in Britain**: New aliases: Trout (Sewin, Peal, Ferox trout); Salmon (Grilse).
- **A breed of rabbit**: Added: Checkered Giant; Britannia Petite; Lilac; Crème d'Argent; Mini Satin; Plush Lop; Sallander. New aliases: Chinchilla (Giant Chinchilla, American Chinchilla).
- **A flatfish**: Added: Sanddab / Pacific sanddab. New aliases: Megrim (Whiff); Lemon sole (Lemon dab); Witch (Grey sole); Sole (Slip sole).
- **A breed of sheep**: Added: Devon and Cornwall Longwool / Devon & Cornwall Longwool. New aliases: Navajo-Churro sheep (Navajo-Churro); Barbados Blackbelly sheep (Barbados Blackbelly); Scottish Blackface (Black-faced sheep).

### Gaps
- I left the antelope prompt unchanged. Pronghorn and chamois are still rejected, and I did not re-verify that those rejections are right.
- Fluffle (rabbits) and harem (seals) are popular usage rather than traditional venery terms, but I accepted them anyway.

## everyday.json: what changed

### Takeaway
439 strings added. Fixes: Jack's removed from UK supermarkets trading in 2026 (closed 2022). Co-op Gro removed from premium own-brand ranges (it is a vegan range). GP and the one-off royal bank holidays moved from reject to accepted. I added the abbreviations people type for army ranks, imperial units and tax names. I added former names for government departments and banks, and the Salt and Amethyst wedding anniversaries.

### Cited Findings
- Tesco closed or converted all Jack's stores by March 2022, so I removed Jack's from the UK supermarket chains trading in 2026 and added it to reject. [Source](https://en.wikipedia.org/wiki/Jack%27s_(store)) [Source](https://www.retailgazette.co.uk/blog/2022/01/tesco-closes-counters-at-317-stores-and-axes-discount-chain-jacks/)
- Amazon said in September 2025 that it would close its UK Fresh stores, but online grocery continues. Amazon Fresh was kept on the 2026 supermarket list. [Source](https://www.engadget.com/amazon-is-closing-all-fresh-grocery-stores-in-the-uk-195200222.html) [Source](https://www.grocerydive.com/news/amazon-whole-foods-market-uk-store-closures-ecommerce-grocery-delivery-perishables/760989/)
- The wedding anniversary table includes salt, amethyst and fine linen among its listed gifts, so all three were added. [Source](https://en.wikipedia.org/wiki/Wedding_anniversary)

### Inferences
- GPs work in hospitals (GP trainees on hospital rotations, and GPs in A&E or urgent care), so I removed GP from reject for the hospital-job prompt.
- The prompt asks for UK bank holidays. One-off coronation, jubilee and state-funeral holidays were real UK bank holidays, so I accepted them.
- Co-op Gro is a vegan range, not a premium tier, so it was removed and added to reject, along with "Gro". I added Waitrose 1 as a premium range.
- I added "Ten bob" and "Ten shilling note" to reject for the pre-decimal coin prompt, because they were notes, not coins.

Per-prompt changes (alias lists give the canonical answer, then the new aliases in brackets):

- **A GCSE subject**: Added: Learning for Life and Work / LLW; Government and Politics / Politics. New aliases: Combined Science (Separate Sciences, Single Science).
- **A kitchen appliance**: Added: Coffee grinder / Grinder / Spice grinder; Mincer / Meat grinder; Electric knife; Vacuum sealer; Teasmade / Tea maker; Warming drawer; Toaster oven / Mini oven; Steam oven; Food slicer. New aliases: Microwave (Combi microwave); Fridge (Larder fridge, American fridge freezer).
- **A job in a hospital**: Added: GP / General practitioner; General surgeon; Vascular surgeon; ENT surgeon; Trauma surgeon; Transplant surgeon; Paediatric surgeon; Maxillofacial surgeon / Dental surgeon; Perfusionist; Ward host / Ward hostess / Housekeeper; Sterile services technician / Decontamination technician; Clinical coder; Psychotherapist; Bed manager. New aliases: Junior doctor (Senior house officer, SHO, Intern, Resident); Doctor (Hospital doctor, A&E doctor, Emergency doctor, Locum); Cardiac surgeon (Heart surgeon); Neurosurgeon (Brain surgeon); Orthopaedic surgeon (Orthopedic surgeon); Paediatrician (Pediatrician); Anaesthetist (Anesthetist); Nurse (Staff nurse, Senior nurse, Agency nurse, Mental health nurse, Paediatric nurse); Radiographer (Therapeutic radiographer, Radiotherapist).
- **A UK supermarket chain (trading in 2026)**: New aliases: Asda (Asda Express). Removed: Jack's. Added to reject: Jack's.
- **A part of a bicycle**: Added: Dynamo; Groupset; Hub gear / Hub gears / Sturmey-Archer; Mudflap. New aliases: Wheel (Front wheel, Back wheel, Rear wheel); Brake lever (Brake hoods, Hoods); Handlebars (Drop bars, Drops); Pannier rack (Saddlebag, Seat bag); Derailleur (Rear derailleur, Front derailleur); Gear shifter (Brifters, STI); Pedal (Clipless pedals).
- **A hairstyle**: Added: Pageboy; Ducktail / DA / Duck's arse; Tonsure; Jellyfish haircut / Jellyfish cut; Octopus cut; Weave / Sew-in; Silk press; Afro puffs / Afro puff / Puff. New aliases: Bob (Bixie, French bob, Italian bob, Blunt bob); Plait (Fulani braids, Goddess braids, Ghana braids, Waterfall braid, Rope braid, Crochet braids, Bubble braids); Twists (Senegalese twists, Passion twists); Dreadlocks (Faux locs, Sisterlocks); Finger waves (Marcel wave); Ponytail (Bubble ponytail).
- **A kind of house or home in the UK**: Added: Link-detached / Link detached; Bothy; Shepherd's hut; Loft apartment / Loft / Warehouse conversion; Blackhouse; Mansion block. New aliases: Flat (Garden flat, Basement flat); Terraced (Two-up two-down, Through terrace).
- **One of the six main world religions in RE**: New aliases: Hinduism (Sanatana Dharma, Hindu Dharma).
- **A kind of hat**: Added: Mob cap; Nightcap / Night cap; Taqiyah; Patka; Chullo / Earflap hat / Peruvian hat; Cossack hat / Papakha; Coonskin cap / Davy Crockett hat; Swimming cap / Swim cap / Bathing cap; Shower cap; Wimple; Zucchetto; Biretta; Custodian helmet / Policeman's helmet / Bobby's helmet; Easter bonnet. New aliases: Fascinator (Hatinator); Top hat (Topper); Mortarboard (Graduation cap); Crown (Coronet, Diadem); Beanie (Pom-pom hat).
- **A fabric or material for clothes**: Added: Oilskin; Alcantara; Cordura; Softshell; Winceyette / Wincyette; Crimplene; Bri-nylon; Terylene / Dacron; Boiled wool; Net / Netting; Teddy / Teddy fleece / Borg; Velveteen; Scuba; Ponte; Rib / Ribbed knit; Broderie anglaise; Tana lawn; Pashmina. New aliases: Corduroy (Cord); Cotton (Egyptian cotton, Brushed cotton); Faux leather (PU leather, Vegan leather); Velvet (Crushed velvet).
- **A coffee drink on a café menu**: Added: Cafe creme / Café crème; Cortadito; Cafe de olla; Shaken espresso / Iced shaken espresso. New aliases: Espresso (Short black); Red eye (Black eye, Dead eye).
- **A UK mobile phone network**: Added: Slice Mobile; Post Office Mobile.
- **A BBC TV channel, past or present**: Added: BBC Two Wales / BBC 2W / BBC2 Wales; BBC One Scotland; BBC Two Northern Ireland.
- **A UK bank holiday (any part of the UK)**: Added: Coronation bank holiday / Coronation; Jubilee bank holiday / Jubilee / Platinum Jubilee; State funeral / Queen's funeral.
- **A shade of blue**: Added: French blue / Bleu de France; Dusty blue / Dusky blue; Han blue; Hague blue; Stiffkey blue. New aliases: Sea blue (Marine).
- **A UK bank or building society**: Added: Tandem; Vanquis; Hodge; Martins Bank; Williams & Glyn's; Birmingham Midshires; Bristol & West; Portman; NS&I / National Savings / National Savings and Investments. New aliases: Danske Bank (Northern Bank); TSB (Trustee Savings Bank).
- **A rank in today's British Army**: Added: Drummer; Piper; Bugler. New aliases: Sergeant (Sgt, Sarge); Corporal (Cpl); Lance Corporal (L/Cpl, Lance Jack); Lieutenant (Lt); Captain (Capt); Major (Maj); Colonel (Col); Brigadier (Brig); General (Gen); Private (Pte).
- **A Japanese car brand**: Added: Toyopet; Kurogane; Hope Star; Cony.
- **A pattern on fabric or clothes**: Added: Chalk stripe; Hoops / Hooped / Rugby stripe; Puppytooth; Intarsia; Jacquard; Brocade; Monogram. New aliases: Tartan (Black Watch, Royal Stewart).
- **A font (typeface)**: Added: Satoshi; Geist; Atkinson Hyperlegible; Coolvetica; Highway Gothic; Twinkl Cursive. New aliases: Johnston (New Johnston).
- **An imperial unit of measurement**: Added: Scruple; Pottle; Tod; Nail. New aliases: Pound (lb); Ounce (oz); Hundredweight (cwt); Foot (ft).
- **A UK discount shop chain (not a supermarket)**: Added: Homesense. New aliases: The Original Factory Shop (The Factory Shop).
- **A UK airline, past or present**: Added: Imperial Airways; Cambrian Airways; Silver City Airways; Channel Express; GB Airways; British Mediterranean Airways; Caledonian Airways; British Island Airways; British World Airlines; British Regional Airlines; Air Atlantique.
- **A British slang word for money**: Added: Ayrton Senna / Ayrton; Carpet; Squids / Squid; Coin; Large.
- **A Russell Group university**: New aliases: Birmingham (Birmingham University); Bristol (Bristol University); Edinburgh (Edinburgh University); Exeter (Exeter University); Glasgow (Glasgow University); Leeds (Leeds University); Liverpool (Liverpool University); Manchester (Manchester University); Nottingham (Nottingham University); Sheffield (Sheffield University); Southampton (Southampton University); Warwick (Warwick University); York (York University); Cardiff (Cardiff Uni); Queen Mary (QM).
- **A UK national newspaper, past or present**: Added: The New Day; Daily News; Wales on Sunday; Sunday Life. New aliases: The Guardian (Manchester Guardian).
- **A job title ending in '-ician'**: Added: Cybernetician; Systematician. New aliases: Technician (Lab technician, Dental technician, Pharmacy technician, IT technician, Sound technician); Electrician (Auto electrician).
- **A UK shop chain with '&' in its name**: Added: Selfridges & Co / Selfridges; Bird & Blend; Slug & Lettuce; Burger & Lobster; Patty & Bun; Hawes & Curtis; Crockett & Jones; New & Lingwood; Konditor & Cook.
- **A gift in 'The Twelve Days of Christmas'**: New aliases: Turtle doves (Two turtle doves); French hens (Three French hens); Calling birds (Four calling birds, Four colly birds); Geese a-laying (Six geese a-laying); Swans a-swimming (Seven swans a-swimming, Seven swans); Maids a-milking (Eight maids a-milking); Ladies dancing (Nine ladies dancing); Lords a-leaping (Ten lords a-leaping); Pipers piping (Eleven pipers piping); Drummers drumming (Twelve drummers drumming).
- **A rank of the British peerage**: Added: Lord of Parliament / Lady of Parliament.
- **A part of a church building**: Added: Ambo; Easter sepulchre; Hymn board; Bench end / Poppyhead; Roof / Hammerbeam roof. New aliases: Rood screen (Rood loft); Altar (Communion table, Holy table); Font (Baptismal font); Stained glass (Lancet window).
- **A tax or duty in the UK today**: Added: Tonnage tax. New aliases: Income tax (PAYE); Inheritance tax (IHT); Insurance premium tax (IPT); National Insurance (Employer's National Insurance).
- **A Jewish festival or holy day**: Added: Fast of the Firstborn / Ta'anit Bechorot; Shushan Purim; Chol HaMoed; Sigd; Mimouna; Yom Ha'atzmaut / Israel Independence Day; Yom HaZikaron; Yom Yerushalayim / Jerusalem Day. New aliases: Rosh Hashanah (Yom Teruah, Feast of Trumpets); Passover (Feast of Unleavened Bread); Sukkot (Feast of Booths); Tu BiShvat (New Year for Trees).
- **A medical specialist whose title ends '-ologist'**: Added: Clinical neurophysiologist / Neurophysiologist; Histologist; Stomatologist; Lymphologist. New aliases: Oncologist (Radiation oncologist, Clinical oncologist, Medical oncologist); Pulmonologist (Respirologist); Radiologist (Interventional radiologist); Psychologist (Clinical psychologist).
- **A material for a traditional wedding anniversary**: Added: Salt; Amethyst. New aliases: Linen (Fine linen).
- **A pre-decimal British coin other than the penny**: New aliases: Crown (Five shillings, Five bob); Florin (Two bob bit); Threepence (Brass threepence, Silver threepence). Added to reject: Ten bob; Ten shilling note.
- **An award in the UK honours system**: Added: Elizabeth Emblem; Distinguished Service Medal / DSM; Conspicuous Gallantry Medal / CGM; Distinguished Conduct Medal / DCM; Air Force Medal / AFM; Coronation Medal / King's Coronation Medal; Jubilee Medal / Platinum Jubilee Medal; Order of the British Empire. New aliases: Order of the Garter (Knight of the Garter).
- **A UK government department (as of 2026)**: New aliases: Department for Environment, Food and Rural Affairs (MAFF, Ministry of Agriculture); Department for Work and Pensions (Department of Social Security, DSS); Department for Education (DCSF, Department for Education and Skills); Department for Energy Security and Net Zero (DECC, Department of Energy and Climate Change); Department for Business, Innovation, Science and Trade (DTI, Department of Trade and Industry).
- **A university degree, by its letters**: Added: BCom / BComm; BTech; BOptom; MOptom; BChD; BVMS; BScEcon; DCL; DO; DPT; MBiochem / MBioch; MNurs; BPharm.
- **A UK supermarket's premium own-brand range**: New aliases: No.1 (Waitrose 1). Removed: Co-op Gro. Added to reject: Co-op Gro; Gro.

### Gaps
- I did not verify Bulgaria's euro adoption in January 2026 in this pass; it may affect other sets.
- These existing claims were left unverified:
  - The closure of BBC Three or BBC Scotland, in an existing completeness note.
  - The DBT/DSIT 2026 merge, which only affects which name is canonical.
  - Russell Group membership in 2026.
  - "Sainsbury's Inspired to Cook", "Waitrose Signature" and "Finest Signature", which I kept as accepted premium ranges without checking.

## Records marked "drop"

### Takeaway
None. Every prompt in the three sets has a workable, multi-answer premise as of December 2026. Two pairs of near-duplicate prompts across sets are worth flagging to the editor, but neither is broken.

### Cited Findings
- None needed: no drop was made.

### Inferences
- These pairs ask nearly the same thing: brands "A UK mobile phone network (2026)" and everyday "A UK mobile phone network"; brands "A car brand from Japan" and everyday "A Japanese car brand". I partly synced their answer lists. If both prompts in a pair go live, players will see near-identical games.
- The energy-drink record already carries a flag about the UK under-16 sales ban in its notes. The prompt still works, so I did not drop it.

### Gaps
- I did not check scheduling, so I can't say whether the duplicate pairs are scheduled close together.
