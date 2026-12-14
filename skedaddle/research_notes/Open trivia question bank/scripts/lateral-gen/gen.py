import sys,re,json; sys.path.insert(0,'/tmp/claude-0/-home-user-content/815c5b26-e016-517b-93d9-b0a407bceea8/scratchpad/gen')
from sets import *
OUT=sys.argv[1]
def L(s):
    s=s.lower()
    if s.startswith('the '): s=s[4:]
    return re.sub(r'[^a-z]','',s)
def words(s): return [re.sub(r'[^a-z]','',w) for w in re.split(r'[\s\-]+',s.lower()) if w]
dbl=lambda s:any(re.search(r'(.)\1',w) for w in words(s))
def cq(pred):
    out=[]
    for names in COUNTRIES:
        q=[n for n in names if pred(n)]
        if q: out.append(q if len(q)>1 else q[0])
    return out
def isp(n): return n>1 and all(n%k for k in range(2,int(n**.5)+1))
def sq(n): return int(round(n**.5))**2==n
WIKI="https://en.wikipedia.org/wiki/"
UN=[WIKI+"Member_states_of_the_United_Nations","https://www.un.org/en/about-us/member-states"]
CRULE=("Base set: the 193 UN member states, plus the two UN observer states (Vatican City/Holy See, Palestine), Kosovo and Taiwan, "
       "plus England, Scotland, Wales and Northern Ireland (UK pupils are taught these are countries). Each country has its common English names "
       "(e.g. Czechia/Czech Republic, Ivory Coast/Cote d'Ivoire, Eswatini/Swaziland, Myanmar/Burma, Netherlands/Holland, Turkey/Turkiye, East Timor/Timor-Leste, "
       "Ireland/Republic of Ireland/Eire, United States/America). A country counts if any of those names meets the rule, and only the names that meet it are accepted. A leading 'The' is ignored.")
PL=["Arsenal","Aston Villa","Bournemouth","Brentford","Brighton & Hove Albion","Burnley","Chelsea","Crystal Palace","Everton","Fulham","Leeds United","Liverpool","Manchester City","Manchester United","Newcastle United","Nottingham Forest","Sunderland","Tottenham Hotspur","West Ham United","Wolverhampton Wanderers"]
PLALIAS={"Aston Villa":["Aston Villa","Villa"],"Bournemouth":["Bournemouth","AFC Bournemouth"],"Brighton & Hove Albion":["Brighton & Hove Albion","Brighton"],
 "Leeds United":["Leeds United","Leeds"],"Manchester City":["Manchester City","Man City"],"Manchester United":["Manchester United","Man United","Man Utd"],
 "Newcastle United":["Newcastle United","Newcastle"],"Nottingham Forest":["Nottingham Forest","Forest","Nott'm Forest"],"Tottenham Hotspur":["Tottenham Hotspur","Tottenham","Spurs"],
 "West Ham United":["West Ham United","West Ham"],"Wolverhampton Wanderers":["Wolverhampton Wanderers","Wolves"],"Crystal Palace":["Crystal Palace","Palace"]}
pa=lambda c:PLALIAS.get(c,c)
PLSRC=[WIKI+"2025%E2%80%9326_Premier_League","https://www.premierleague.com/clubs"]
Q=[]
def add(prompt,cat,answers,reject,knowable,top,ease,expl,sources,completeness,rule):
    assert len(prompt)<60,prompt
    Q.append(dict(prompt=prompt,category=cat,answers=answers,reject=reject,knowable=knowable,topShare=top,ease=ease,explanation=expl,sources=sources,completeness=completeness,rule=rule))

# ---------- COUNTRIES (8) ----------
add("A country with 'land' in its name","places",cq(lambda n:'land' in L(n)),["Greenland","Somaliland","Lapland","Queensland","Rhineland","Maryland"],8,0.25,75,
 "Fourteen, from Poland, Finland and Thailand to New Zealand, Switzerland and the Solomon Islands (Is-LAND-s).",UN,"complete",
 CRULE+" Answers: any name containing the letters 'land' (so the Marshall and Solomon Islands count; Swaziland counts as a former name of Eswatini).")
