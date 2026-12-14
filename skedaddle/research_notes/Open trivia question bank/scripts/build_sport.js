// Builds sport.json for the SKEDADDLE open question bank.
const fs = require('fs');
const OUT = process.argv[2];
const C = 'sport & games';
const W = t => 'https://en.wikipedia.org/wiki/' + t;

const q = [];
function add(o) { q.push(Object.assign({ category: C }, o)); }

// ---------------- EASY (ease 75–98) ----------------
add({
  prompt: 'A sport played with a racket or bat',
  answers: [['Tennis', 'Lawn tennis'], 'Badminton', 'Squash', ['Table tennis', 'Ping pong', 'Ping-pong'], 'Padel', 'Pickleball',
    ['Racquetball', 'Racketball'], ['Real tennis', 'Royal tennis', 'Court tennis'], ['Rackets', 'Racquets'], 'Platform tennis', 'Paddle tennis',
    'Beach tennis', 'Soft tennis', ['Speedminton', 'Crossminton'], ['Pelota', 'Basque pelota', 'Frontenis'], 'Paddleball',
    'Cricket', ['Kwik cricket', 'Beach cricket', 'Indoor cricket', 'Street cricket'], 'Baseball', 'Softball', 'Rounders', 'Stoolball', ['Pesäpallo', 'Finnish baseball'],
    'Vigoro', 'Brännboll', 'Lapta', ['Gilli-danda', 'Gilli danda'], 'Stickball', 'Wiffle ball', 'Matkot', 'Teeball', 'Kilikiti'],
  reject: ['Golf', 'Hockey', 'Ice hockey', 'Lacrosse', 'Polo', 'Croquet', 'Hurling', 'Snooker', 'Pool', 'Volleyball', 'Handball', 'Kickball', 'Fives'],
  knowable: 10, topShare: 0.35, ease: 95,
  explanation: 'Racket sports like tennis, badminton, squash and padel count, and so do bat sports like cricket, baseball and rounders.',
  sources: [W('Racket_sport'), W('Bat-and-ball_games')],
  completeness: 'near-complete: open category; every mainstream racket and bat-and-ball sport is listed, a few obscure folk games may be missing'
});

add({
  prompt: "A sport with 'ball' in its name",
  answers: [['Football', 'Association football'], 'Basketball', 'Netball', 'Volleyball', ['Beach volleyball'], 'Sitting volleyball', 'Baseball', 'Handball',
    ['Beach handball'], 'Dodgeball', 'Softball', ['Racquetball', 'Racketball'], 'Paintball', 'Pickleball', 'Korfball', 'Goalball', 'Kickball',
    'Floorball', 'Tchoukball', 'Wallyball', 'Bossaball', 'Fistball', ['Spikeball', 'Roundnet'], 'Speedball', 'Cageball', 'Stoolball',
    ['American football', 'Gridiron football'], 'Gaelic football', ['Australian rules football', 'Aussie rules football'], ['Rugby football'],
    'Canadian football', 'Flag football', 'Paddleball', 'Wiffle ball', 'Stickball', 'Throwball', ['Kin-Ball', 'Kinball'], ['Cycle ball', 'Radball'],
    'Ball hockey', 'Teeball', 'Footbag', ['Five-a-side football'], ['Wheelchair basketball'], ['Water basketball'], 'Hardball', 'Pesäpallo'],
  reject: ['Pinball', 'Snowball', 'Bowling', 'Bowls', 'Golf', 'Rugby', 'Cricket', 'Tennis', 'Hockey', 'Futsal', 'Polo'],
  knowable: 9, topShare: 0.35, ease: 93,
  explanation: 'Football, basketball, netball, volleyball, baseball, handball and dodgeball all have "ball" in the name.',
  sources: [W('List_of_sports'), W('Ball_game')],
  completeness: 'near-complete: open category; all common sports and most minor ones are listed'
});

add({
  prompt: 'A sport at the Paris 2024 Olympics',
  answers: ['Archery',
    ['Athletics', 'Track and field', 'Running', 'Sprinting', 'Marathon', 'Race walking', 'Javelin', 'Shot put', 'Discus', 'Hammer throw',
      'Long jump', 'High jump', 'Triple jump', 'Pole vault', 'Hurdles', 'Steeplechase', 'Relay', 'Decathlon', 'Heptathlon'],
    'Badminton', ['Basketball', '3x3 basketball'], 'Boxing', ['Breaking', 'Breakdancing', 'Breakdance'],
    ['Canoeing', 'Canoe', 'Kayaking', 'Kayak', 'Canoe slalom', 'Canoe sprint'],
    ['Cycling', 'BMX', 'BMX racing', 'BMX freestyle', 'Mountain biking', 'Track cycling', 'Road cycling', 'Keirin'],
    'Diving', ['Equestrian', 'Dressage', 'Show jumping', 'Eventing', 'Horse riding'], 'Fencing', ['Football', 'Soccer'], 'Golf',
    ['Gymnastics', 'Artistic gymnastics', 'Rhythmic gymnastics', 'Trampoline', 'Trampolining'], 'Handball', ['Hockey', 'Field hockey'], 'Judo',
    ['Marathon swimming', 'Open water swimming'], 'Modern pentathlon', 'Rowing', ['Rugby sevens', 'Rugby', 'Sevens'],
    ['Sailing', 'Windsurfing', 'Kitesurfing'], 'Shooting', 'Skateboarding', ['Sport climbing', 'Climbing', 'Bouldering', 'Rock climbing'],
    'Surfing', 'Swimming', ['Artistic swimming', 'Synchronised swimming'], ['Table tennis', 'Ping pong'], 'Taekwondo', 'Tennis', 'Triathlon',
    ['Volleyball', 'Beach volleyball'], 'Water polo', 'Weightlifting', 'Wrestling'],
  reject: ['Cricket', 'Squash', 'Baseball', 'Softball', 'Karate', 'Lacrosse', 'Flag football', 'Netball', 'Rugby league', 'Darts', 'Snooker',
    'Ice hockey', 'Skiing', 'Polo', 'Bowling', 'American football'],
  knowable: 14, topShare: 0.25, ease: 92,
  explanation: 'Paris 2024 had 32 sports, from swimming, athletics and football to breaking, surfing and skateboarding.',
  sources: [W('2024_Summer_Olympics'), W('Sports_at_the_2024_Summer_Olympics')],
  completeness: 'complete: all 32 sports, their disciplines and common event names (javelin, marathon, BMX) are accepted'
});

add({
  prompt: "A country that played at the 2026 men's World Cup",
  answers: ['England', 'Scotland', 'France', 'Spain', 'Germany', 'Portugal', ['Netherlands', 'Holland'], 'Belgium', 'Croatia', 'Switzerland',
    'Austria', 'Norway', 'Sweden', ['Turkey', 'Türkiye'], ['Czechia', 'Czech Republic'], ['Bosnia and Herzegovina', 'Bosnia'],
    'Argentina', 'Brazil', 'Uruguay', 'Colombia', 'Ecuador', 'Paraguay',
    ['United States', 'USA', 'US', 'America', 'United States of America'], 'Mexico', 'Canada', 'Panama', 'Haiti', 'Curaçao',
    'Japan', ['South Korea', 'Korea', 'Korea Republic'], 'Australia', 'Iran', 'Saudi Arabia', 'Qatar', 'Jordan', 'Uzbekistan', 'Iraq',
    'Morocco', 'Senegal', 'Egypt', 'Algeria', 'Tunisia', 'Ghana', ['Ivory Coast', "Côte d'Ivoire"], ['Cape Verde', 'Cabo Verde'],
    'South Africa', ['DR Congo', 'Democratic Republic of the Congo', 'Congo DR', 'Congo'], 'New Zealand'],
  reject: ['Italy', 'Wales', 'Northern Ireland', 'Republic of Ireland', 'Ireland', 'Denmark', 'Poland', 'Serbia', 'Ukraine', 'Slovakia', 'Kosovo',
    'Nigeria', 'Cameroon', 'Benin', 'Chile', 'Peru', 'Venezuela', 'Bolivia', 'Jamaica', 'Costa Rica', 'United Arab Emirates', 'Great Britain', 'United Kingdom', 'Iceland'],
  knowable: 12, topShare: 0.35, ease: 92,
  explanation: '48 teams played, including England, Scotland, Brazil and first-timers Cape Verde, Curaçao, Jordan and Uzbekistan; Italy and Wales missed out.',
  sources: [W('2026_FIFA_World_Cup'), 'https://www.thescore.com/news/3246611/2026-world-cup-how-all-48-teams-qualified-for-tournament'],
  completeness: 'complete: all 48 finalists (16 UEFA, 6 CONMEBOL, 6 CONCACAF incl. hosts, 9 AFC, 10 CAF, 1 OFC incl. playoff winners Iraq and DR Congo)'
});

add({
  prompt: 'A board game',
  answers: ['Monopoly', 'Chess', ['Cluedo', 'Clue'], 'Scrabble', ['Snakes and Ladders', 'Snakes & Ladders', 'Chutes and Ladders'], ['Draughts', 'Checkers'],
    'Ludo', 'Risk', ['The Game of Life', 'Game of Life', 'Life'], 'Trivial Pursuit', 'Backgammon', ['Go', 'Weiqi', 'Baduk'], ['Catan', 'Settlers of Catan'],
    ['Battleship', 'Battleships'], ['Connect 4', 'Connect Four'], ['Guess Who', 'Guess Who?'], 'Operation', ['Mouse Trap', 'Mousetrap'], 'Pictionary',
    'Articulate', 'Ticket to Ride', 'Carcassonne', 'Pandemic', ['Hungry Hippos', 'Hungry Hungry Hippos'], ['Sorry!', 'Sorry'], ['Othello', 'Reversi'],
    ['Mancala', 'Oware', 'Bao'], 'Stratego', 'Mastermind', ['Frustration', 'Trouble', 'Aggravation'], ['Chinese chequers', 'Chinese checkers', 'Sternhalma'],
    "Nine men's morris", 'Halma', ['Ouija', 'Ouija board'], ['Pachisi', 'Parcheesi'], ['Shogi', 'Japanese chess'], ['Xiangqi', 'Chinese chess'], 'Janggi',
    'Senet', ['Royal Game of Ur', 'Game of Ur'], ['Hnefatafl', 'Tafl'], 'Fox and Geese', 'Cranium', 'Balderdash', 'Upwords', 'Pay Day', 'Candy Land',
    'Scotland Yard', ['Labyrinth', 'The aMAZEing Labyrinth'], 'HeroQuest', 'Diplomacy', 'Axis & Allies', 'Blokus', 'Quoridor', 'Abalone', 'Hive',
    'Onitama', 'Santorini', 'Patchwork', 'Root', 'Scythe', 'Everdell', 'Cascadia', 'Azul', 'Kingdomino', 'Wingspan', 'Ark Nova', 'Brass',
    'Terraforming Mars', 'Twilight Struggle', 'Spirit Island', 'Gloomhaven', 'Arkham Horror', 'Eldritch Horror', 'Mansions of Madness',
    'Dead of Winter', 'Zombicide', 'Talisman', 'Cosmic Encounter', 'Dune', 'Twilight Imperium', 'El Grande', 'Tigris and Euphrates', 'Acquire',
    'Puerto Rico', 'Agricola', 'Power Grid', 'Small World', 'King of Tokyo', 'Camel Up', 'Takenoko', 'Mysterium', 'Betrayal at House on the Hill',
    'Escape from Colditz', 'Downfall', 'Kerplunk'.replace('Kerplunk', 'Hotels'), 'Mall Madness', 'Splendor', '7 Wonders', 'Codenames', 'Dixit',
    'Monopoly Junior', 'Cluedo Junior', 'Kingdom Builder', 'Lords of Waterdeep', 'Village', 'Jumanji', 'Don\'t Panic'.replace("Don't Panic", 'Pop-Up Pirate Board')].filter(a => a !== 'Pop-Up Pirate Board' && a !== 'Village'),
  reject: ['Jenga', 'Uno', 'Twister', 'Top Trumps', 'Exploding Kittens', 'Poker', 'Dominoes', 'Kerplunk', 'Buckaroo', "Rubik's Cube", 'Snap', 'Blackjack', 'Solitaire'],
  knowable: 10, topShare: 0.4, ease: 93,
  explanation: 'Monopoly, chess, Cluedo, Scrabble, Snakes and Ladders, Risk and Catan are all board games.',
  sources: [W('List_of_board_games'), 'https://boardgamegeek.com/browse/boardgame'],
  completeness: 'near-complete: open category; ~110 classic, family and hobby board games listed. Board-less games (Jenga, Uno, Twister, Top Trumps) are rejected; tile and dice games (Rummikub, Mahjong, Boggle, Yahtzee) are left unlisted, so the matcher will mark them wrong; add them if players complain'
});

