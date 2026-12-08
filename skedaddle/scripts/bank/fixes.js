// Hand corrections to generated lists, each checked against Wikipedia. Wikidata is good but not
// perfect: it had Australia in ASEAN, Mexico in Mercosur and the Rhine skipping the Netherlands.
//
//   set:    the complete list (country names), replacing what Wikidata said
//   add:    answers Wikidata missed
//   remove: answers that are wrong
//   drop:   a reason to leave the question out entirely

export const ORGS = {
  "A member state of the European Union": ["Austria", "Belgium", "Bulgaria", "Croatia", "Cyprus", "Czech Republic", "Denmark", "Estonia", "Finland", "France", "Germany", "Greece", "Hungary", "Ireland", "Italy", "Latvia", "Lithuania", "Luxembourg", "Malta", "Netherlands", "Poland", "Portugal", "Romania", "Slovakia", "Slovenia", "Spain", "Sweden"],
  "A member country of NATO": ["Albania", "Belgium", "Bulgaria", "Canada", "Croatia", "Czech Republic", "Denmark", "Estonia", "Finland", "France", "Germany", "Greece", "Hungary", "Iceland", "Italy", "Latvia", "Lithuania", "Luxembourg", "Montenegro", "Netherlands", "North Macedonia", "Norway", "Poland", "Portugal", "Romania", "Slovakia", "Slovenia", "Spain", "Sweden", "Turkey", "United Kingdom", "United States"],
  "A member state of ASEAN": ["Brunei", "Cambodia", "Indonesia", "Laos", "Malaysia", "Myanmar", "Philippines", "Singapore", "Thailand", "Vietnam", "Timor-Leste"],
  "A member country of OPEC": ["Algeria", "Republic of the Congo", "Equatorial Guinea", "Gabon", "Iran", "Iraq", "Kuwait", "Libya", "Nigeria", "Saudi Arabia", "United Arab Emirates", "Venezuela"],
  "A member state of the Gulf Cooperation Council": ["Bahrain", "Kuwait", "Oman", "Qatar", "Saudi Arabia", "United Arab Emirates"],
  "A full member of Mercosur": ["Argentina", "Brazil", "Paraguay", "Uruguay", "Venezuela", "Bolivia"],
  "A member of the European Free Trade Association (EFTA)": ["Iceland", "Liechtenstein", "Norway", "Switzerland"],
  "A Nordic country": ["Denmark", "Finland", "Iceland", "Norway", "Sweden"],
  "A country in the G20": ["Argentina", "Australia", "Brazil", "Canada", "China", "France", "Germany", "India", "Indonesia", "Italy", "Japan", "Mexico", "Russia", "Saudi Arabia", "South Africa", "South Korea", "Turkey", "United Kingdom", "United States"],
  "A country in the G7": ["Canada", "France", "Germany", "Italy", "Japan", "United Kingdom", "United States"],
  "A member country of BRICS": ["Brazil", "Russia", "India", "China", "South Africa", "Egypt", "Ethiopia", "Iran", "United Arab Emirates", "Indonesia", "Saudi Arabia"],
  "A member state of the Arab League": ["Algeria", "Bahrain", "Comoros", "Djibouti", "Egypt", "Iraq", "Jordan", "Kuwait", "Lebanon", "Libya", "Mauritania", "Morocco", "Oman", "Palestine", "Qatar", "Saudi Arabia", "Somalia", "Sudan", "Syria", "Tunisia", "United Arab Emirates", "Yemen"],
  "A member country of the Commonwealth of Nations": ["Antigua and Barbuda", "Australia", "Bahamas", "Bangladesh", "Barbados", "Belize", "Botswana", "Brunei", "Cameroon", "Canada", "Cyprus", "Dominica", "Eswatini", "Fiji", "Gabon", "Gambia", "Ghana", "Grenada", "Guyana", "India", "Jamaica", "Kenya", "Kiribati", "Lesotho", "Malawi", "Malaysia", "Maldives", "Malta", "Mauritius", "Mozambique", "Namibia", "Nauru", "New Zealand", "Nigeria", "Pakistan", "Papua New Guinea", "Rwanda", "Saint Kitts and Nevis", "Saint Lucia", "Saint Vincent and the Grenadines", "Samoa", "Seychelles", "Sierra Leone", "Singapore", "Solomon Islands", "South Africa", "Sri Lanka", "Tanzania", "Togo", "Tonga", "Trinidad and Tobago", "Tuvalu", "Uganda", "United Kingdom", "Vanuatu", "Zambia"],
  // The 21 eurozone members (Bulgaria joined in January 2026), plus the six that use the euro without being in the EU.
  "A country that uses the euro": ["Austria", "Belgium", "Bulgaria", "Croatia", "Cyprus", "Estonia", "Finland", "France", "Germany", "Greece", "Ireland", "Italy", "Latvia", "Lithuania", "Luxembourg", "Malta", "Netherlands", "Portugal", "Slovakia", "Slovenia", "Spain", "Andorra", "Monaco", "San Marino", "Vatican City", "Montenegro", "Kosovo"]
};
export const ORG_TOPICS = {
  "A member state of the European Union": "European Union", "A member country of NATO": "NATO", "A member state of ASEAN": "ASEAN",
  "A member country of OPEC": "OPEC", "A member state of the Gulf Cooperation Council": "Gulf Cooperation Council", "A full member of Mercosur": "Mercosur",
  "A member of the European Free Trade Association (EFTA)": "European Free Trade Association", "A Nordic country": "Nordic countries",
  "A country in the G20": "G20", "A country in the G7": "G7", "A member country of BRICS": "BRICS", "A member state of the Arab League": "Arab League",
  "A member country of the Commonwealth of Nations": "Commonwealth of Nations", "A country that uses the euro": "Euro"
};