add("A country with a Z in its name","places",cq(lambda n:'z' in L(n)),["Swiss","Zanzibar","Zaire"],7,0.3,62,
 "Seventeen, including Brazil, Zambia, Zimbabwe, New Zealand, Switzerland, Mozambique and Venezuela.",UN,"complete",CRULE+" Answers: any accepted name containing Z (Congo-Brazzaville and Swaziland count as names).")
add("A country whose name has just four letters","places",cq(lambda n:len(L(n))==4),["Guam","Niue","Wales"],6,0.25,50,
 "Chad, Cuba, Fiji, Iran, Iraq, Laos, Mali, Oman, Peru and Togo (and Eire, an old name for Ireland).",UN,"complete",
 CRULE+" Count letters only, ignoring spaces/punctuation. Guam and Niue are not sovereign countries.")
add("A country with a one-syllable name","places",["Chad","France","Greece","Spain","Wales","Laos"],["Chile","Qatar","Iran","Iraq","Japan","Malta","Guam"],4,0.35,45,
 "France, Spain, Greece, Chad and Wales (Laos too, as most Britons say it).",UN,"complete",
 CRULE+" Syllables counted by hand on every name; only clear one-syllable names (Chad, France, Greece, Spain, Wales) plus Laos, which is one syllable in common UK speech ('Lowss') and two in others, so accepted as borderline.")
add("A country that starts and ends with the same letter","places",cq(lambda n:L(n)[0]==L(n)[-1]),["Africa","Asia"],6,0.3,50,
 "Mostly A…a (Australia, Argentina, Austria, Algeria, Angola), plus Seychelles, the Solomon Islands and Czech Republic.",UN,"complete",
 CRULE+" First and last letters of the name (letters only, leading 'The' ignored). America counts as a common name for the USA.")
add("A country with a double letter in its name","places",cq(dbl),["Mississippi","Tennessee","Sweden"],4,0.3,28,
 "Russia, Greece, Morocco, the Philippines, Cameroon, Andorra and Sierra Leone all have one.",UN,"complete",
 CRULE+" The same letter twice in a row within one word (so 'East Timor' does not count across the space). Holland and Holy See count as names of the Netherlands and Vatican City.")
add("A country whose name contains another country's","places",
 [["Nigeria"],["Romania"],["Somalia"],["South Sudan"],["Equatorial Guinea"],["Guinea-Bissau"],["Papua New Guinea"],["Dominican Republic"],["DR Congo","Democratic Republic of the Congo","DRC","Congo-Kinshasa"],["Northern Ireland"]],
 ["Niger","Oman","Mali","Sudan","Guinea","Dominica","Congo","Ireland","South Korea","North Korea","South Africa","Central African Republic"],3,0.35,18,
 "Nigeria hides Niger, Romania hides Oman, Somalia hides Mali, and there's Papua New Guinea, South Sudan and the Dominican Republic.",UN,"complete",
 CRULE+" Script checked every name against every other country's names (4+ letters, so 'US' inside 'Russia' doesn't count). Answer is the longer name; 'Korea' alone is not a country.")
# capital
add("A national capital with a one-syllable name","places",["Rome","Prague","Bern","Seoul","Minsk",["Kyiv","Kiev"]],["Bonn","Riga","Oslo","Doha","Baku","Lima","Paris"],3,0.5,30,
 "Rome, Prague, Bern, Seoul, Minsk and Kyiv.",[WIKI+"List_of_national_capitals"],"complete",
 "Capitals of the same country set as above (UN 193 + observers + Kosovo, Taiwan + UK nations). Syllables counted by hand; Seoul ('sole') and Kyiv ('keev') are accepted as one syllable in common UK speech. Bern accepted though Switzerland calls it its 'federal city'.")

# ---------- US STATES (4) ----------
US=[WIKI+"U.S._state"]
add("A US state with a two-word name","places",[s for s in US_STATES if ' ' in s],["Washington DC","Puerto Rico","New England","New Orleans"],5,0.5,65,
 "Ten: New York, New Jersey, New Mexico, New Hampshire, North and South Carolina, North and South Dakota, Rhode Island and West Virginia.",US,"complete","Mechanical over the 50 states.")