add({
  prompt: 'A card game',
  answers: ['Snap', 'Go Fish', ['Poker', "Texas hold 'em", 'Texas holdem', 'Omaha', 'Stud poker'], ['Blackjack', 'Twenty-one', 'Pontoon', 'Vingt-et-un'],
    'Uno', ['Uno Flip'], ['Rummy', 'Gin rummy', 'Gin', 'Rummy 500', 'Kalooki'], ['Solitaire', 'Patience', 'Klondike', 'Spider solitaire', 'FreeCell', 'Pyramid', 'Clock patience'],
    'Old Maid', ['Cheat', 'Bullshit', 'BS', 'I Doubt It', 'Bluff'], ['Crazy Eights', 'Switch', 'Last Card', 'Mau-Mau', 'Black Jack'],
    ['Bridge', 'Contract bridge'], ['Whist', 'Knockout whist', 'Contract whist', 'Oh Hell', 'German whist'], 'Hearts', 'Black Maria', 'Spades', 'Canasta',
    'Cribbage', ['Baccarat', 'Punto banco', 'Chemin de fer'], 'Happy Families', 'Top Trumps', ['Pokémon Trading Card Game', 'Pokémon cards', 'Pokémon TCG'],
    ['Yu-Gi-Oh!', 'Yu-Gi-Oh'], ['Magic: The Gathering', 'Magic', 'MTG'], 'Exploding Kittens', 'Cards Against Humanity', 'Speed', ['Spit', 'Slam'],
    'Slapjack', ['War', 'Beggar-my-neighbour', 'Strip Jack Naked'], 'Newmarket', 'Chase the Ace', ['Palace', 'Shithead', 'Karma', 'Shed'],
    ['President', 'Arsehole', 'Scum', 'Asshole'], 'Skip-Bo', 'Phase 10', 'Euchre', 'Pinochle', 'Durak', ['Brag', 'Three card brag'], 'Piquet', 'Bezique',
    ['Sevens', 'Fan Tan', 'Card dominoes', 'Parliament'], ['Racing Demon', 'Nertz', 'Pounce'], ['Spoons', 'Pig'], 'Kemps', ['Cuckoo', 'Ranter-go-round'],
    ['Pairs', 'Memory', 'Pelmanism', 'Concentration'], 'Cassino', 'Skat', 'Belote', ['Tarot', 'French tarot', 'Tarock'], 'Scopa', 'Briscola', 'Mus',
    ['Dobble', 'Spot It'], 'Love Letter', 'Sushi Go', 'Coup', 'Hanabi', 'Dominion', 'Hearthstone', 'Gwent', 'Marvel Snap', 'Monopoly Deal', 'Bang!',
    'The Mind', 'Fluxx', 'Munchkin', 'Five Hundred', 'Rook', 'Pitch', 'Ninety-nine', 'Egyptian Ratscrew', 'Golf', 'Donkey', 'Snip Snap Snorem',
    'Sheepshead', 'Uno No Mercy', 'Kings', 'Ride the Bus'],
  reject: ['Monopoly', 'Chess', 'Jenga', 'Scrabble', 'Dominoes', 'Bingo', 'Roulette', 'Rummikub', 'Mahjong', 'Yahtzee', 'Checkers'],
  knowable: 8, topShare: 0.3, ease: 90,
  explanation: 'Snap, Go Fish, Uno, poker, blackjack, rummy, cheat and solitaire are all card games.',
  sources: [W('List_of_card_games'), 'https://www.pagat.com/'],
  completeness: 'near-complete: open category; ~100 games and regional names listed (pagat.com catalogues hundreds more obscure ones)'
});

add({
  prompt: 'A gym exercise',
  answers: ['Squat', ['Goblet squat', 'Front squat', 'Back squat', 'Hack squat', 'Split squat', 'Bulgarian split squat', 'Jump squat'], 'Deadlift',
    ['Romanian deadlift', 'RDL', 'Sumo deadlift', 'Stiff-legged deadlift'], ['Bench press', 'Bench', 'Incline press', 'Incline bench', 'Decline press', 'Dumbbell press', 'Chest press'],
    ['Push-up', 'Press-up'], ['Pull-up', 'Chin-up'], 'Sit-up', ['Crunch', 'Bicycle crunch'], ['Plank', 'Side plank'], 'Burpee', ['Lunge', 'Walking lunge'],
    ['Bicep curl', 'Curl', 'Hammer curl', 'Preacher curl', 'Biceps curl'], ['Shoulder press', 'Overhead press', 'Military press', 'Arnold press'],
    ['Lat pulldown', 'Pulldown'], ['Row', 'Bent-over row', 'Seated row', 'Cable row', 'Upright row', 'Dumbbell row', 'Barbell row', 'T-bar row'],
    ['Dips', 'Tricep dips'], ['Tricep extension', 'Skull crusher', 'Tricep pushdown', 'Overhead extension', 'Kickback'], 'Leg press', 'Leg extension',
    ['Leg curl', 'Hamstring curl'], 'Calf raise', 'Hip thrust', 'Glute bridge', 'Kettlebell swing', ['Clean and jerk', 'Clean', 'Power clean', 'Hang clean'],
    'Snatch', ['Chest fly', 'Fly', 'Pec fly', 'Pec deck', 'Cable crossover', 'Cable fly'], ['Lateral raise', 'Side raise'], 'Front raise', 'Shrug', 'Face pull',
    ["Farmer's walk", "Farmer's carry"], 'Thruster', 'Good morning', 'Step-up', 'Box jump', ['Jumping jacks', 'Star jumps'], 'Mountain climbers',
    'Russian twist', ['Leg raise', 'Hanging leg raise'], 'Wall sit', 'Pullover', 'Battle ropes', ['Sled push', 'Sled pull'], 'Wall ball', 'Muscle-up',
    'Handstand push-up', 'Superman', 'Bird dog', 'Dead bug', ['Ab rollout', 'Ab wheel'], ['Back extension', 'Hyperextension'],
    ['Hip abduction', 'Hip adduction'], ['Donkey kick', 'Glute kickback'], 'Fire hydrant', 'Clamshell', 'Toe touch',
    ['Running', 'Treadmill', 'Jogging', 'Sprints'], ['Cycling', 'Exercise bike', 'Spinning'], ['Rowing', 'Rowing machine'], ['Skipping', 'Jump rope'],
    'Stair climber', 'Cross trainer', ['Weightlifting', 'Lifting weights'], 'Inverted row', 'Pistol squat', 'Jefferson curl', 'Zottman curl', 'Woodchopper'],
  reject: ['Dumbbell', 'Barbell', 'Protein shake', 'Gym', 'Squash', 'Yoga', 'Stretching'],
  knowable: 8, topShare: 0.3, ease: 88,
  explanation: 'Squats, push-ups, deadlifts, bench press, sit-ups, burpees and bicep curls are all gym exercises.',
  sources: [W('List_of_weight_training_exercises'), W('Calisthenics')],
  completeness: 'near-complete: open category; ~70 exercises and their common variants listed; cardio machines (treadmill, rowing machine, exercise bike) accepted as the exercise they stand for'
});

add({
  prompt: 'A water sport',
  answers: ['Swimming', 'Diving', 'Surfing', 'Water polo', 'Rowing', ['Canoeing', 'Canoe', 'Canoe slalom', 'Canoe sprint'], ['Kayaking', 'Kayak'],
    ['Sailing', 'Yachting', 'Dinghy sailing'], ['Windsurfing', 'Sailboarding'], ['Kitesurfing', 'Kiteboarding'], ['Water skiing', 'Waterskiing'], 'Wakeboarding',
    ['Jet skiing', 'Jet ski'], ['Paddleboarding', 'Stand-up paddleboarding', 'SUP'], ['Artistic swimming', 'Synchronised swimming'],
    ['Bodyboarding', 'Boogie boarding'], ['Snorkelling', 'Snorkeling'], ['Scuba diving', 'Scuba'], 'Freediving', ['White-water rafting', 'Rafting'],
    'Canoe polo', ['Open water swimming', 'Wild swimming', 'Marathon swimming', 'Channel swimming'], ['Dragon boat racing', 'Dragon boating'],
    ['Underwater hockey', 'Octopush'], 'Underwater rugby', ['Cliff diving', 'High diving'], 'Coasteering', ['Powerboat racing', 'Powerboating', 'Speedboat racing'],
    'Wakesurfing', 'Kneeboarding', 'Parasailing', 'Flyboarding', ['Foiling', 'Hydrofoiling', 'Wing foiling', 'Wingfoiling'], 'Skimboarding', 'Bodysurfing',
    'Spearfishing', 'Tubing', 'Aquathlon', 'Lifesaving', 'Fin swimming', ['Aqua aerobics', 'Water aerobics'], ['Fishing', 'Angling'], 'Water volleyball',
    'Canyoning', 'Gig rowing', 'Outrigger canoeing', 'Water basketball'],
  reject: ['Ice hockey', 'Skiing', 'Ice skating', 'Curling', 'Snowboarding', 'Bobsleigh'],
  knowable: 10, topShare: 0.35, ease: 90,
  explanation: 'Swimming, surfing, diving, water polo, rowing, canoeing, sailing and water skiing are all water sports.',
  sources: [W('Water_sport'), W('List_of_water_sports')],
  completeness: 'near-complete: open category; fishing/angling is accepted as defensible (it appears on water-sport lists) though few would call it one'
});

add({
  prompt: 'A martial art',
  answers: ['Karate', 'Judo', ['Taekwondo', 'Tae Kwon Do', 'Tae kwon-do'], ['Kung fu', 'Gung fu', 'Wushu', 'Shaolin kung fu'],
    ['Jujutsu', 'Jiu-jitsu', 'Ju-jitsu', 'Jujitsu'], ['Brazilian jiu-jitsu', 'BJJ'], 'Aikido', 'Kickboxing', ['Muay Thai', 'Thai boxing'],
    'Boxing', ['Wrestling', 'Greco-Roman wrestling', 'Freestyle wrestling', 'Catch wrestling'], ['Mixed martial arts', 'MMA', 'Cage fighting'],
    'Krav Maga', 'Capoeira', ['Wing Chun', 'Wing Tsun'], ['Tai chi', "T'ai chi", 'Taiji', 'Tai chi chuan'], 'Sumo', 'Kendo', 'Jeet Kune Do', 'Hapkido',
    'Savate', 'Sambo', ['Kenpo', 'Kempo'], ['Silat', 'Pencak silat'], ['Eskrima', 'Escrima', 'Arnis', 'Kali'], 'Ninjutsu', 'Kalaripayattu', ['Hung Gar', 'Hung Ga'],
    'Bartitsu', 'Vovinam', 'Lethwei', 'Bokator', 'Pankration', 'Systema', ['Sanda', 'Sanshou'], 'Iaido', 'Kyudo', 'Kenjutsu', 'Fencing',
    ['Kyokushin', 'Kyokushin karate'], ['Shotokan', 'Shotokan karate'], 'Goju-ryu', 'Wado-ryu', 'Choi Kwang Do', 'Tang Soo Do', 'Hwa Rang Do', 'Kudo',
    'Glima', 'Dambe', 'Bajiquan', 'Baguazhang', 'Xingyiquan', ['Praying mantis kung fu', 'Praying mantis'], 'Choy Li Fut', 'Kobudo', 'Shorinji Kempo',
    'Bojutsu', 'Naginatajutsu', 'Canne de combat', ['HEMA', 'Historical European martial arts'], 'Combat sambo', 'Jukendo', 'Sumo wrestling', 'Kurash', 'Ssireum', 'Taido'],
  reject: ['Yoga', 'Pilates', 'Zumba', 'Breakdancing', 'Parkour', 'Gymnastics', 'Karaoke', 'Kabaddi'],
  knowable: 7, topShare: 0.4, ease: 87,
  explanation: 'Karate, judo, taekwondo, kung fu, jiu-jitsu, aikido, kickboxing and Muay Thai are all martial arts.',
  sources: [W('List_of_martial_arts'), W('Martial_arts')],
  completeness: 'near-complete: open category; boxing, wrestling and fencing accepted because Wikipedia\'s list of martial arts includes them; hundreds of minor styles exist'
});

