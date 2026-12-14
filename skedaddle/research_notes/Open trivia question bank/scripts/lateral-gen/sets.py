import re
# Country set: 193 UN members + Vatican City, Palestine (UN observers) + Kosovo, Taiwan + the four UK nations.
# Each entry: list of accepted English names in common UK use (first = shown).
COUNTRIES = [
["Afghanistan"],["Albania"],["Algeria"],["Andorra"],["Angola"],["Antigua and Barbuda","Antigua"],["Argentina"],["Armenia"],
["Australia"],["Austria"],["Azerbaijan"],["Bahamas","The Bahamas"],["Bahrain"],["Bangladesh"],["Barbados"],["Belarus"],["Belgium"],
["Belize"],["Benin"],["Bhutan"],["Bolivia"],["Bosnia and Herzegovina","Bosnia"],["Botswana"],["Brazil"],["Brunei"],["Bulgaria"],
["Burkina Faso"],["Burundi"],["Cape Verde","Cabo Verde"],["Cambodia"],["Cameroon"],["Canada"],["Central African Republic"],["Chad"],
["Chile"],["China"],["Colombia"],["Comoros"],["Republic of the Congo","Congo","Congo-Brazzaville"],
["DR Congo","Democratic Republic of the Congo","DRC","Congo-Kinshasa"],["Costa Rica"],["Ivory Coast","Cote d'Ivoire"],["Croatia"],
["Cuba"],["Cyprus"],["Czechia","Czech Republic"],["Denmark"],["Djibouti"],["Dominica"],["Dominican Republic"],
["East Timor","Timor-Leste"],["Ecuador"],["Egypt"],["El Salvador"],["Equatorial Guinea"],["Eritrea"],["Estonia"],["Eswatini","Swaziland"],
["Ethiopia"],["Fiji"],["Finland"],["France"],["Gabon"],["Gambia","The Gambia"],["Georgia"],["Germany"],["Ghana"],["Greece"],["Grenada"],
["Guatemala"],["Guinea"],["Guinea-Bissau"],["Guyana"],["Haiti"],["Honduras"],["Hungary"],["Iceland"],["India"],["Indonesia"],["Iran"],
["Iraq"],["Ireland","Republic of Ireland","Eire"],["Israel"],["Italy"],["Jamaica"],["Japan"],["Jordan"],["Kazakhstan"],["Kenya"],
["Kiribati"],["Kuwait"],["Kyrgyzstan"],["Laos"],["Latvia"],["Lebanon"],["Lesotho"],["Liberia"],["Libya"],["Liechtenstein"],["Lithuania"],
["Luxembourg"],["Madagascar"],["Malawi"],["Malaysia"],["Maldives"],["Mali"],["Malta"],["Marshall Islands"],["Mauritania"],["Mauritius"],
["Mexico"],["Micronesia"],["Moldova"],["Monaco"],["Mongolia"],["Montenegro"],["Morocco"],["Mozambique"],["Myanmar","Burma"],["Namibia"],
["Nauru"],["Nepal"],["Netherlands","Holland"],["New Zealand"],["Nicaragua"],["Niger"],["Nigeria"],["North Korea"],
["North Macedonia","Macedonia"],["Norway"],["Oman"],["Pakistan"],["Palau"],["Panama"],["Papua New Guinea"],["Paraguay"],["Peru"],
["Philippines"],["Poland"],["Portugal"],["Qatar"],["Romania"],["Russia"],["Rwanda"],["St Kitts and Nevis","Saint Kitts and Nevis"],
["St Lucia","Saint Lucia"],["St Vincent and the Grenadines","Saint Vincent and the Grenadines"],["Samoa"],["San Marino"],
["Sao Tome and Principe"],["Saudi Arabia"],["Senegal"],["Serbia"],["Seychelles"],["Sierra Leone"],["Singapore"],["Slovakia"],["Slovenia"],
["Solomon Islands"],["Somalia"],["South Africa"],["South Korea"],["South Sudan"],["Spain"],["Sri Lanka"],["Sudan"],["Suriname"],
["Sweden"],["Switzerland"],["Syria"],["Tajikistan"],["Tanzania"],["Thailand"],["Togo"],["Tonga"],["Trinidad and Tobago"],["Tunisia"],
["Turkey","Turkiye"],["Turkmenistan"],["Tuvalu"],["Uganda"],["Ukraine"],["United Arab Emirates","UAE"],
["United Kingdom","UK","Great Britain","Britain"],["United States","USA","America","United States of America","US"],["Uruguay"],
["Uzbekistan"],["Vanuatu"],["Venezuela"],["Vietnam"],["Yemen"],["Zambia"],["Zimbabwe"],
# observers and partially recognised
["Vatican City","Holy See","Vatican"],["Palestine"],["Kosovo"],["Taiwan"],
# UK nations
["England"],["Scotland"],["Wales"],["Northern Ireland"],
]
assert len(COUNTRIES)==193+8, len(COUNTRIES)
US_STATES="Alabama Alaska Arizona Arkansas California Colorado Connecticut Delaware Florida Georgia Hawaii Idaho Illinois Indiana Iowa Kansas Kentucky Louisiana Maine Maryland Massachusetts Michigan Minnesota Mississippi Missouri Montana Nebraska Nevada|New_Hampshire New_Jersey New_Mexico New_York North_Carolina North_Dakota Ohio Oklahoma Oregon Pennsylvania Rhode_Island South_Carolina South_Dakota Tennessee Texas Utah Vermont Virginia Washington West_Virginia Wisconsin Wyoming".replace("|"," ").split()
US_STATES=[s.replace("_"," ") for s in US_STATES]; assert len(US_STATES)==50
ELEMENTS="""Hydrogen Helium Lithium Beryllium Boron Carbon Nitrogen Oxygen Fluorine Neon Sodium Magnesium Aluminium Silicon Phosphorus Sulfur Chlorine Argon Potassium Calcium Scandium Titanium Vanadium Chromium Manganese Iron Cobalt Nickel Copper Zinc Gallium Germanium Arsenic Selenium Bromine Krypton Rubidium Strontium Yttrium Zirconium Niobium Molybdenum Technetium Ruthenium Rhodium Palladium Silver Cadmium Indium Tin Antimony Tellurium Iodine Xenon Caesium Barium Lanthanum Cerium Praseodymium Neodymium Promethium Samarium Europium Gadolinium Terbium Dysprosium Holmium Erbium Thulium Ytterbium Lutetium Hafnium Tantalum Tungsten Rhenium Osmium Iridium Platinum Gold Mercury Thallium Lead Bismuth Polonium Astatine Radon Francium Radium Actinium Thorium Protactinium Uranium Neptunium Plutonium Americium Curium Berkelium Californium Einsteinium Fermium Mendelevium Nobelium Lawrencium Rutherfordium Dubnium Seaborgium Bohrium Hassium Meitnerium Darmstadtium Roentgenium Copernicium Nihonium Flerovium Moscovium Livermorium Tennessine Oganesson""".split()
assert len(ELEMENTS)==118