add("A US state with a four-letter name","places",[s for s in US_STATES if len(L(s))==4],["Guam","Maine","Texas","Idaho"],3,0.5,30,
 "Just three: Iowa, Ohio and Utah.",US,"complete","Mechanical over the 50 states.")
add("A US state with a double letter in its name","places",[s for s in US_STATES if dbl(s)],["Oregon","Georgia"],4,0.45,35,
 "Mississippi, Tennessee, Massachusetts, Missouri, Connecticut, Hawaii, Illinois, Minnesota and Pennsylvania.",US,"complete","Mechanical: same letter twice in a row within a word.")
add("A US state that starts and ends with the same letter","places",[s for s in US_STATES if L(s)[0]==L(s)[-1]],["Arkansas","Indiana","Oklahoma","Georgia","Kansas"],3,0.35,30,
 "Just four: Alabama, Alaska, Arizona and Ohio.",US,"complete","Mechanical over the 50 states.")

# ---------- ELEMENTS (3) ----------
EL=["https://iupac.org/what-we-do/periodic-table-of-elements/",WIKI+"List_of_chemical_elements"]
add("A chemical element whose name ends in '-on'","science",[e for e in ELEMENTS if e.endswith('on')],["Nitrogen","Oxygen","Hydrogen","Silver"],5,0.35,55,
 "Carbon, iron, neon, argon, silicon, boron, krypton, xenon, radon and oganesson.",EL,"complete","Mechanical over the 118 IUPAC names (British spellings make no difference here).")
add("A chemical element whose name ends in '-ine'","science",[e for e in ELEMENTS if e.endswith('ine')],["Chloride","Fluoride","Bromide","Iodide","Caffeine","Nicotine"],3,0.5,40,
 "The halogens: fluorine, chlorine, bromine, iodine, astatine and tennessine.",EL,"complete","Mechanical over the 118 IUPAC names.")
add("A chemical element with a four-letter name","science",[e for e in ELEMENTS if len(e)==4],["Tin","Coal","Steel","Brass"],3,0.35,35,
 "Five: iron, gold, lead, zinc and neon.",EL,"complete","Mechanical over the 118 IUPAC names (tin has three letters).")
add("An SI unit named after a scientist","science",
 [["Newton"],["Joule"],["Watt"],["Volt"],["Ohm"],["Hertz"],["Pascal"],["Ampere","Amp"],["Kelvin"],["Coulomb"],["Farad"],["Tesla"],["Henry"],["Weber"],["Siemens"],["Becquerel"],["Gray"],["Sievert"],["Degree Celsius","Celsius"]],
 ["Decibel","Bel","Fahrenheit","Gauss","Curie","Roentgen","Metre","Gram","Mole","Calorie"],5,0.4,50,
 "Newton, joule, watt, volt, ohm, hertz and pascal, plus the ampere and kelvin.",[WIKI+"SI_derived_unit",WIKI+"SI_base_unit","https://www.bipm.org/en/measurement-units"],"complete",
 "All SI base and named derived units whose names honour a person (2 base: ampere, kelvin; 17 derived, including degree Celsius). Non-SI units named after people (gauss, curie, bel/decibel, fahrenheit) are rejected.")

# ---------- NUMBERS (7) ----------
OE="https://oeis.org/"
add("A square number between 100 and 200","maths & logic",[str(n*n) for n in range(11,15)],["100","200","225"],3,0.5,48,
 "121, 144, 169 and 196.",[OE+"A000290"],"complete","Mechanical: 11² to 14² (100 and 225 lie outside).")
add("A prime number between 100 and 150","maths & logic",[str(n) for n in range(101,150) if isp(n)],["111","117","119","121","133","143","100"],3,0.4,30,
 "101, 103, 107, 109, 113, 127, 131, 137, 139 and 149.",[OE+"A000040"],"complete","Mechanical primality test over 101–149.")