add({
  prompt: 'A type of puzzle',
  answers: [['Jigsaw', 'Jigsaw puzzle'], 'Crossword', ['Cryptic crossword', 'Cryptic'], ['Sudoku', 'Killer sudoku'], ['Wordsearch', 'Word search'],
    ["Rubik's Cube", 'Rubiks cube', 'Speed cube', "Rubik's Revenge", 'Pyraminx', 'Megaminx', 'Skewb'], 'Wordle', 'Maze', 'Riddle',
    ['Logic puzzle', 'Logic grid'], 'Kakuro', ['Nonogram', 'Picross', 'Griddler', 'Hanjie'], 'Tangram', ['Dot-to-dot', 'Dot to dot', 'Join the dots'],
    'Spot the difference', 'Anagram', ['Sliding puzzle', '15 puzzle', 'Sliding block puzzle'], 'Tower of Hanoi', 'KenKen', 'Futoshiki', 'Word ladder',
    'Connections', 'Codeword', ['Brain teaser', 'Brainteaser'], 'Lateral thinking puzzle', 'Mechanical puzzle', 'Escape room', 'Rebus',
    ['Cryptogram', 'Cipher', 'Code breaker'], 'Hashi', 'Slitherlink', 'Minesweeper', ['Chess puzzle', 'Chess problem'], 'Mahjong solitaire',
    ['Kriss kross', 'Fill-in'], ['Arrowword', 'Arroword'], 'Hidato', 'Puzzle box', ['Burr puzzle', 'Interlocking puzzle'], 'Magic square',
    'Matchstick puzzle', 'Word wheel', 'Pentomino', 'Jumble', 'Odd one out', ['Hidden object', "Where's Wally"], 'Quordle', 'Nerdle', 'Strands',
    'Spelling Bee', 'Mini crossword', 'Queens', 'Number puzzle', 'Picture puzzle', '3D puzzle', 'Wire puzzle', 'Pattern puzzle', 'Sequence puzzle', 'Missing number'],
  reject: ['Quiz', 'Trivia', 'Tetris', 'Chess', 'Monopoly', 'Puzzle'],
  knowable: 7, topShare: 0.35, ease: 85,
  explanation: "Jigsaws, crosswords, sudoku, wordsearches, Rubik's Cubes, mazes and riddles are all types of puzzle.",
  sources: [W('Puzzle'), W('List_of_puzzle_video_games')],
  completeness: 'near-complete: open category; all everyday paper, word, number, mechanical and app puzzles listed'
});

add({
  prompt: "A game played at children's parties",
  answers: ['Musical chairs', 'Musical statues', 'Musical bumps', 'Musical cushions', 'Pass the parcel', ['Pin the tail on the donkey', 'Pin the tail'],
    ['Sleeping lions', 'Dead lions'], 'Simon says', ['Hide and seek', 'Hide-and-seek'], 'Sardines', ['Treasure hunt', 'Scavenger hunt'],
    ['Bobbing for apples', 'Apple bobbing', 'Apple dunking'], 'Sack race', 'Egg and spoon race', 'Three-legged race', ['Piñata', 'Pinata'], 'Limbo',
    'Charades', ['Wink murder', 'Murder in the dark'], ["Chinese whispers", 'Telephone', 'Broken telephone'], ['Duck duck goose', 'Duck, duck, goose'],
    ["Blind man's buff", "Blind man's bluff"], ["What's the time, Mr Wolf?", "What's the time Mr Wolf"], 'Hot potato',
    ["Grandmother's footsteps", 'Granny\'s footsteps', 'Red light, green light', 'Red light green light', 'Statues'], ['Corners', 'Four corners'],
    'Stuck in the mud', ['Tag', 'Tig', 'It', 'Tiggy', 'Had'], ['Wrap the mummy', 'Mummy wrap', 'Toilet roll mummy'], ['Doughnut eating', 'Donut on a string'],
    ['Pass the balloon', 'Balloon race'], ['Balloon stomp', 'Balloon pop'], ['Hokey cokey', 'Hokey pokey'], 'Conga', 'Follow the leader', 'Twister',
    'Heads down thumbs up', ['Port and starboard', "Captain's coming"], 'Bean bag race', ['Hunt the thimble', 'Hide the thimble'], "Kim's game",
    'Splat', 'Pass the orange', 'Chocolate game', ['Musical islands', 'Musical hoops'], 'Fishing game', 'Hangman', 'Rock paper scissors',
    'Keep the balloon up', 'Freeze dance', 'Cops and robbers', 'Bingo', 'Squeak piggy squeak', "Farmer's in his den", 'Ring a ring o\' roses', 'Dodgeball'],
  reject: ['Monopoly', 'Fortnite', 'Football', 'Poker'],
  knowable: 7, topShare: 0.3, ease: 87,
  explanation: 'Musical chairs, pass the parcel, musical statues, pin the tail on the donkey, sleeping lions and hide and seek are party classics.',
  sources: [W('Party_game'), W('List_of_traditional_children%27s_games')],
  completeness: 'near-complete: open category with UK regional names; ~60 games listed'
});

add({
  prompt: 'A gardening tool',
  answers: ['Spade', ['Fork', 'Garden fork', 'Hand fork', 'Pitchfork'], ['Rake', 'Leaf rake'], ['Hoe', 'Dutch hoe', 'Draw hoe'], 'Trowel',
    ['Shears', 'Hedge shears', 'Garden shears', 'Grass shears'], ['Secateurs', 'Pruners', 'Pruning shears'], 'Wheelbarrow', 'Watering can', ['Hose', 'Hosepipe'],
    ['Lawnmower', 'Mower', 'Lawn mower'], ['Strimmer', 'Line trimmer', 'Weed whacker', 'Weed eater', 'Grass trimmer'], 'Loppers', ['Dibber', 'Dibble'],
    'Leaf blower', ['Edger', 'Lawn edger', 'Half-moon edger'], ['Pruning saw', 'Bow saw', 'Saw'], 'Sprinkler', ['Hedge trimmer', 'Hedge cutter'],
    ['Kneeler', 'Kneeling pad'], ['Gardening gloves', 'Gloves'], ['Cultivator', 'Hand cultivator'], ['Rotavator', 'Rototiller', 'Tiller'], 'Bulb planter',
    'Spreader', 'Shovel', 'Scythe', 'Sickle', ['Aerator', 'Lawn aerator'], 'Scarifier', ['Weeder', 'Daisy grubber', 'Weeding fork'], 'Pruning knife', 'Axe',
    'Chainsaw', ['Sieve', 'Riddle'], 'Trug', 'Mattock', ['Pickaxe', 'Pick'], 'Post-hole digger', ['Sprayer', 'Pressure sprayer'], 'Pole pruner',
    'Leaf grabbers', 'Garden vacuum', 'Lawn roller', 'Billhook', 'Machete', 'Garden line', 'Seed tray', 'Soil tester', 'Leaf sweeper', 'Snips', 'Pressure washer'],
  reject: ['Hammer', 'Screwdriver', 'Shed', 'Greenhouse', 'Compost', 'Gnome', 'Plant pot', 'Spanner'],
  knowable: 7, topShare: 0.3, ease: 86,
  explanation: 'Spades, forks, rakes, trowels, hoes, shears, secateurs and watering cans are all gardening tools.',
  sources: [W('List_of_gardening_tools'), W('Garden_tool')],
  completeness: 'near-complete: open category; all common hand and power tools listed'
});

add({
  prompt: 'A gymnastics move',
  answers: ['Cartwheel', 'Handstand', ['Forward roll', 'Roly-poly', 'Roly poly'], 'Backward roll', ['Backflip', 'Back flip', 'Back somersault', 'Back tuck', 'Back salto'],
    ['Front flip', 'Front tuck', 'Front somersault', 'Front salto'], ['Somersault', 'Salto', 'Flip'], ['Round-off', 'Roundoff'],
    ['Walkover', 'Back walkover', 'Front walkover'], ['Handspring', 'Back handspring', 'Front handspring', 'Flick-flack', 'Flic-flac', 'Flick'],
    ['Splits', 'Box splits', 'Split'], ['Bridge', 'Crab'], ['Aerial', 'Aerial cartwheel', 'Side aerial', 'Front aerial'], 'Layout', 'Pike', 'Tuck', 'Straddle',
    'Yurchenko', 'Tsukahara', 'Biles', 'Kip', ['Giant', 'Giant swing'], 'Headstand', 'Pirouette', ['Twist', 'Full twist', 'Double twist'],
    ['Double back', 'Double backflip', 'Double back somersault'], 'Arabesque', ['Leap', 'Split leap', 'Switch leap', 'Stag leap'], ['Scale', 'Y scale'],
    ['Straddle jump', 'Pike jump', 'Tuck jump', 'Star jump', 'Wolf jump'], 'Back extension roll', 'Handstand walk', ['Flair', 'Thomas flair', 'Pommel circles'],
    ['Iron cross', 'Cross'], 'Planche', 'L-sit', 'Muscle-up', ['Front lever', 'Back lever', 'Lever'], ['Hip circle', 'Clear hip circle'], 'Cast', 'Dismount',
    'Amanar', 'Produnova', 'Kovacs', 'Tkachev', 'Jaeger', 'Gienger', 'Healy', 'Arabian', 'Full-in', ['Whip', 'Whipback', 'Whip back'], 'Barani', 'Rudi',
    'Randi', 'Triffis', ['Headspring', 'Neckspring'], 'Dive roll', ['Shoulder stand', 'Candlestick'], ['Log roll', 'Pencil roll'], 'Straddle roll',
    'Valdez', 'Tinsica', 'Turn', 'Sissone', 'Chest roll', 'Kickover', 'Moonsault', 'Handstand pirouette', 'Shaposhnikova', 'Comaneci'],
  reject: ['Vault', 'Beam', 'Bars', 'Uneven bars', 'Rings', 'Pommel horse', 'Floor', 'Parallel bars', 'Trampoline', 'Leotard'],
  knowable: 6, topShare: 0.4, ease: 82,
  explanation: 'Cartwheels, handstands, forward rolls, backflips, round-offs, walkovers and handsprings are all gymnastics moves.',
  sources: [W('Glossary_of_gymnastics_terms'), W('Artistic_gymnastics')],
  completeness: 'near-complete: open category; all basic school-gym skills plus the best-known named elements (Yurchenko, Biles, Amanar); apparatus names rejected'
});

add({
  prompt: 'A sport at the 2026 Winter Olympics',
  answers: [['Alpine skiing', 'Skiing', 'Downhill', 'Slalom', 'Giant slalom', 'Super-G', 'Downhill skiing'], 'Biathlon', ['Bobsleigh', 'Bobsled', 'Bobsledding'],
    ['Cross-country skiing'], 'Curling', ['Figure skating', 'Ice skating', 'Skating', 'Ice dancing', 'Ice dance', 'Pairs skating'],
    ['Freestyle skiing', 'Moguls', 'Aerials', 'Ski cross', 'Slopestyle', 'Big air', 'Halfpipe'], ['Ice hockey', 'Hockey'], ['Luge', 'Sledging', 'Tobogganing'],
    'Nordic combined', ['Short track', 'Short-track speed skating'], 'Skeleton', 'Ski jumping', ['Ski mountaineering', 'Skimo'],
    ['Snowboarding', 'Snowboard', 'Snowboard cross'], 'Speed skating'],
  reject: ['Ice climbing', 'Bandy', 'Snowmobile', 'Sled dog racing', 'Ice fishing', 'Skeleton bob'].filter(x => x !== 'Skeleton bob'),
  knowable: 6, topShare: 0.35, ease: 83,
  explanation: 'Milano Cortina 2026 had 16 disciplines, from skiing, snowboarding and ice hockey to curling, luge and new ski mountaineering.',
  sources: [W('2026_Winter_Olympics')],
  completeness: 'complete: all 16 disciplines; "sledging" accepted as luge since a player cannot be expected to know the sled sports apart'
});