// Rivers: the countries each one flows through (main stem), from its Wikipedia infobox.
export const RIVERS = {
  "Danube": ["Germany", "Austria", "Slovakia", "Hungary", "Croatia", "Serbia", "Romania", "Bulgaria", "Moldova", "Ukraine"],
  "Nile": ["Egypt", "Sudan", "South Sudan", "Uganda", "Ethiopia", "Tanzania", "Rwanda", "Burundi", "DR Congo", "Kenya", "Eritrea"],
  "Rhine": ["Switzerland", "Liechtenstein", "Austria", "Germany", "France", "Netherlands"],
  "Zambezi River": ["Zambia", "Angola", "Namibia", "Botswana", "Zimbabwe", "Mozambique"],
  "Meuse": ["France", "Belgium", "Netherlands"],
  "Senegal River": ["Guinea", "Mali", "Mauritania", "Senegal"],
  "Amazon River": ["Peru", "Colombia", "Brazil", "Ecuador", "Bolivia"]
};

export const LANGUAGE_ADD = { "Russian": ["Kyrgyzstan"], "Spanish": ["Equatorial Guinea"] };

// Generated questions to leave out, by id, with the reason.
export const DROP = {
  "album-ed-sheeran": "Wikidata misses ÷, = and − (Divide, Equals, Subtract), so the commonest answers would be marked wrong"
};
// Answers to remove from a generated question, by id.
export const REMOVE = {};