add("A power of 2 between 100 and 10,000","maths & logic",[str(2**k) for k in range(7,14)],["100","1000","10000","64","16384"],3,0.35,30,
 "128, 256, 512, 1024, 2048, 4096 and 8192.",[OE+"A000079"],"complete","Mechanical: 2^7 to 2^13.")
add("A two-digit prime that's still prime reversed","maths & logic",[str(n) for n in range(10,100) if isp(n) and isp(int(str(n)[::-1]))],["19","23","29","41","43","47","53","59","61","67","83","89"],4,0.35,45,
 "11, 13, 17, 31, 37, 71, 73, 79 and 97 (19 fails: 91 is 7 × 13).",[OE+"A007500"],"complete","Mechanical: two-digit primes whose digit-reversal is also prime (11 counts: it reverses to itself).")
add("A number under 100 with exactly three factors","maths & logic",["4","9","25","49"],["1","2","3","6","8","16","36"],3,0.35,22,
 "4, 9, 25 and 49: squares of primes, whose only factors are 1, the prime and itself.",[OE+"A001248"],"complete","Mechanical divisor count over 1–99.")
add("A three-digit square that's a palindrome","maths & logic",["121","484","676"],["101","111","131","144","169","202","441"],3,0.6,20,
 "121 (11²), 484 (22²) and 676 (26²).",[OE+"A002779"],"complete","Mechanical: all squares 100–999 tested for palindromes.")

# ---------- WORDS & LETTERS (6) ----------
add("A number whose English name has three letters","words & language",["1","2","6","10"],["4","5","9","0","3"],4,0.35,55,
 "One, two, six and ten (no other number is that short).",[WIKI+"English_numerals"],"complete","Mechanical over number words; every other English number name is 4+ letters (zero, four, five, nine...).")
add("A capital letter that looks the same upside down","words & language",list("HINOSXZ"),list("MWUAEVT"),4,0.3,60,
 "H, I, N, O, S, X and Z all survive a half-turn.",[WIKI+"Rotational_symmetry"],"complete","Capitals with half-turn (order-2 rotational) symmetry in standard print. M and W swap into each other, so don't count.")
add("A letter that's in no month's name","words & language",list("KQWXZ"),list("JYVBH"),3,0.4,45,
 "K, Q, W, X and Z appear in none of January to December.",[WIKI+"Month"],"complete","Mechanical: alphabet minus every letter of the twelve English month names.")
add("A star sign with a five-letter name","words & language",["Aries","Libra","Virgo"],["Leo","Pisces","Cancer","Gemini","Taurus"],3,0.4,40,
 "Aries, Libra and Virgo.",[WIKI+"Astrological_sign"],"complete","Mechanical over the twelve Western zodiac signs.")
add("A Chinese zodiac animal with a three-letter name","words & language",["Rat","Dog","Pig","Ram"],["Ox","Cat","Cow","Hen","Owl"],3,0.4,30,
 "Rat, dog and pig (and ram, another name for the goat/sheep year).",[WIKI+"Chinese_zodiac"],"complete",
 "Mechanical over the twelve animals (Rat, Ox, Tiger, Rabbit, Dragon, Snake, Horse, Goat/Sheep/Ram, Monkey, Rooster, Dog, Pig). Ox has two letters; the cat is in the Vietnamese zodiac, not the Chinese.")

# ---------- SPACE / COLOURS (2) ----------
add("A planet whose name ends in S","science",["Venus","Mars","Uranus"],["Pluto","Saturn","Neptune","Mercury","Earth"],3,0.55,70,
 "Venus, Mars and Uranus.",[WIKI+"Solar_System"],"complete","Mechanical over the eight planets (Pluto is a dwarf planet).")
add("A colour of the rainbow with six letters","words & language",["Orange","Yellow","Indigo",["Violet","Purple"]],["Red","Green","Blue","Pink","Magenta"],4,0.4,80,
 "Orange, yellow, indigo and violet.",[WIKI+"Rainbow"],"complete","Newton's seven colours (red, orange, yellow, green, blue, indigo, violet); purple accepted as the everyday name for violet, and it also has six letters.")