add({
  prompt: 'A driver you can pick in Mario Kart 8 Deluxe',
  answers: ['Mario', 'Luigi', ['Peach', 'Princess Peach'], ['Daisy', 'Princess Daisy'], 'Rosalina', 'Tanooki Mario', 'Cat Peach', 'Yoshi', 'Toad',
    ['Koopa Troopa', 'Koopa'], 'Shy Guy', 'Lakitu', 'Toadette', 'King Boo', 'Baby Mario', 'Baby Luigi', 'Baby Peach', 'Baby Daisy', 'Baby Rosalina',
    'Metal Mario', 'Pink Gold Peach', 'Gold Mario', 'Wario', 'Waluigi', ['Donkey Kong', 'DK'], 'Bowser', 'Dry Bones', ['Bowser Jr.', 'Bowser Junior'],
    'Dry Bowser', 'Lemmy', 'Larry', 'Wendy', 'Ludwig', 'Iggy', 'Roy', 'Morton', ['Koopalings', 'Koopaling'], ['Inkling', 'Inkling Girl', 'Inkling Boy'],
    'Villager', 'Isabelle', 'Link', 'Mii', 'Birdo', 'Petey Piranha', 'Wiggler', 'Kamek', 'Peachette', 'Diddy Kong', 'Funky Kong', 'Pauline'],
  reject: ['Goomba', 'Boo', 'Piranha Plant', 'Cappy', 'Kirby', 'Sonic', 'Pac-Man', 'Cow', 'Hammer Bro', 'Toadsworth', 'Nabbit', 'Luma', 'Dixie Kong',
    'Cranky Kong', 'Pianta', 'Monty Mole', 'Spiny', 'Blooper', 'Chain Chomp', 'Bullet Bill', 'Lakitu Cloud'].filter(x => x !== 'Lakitu Cloud'),
  knowable: 8, topShare: 0.5, ease: 80,
  explanation: 'Mario Kart 8 Deluxe has about 50 drivers: Mario, Luigi, Peach, Bowser, Yoshi, Toad, the Koopalings, Link and DLC racers like Birdo.',
  sources: ['https://www.mariowiki.com/Mario_Kart_8_Deluxe', W('Mario_Kart_8')],
  completeness: 'complete: base roster, Gold Mario, Mii, shared-slot variants and all eight Booster Course Pass drivers. Note: Mario Kart World (2025) extras like Cow and Goomba are rejected because the prompt names 8 Deluxe'
});

// ---------------- MEDIUM (ease 45–75) ----------------
add({
  prompt: 'A Pokémon type',
  answers: ['Normal', 'Fire', 'Water', 'Grass', 'Electric', 'Ice', 'Fighting', 'Poison', 'Ground', 'Flying', 'Psychic', 'Bug', 'Rock', 'Ghost', 'Dragon',
    'Dark', 'Steel', 'Fairy', 'Stellar'],
  reject: ['Earth', 'Metal', 'Light', 'Plant', 'Insect', 'Lightning', 'Wind', 'Sound', 'Shadow', 'Magic', 'Cosmic', 'Air', 'Legendary'],
  knowable: 7, topShare: 0.4, ease: 72,
  explanation: 'There are 18 types, including Fire, Water, Grass, Electric, Psychic, Dragon and Fairy.',
  sources: ['https://bulbapedia.bulbagarden.net/wiki/Type', W('Gameplay_of_Pok%C3%A9mon')],
  completeness: 'complete: all 18 types; Stellar (a Gen IX Tera Type) is accepted as defensible'
});

add({
  prompt: 'A La Liga club in 2026–27',
  answers: [['Real Madrid', 'Real', 'Madrid'], ['Barcelona', 'Barça', 'Barca', 'FC Barcelona'], ['Atlético Madrid', 'Atletico', 'Atleti', 'Atlético de Madrid'],
    ['Athletic Club', 'Athletic Bilbao', 'Bilbao'], ['Sevilla', 'Seville'], ['Real Betis', 'Betis'], 'Valencia', 'Villarreal', ['Real Sociedad', 'Sociedad'],
    ['Celta Vigo', 'Celta'], 'Espanyol', 'Getafe', 'Osasuna', ['Rayo Vallecano', 'Rayo'], ['Alavés', 'Deportivo Alavés'], 'Elche', 'Levante',
    ['Málaga', 'Malaga'], ['Racing Santander', 'Racing'], ['Deportivo La Coruña', 'Deportivo', 'Depor', 'Deportivo A Coruña']],
  reject: ['Girona', 'Mallorca', 'Real Mallorca', 'Oviedo', 'Real Oviedo', 'Valladolid', 'Real Valladolid', 'Las Palmas', 'Leganés', 'Cádiz', 'Granada',
    'Almería', 'Sporting Gijón', 'Zaragoza', 'Real Zaragoza', 'Benfica', 'Porto', 'Eibar'],
  knowable: 5, topShare: 0.45, ease: 68,
  explanation: '20 clubs, including Real Madrid, Barcelona, Atlético Madrid, Sevilla, Real Betis and newly promoted Deportivo, Málaga and Racing Santander.',
  sources: [W('2026%E2%80%9327_La_Liga')],
  completeness: 'complete: the 20 clubs of the current 2026–27 season (Girona, Mallorca and Oviedo were relegated in May 2026)'
});

add({
  prompt: 'A Premier League stadium in 2026–27',
  answers: [['Emirates Stadium', 'Emirates', 'Arsenal Stadium'], 'Villa Park', ['Vitality Stadium', 'Dean Court'],
    ['Gtech Community Stadium', 'Brentford Community Stadium', 'Gtech'], ['American Express Stadium', 'Amex', 'Amex Stadium', 'Falmer Stadium'],
    'Stamford Bridge', ['Coventry Building Society Arena', 'CBS Arena', 'Ricoh Arena'], 'Selhurst Park',
    ['Hill Dickinson Stadium', 'Everton Stadium', 'Bramley-Moore Dock'], 'Craven Cottage', ['MKM Stadium', 'KCOM Stadium', 'KC Stadium'], 'Portman Road',
    'Elland Road', 'Anfield', ['Etihad Stadium', 'Etihad', 'City of Manchester Stadium'], ['Old Trafford', 'Theatre of Dreams'],
    ["St James' Park", 'St James Park'], 'City Ground', 'Stadium of Light', ['Tottenham Hotspur Stadium', 'Spurs Stadium']],
  reject: ['Wembley', 'Wembley Stadium', 'Goodison Park', 'London Stadium', 'Molineux', 'Turf Moor', 'Bramall Lane', 'Hillsborough', "St Mary's",
    'King Power Stadium', 'Highbury', 'Upton Park', 'Boleyn Ground', 'White Hart Lane', 'Maine Road', 'Kenilworth Road', 'Ewood Park', 'Riverside Stadium'],
  knowable: 5, topShare: 0.3, ease: 66,
  explanation: 'Grounds include Old Trafford, Anfield, the Emirates, the Etihad, Stamford Bridge and newcomers Portman Road, the MKM Stadium and the CBS Arena.',
  sources: [W('2026%E2%80%9327_Premier_League'), W('List_of_Premier_League_stadiums')],
  completeness: "complete: the 20 home grounds of the 2026–27 clubs, with sponsor and former names; Everton's new Hill Dickinson Stadium replaces Goodison Park; West Ham, Wolves and Burnley's grounds are rejected after their relegation"
});

add({
  prompt: 'A club that has won the FA Cup since 2000',
  answers: ['Chelsea', 'Arsenal', 'Liverpool', ['Manchester United', 'Man Utd', 'Man United'], ['Manchester City', 'Man City'], 'Portsmouth',
    ['Wigan Athletic', 'Wigan'], ['Leicester City', 'Leicester'], ['Crystal Palace', 'Palace']],
  reject: ['Tottenham Hotspur', 'Tottenham', 'Spurs', 'Newcastle United', 'Newcastle', 'Everton', 'Aston Villa', 'Southampton', 'Cardiff City', 'Millwall',
    'Hull City', 'Watford', 'Stoke City', 'West Ham United', 'West Ham', 'Brighton'],
  knowable: 5, topShare: 0.3, ease: 68,
  explanation: 'Nine clubs: Arsenal (seven times), Chelsea, Manchester City, Liverpool, Manchester United, Portsmouth, Wigan, Leicester and Crystal Palace.',
  sources: [W('List_of_FA_Cup_finals'), 'https://www.thefa.com/news/2026/may/16/emirates-fa-cup-final-chelsea-v-manchester-city-report-20261605'],
  completeness: 'complete: winners 2000–2026; Manchester City beat Chelsea 1–0 in the May 2026 final (recent)'
});

add({
  prompt: 'A type of motor racing',
  answers: [['Formula One', 'F1', 'Formula 1'], ['Formula Two', 'F2', 'Formula 2'], ['Formula Three', 'F3', 'Formula 3'], 'Formula E',
    ['IndyCar', 'Indy car racing', 'Indy 500'], ['NASCAR', 'Stock car racing', 'Stock cars'], ['Rallying', 'Rally', 'WRC', 'World Rally Championship'],
    'Rallycross', ['MotoGP', 'Motorcycle racing', 'Motorbike racing', 'Grand Prix motorcycle racing'], ['Superbikes', 'World Superbike', 'BSB'],
    ['Motocross', 'MX', 'Supercross'], ['Speedway', 'Motorcycle speedway'], ['Karting', 'Go-karting', 'Go karts', 'Go-karts'], 'Drag racing', 'Drifting',
    ['Endurance racing', 'Le Mans', '24 Hours of Le Mans', 'WEC', 'Sports car racing'], ['Touring car racing', 'BTCC', 'Touring cars', 'DTM'],
    ['GT racing', 'GT3'], ['Banger racing', 'Demolition derby'], ['Hill climb', 'Hillclimbing'], ['Monster trucks', 'Monster Jam'],
    ['Dakar Rally', 'Rally raid', 'Dakar'], ['Isle of Man TT', 'TT races', 'Road racing'], 'Sidecar racing', ['Trials', 'Motorcycle trials'], 'Enduro',
    'Truck racing', ['Powerboat racing', 'F1 powerboat'], 'Autograss', 'Hot rod racing', 'Supermoto', 'Off-road racing', 'Sprint car racing',
    'Formula Ford', ['Quad racing', 'Quad bike racing'], 'Land speed racing', 'Time attack', ['Open-wheel racing', 'Single-seater racing'], 'Midget car racing',
    'Lawnmower racing', 'Sim racing'],
  reject: ['Cycling', 'Horse racing', 'Mario Kart', 'BMX', 'Tour de France', 'Bobsleigh'],
  knowable: 5, topShare: 0.5, ease: 64,
  explanation: 'Formula One, rallying, MotoGP, NASCAR, IndyCar, karting, Formula E and Le Mans endurance racing are all kinds of motor racing.',
  sources: [W('Motorsport'), W('Auto_racing'), W('Motorcycle_racing')],
  completeness: 'near-complete: open category; all major car and motorbike racing types listed; sim racing accepted as an esport form'
});

add({
  prompt: 'A type of bicycle',
  answers: ['BMX', ['Mountain bike', 'MTB', 'Mountain bicycle'], ['Road bike', 'Racing bike', 'Racer', 'Road racing bicycle'], 'Tandem',
    ['Penny-farthing', 'Penny farthing', 'High wheeler'], ['Folding bike', 'Brompton', 'Folding bicycle'], ['Electric bike', 'E-bike', 'Ebike', 'Electric bicycle'],
    ['Fixie', 'Fixed-gear', 'Fixed gear'], ['Hybrid', 'Hybrid bike'], ['Cruiser', 'Beach cruiser'], ['Recumbent', 'Recumbent bike'], ['Gravel bike', 'Gravel'],
    ['Touring bike', 'Tourer'], ['Cargo bike', 'Bakfiets', 'Box bike'], ['Track bike', 'Track bicycle'], ['Time trial bike', 'TT bike', 'Triathlon bike'],
    ['Fat bike', 'Fatbike'], 'Balance bike', ['Dutch bike', 'City bike', 'Town bike', 'Roadster', 'Commuter bike'], ['Cyclocross bike', 'Cyclo-cross bike'],
    ['Chopper', 'Raleigh Chopper'], ['Boneshaker', 'Velocipede'], ['Downhill bike', 'Enduro bike', 'Trail bike', 'Hardtail', 'Full suspension'],
    ['Trials bike', 'Dirt jumper', 'Jump bike'], ['Single-speed', 'Singlespeed'], ['Step-through', "Ladies' bike"], 'Safety bicycle', 'Lowrider',
    'Bamboo bike', ['Tall bike', 'Tallbike'], ['Hire bike', 'Boris bike', 'Santander bike', 'Lime bike'], ["Kids' bike", 'Stabilisers'].slice(0, 1), 'Stunt bike', 'Aero bike', 'Gravel bike'].filter((v, i, a) => !(v === 'Gravel bike' && i === a.length - 1)),
  reject: ['Unicycle', 'Tricycle', 'Motorbike', 'Motorcycle', 'Quad bike', 'Exercise bike', 'Spin bike', 'Scooter', 'Moped', 'Dirt bike'],
  knowable: 5, topShare: 0.35, ease: 66,
  explanation: 'BMXs, mountain bikes, road bikes, tandems, penny-farthings, folding bikes and e-bikes are all types of bicycle.',
  sources: [W('List_of_bicycle_types'), W('Bicycle')],
  completeness: 'near-complete: open category; all types on Wikipedia\'s list of bicycle types that a player would plausibly type. Tricycles and unicycles are rejected because they are not bicycles; "dirt bike" is rejected because in UK usage it means a motorbike'
});