// Placement by hand. Readership says how famous a subject is, not whether people can name one of
// its answers, so these generated questions are kept out of tiers they'd play too easy in. A
// question listed here is treated like a hand-written one: it goes in this tier, ordered within it
// by its score. Read the easy tier after every rebuild and add to this.
export const PLACE = {
  // Famous name, but few could name a member, book or film.
  "director-paul-thomas-anderson": "hard",     // recent awards news inflates his readership
  "band-the-velvet-underground": "hard",
  "band-eagles-band": "hard",
  "borders-azerbaijan": "hard",
  "author-ernest-hemingway": "medium",
  "author-fyodor-dostoevsky": "medium",
  "director-david-fincher": "medium",
  "director-robert-zemeckis": "medium",
  "band-n-w-a": "hard",
  "band-the-doors": "medium",
  "band-ac-dc": "medium",
  "band-red-hot-chili-peppers": "hard",
  "band-the-beach-boys": "hard",
  "band-sex-pistols": "medium",
  "band-blackpink": "hard",
  "band-bts": "hard",
  "office-a-vice-president-of-the-united-states": "medium",
  "office-a-prime-minister-of-india": "medium",
  "borders-iran": "medium",
  "borders-venezuela": "medium",
  "borders-georgia": "medium",
  "borders-turkey": "medium",
  "borders-belarus": "medium",
  "borders-kazakhstan": "medium",
  "borders-myanmar": "medium",
  "moon-jupiter": "medium",
  "band-iron-maiden": "hard",
  "band-aerosmith": "hard",
  "band-the-who": "medium",
  "band-the-police": "medium",
  "office-a-pope-since-1900": "medium",
  "borders-syria": "medium",
  "borders-iraq": "medium",
  "borders-lithuania": "medium",
  "borders-serbia": "medium",
  "borders-hungary": "medium",
  "borders-slovakia": "medium",
  "river-danube": "medium",
  "band-wu-tang-clan": "hard",
  "band-muse-band": "hard",
  "director-sam-raimi": "medium",
  "director-jon-favreau": "medium",
  "director-sam-mendes": "medium",
  "nobel-an-american-winner-of-the-nobel-peace-prize": "medium",
  "language-dutch": "medium",                    // Netherlands is the obvious answer, if not a namesake
  // Too hard mid-game for UK players (the owner, 8 December): few could name a member.
  "band-metallica": "hard",
  "band-kiss-band": "hard"
};

// Better wording for a generated prompt, by id.
export const PROMPT = {
  "band-eagles-band": "A member of the Eagles",
  "band-sex-pistols": "A member of the Sex Pistols",
  "band-bee-gees": "A member of the Bee Gees",
  "band-spice-girls": "A member of the Spice Girls",
  "band-kiss-band": "A member of Kiss",
  "office-a-leader-of-the-labour-party-uk": "A leader of the British Labour Party"
};

// "A country that borders X" only for countries most players could place on a map. Readership
// doesn't measure this (the Netherlands' article gets fewer readers than Togo's), so it's a list.
export const FAMILIAR_COUNTRIES = new Set([
  "Albania", "Austria", "Belarus", "Belgium", "Bosnia and Herzegovina", "Bulgaria", "Croatia", "Czech Republic", "Denmark", "Estonia",
  "Finland", "France", "Germany", "Greece", "Hungary", "Ireland", "Italy", "Latvia", "Lithuania", "Luxembourg", "Moldova", "Montenegro",
  "Netherlands", "North Macedonia", "Norway", "Poland", "Portugal", "Romania", "Russia", "Serbia", "Slovakia", "Slovenia", "Spain",
  "Sweden", "Switzerland", "Ukraine", "United Kingdom", "Turkey",
  "United States", "Canada", "Mexico", "Guatemala", "Panama", "Brazil", "Argentina", "Chile", "Peru", "Colombia", "Venezuela", "Bolivia",
  "Ecuador", "Paraguay", "Uruguay",
  "China", "India", "Pakistan", "Afghanistan", "Iran", "Iraq", "Israel", "Syria", "Lebanon", "Jordan", "Saudi Arabia", "Yemen", "Oman",
  "Georgia", "Armenia", "Azerbaijan", "Kazakhstan", "Mongolia", "Nepal", "Bangladesh", "Myanmar", "Thailand", "Vietnam", "Cambodia",
  "Laos", "Malaysia", "North Korea", "South Korea",
  "Egypt", "Libya", "Tunisia", "Algeria", "Morocco", "Sudan", "Ethiopia", "Kenya", "Somalia", "Nigeria", "Ghana", "South Africa",
  "DR Congo", "Tanzania", "Uganda", "Zimbabwe", "Zambia", "Namibia", "Botswana", "Mozambique"
]);