# ---------- FOOTBALL (4) ----------
add("A 2025–26 Premier League club from London","sport & games",[pa(c) for c in ["Arsenal","Brentford","Chelsea","Crystal Palace","Fulham","Tottenham Hotspur","West Ham United"]],
 ["Watford","QPR","Queens Park Rangers","Charlton","Millwall","Wimbledon","Leyton Orient"],5,0.35,82,"Seven: Arsenal, Chelsea, Tottenham, West Ham, Crystal Palace, Fulham and Brentford.",PLSRC,"complete",
 "The 20 clubs of the finished 2025–26 season (Arsenal champions; West Ham, Burnley and Wolves relegated). Common short names accepted.")
add("A 2025–26 Premier League club beginning with B","sport & games",[pa(c) for c in PL if c.startswith('B')],
 ["Blackburn","Birmingham","Bolton","Barnsley","Blackpool","Bristol City","Bradford"],3,0.3,58,"Bournemouth, Brentford, Brighton and Burnley.",PLSRC,"complete","Mechanical over the 20 clubs.")
add("A 2025–26 Premier League club with a double letter","sport & games",[pa(c) for c in PL if dbl(c)],
 ["Millwall","Hull","Middlesbrough","Sheffield United","Coventry","Everton"],3,0.4,35,"Liverpool, Leeds, Tottenham, Aston Villa and Nottingham Forest.",PLSRC,"complete",
 "Mechanical over the clubs' usual full names (letter doubled within a word); a qualifying club's short names (Spurs, Villa, Forest) are accepted too.")
add("A 2025–26 Premier League club with an animal nickname","sport & games",
 [["Wolves","Wolverhampton Wanderers","Wolverhampton"],["Newcastle United","Newcastle","Magpies"],["Brighton & Hove Albion","Brighton","Seagulls"],["Crystal Palace","Palace","Eagles"],
  ["Sunderland","Black Cats"],["Brentford","Bees"],["Aston Villa","Villa","Lions"],["Leeds United","Leeds","Peacocks"]],
 ["Leicester City","Foxes","Liverpool","Tottenham Hotspur","Everton","Norwich City","Hull City","Watford","Derby County","Swansea City","Cardiff City"],3,0.3,30,
 "Wolves, the Magpies (Newcastle), Seagulls (Brighton), Eagles (Palace), Black Cats (Sunderland), Bees (Brentford), Lions (Villa) and Peacocks (Leeds).",
 PLSRC+[WIKI+"Aston_Villa_F.C.",WIKI+"Leeds_United_F.C.",WIKI+"Wolverhampton_Wanderers_F.C."],
 "near-complete: built from each club's Wikipedia infobox nickname; Wolves (short name, not infobox nickname) and Leeds' 'Peacocks' (second-listed) accepted as defensible",
 "Clubs whose infobox nickname is an animal, plus Wolves. Liverpool's Liver bird and Spurs' cockerel are badges, not nicknames, so rejected; Leicester (Foxes) were not in the 2025–26 league.")

# ---------- UK PLACES (4) ----------
add("A UK city with a one-syllable name","places",["Leeds","York","Bath",["Hull","Kingston upon Hull"],"Perth","Wells",["Stoke","Stoke-on-Trent"]],
 ["Crewe","Slough","Poole","Ayr","Hove","Kent","Derby","Ely","Truro","Bonn"],3,0.35,32,
 "Leeds, York, Bath, Hull, Perth and Wells.",[WIKI+"List_of_cities_in_the_United_Kingdom"],"complete",
 "The 76 places with city status in the UK (not Crown dependencies or overseas territories). Syllables counted by hand. Hull (Kingston upon Hull) and Stoke (Stoke-on-Trent) accepted by their everyday one-syllable names. Hove is only half of 'Brighton and Hove', so rejected.")