add({
  prompt: 'A shot in tennis',
  answers: ['Forehand', ['Backhand', 'Two-handed backhand', 'One-handed backhand'], ['Serve', 'Service', 'First serve', 'Second serve', 'Flat serve', 'Kick serve', 'Slice serve', 'Topspin serve', 'Underarm serve'],
    'Volley', 'Half-volley', 'Lob', ['Smash', 'Overhead smash', 'Overhead', 'Jump smash'], ['Drop shot', 'Drop'], 'Slice', 'Topspin', 'Passing shot',
    ['Return', 'Return of serve'], 'Ace', 'Approach shot', 'Groundstroke', 'Chip', ['Tweener', 'Between the legs', 'Hot dog'], 'Moonball', 'Drive',
    'Swinging volley', 'Drop volley', 'Lob volley', 'Squash shot', ['Inside-out forehand', 'Inside out'], ['Down the line'], ['Cross-court', 'Crosscourt'],
    ['Chip and charge'], 'Backspin', 'Bounce smash', 'Sneak attack'],
  reject: ['Deuce', 'Love', 'Let', 'Fault', 'Double fault', 'Rally', 'Spike', 'Clear', 'Dink', 'Bunt', 'Putt'],
  knowable: 5, topShare: 0.35, ease: 60,
  explanation: 'Forehand, backhand, serve, volley, lob, smash, slice and drop shot are all tennis shots.',
  sources: [W('Glossary_of_tennis_terms'), W('Tennis_shots')],
  completeness: 'near-complete: open-ish vocabulary; all standard strokes and the common named variants are listed'
});

add({
  prompt: 'A craft that uses yarn or thread',
  answers: ['Knitting', ['Crochet', 'Crocheting', 'Amigurumi', 'Tunisian crochet'], 'Embroidery', ['Cross-stitch', 'Cross stitch'], ['Sewing', 'Hand sewing'],
    'Weaving', ['Macramé', 'Macrame'], 'Quilting', 'Needlepoint', 'Tapestry', 'Tatting', ['Lace-making', 'Lacemaking', 'Bobbin lace'],
    ['Felting', 'Needle felting', 'Wet felting'], ['Rug hooking', 'Latch hook', 'Rug making'], ['Friendship bracelets', 'Friendship bracelet'],
    ['French knitting', 'Spool knitting', 'Corking', 'Finger knitting', 'Arm knitting', 'Loom knitting'], ['Spinning', 'Hand spinning'], 'Kumihimo',
    ['Punch needle', 'Punch needle embroidery'], 'String art', "God's eye", ['Pom-pom making', 'Pom-poms'], 'Tassel making', 'Appliqué', 'Patchwork', 'Smocking',
    'Darning', 'Crewelwork', 'Blackwork', 'Sashiko', 'Hardanger', ['Braiding', 'Plaiting'], 'Dreamcatcher making', 'Visible mending', 'Tufting', 'Bookbinding', 'Beading'],
  reject: ['Origami', 'Pottery', 'Painting', 'Tie-dye', 'Knotting', 'Woodwork', 'Collage'],
  knowable: 4, topShare: 0.5, ease: 62,
  explanation: 'Knitting, crochet, embroidery, cross-stitch, sewing, weaving and macramé all use yarn or thread.',
  sources: [W('Needlework'), W('Fiber_art'), W('Textile_arts')],
  completeness: 'near-complete: open category; all mainstream needle, textile and string crafts listed (bookbinding and beading accepted since both sew with thread)'
});

add({
  prompt: 'A nickname of a Premier League club in 2026–27',
  answers: ['Gunners', ['Villans', 'Lions'], 'Cherries', 'Bees', ['Seagulls', 'Gulls', 'Albion'], ['Blues', 'Pensioners'], 'Sky Blues', ['Eagles', 'Glaziers'],
    ['Toffees', 'Toffeemen', "People's Club"], 'Cottagers', 'Tigers', ['Tractor Boys', 'Town'], ['Whites', 'Peacocks'], 'Reds', ['Citizens', 'Cityzens'],
    'Red Devils', ['Magpies', 'Toon', 'Toon Army', 'Geordies'], ['Tricky Trees', 'Garibaldis'], ['Black Cats', 'Mackems', 'The Lads'], ['Spurs', 'Lilywhites'],
    ['United'], ['City']],
  reject: ['Hammers', 'Irons', 'Wolves', 'Clarets', 'Saints', 'Foxes', 'Canaries', 'Blades', 'Owls', 'Baggies', 'Potters', 'Hornets', 'Swans', 'Robins', 'Hatters', 'Rams'],
  knowable: 5, topShare: 0.3, ease: 58,
  explanation: "Nicknames include the Gunners, Red Devils, Magpies, Toffees, Cherries, Bees, Black Cats and newcomers the Tigers, Tractor Boys and Sky Blues.",
  sources: [W('List_of_association_football_club_nicknames_in_England'), W('2026%E2%80%9327_Premier_League')],
  completeness: 'complete for the 20 clubs\' established nicknames; generic "United", "City", "Town" and shared "Blues/Reds/Whites/Sky Blues" are accepted because they are used for current clubs. Hammers, Wolves and Clarets are rejected after relegation in 2026'
});

add({
  prompt: 'A football skill move',
  answers: [['Step-over', 'Stepover', 'Scissors'], ['Nutmeg', 'Megs', 'Meg'], ['Rainbow flick', 'Rainbow'], 'Cruyff turn', 'Rabona',
    ['Bicycle kick', 'Overhead kick'], 'Scissor kick', ['Elastico', 'Flip flap', 'Flip-flap'], ['Roulette', 'Maradona turn', 'Marseille turn', 'Zidane turn', '360 spin'],
    ['Keepy-uppy', 'Keepie-uppie', 'Kick-ups', 'Keepy-ups', 'Juggling'], 'Panenka', ['Chip', 'Lob'], ['Sombrero', 'Flick-up', 'Sombrero flick'],
    ['Heel flick', 'Backheel', 'Back heel', 'Heel chop'], ['Drag back', 'Pull back'], 'Scorpion kick', 'Around the world', ['La Croqueta', 'Croqueta'],
    'McGeady spin', ['Body feint', 'Feint', 'Dummy', 'Shimmy'], 'Hocus pocus', ['Seal dribble', 'Seal dribbling'], ['Ball roll', 'Sole roll'],
    ['Fake shot', 'Fake pass'], ['Ronaldo chop', 'Chop'], 'Berba spin', ['Trivela', 'Outside of the boot'], ['Knuckleball', 'Knuckle ball'], 'Finesse shot',
    'Okocha step-over', ['Scoop turn'], 'Rondo', 'Bridge', 'Toe poke', 'Diving header', 'Elastico chop', 'Lane change', 'Cut inside', 'Cuauhteminha'],
  reject: ['Header', 'Tackle', 'Pass', 'Shot', 'Goal', 'Penalty', 'Free kick', 'Corner', 'Offside', 'Throw-in', 'Slide tackle', 'Kickflip', 'Ollie'],
  knowable: 5, topShare: 0.3, ease: 56,
  explanation: 'Step-overs, nutmegs, rainbow flicks, Cruyff turns, rabonas, bicycle kicks and the Panenka are all football skills.',
  sources: [W('Glossary_of_association_football_terms'), W('Dribbling#Association_football')],
  completeness: 'near-complete: open vocabulary; the common EA FC skill moves and named tricks are listed; basic actions (header, tackle, pass) are rejected'
});

add({
  prompt: 'An F1 race driver at the start of the 2026 season',
  answers: [['Lando Norris', 'Norris', 'Lando'], ['Oscar Piastri', 'Piastri'], ['Max Verstappen', 'Verstappen', 'Max'], ['Isack Hadjar', 'Hadjar'],
    ['Charles Leclerc', 'Leclerc'], ['Lewis Hamilton', 'Hamilton'], ['George Russell', 'Russell'], ['Kimi Antonelli', 'Antonelli', 'Andrea Kimi Antonelli'],
    ['Fernando Alonso', 'Alonso'], ['Lance Stroll', 'Stroll'], ['Pierre Gasly', 'Gasly'], ['Franco Colapinto', 'Colapinto'], ['Alex Albon', 'Albon', 'Alexander Albon'],
    ['Carlos Sainz', 'Sainz'], ['Esteban Ocon', 'Ocon'], ['Oliver Bearman', 'Bearman', 'Ollie Bearman'], ['Liam Lawson', 'Lawson'], ['Arvid Lindblad', 'Lindblad'],
    ['Nico Hülkenberg', 'Hulkenberg', 'Hülkenberg'], ['Gabriel Bortoleto', 'Bortoleto'], ['Sergio Pérez', 'Perez', 'Checo'], ['Valtteri Bottas', 'Bottas']],
  reject: ['Yuki Tsunoda', 'Tsunoda', 'Daniel Ricciardo', 'Ricciardo', 'Jack Doohan', 'Doohan', 'Sebastian Vettel', 'Vettel', 'Mick Schumacher', 'Schumacher',
    'Michael Schumacher', 'Jenson Button', 'Button', 'Zhou Guanyu', 'Zhou', 'Kevin Magnussen', 'Magnussen', 'Logan Sargeant', 'Kimi Räikkönen', 'Raikkonen', 'Ayrton Senna', 'Senna', 'Nigel Mansell'],
  knowable: 4, topShare: 0.55, ease: 58,
  explanation: '22 drivers started 2026, from Norris, Verstappen, Hamilton and Leclerc to Cadillac\'s Pérez and Bottas and rookie Arvid Lindblad.',
  sources: ['https://www.formula1.com/en/latest/article/who-are-the-2026-formula-1-drivers.3mVj9UTWK7Puz2QuScnzuz.3mVj9UTWK7Puz2QuScnzuz/',
    'https://www.the-race.com/formula-1/f1-2026-entry-list-driver-numbers-chassis-engines/'],
  completeness: 'complete: the 22 race drivers on the FIA 2026 entry list (11 teams incl. Cadillac). Bounded to the start of the season because mid-season stand-ins occurred (e.g. Lawson moved up to Red Bull for the Dutch GP, per reports); "Kimi" alone goes to Antonelli'
});

add({
  prompt: 'A property on the classic UK Monopoly board',
  answers: ['Old Kent Road', ['Whitechapel Road', 'Whitechapel'], ['The Angel Islington', 'Angel Islington', 'The Angel'], 'Euston Road', 'Pentonville Road',
    'Pall Mall', 'Whitehall', 'Northumberland Avenue', 'Bow Street', 'Marlborough Street', 'Vine Street', ['Strand', 'The Strand'], 'Fleet Street',
    'Trafalgar Square', 'Leicester Square', 'Coventry Street', 'Piccadilly', 'Regent Street', 'Oxford Street', 'Bond Street', 'Park Lane', 'Mayfair',
    ["King's Cross Station", "King's Cross"], ['Marylebone Station', 'Marylebone'], ['Fenchurch Street Station', 'Fenchurch Street'],
    ['Liverpool Street Station', 'Liverpool Street'], ['Electric Company'], ['Water Works', 'Waterworks']],
  reject: ['Go', 'Jail', 'Free Parking', 'Go to Jail', 'Chance', 'Community Chest', 'Income Tax', 'Super Tax', 'Boardwalk', 'Park Place', 'Baker Street',
    'Euston Station', 'Paddington', 'Waterloo', 'Victoria', 'Oxford Circus', 'Carnaby Street', 'Abbey Road', 'Downing Street', 'Kensington'],
  knowable: 4, topShare: 0.4, ease: 55,
  explanation: '28 properties, from Old Kent Road to Mayfair, including Park Lane, Trafalgar Square, the four stations and the two utilities.',
  sources: [W('Monopoly_(game)'), W('Monopoly_(game)#United_Kingdom')],
  completeness: 'complete: 22 streets + 4 stations + Electric Company and Water Works on the standard London board; corner and tax squares are rejected'
});

