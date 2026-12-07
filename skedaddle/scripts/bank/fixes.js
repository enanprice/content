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
export const DROP = {};
// Answers to remove from a generated question, by id.
export const REMOVE = {};