add("An English county ending in '-shire'","places",
 ["Bedfordshire","Berkshire","Buckinghamshire","Cambridgeshire","Cheshire","Derbyshire","Gloucestershire","Hampshire","Herefordshire","Hertfordshire","Lancashire","Leicestershire","Lincolnshire","Northamptonshire","Nottinghamshire","Oxfordshire","Shropshire","Staffordshire","Warwickshire","Wiltshire","Worcestershire",["Yorkshire","North Yorkshire","South Yorkshire","West Yorkshire","East Riding of Yorkshire"],"Huntingdonshire"],
 ["Aberdeenshire","Pembrokeshire","Ayrshire","Lanarkshire","Perthshire","Flintshire","Monmouthshire","Carmarthenshire","Denbighshire","Kent","Essex"],10,0.2,72,
 "Yorkshire, Lancashire, Hampshire, Cheshire, Oxfordshire, Wiltshire and many more.",[WIKI+"Ceremonial_counties_of_England"],"complete",
 "The 48 ceremonial counties of England, plus historic Yorkshire and Huntingdonshire. Scottish and Welsh shires are rejected (the prompt says English).")
add("A London Tube station with a colour in its name","places",
 ["Green Park","White City","Whitechapel","Blackfriars","Blackhorse Road","Redbridge","Golders Green","Bethnal Green","Turnham Green","Parsons Green","Stepney Green","Kensal Green","Willesden Green","Wood Green","Bounds Green","Greenford","North Greenwich","Goldhawk Road"],
 ["Blackheath","Blackwall","Greenwich","White Hart Lane","Redhill","Silvertown","Brixton","Royal Oak"],3,0.35,22,
 "Green Park, White City, Blackfriars, Redbridge and plenty of Greens: Golders, Bethnal, Turnham, Parsons, Wood...",[WIKI+"List_of_London_Underground_stations","https://tfl.gov.uk/maps/track/tube"],"complete",
 "Script over the 272 London Underground stations searching for red, orange, yellow, green, blue, purple, pink, black, white, grey, brown, gold, silver. Gold (Golders Green, Goldhawk Road) counted generously; Overground/DLR/rail-only stations rejected.")
add("A UK Monopoly square with 'Street' in its name","sport & games",
 ["Bow Street","Marlborough Street","Vine Street","Fleet Street","Coventry Street","Regent Street","Oxford Street","Bond Street",["Liverpool Street Station","Liverpool Street"],["Fenchurch Street Station","Fenchurch St Station","Fenchurch Street"]],
 ["Baker Street","Carnaby Street","Old Kent Road","Whitechapel Road","Euston Road","Pentonville Road","Park Lane","Mayfair","Pall Mall","Whitehall","Strand","Piccadilly","Downing Street","Leicester Square"],5,0.3,30,
 "Oxford, Regent, Bond, Fleet, Bow, Vine, Coventry and Marlborough Streets, plus Liverpool Street and Fenchurch Street stations.",[WIKI+"List_of_London_Monopoly_locations",WIKI+"Monopoly_(game)"],"complete",
 "The 28 property/station/utility squares of the classic UK (London) board.")

# ---------- SPORT (1) ----------
add("A Paris 2024 Olympic sport ending in '-ing'","sport & games",
 [["Swimming"],["Cycling"],["Boxing"],["Diving"],["Rowing"],["Sailing"],["Fencing"],["Shooting"],["Wrestling"],["Weightlifting"],["Surfing"],["Skateboarding"],["Canoeing"],["Kayaking"],["Breaking","Breakdancing"],["Sport climbing","Climbing"],["Artistic swimming","Synchronised swimming"],["Marathon swimming"],["Mountain biking"],["BMX racing"],["Trampolining"],["Eventing"],["Show jumping"],["Horse riding"]],
 ["Running","Sprinting","Hurdling","Skiing","Skating","Curling","Snowboarding","Bowling","Darts","Karate"],8,0.3,70,
 "Swimming, cycling, boxing, rowing, sailing, fencing, diving, wrestling, surfing, skateboarding, breaking...",[WIKI+"2024_Summer_Olympics","https://olympics.com/en/paris-2024/sports"],"complete",
 "The 32 sports and 48 disciplines of Paris 2024 by IOC name, plus their common names (kayaking for canoe events, trampolining, horse riding for equestrian, climbing). Athletics events (running) and Winter sports rejected.")