add({
  prompt: 'A club in the EFL Championship in 2026–27',
  answers: [['Birmingham City', 'Birmingham'], ['Blackburn Rovers', 'Blackburn'], ['Bolton Wanderers', 'Bolton'], 'Bristol City', 'Burnley', ['Cardiff City', 'Cardiff'],
    ['Charlton Athletic', 'Charlton'], ['Derby County', 'Derby'], ['Lincoln City', 'Lincoln'], ['Middlesbrough', 'Boro'], 'Millwall', ['Norwich City', 'Norwich'],
    ['Portsmouth', 'Pompey'], ['Preston North End', 'Preston'], ['Queens Park Rangers', 'QPR'], ['Sheffield United', 'Sheff Utd'], 'Southampton',
    ['Stoke City', 'Stoke'], ['Swansea City', 'Swansea'], 'Watford', ['West Bromwich Albion', 'West Brom', 'WBA'], ['West Ham United', 'West Ham'],
    ['Wolverhampton Wanderers', 'Wolves', 'Wolverhampton'], 'Wrexham'],
  reject: ['Leicester City', 'Leicester', 'Sheffield Wednesday', 'Oxford United', 'Coventry City', 'Coventry', 'Ipswich Town', 'Ipswich', 'Hull City', 'Hull',
    'Luton Town', 'Plymouth Argyle', 'Bristol Rovers', 'Leeds United', 'Sunderland', 'Wigan Athletic', 'Reading', 'Huddersfield Town', 'Barnsley'],
  knowable: 4, topShare: 0.2, ease: 52,
  explanation: '24 clubs, including relegated West Ham, Wolves and Burnley, plus Southampton, Wrexham, Sheffield United and Norwich.',
  sources: [W('2026%E2%80%9327_EFL_Championship')],
  completeness: 'complete: the 24 clubs of the current 2026–27 season (Leicester, Sheffield Wednesday and Oxford went down in 2026; Coventry, Ipswich and Hull went up)'
});

add({
  prompt: "A club in the 2026–27 Women's Super League",
  answers: ['Arsenal', ['Aston Villa', 'Villa'], ['Birmingham City', 'Birmingham'], ['Brighton & Hove Albion', 'Brighton'], ['Charlton Athletic', 'Charlton'],
    'Chelsea', ['Crystal Palace', 'Palace'], 'Everton', 'Liverpool', ['London City Lionesses', 'London City'], ['Manchester City', 'Man City'],
    ['Manchester United', 'Man Utd', 'Man United'], ['Tottenham Hotspur', 'Tottenham', 'Spurs'], ['West Ham United', 'West Ham']],
  reject: ['Leicester City', 'Leicester', 'Newcastle United', 'Newcastle', 'Southampton', 'Durham', 'Bristol City', 'Sunderland', 'Reading', 'Lionesses', 'England'],
  knowable: 4, topShare: 0.45, ease: 52,
  explanation: 'The WSL grew to 14 clubs, including Arsenal, Chelsea, Manchester City and new arrivals Birmingham, Crystal Palace and Charlton.',
  sources: [W('2025%E2%80%9326_Women%27s_Super_League'), W('2026%E2%80%9327_Women%27s_Super_League')],
  completeness: 'complete (flag: recent): the 2025–26 article states the league expands to 14 for 2026–27 with Birmingham, Crystal Palace and Charlton promoted and Leicester relegated; the 2026–27 article itself was not fetched'
});

add({
  prompt: 'A sport at the 2026 Commonwealth Games in Glasgow',
  answers: [['Athletics', 'Para athletics', 'Running', 'Track and field', 'Sprinting', 'Marathon'], ['Swimming', 'Para swimming'],
    ['Gymnastics', 'Artistic gymnastics'], ['Track cycling', 'Cycling', 'Para cycling'], 'Netball',
    ['3x3 basketball', 'Basketball', 'Wheelchair basketball', '3x3 wheelchair basketball'], ['Bowls', 'Lawn bowls', 'Para bowls'], 'Boxing', 'Judo',
    ['Weightlifting', 'Para powerlifting', 'Powerlifting']],
  reject: ['Football', 'Hockey', 'Rugby sevens', 'Rugby', 'Squash', 'Table tennis', 'Badminton', 'Cricket', 'Diving', 'Triathlon', 'Wrestling', 'Beach volleyball',
    'Tennis', 'Golf', 'Rowing', 'Shooting', 'Mountain biking', 'Road cycling', 'Rhythmic gymnastics'],
  knowable: 4, topShare: 0.4, ease: 48,
  explanation: 'Glasgow 2026 had just 10 sports: athletics, swimming, gymnastics, track cycling, netball, 3x3 basketball, bowls, boxing, judo and weightlifting.',
  sources: [W('2026_Commonwealth_Games')],
  completeness: 'complete (flag: recent, July–August 2026): all 10 sports and their para events; hockey, rugby sevens, squash, cricket, badminton, table tennis and diving were dropped'
});

add({
  prompt: "A club in Italy's Serie A in 2026–27",
  answers: ['Atalanta', 'Bologna', 'Cagliari', 'Como', 'Fiorentina', 'Frosinone', 'Genoa', ['Inter Milan', 'Inter', 'Internazionale'], ['Juventus', 'Juve'],
    'Lazio', 'Lecce', ['AC Milan', 'Milan'], 'Monza', 'Napoli', 'Parma', ['Roma', 'AS Roma'], 'Sassuolo', 'Torino', 'Udinese', ['Venezia', 'Venice']],
  reject: ['Empoli', 'Cremonese', 'Pisa', 'Hellas Verona', 'Verona', 'Sampdoria', 'Palermo', 'Salernitana', 'Spezia', 'Bari', 'Brescia', 'Chievo', 'Real Madrid', 'Benevento'],
  knowable: 4, topShare: 0.35, ease: 47,
  explanation: '20 clubs, including Juventus, AC Milan, Inter, Napoli, Roma, Lazio and newly promoted Venezia, Frosinone and Monza.',
  sources: [W('2026%E2%80%9327_Serie_A')],
  completeness: 'complete: the 20 clubs of the current 2026–27 season ("Milan" goes to AC Milan; both Milan clubs are right anyway)'
});

// ---------------- HARD (ease 12–45) ----------------
add({
  prompt: 'A team in the NBA',
  answers: [['Los Angeles Lakers', 'Lakers', 'LA Lakers', 'Los Angeles', 'LA'], ['Boston Celtics', 'Celtics', 'Boston'], ['Chicago Bulls', 'Bulls', 'Chicago'],
    ['Golden State Warriors', 'Warriors', 'Golden State'], ['Miami Heat', 'Heat', 'Miami'], ['New York Knicks', 'Knicks', 'New York'], ['Brooklyn Nets', 'Nets', 'Brooklyn'],
    ['Philadelphia 76ers', '76ers', 'Sixers', 'Philadelphia'], ['Toronto Raptors', 'Raptors', 'Toronto'], ['Milwaukee Bucks', 'Bucks', 'Milwaukee'],
    ['Cleveland Cavaliers', 'Cavaliers', 'Cavs', 'Cleveland'], ['Detroit Pistons', 'Pistons', 'Detroit'], ['Indiana Pacers', 'Pacers', 'Indiana'],
    ['Atlanta Hawks', 'Hawks', 'Atlanta'], ['Charlotte Hornets', 'Hornets', 'Charlotte'], ['Orlando Magic', 'Magic', 'Orlando'],
    ['Washington Wizards', 'Wizards', 'Washington'], ['Denver Nuggets', 'Nuggets', 'Denver'], ['Minnesota Timberwolves', 'Timberwolves', 'Wolves', 'Minnesota'],
    ['Oklahoma City Thunder', 'Thunder', 'OKC', 'Oklahoma City'], ['Portland Trail Blazers', 'Trail Blazers', 'Blazers', 'Portland'],
    ['Utah Jazz', 'Jazz', 'Utah'], ['LA Clippers', 'Clippers', 'Los Angeles Clippers'], ['Phoenix Suns', 'Suns', 'Phoenix'],
    ['Sacramento Kings', 'Kings', 'Sacramento'], ['Dallas Mavericks', 'Mavericks', 'Mavs', 'Dallas'], ['Houston Rockets', 'Rockets', 'Houston'],
    ['Memphis Grizzlies', 'Grizzlies', 'Memphis'], ['New Orleans Pelicans', 'Pelicans', 'New Orleans'], ['San Antonio Spurs', 'San Antonio']],
  reject: ['Harlem Globetrotters', 'Seattle SuperSonics', 'SuperSonics', 'Sonics', 'New Jersey Nets', 'Vancouver Grizzlies', 'Charlotte Bobcats', 'Bobcats',
    'Seattle', 'Las Vegas', 'Patriots', 'Yankees', 'Dodgers', 'Cowboys', 'London Lions'],
  knowable: 4, topShare: 0.4, ease: 44,
  explanation: '30 teams, including the Lakers, Celtics, Bulls, Warriors, Knicks, Heat and Thunder.',
  sources: [W('National_Basketball_Association')],
  completeness: 'complete: all 30 franchises, with nicknames and home cities; "Spurs" alone is left out deliberately so a typo cannot slip Tottenham in, but "San Antonio Spurs" and "San Antonio" count. Defunct names (SuperSonics, Bobcats, New Jersey Nets) are rejected'
});

add({
  prompt: 'A position in netball',
  answers: [['Goal Shooter', 'GS'], ['Goal Attack', 'GA'], ['Wing Attack', 'WA'], ['Centre', 'Center'], ['Wing Defence', 'WD', 'Wing Defense'],
    ['Goal Defence', 'GD', 'Goal Defense'], ['Goal Keeper', 'GK', 'Goalkeeper']],
  reject: ['Striker', 'Pivot', 'Point guard', 'Defender', 'Attacker', 'Wing', 'Shooter', 'Midfield', 'Keeper'],
  knowable: 4, topShare: 0.3, ease: 42,
  explanation: 'Seven positions: Goal Shooter, Goal Attack, Wing Attack, Centre, Wing Defence, Goal Defence and Goal Keeper.',
  sources: [W('Netball'), 'https://netballeurope.com/rules'.replace('https://netballeurope.com/rules', 'https://www.englandnetball.co.uk/')],
  completeness: 'complete: the seven positions and their bib letters (bare "C" is not listed because a single letter is too easy to hit by accident)'
});

add({
  prompt: 'A type of golf club',
  answers: ['Driver', ['Putter', 'Belly putter', 'Long putter', 'Broomstick putter'], ['Iron', 'Long iron', 'Short iron', 'Mid iron', '1-iron', '2-iron', '3-iron', '4-iron',
    '5-iron', '6-iron', '7-iron', '8-iron', '9-iron', 'Seven iron', 'Nine iron'], ['Wedge', 'Approach wedge'], 'Pitching wedge', 'Sand wedge', 'Lob wedge', 'Gap wedge',
    ['Wood', 'Fairway wood', '3-wood', '5-wood', '7-wood', 'Three wood'], ['Hybrid', 'Rescue', 'Utility'], 'Chipper', 'Mashie', 'Niblick', 'Mashie niblick',
    'Brassie', 'Spoon', 'Cleek', 'Baffy', 'Jigger', 'Blade'],
  reject: ['Tee', 'Golf ball', 'Caddie', 'Bat', 'Stick', 'Bag', 'Hockey stick', 'Racket', 'Hole', 'Green'],
  knowable: 3, topShare: 0.45, ease: 42,
  explanation: 'Golfers carry drivers, woods, hybrids, irons, wedges and a putter.',
  sources: [W('Golf_club')],
  completeness: 'complete: every modern club type and numbered variant, plus historical names (mashie, niblick, spoon) from the article'
});