# ---------- FILM / BOOKS (4) ----------
add("A Pixar film with a one-word title","arts",
 ["Cars","Ratatouille",["WALL-E","Walle"],"Up","Brave","Coco","Onward","Soul","Luca","Lightyear","Elemental","Elio","Hoppers","The Incredibles"],
 ["Cars 2","Cars 3","Incredibles 2","Frozen","Encanto","Moana","Tangled","Zootropolis","Zootopia","Wish","Bolt","Shrek","Minions"],6,0.3,62,
 "Up, Cars, Coco, Brave, Soul, Luca, Ratatouille, WALL-E, Onward, Lightyear, Elemental, Elio and Hoppers.",[WIKI+"List_of_Pixar_films"],"complete",
 "Pixar features released up to December 2026 (through Hoppers, March 2026, and Toy Story 5, June 2026). A leading 'The' is ignored (so The Incredibles counts); sequel numbers count as a word.")
add("An official Disney Princess with a five-letter name","arts",["Belle","Ariel","Mulan","Tiana","Moana"],["Elsa","Anna","Raya","Aurora","Merida","Jasmine","Elena"],4,0.3,45,
 "Belle, Ariel, Mulan, Tiana and Moana.",[WIKI+"Disney_Princess"],"complete",
 "The 13-strong official lineup (Snow White, Cinderella, Aurora, Ariel, Belle, Jasmine, Pocahontas, Mulan, Tiana, Rapunzel, Merida, Moana, Raya). Elsa and Anna are not in the franchise.")
add("A James Bond film with a one-word title","arts",["Skyfall","Spectre","Goldfinger","GoldenEye","Thunderball","Moonraker","Octopussy"],
 ["Dr. No","Dr No","Casino Royale","Quantum of Solace","No Time to Die","Goldmember"],3,0.45,30,
 "Skyfall, Spectre, Goldfinger, GoldenEye, Thunderball, Moonraker and Octopussy.",[WIKI+"List_of_James_Bond_films"],"complete",
 "The 25 Eon Bond films (no 26th released by December 2026). 'Dr. No' is two words.")
add("A Shakespeare play with a one-word title","arts",["Macbeth","Hamlet","Othello","The Tempest","Coriolanus","Cymbeline","Pericles"],
 ["King Lear","Lear","Romeo and Juliet","Julius Caesar","Twelfth Night","Henry V","Richard III"],3,0.5,55,
 "Macbeth, Hamlet, Othello and The Tempest, plus Coriolanus, Cymbeline and Pericles.",[WIKI+"Shakespeare%27s_plays"],"complete",
 "Shakespeare's plays by their usual titles; a leading 'The' is ignored (so The Tempest counts), and regnal numbers count as words (Henry V is two).")

add("A number from 1 to 20 with a V in its English name","words & language",["5","7","11","12","17"],["4","6","9","15","20"],4,0.45,40,
 "Five, seven, eleven, twelve and seventeen.",[WIKI+"English_numerals"],"complete","Mechanical over the English names one to twenty.")
add("A two-digit prime whose digits add up to 10","maths & logic",[str(n) for n in range(10,100) if isp(n) and n//10+n%10==10],["91","55","28","46","64","82"],3,0.4,18,
 "Only three: 19, 37 and 73 (91 = 7 x 13).",[OE+"A000040"],"complete","Mechanical: two-digit numbers with digit sum 10 (19, 28, 37, 46, 55, 64, 73, 82, 91) filtered for primes.")
add("A three-digit cube number","maths & logic",[str(n**3) for n in range(5,10)],["100","1000","64","144","256"],3,0.4,25,
 "125, 216, 343, 512 and 729 (5 to 9 cubed).",[OE+"A000578"],"complete","Mechanical: n^3 for n = 5..9; 1000 has four digits.")

json.dump(Q,open(OUT,'w'),ensure_ascii=False,indent=1)
b=[0,0,0]
for q in Q:
    e=q['ease']; b[0 if e>=60 else 1 if e>=35 else 2]+=1
    assert q['knowable']>=3
    flat=[a if isinstance(a,str) else a[0] for a in q['answers']]
    print(f"{q['ease']:>3} k{q['knowable']} t{q['topShare']} n{len(flat):>2} | {q['prompt']}  ->  {flat[:20]}")
print(len(Q),b)