add({
  prompt: 'A yoga pose',
  answers: [['Downward dog', 'Downward-facing dog', 'Adho mukha svanasana', 'Down dog'], ['Upward dog', 'Upward-facing dog'], ["Child's pose", 'Balasana', 'Child'],
    ['Tree', 'Tree pose', 'Vrksasana'], ['Warrior', 'Warrior I', 'Warrior II', 'Warrior III', 'Virabhadrasana', 'Warrior pose'], ['Reverse warrior', 'Peaceful warrior', 'Humble warrior'],
    ['Cobra', 'Bhujangasana', 'Baby cobra'], ['Lotus', 'Padmasana', 'Half lotus'], ['Mountain', 'Tadasana'], 'Plank', 'Side plank', 'Bridge', ['Cat-cow', 'Cat', 'Cow'],
    ['Corpse', 'Savasana', 'Shavasana'], ['Triangle', 'Trikonasana', 'Revolved triangle'], ['Boat', 'Navasana'], ['Crow', 'Crane', 'Bakasana', 'Side crow'],
    ['Pigeon', 'King pigeon', 'Flying pigeon'], 'Happy baby', ['Chair', 'Utkatasana'], ["Cobbler's pose", 'Bound angle', 'Butterfly', 'Baddha konasana'],
    ['Camel', 'Ustrasana'], ['Fish', 'Matsyasana'], ['Plough', 'Plow', 'Halasana'], ['Headstand', 'Sirsasana'], ['Shoulder stand', 'Sarvangasana'],
    ['Half moon', 'Ardha chandrasana'], ['Eagle', 'Garudasana'], ['Dancer', "Lord of the dance", 'Natarajasana'], ['Wheel', 'Upward bow', 'Chakrasana', 'Urdhva dhanurasana'],
    'Sphinx', ['Garland', 'Malasana', 'Yogi squat'], ['Locust', 'Salabhasana'], ['Bow', 'Dhanurasana'], 'Frog', 'Lizard', ['Low lunge', 'Crescent lunge', 'Anjaneyasana'],
    'Extended side angle', ['Standing forward bend', 'Forward fold', 'Uttanasana'], ['Seated forward bend', 'Paschimottanasana'], 'Dolphin', 'Firefly', 'Scorpion',
    ['Reclined twist', 'Supine twist', 'Seated twist', 'Half lord of the fishes'], ['Easy pose', 'Sukhasana', 'Cross-legged'], ['Hero', 'Virasana'], ['Staff', 'Dandasana'],
    'Gate', 'Pyramid', 'Wide-legged forward bend', 'Goddess', 'Star', 'Legs up the wall', ['Puppy', 'Extended puppy'], 'Thread the needle',
    ['Chaturanga', 'Four-limbed staff'], 'Handstand', 'Forearm stand', ['Peacock', 'Mayurasana'], ['Fire log', 'Double pigeon'], ['Cow face', 'Gomukhasana'],
    'Head-to-knee', 'Eight-angle', 'Compass', 'Bird of paradise', 'Mermaid', 'Flamingo'].filter(a => a !== 'Flamingo'),
  reject: ['Sun salutation', 'Namaste', 'Om', 'Pilates', 'Splits', 'Lotus position'.replace('Lotus position', 'Squat')],
  knowable: 3, topShare: 0.5, ease: 40,
  explanation: "Downward dog, child's pose, tree, warrior, cobra, lotus and the plank are all yoga poses.",
  sources: [W('List_of_asanas'), W('Asana')],
  completeness: 'near-complete: ~70 poses with English and Sanskrit names; Sun salutation is rejected because it is a sequence of poses'
});

add({
  prompt: 'A skateboard trick',
  answers: ['Ollie', 'Nollie', 'Kickflip', 'Heelflip', ['Shove-it', 'Shuvit', 'Pop shove-it', 'Pop shuvit', 'Shuv'], ['360 flip', 'Tre flip', 'Three-sixty flip', 'Tre'],
    ['Varial flip', 'Varial kickflip', 'Varial heelflip', 'Varial'], 'Hardflip', 'Inward heelflip', 'Impossible', 'Laser flip', 'Hospital flip', 'Casper flip', 'Bigspin',
    ['180', 'Frontside 180', 'Backside 180', 'One-eighty', 'Ollie 180'], '360', 'Fakie', ['Half-cab', 'Halfcab'], ['Caballerial', 'Cab'], ['Manual', 'Nose manual'],
    'Grind', ['50-50', 'Fifty-fifty', '50-50 grind'], ['5-0', 'Five-o', '5-0 grind'], 'Nosegrind', ['Crooked grind', 'Crooks'], ['Smith grind', 'Smith'],
    ['Feeble grind', 'Feeble'], 'Salad grind', 'Suski', 'Willy grind', 'Overcrook', 'Boardslide', 'Lipslide', 'Tailslide', 'Noseslide', 'Bluntslide', 'Noseblunt',
    'Darkslide', 'Primo', 'Casper', 'Rock to fakie', 'Rock and roll', 'Axle stall', 'Disaster', 'Tail stall', 'Nose stall', 'Drop in', 'Kickturn', 'Tic-tac', 'Pivot',
    'Powerslide', 'Boneless', 'No comply', 'Hippie jump', ['Handplant', 'Invert', 'Eggplant'], 'McTwist', '540', '900', 'Christ air', ['Indy', 'Indy grab'], 'Melon',
    'Method', 'Stalefish', 'Mute', 'Tail grab', 'Nose grab', 'Benihana', 'Airwalk', 'Judo air', 'Madonna', 'Body varial', 'Walk the dog', 'Pressure flip',
    ['Dolphin flip', 'Forward flip'], 'Ghetto bird', 'Late flip', 'Double kickflip', ['Frontside flip', 'Backside flip'], ['Nollie flip', 'Fakie flip', 'Switch flip'],
    'Wallride', 'Wallie', 'Slappy', 'Streetplant', 'Caveman', 'Bert slide', 'Bomb drop', 'Kickflip indy', 'Underflip', ['Air', 'Frontside air', 'Backside air'],
    'Ollie north', 'Hang ten', 'Shove-it 360'],
  reject: ['Backflip', 'Cartwheel', 'Wheelie', 'Bunny hop', 'Tailwhip', 'Barspin', 'Rainbow flick', 'Nutmeg', 'Halfpipe'],
  knowable: 3, topShare: 0.5, ease: 38,
  explanation: 'Ollies, kickflips, heelflips, pop shove-its, grinds, manuals and the 900 are all skateboard tricks.',
  sources: [W('List_of_skateboarding_tricks'), W('Skateboarding_trick')],
  completeness: 'near-complete: open vocabulary; ~100 flip, grind, slide, stall, grab and vert tricks listed; BMX-only tricks (tailwhip, barspin) rejected'
});

add({
  prompt: 'A cue sport',
  answers: ['Snooker', ['Pool', 'Eight-ball', '8-ball', 'Nine-ball', '9-ball', 'Ten-ball', 'Straight pool', 'Blackball', 'English pool', 'American pool'],
    ['Billiards', 'English billiards'], ['Carom billiards', 'Carom', 'Three-cushion', 'Balkline', 'Straight rail', 'French billiards'],
    ['Russian pyramid', 'Russian billiards', 'Pyramid'], 'Bar billiards', 'Bagatelle', 'Artistic billiards', ['Six-red snooker', 'Snooker plus'], 'Kaisa',
    'Cowboy pool', 'Golf billiards', 'Bank pool', 'One-pocket', 'Killer'],
  reject: ['Darts', 'Bowls', 'Croquet', 'Table football', 'Shuffleboard', 'Air hockey', 'Bowling', 'Pinball', 'Curling', 'Golf'],
  knowable: 3, topShare: 0.5, ease: 38,
  explanation: 'Snooker, pool and billiards are the main cue sports; carom, bar billiards and Russian pyramid count too.',
  sources: [W('Cue_sports')],
  completeness: 'complete for named games in the article; pool variants (eight-ball, nine-ball, blackball) are folded into pool'
});

add({
  prompt: 'An equestrian sport',
  answers: [['Showjumping', 'Show jumping', 'Jumping'], 'Dressage', ['Eventing', 'Three-day eventing', 'Horse trials', 'One-day event', 'Cross-country'],
    ['Horse racing', 'Flat racing', 'Jump racing', 'National Hunt', 'Steeplechase', 'Hurdling', 'Racing'], 'Polo', ['Vaulting', 'Equestrian vaulting'],
    ['Endurance riding', 'Endurance'], 'Reining', ['Carriage driving', 'Combined driving', 'Driving'], ['Harness racing', 'Trotting'], 'Rodeo', 'Barrel racing',
    ['Bronc riding', 'Bareback riding', 'Saddle bronc'], ['Gymkhana', 'Mounted games'], 'Tent pegging', ['Hunting', 'Fox hunting', 'Drag hunting'], 'Point-to-point',
    'Polocrosse', 'Horseball', ['TREC', 'Le Trec'], ['Western riding', 'Western pleasure'], ['Showing', 'Show hunter', 'Hunter'], 'Team penning', 'Cutting',
    'Buzkashi', 'Jousting', 'Para-dressage', 'Pony racing', 'Working equitation', 'Calf roping', 'Hunter pace', 'Side-saddle'],
  reject: ['Horse riding', 'Bull riding', 'Greyhound racing', 'Camel racing', 'Modern pentathlon', 'Mounted police'],
  knowable: 3, topShare: 0.4, ease: 38,
  explanation: 'Showjumping, dressage, eventing, horse racing, polo and vaulting are all equestrian sports.',
  sources: [W('Equestrianism'), W('Equestrian_at_the_2024_Summer_Olympics')],
  completeness: 'near-complete: Olympic, FEI, racing, Western and traditional disciplines listed; plain "horse riding" is rejected as just restating the prompt'
});

add({
  prompt: 'A position in rugby union',
  answers: [['Prop', 'Loosehead prop', 'Tighthead prop', 'Loosehead', 'Tighthead'], 'Hooker', ['Lock', 'Second row', 'Second-row'],
    ['Flanker', 'Wing forward', 'Openside flanker', 'Blindside flanker', 'Openside', 'Blindside', 'Breakaway'], ['Number eight', 'Number 8', 'No. 8', 'Eightman'],
    ['Scrum-half', 'Scrum half', 'Halfback', 'Half-back'], ['Fly-half', 'Fly half', 'Outside half', 'Stand-off', 'Out-half', 'First five-eighth', 'Five-eighth'],
    ['Centre', 'Inside centre', 'Outside centre', 'Second five-eighth', 'Center'], ['Wing', 'Winger', 'Wing three-quarter'], ['Full-back', 'Fullback'],
    ['Front row'], ['Back row', 'Loose forward'], ['Three-quarter', 'Threequarter']],
  reject: ['Striker', 'Goalkeeper', 'Quarterback', 'Scrum', 'Tackle', 'Sweeper', 'Midfielder', 'Defender', 'Forward', 'Back', 'Wicketkeeper', 'Hooker prop'].filter(x => x !== 'Hooker prop'),
  knowable: 3, topShare: 0.3, ease: 35,
  explanation: 'The 15 positions are prop, hooker, lock, flanker, number eight, scrum-half, fly-half, centre, wing and full-back.',
  sources: [W('Rugby_union_positions')],
  completeness: 'complete: all ten named positions with UK, southern-hemisphere and sub-role names; group names front row, back row and three-quarter accepted; bare "forward"/"back" rejected'
});

add({
  prompt: 'A way a batter can be out in cricket',
  answers: [['Bowled', 'Clean bowled'], ['Caught', 'Caught behind', 'Caught and bowled'], ['LBW', 'Leg before wicket', 'Leg before'], ['Run out', 'Mankad', 'Mankaded'],
    'Stumped', 'Hit wicket', 'Obstructing the field', 'Hit the ball twice', 'Timed out', 'Handled the ball', 'Retired out'],
  reject: ['Retired hurt', 'No ball', 'Wide', 'Bye', 'Leg bye', 'Duck', 'Golden duck', 'Strike out', 'Struck out', 'Foul', 'Six', 'Four', 'Over'],
  knowable: 3, topShare: 0.4, ease: 36,
  explanation: 'The common ways are bowled, caught, LBW, run out and stumped; hit wicket, timed out and obstructing the field also count.',
  sources: [W('Dismissal_(cricket)')],
  completeness: 'complete: the ten Laws dismissals plus "handled the ball" (folded into obstructing the field in 2017 but still a real way batters have been out)'
});

add({
  prompt: 'A boxing weight class below heavyweight',
  answers: [['Minimumweight', 'Strawweight', 'Mini flyweight'], ['Light flyweight', 'Junior flyweight'], 'Flyweight', ['Super flyweight', 'Junior bantamweight'],
    'Bantamweight', ['Super bantamweight', 'Junior featherweight'], 'Featherweight', ['Super featherweight', 'Junior lightweight'], 'Lightweight',
    ['Super lightweight', 'Light welterweight', 'Junior welterweight'], 'Welterweight', ['Super welterweight', 'Light middleweight', 'Junior middleweight'],
    'Middleweight', 'Super middleweight', 'Light heavyweight', ['Cruiserweight', 'Junior heavyweight'], 'Bridgerweight', 'Atomweight'],
  reject: ['Heavyweight', 'Super heavyweight', 'Paperweight', 'Bodyweight', 'Weight', 'Strawberry'].filter(x => x !== 'Strawberry'),
  knowable: 3, topShare: 0.35, ease: 32,
  explanation: 'Classes below heavyweight run from minimumweight up through flyweight, bantamweight, featherweight, lightweight, welterweight and middleweight to cruiserweight.',
  sources: [W('Weight_class_(boxing)')],
  completeness: 'complete: all 17 professional classes below heavyweight with their alternative names, plus WBC bridgerweight and the women\'s atomweight'
});

add({
  prompt: 'A knot you can tie in a rope',
  answers: [['Reef knot', 'Square knot'], 'Granny knot', 'Bowline', ['Figure of eight', 'Figure-eight knot', 'Figure eight', 'Figure-eight loop', 'Figure of eight loop'],
    'Clove hitch', 'Sheet bend', ['Slip knot', 'Slipknot'], ['Half hitch', 'Two half hitches', 'Round turn and two half hitches'], 'Sheepshank',
    ['Overhand knot', 'Overhand', 'Double overhand'], ["Fisherman's knot", "Double fisherman's"], ["Hangman's knot", 'Noose'],
    ['Windsor knot', 'Half Windsor', 'Four-in-hand'], 'Prusik', "Trucker's hitch", 'Timber hitch', 'Rolling hitch', 'Cleat hitch', 'Constrictor knot',
    ['Butterfly knot', 'Alpine butterfly'], 'Bowline on a bight', "Monkey's fist", "Turk's head", "Surgeon's knot", 'Thief knot', 'Carrick bend',
    "Highwayman's hitch", ['Cow hitch', "Lark's head", 'Girth hitch'], ['Taut-line hitch', 'Tautline hitch'], 'Blood knot', ['Clinch knot', 'Improved clinch knot'],
    'Palomar knot', 'Uni knot', 'Stopper knot', 'Zeppelin bend', ['Water knot', 'Tape knot'], ['Munter hitch', 'Italian hitch'], 'Klemheist', 'Marlinspike hitch',
    'Halyard hitch', 'Buntline hitch', ['Anchor bend', "Fisherman's bend"], 'Running bowline', 'Spanish bowline', 'Double bowline', ['Bow', 'Bow knot', 'Shoelace knot'],
    ['Chain sinnet', 'Daisy chain'], 'Heaving line knot', "Packer's knot", 'Double knot', 'Square lashing', 'Diamond knot', 'Ashley stopper knot', "Hunter's bend",
    'Pile hitch', 'Icicle hitch', 'Sailor\'s knot'.replace("Sailor's knot", 'Matthew Walker knot')],
  reject: ['Celtic knot', 'Gordian knot', 'Love knot'.replace('Love knot', 'Knot'), 'Rope', 'Tie', 'Plait'],
  knowable: 3, topShare: 0.35, ease: 26,
  explanation: 'Common knots include the reef knot, bowline, figure of eight, slip knot, clove hitch and sheet bend.',
  sources: [W('List_of_knots'), 'https://www.animatedknots.com/'],
  completeness: 'near-complete: ~70 knots, hitches and bends from Wikipedia\'s list; thousands of named knots exist (Ashley Book of Knots), so rare ones may be missing'
});

add({
  prompt: 'An event at a Scottish Highland Games',
  answers: [['Caber toss', 'Tossing the caber', 'Caber'], ['Hammer throw', 'Scottish hammer', 'Hammer'], ['Stone put', 'Putting the stone', 'Braemar stone', 'Open stone', 'Shot put'],
    ['Weight for distance', 'Weight throw'], ['Weight over the bar', 'Weight for height'], 'Sheaf toss', ['Tug of war', 'Tug-of-war'],
    ['Highland dancing', 'Sword dance', 'Highland fling', 'Dancing'], ['Piping', 'Bagpipes', 'Pipe band', 'Pipe band competition', 'Solo piping'], 'Drumming',
    ['Hill race', 'Hill running', 'Fell running'], ['Wrestling', 'Backhold wrestling', 'Scottish backhold'], ['Running', 'Sprint', 'Foot race', 'Running races'],
    'Long jump', 'High jump', 'Pole vault', ['Cycling', 'Cycle races'], 'Triple jump', ['Maide-leisg', 'Pulling the stick'], 'Stone of strength', 'Kilted mile'],
  reject: ['Haggis hurling', 'Curling', 'Golf', 'Shinty', 'Javelin', 'Discus'],
  knowable: 3, topShare: 0.55, ease: 22,
  explanation: 'Highland Games feature the caber toss, hammer, stone put, weight throws, tug of war, Highland dancing and piping.',
  sources: [W('Highland_games'), W('Scottish_highland_games')],
  completeness: 'near-complete: programmes vary by games; all heavy events and the usual athletic, dancing and piping contests are listed. Haggis hurling is rejected as a novelty, not a traditional event'
});

add({
  prompt: 'A chess opening',
  answers: [["Queen's Gambit", "Queen's Gambit Accepted", "Queen's Gambit Declined"], ['Sicilian', 'Sicilian Defence', 'Najdorf', 'Dragon', 'Sicilian Dragon', 'Smith-Morra Gambit'],
    ['French Defence', 'French'], ['Caro-Kann', 'Caro-Kann Defence'], ['Ruy Lopez', 'Spanish', 'Spanish Opening'], ['Italian Game', 'Italian', 'Giuoco Piano'],
    "King's Gambit", ['English Opening', 'English'], ['London System', 'London'], ["King's Indian Defence", "King's Indian"], ["King's Indian Attack"],
    ['Nimzo-Indian', 'Nimzo-Indian Defence'], ["Queen's Indian", "Queen's Indian Defence"], ['Grünfeld', 'Grunfeld Defence'], ['Dutch Defence', 'Dutch', 'Stonewall'],
    ['Scandinavian Defence', 'Scandinavian', 'Centre Counter'], ['Pirc Defence', 'Pirc'], ["Alekhine's Defence", 'Alekhine'], ['Modern Defence', 'Modern'],
    ['Scotch Game', 'Scotch'], ['Vienna Game', 'Vienna'], ['Petrov Defence', 'Petrov', 'Russian Game'], ['Philidor Defence', 'Philidor'],
    ['Two Knights Defence', 'Two Knights', 'Fried Liver Attack', 'Fried Liver'], ['Four Knights Game', 'Four Knights'], 'Evans Gambit', 'Danish Gambit',
    ['Benoni', 'Benoni Defence'], ['Benko Gambit', 'Volga Gambit'], ["Bird's Opening", 'Bird'], ['Réti Opening', 'Reti'], ['Catalan', 'Catalan Opening'],
    ['Slav Defence', 'Slav', 'Semi-Slav'], ['Budapest Gambit', 'Budapest'], ['Colle System', 'Colle'], ['Trompowsky', 'Trompowsky Attack'],
    ['Hippopotamus', 'Hippo'], ['Bongcloud', 'Bongcloud Attack'], 'Englund Gambit', ['Latvian Gambit'], 'Elephant Gambit', ['Grob', "Grob's Attack"],
    ['Polish Opening', 'Sokolsky'], ["Larsen's Opening", 'Nimzo-Larsen Attack'], ['Ponziani', 'Ponziani Opening'], ['Centre Game', 'Center Game'],
    ["Bishop's Opening"], ["Owen's Defence"], ['Nimzowitsch Defence'], ['Old Indian'], ['Bogo-Indian'], ['Tarrasch Defence', 'Tarrasch'],
    ['Albin Countergambit'], ['Jobava London'], ['Wayward Queen Attack', 'Parham Attack'], ['Stafford Gambit'], ['Traxler', 'Traxler Counterattack'],
    ['Halloween Gambit'], ["Jerome Gambit"], ['Torre Attack'], ['Veresov'], ['Blackmar-Diemer Gambit', 'Blackmar–Diemer'], ["Van 't Kruijs"], ['Mieses Opening'],
    ['Petroff']],
  reject: ["Scholar's mate", "Fool's mate", 'Checkmate', 'Castling', 'En passant', 'Stalemate', 'Gambit', 'Opening', "King's pawn", 'e4'],
  knowable: 3, topShare: 0.55, ease: 20,
  explanation: "The Queen's Gambit, Sicilian, French, Caro-Kann, Ruy Lopez, Italian Game and London System are all chess openings.",
  sources: [W('List_of_chess_openings'), W('Chess_opening'), 'https://lichess.org/opening'],
  completeness: "near-complete: ~70 named openings and famous variations; ECO lists ~500 lines. Scholar's mate and Fool's mate are rejected because they are checkmates, not openings (the opening behind Scholar's mate, the Wayward Queen Attack, is accepted)"
});

add({
  prompt: 'A fielding position in cricket',
  answers: [['Slip', 'First slip', 'Second slip', 'Third slip', 'Slips'], 'Gully', ['Point', 'Backward point', 'Deep point'], ['Cover', 'Cover point', 'Deep cover', 'Short cover'],
    ['Extra cover', 'Deep extra cover'], 'Mid-off', 'Mid-on', ['Mid-wicket', 'Midwicket', 'Deep mid-wicket', 'Short mid-wicket'],
    ['Square leg', 'Deep square leg', 'Backward square leg', 'Short square leg'], ['Fine leg', 'Deep fine leg', 'Short fine leg'], ['Third man', 'Short third man', 'Fine third man'],
    'Long on', 'Long off', 'Long leg', 'Cow corner', 'Sweeper', 'Silly point', 'Silly mid-off', 'Silly mid-on', ['Short leg', 'Forward short leg', 'Bat-pad'],
    ['Leg slip', 'Backward short leg'], 'Leg gully', 'Fly slip', 'Long stop', ['Wicketkeeper', 'Wicket-keeper', 'Keeper'], 'Straight hit'],
  reject: ['Bowler', 'Batter', 'Batsman', 'Umpire', 'Crease', 'Pitch', 'Boundary', 'Outfield', 'Infield', 'Leg side', 'Off side', 'Slip catch', 'Goalkeeper', 'Short stop', 'Shortstop'],
  knowable: 3, topShare: 0.35, ease: 16,
  explanation: 'Fielding positions include slip, gully, point, cover, mid-off, mid-on, square leg, fine leg, third man and silly point.',
  sources: [W('Fielding_(cricket)')],
  completeness: 'complete: every named position on the standard field diagram with deep/short/silly qualifiers; the wicketkeeper is accepted, the bowler rejected'
});

// ---------------- checks and write ----------------
const seen = new Set();
for (const x of q) {
  if (x.prompt.length >= 60) throw new Error('prompt too long: ' + x.prompt);
  if (seen.has(x.prompt)) throw new Error('duplicate prompt ' + x.prompt);
  seen.add(x.prompt);
  if (x.knowable < 3) throw new Error('knowable<3 ' + x.prompt);
  if (x.ease >= 70 && x.knowable < 6) throw new Error('ease>=70 needs knowable>=6: ' + x.prompt);
  // dedupe answers and make sure no reject is also an answer
  const flat = new Set(x.answers.flat().map(s => s.toLowerCase()));
  for (const r of x.reject) if (flat.has(r.toLowerCase())) throw new Error(`reject "${r}" is also an answer in ${x.prompt}`);
  const order = ['prompt', 'category', 'answers', 'reject', 'knowable', 'topShare', 'ease', 'explanation', 'sources', 'completeness'];
  const o = {}; for (const k of order) o[k] = x[k];
  Object.assign(x, o);
}
const out = q.map(x => { const o = {}; for (const k of ['prompt', 'category', 'answers', 'reject', 'knowable', 'topShare', 'ease', 'explanation', 'sources', 'completeness']) o[k] = x[k]; return o; });
fs.writeFileSync(OUT, JSON.stringify(out, null, 2) + '\n');
const bands = { easy: 0, medium: 0, hard: 0 };
for (const x of out) { if (x.ease >= 75) bands.easy++; else if (x.ease >= 45) bands.medium++; else bands.hard++; }
console.log(out.length, 'questions', bands);
for (const x of out) console.log(String(x.ease).padStart(3), x.knowable, x.topShare, x.prompt, '(' + x.answers.length + ')');
