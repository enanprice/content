// Builds the GAMES, INTERNET & TECH prompt bank. Run: node build_games.js <out.json>
const fs = require("fs");
const DL = __dirname + "/dl";
const out = process.argv[2];
const Q = [];
const add = (o) => Q.push({ category: "games & internet", ...o });
const W = (t) => "https://en.wikipedia.org/wiki/" + t;

// ---------- helpers ----------
const uniqLists = (arr) => {
  const seen = new Set(), res = [];
  for (const a of arr) {
    const list = (Array.isArray(a) ? a : [a]).map(s => String(s).trim()).filter(Boolean);
    const key = list[0].toLowerCase();
    if (seen.has(key)) continue; seen.add(key);
    res.push(list.length === 1 ? list[0] : [...new Set(list)]);
  }
  return res;
};

// ---------- 1. Pokémon ----------
{
  const rows = fs.readFileSync(DL + "/psn.csv", "utf8").split("\n").map(l => l.split(",")).filter(r => r[1] === "9");
  const names = rows.map(r => r[2]);
  const answers = names.map(n => {
    if (n === "Nidoran♀") return ["Nidoran♀", "Nidoran", "Nidoran female", "Nidoran F"];
    if (n === "Nidoran♂") return ["Nidoran♂", "Nidoran male", "Nidoran M"];
    if (n === "Mr. Mime") return ["Mr. Mime", "Mister Mime", "Mr Mime"];
    if (n === "Mr. Rime") return ["Mr. Rime", "Mister Rime"];
    if (n === "Mime Jr.") return ["Mime Jr.", "Mime Junior"];
    if (n === "Type: Null") return ["Type: Null", "Type Null"];
    if (n === "Porygon2") return ["Porygon2", "Porygon 2"];
    if (n === "Ho-Oh") return ["Ho-Oh", "Hooh"];
    return n;
  });
  // Generation 10 (Pokémon Winds and Waves, due 2027): only these new species revealed by Dec 2026.
  answers.push("Browt", "Pombon", "Gecqua");
  add({
    prompt: "A Pokémon",
    answers,
    reject: ["Agumon", "Gabumon", "Patamon", "Digimon", "Ash", "Ash Ketchum", "Pokéball", "Poké Ball", "Misty", "Brock", "Team Rocket", "Yo-kai"],
    knowable: 30, topShare: 0.4, ease: 93,
    explanation: "1,025 species from Bulbasaur to Pecharunt; Pikachu, Charizard and Eevee are the most typed.",
    sources: ["https://github.com/PokeAPI/pokeapi/blob/master/data/v2/csv/pokemon_species_names.csv", "https://bulbapedia.bulbagarden.net/wiki/List_of_Pok%C3%A9mon_by_National_Pok%C3%A9dex_number", "https://www.gamesradar.com/games/pokemon/pokemon-winds-waves-starters"],
    completeness: "near-complete: all 1,025 species to Gen 9 plus the three Gen 10 starters (Browt, Pombon, Gecqua) revealed Feb 2026; add any further Winds and Waves species revealed before the game ships in 2027. Regional forms and Mega names (e.g. 'Mega Charizard') are not listed separately."
  });
}

// ---------- 2. Apple device ----------
{
  const iph = [["iPhone"], ["iPhone 3G"], ["iPhone 3GS"], ["iPhone 4"], ["iPhone 4S"], ["iPhone 5"], ["iPhone 5C"], ["iPhone 5S"], ["iPhone 6"], ["iPhone 6 Plus"], ["iPhone 6S"], ["iPhone 6S Plus"], ["iPhone SE"], ["iPhone 7"], ["iPhone 7 Plus"], ["iPhone 8"], ["iPhone 8 Plus"], ["iPhone X", "iPhone 10", "iPhone Ten"], ["iPhone XR", "iPhone 10R"], ["iPhone XS", "iPhone 10S"], ["iPhone XS Max"], ["iPhone 16e"], ["iPhone Air"], ["iPhone Fold"]];
  for (let n = 11; n <= 18; n++) {
    iph.push([`iPhone ${n}`]);
    for (const s of ["Pro", "Pro Max", "Plus", "mini"]) {
      if (s === "mini" && !(n === 12 || n === 13)) continue;
      if (s === "Plus" && !(n >= 14 && n <= 16)) continue;
      iph.push([`iPhone ${n} ${s}`]);
    }
  }
  const answers = [
    ["iPhone", ...iph.slice(1).map(x => x[0]), "iPhone X", "iPhone 10", "iPhone XR", "iPhone XS", "iPhone XS Max", "iPhone Air", "iPhone Fold", "iPhone SE", "iPhone 16e"],
    ["iPad", "iPad Air", "iPad mini", "iPad Pro"],
    ["Mac", "Macintosh", "Mac computer"],
    ["MacBook", "MacBook Air", "MacBook Pro", "Mac laptop"],
    ["iMac", "iMac Pro"], ["Mac mini"], ["Mac Pro"], ["Mac Studio"],
    ["Apple Watch", "Apple Watch Ultra", "Apple Watch SE", "iWatch", "Watch"],
    ["AirPods", "AirPods Pro", "AirPods Max", "Airpod"],
    ["Apple TV", "Apple TV 4K"], ["HomePod", "HomePod mini"],
    ["iPod", "iPod classic", "iPod nano", "iPod shuffle", "iPod touch", "iPod mini"],
    ["Apple Vision Pro", "Vision Pro", "Vision"], ["AirTag", "Air Tag"],
    ["Apple Pencil", "Pencil"], ["Magic Mouse"], ["Magic Keyboard"], ["Magic Trackpad"],
    ["Studio Display"], ["Pro Display XDR"], ["Cinema Display", "Thunderbolt Display"],
    ["EarPods"], ["Beats", "Beats headphones", "Beats by Dre"],
    ["Apple I", "Apple 1"], ["Apple II", "Apple 2"], ["Apple III", "Apple 3"], ["Lisa", "Apple Lisa"],
    ["Newton", "MessagePad"], ["eMac"], ["iBook"], ["PowerBook"], ["Power Mac", "Power Macintosh"],
    ["Xserve"], ["AirPort", "AirPort Express", "AirPort Extreme"], ["Time Capsule"], ["iPod Hi-Fi"], ["Pippin"], ["QuickTake"], ["iSight"],
    ["MagSafe charger", "MagSafe"], ["Siri Remote"], ["Mac Neo"]
  ];
  add({
    prompt: "A device made by Apple",
    answers,
    reject: ["Galaxy", "Pixel", "Android", "iOS", "iTunes", "Siri", "Safari", "Surface", "Kindle", "Apple Music", "App Store", "iCloud", "macOS"],
    knowable: 10, topShare: 0.5, ease: 94,
    explanation: "iPhone, iPad, Mac, MacBook, Apple Watch, AirPods, Apple TV, iPod, AirTag and Vision Pro, back to the Apple I and Lisa.",
    sources: [W("List_of_Apple_products"), W("Timeline_of_Apple_Inc._products")],
    completeness: "near-complete: product lines and numbered iPhones are listed (iPhone 3G to iPhone 18 Pro Max); typed sub-models with other suffixes (e.g. 'iPad 10th generation', 'MacBook Pro M4') would need adding as variants. 'iPhone Fold' and 'Mac Neo' are accepted in case they launched in 2026; check."
  });
}

// ---------- 3. Smartphone brand ----------
add({
  prompt: "A brand of smartphone",
  answers: uniqLists([
    ["Apple", "iPhone"], ["Samsung", "Samsung Galaxy", "Galaxy"], ["Google", "Google Pixel", "Pixel"], ["Huawei"], ["Xiaomi", "Mi"], ["Redmi"], ["Poco"], ["OnePlus", "One Plus"], ["Oppo"], ["Vivo"], ["Realme"], ["Honor"], ["Nothing", "Nothing Phone"], ["CMF"], ["Motorola", "Moto"], ["Nokia", "HMD", "HMD Global"], ["Sony", "Sony Xperia", "Xperia", "Sony Ericsson"], ["LG"], ["HTC"], ["BlackBerry"], ["Fairphone"], ["Doro"], ["Alcatel"], ["TCL"], ["ZTE"], ["Nubia"], ["Red Magic"], ["Asus", "ROG Phone"], ["Lenovo"], ["Tecno"], ["Infinix"], ["Itel"], ["iQOO"], ["Meizu"], ["Coolpad"], ["Gionee"], ["Lava"], ["Micromax"], ["Wiko"], ["Wileyfox"], ["Kyocera"], ["Sharp"], ["Panasonic"], ["Fujitsu"], ["NEC"], ["Sanyo"], ["Siemens"], ["Ericsson"], ["Palm"], ["Essential"], ["CAT", "Caterpillar", "Cat phone"], ["Ulefone"], ["Oukitel"], ["Doogee"], ["Blackview"], ["Cubot"], ["Umidigi"], ["Unihertz"], ["BLU"], ["Kodak"], ["Microsoft", "Lumia", "Windows Phone"], ["Amazon", "Fire Phone"], ["Vertu"], ["Jolla"], ["Nextbit"], ["Yota", "YotaPhone"], ["LeEco"], ["Meitu"], ["Smartisan"], ["Vodafone Smart"], ["Kogan"], ["Archos"], ["Acer"], ["Dell"], ["HP"], ["Toshiba"], ["Philips"], ["Haier"], ["Hisense"], ["Sagem"], ["Benq"], ["Garmin"], ["Casio"], ["Light Phone"], ["Punkt"], ["Trump Mobile", "T1"], ["Teenage Engineering"], ["Teracube"], ["Murena"], ["Solana", "Saga"], ["Hammer"], ["Energizer"], ["Crosscall"], ["Gigaset"], ["Wingtech"], ["Black Shark"], ["ROG"]
  ]),
  reject: ["Android", "iOS", "Vodafone", "EE", "O2", "Three", "Virgin", "Tesco Mobile", "Giffgaff", "Intel", "Qualcomm", "Snapdragon"],
  knowable: 8, topShare: 0.45, ease: 95,
  explanation: "Apple and Samsung lead, with Google Pixel, Huawei, Xiaomi, OnePlus, Motorola, Nokia and Sony.",
  sources: [W("List_of_mobile_phone_brands_by_country")],
  completeness: "near-complete: every brand on Wikipedia's list a UK teenager might plausibly type, plus defunct ones (BlackBerry, Palm, HTC); very obscure regional brands are omitted."
});

// ---------- 4. Social media app ----------
add({
  prompt: "A social media app",
  answers: uniqLists([
    ["TikTok"], ["Instagram", "Insta"], ["Snapchat", "Snap"], ["Facebook"], ["X", "Twitter"], ["YouTube"], ["Reddit"], ["Pinterest"], ["LinkedIn"], ["Tumblr"], ["Threads"], ["BeReal"], ["Discord"], ["WhatsApp"], ["Messenger", "Facebook Messenger"], ["Twitch"], ["Bluesky"], ["Mastodon"], ["Telegram"], ["WeChat"], ["Weibo"], ["Douyin"], ["Kuaishou"], ["VK", "VKontakte"], ["Clubhouse"], ["Yubo"], ["Lemon8"], ["Truth Social"], ["Gab"], ["Parler"], ["Quora"], ["Flickr"], ["Vine"], ["Myspace"], ["Bebo"], ["Friendster"], ["Google+", "Google Plus"], ["Orkut"], ["Periscope"], ["Musical.ly", "Musically"], ["Likee"], ["Triller"], ["Ask.fm", "Askfm"], ["Kik"], ["Yik Yak"], ["Tellonym"], ["Houseparty"], ["Vero"], ["Hi5"], ["Xanga"], ["LiveJournal"], ["DeviantArt"], ["Nextdoor"], ["Strava"], ["Letterboxd"], ["Goodreads"], ["Steam"], ["Roblox"], ["Line"], ["Viber"], ["Signal"], ["Skype"], ["Byte"], ["Substack"], ["Medium"], ["Hive Social"], ["Gas"], ["NGL"], ["Wizz"], ["Locket", "Locket Widget"], ["Poparazzi"], ["Dispo"], ["Path"], ["Ello"], ["Foursquare", "Swarm"], ["Plurk"], ["Habbo"], ["Club Penguin"], ["Moj"], ["ShareChat"], ["Kwai"], ["Zepeto"], ["IRL"], ["Fizz"], ["Noplace"], ["Diem"], ["Imgur"], ["9GAG"], ["Facebook Lite"], ["Instagram Threads"], ["Telegram"], ["Pinterest"], ["Lips"], ["Amino"], ["Peanut"], ["Bumble"], ["Tinder"], ["Hinge"], ["Grindr"]
  ]),
  reject: ["Google", "Netflix", "Spotify", "Amazon", "Gmail", "Safari", "Chrome", "Uber", "Deliveroo", "iMessage"],
  knowable: 10, topShare: 0.3, ease: 97,
  explanation: "TikTok, Instagram, Snapchat, Facebook, X (Twitter), YouTube, Reddit and Pinterest, plus BeReal and Threads.",
  sources: [W("Social_media"), W("List_of_social_networking_services")],
  completeness: "near-complete: the boundary of 'social media' is fuzzy, so the list errs on the generous side (messaging apps, Discord, Twitch, YouTube, Roblox and dating apps count). Add any new app players type."
});

// ---------- 5. Google app or service ----------
{
  const t = fs.readFileSync(DL + "/google.txt", "utf8");
  const names = new Set();
  for (const line of t.split("\n")) {
    if (!/^[|!*]/.test(line)) continue;
    const m = line.match(/\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|([^\]]+))?\]\]/);
    if (m) names.add((m[2] || m[1]).trim());
  }
  const junk = /^(Product|Description|Steam|Grasshopper|Desktop|Hello|Spreadsheets|Video Player|Voice Search|Wireless access|Squared|Dart|Go|Flutter|American fuzzy lop|Bazel|FlatBuffers|Protocol Buffers|Gerrit|Jigsaw|Meebo|Slide\.com|Jaiku|Aardvark|BumpTop|Picnik|Dropcam|Writely|Knol|Freebase|Hotpot|Trendalyzer|Marratech e-Meeting|Living Stories|Dodgeball|Panoramio|Image Swirl|Tenor API|Speak To Tweet|BebaPay|OpenSocial|Material Design|Poly|MyTracks|Project Ara|Glass OS|Gears|Pixel Visual Core|Pixel Neural Core|Galaxy Nexus|Nest × Yale|Computer Sciences Corporation|Titan Security Key|Accelerated Mobile Pages \(AMP\)|Google Tensor.*|Nexus \d.*|Pixel \d.*|Pixel XL|Pixel C)$/;
  const base = [...names].filter(n => !junk.test(n) && n.length < 40);
  const strip = n => n.replace(/^Google /, "");
  const answers = base.map(n => (/^Google /.test(n) && !/^Google (Search|Play|TV|One|Fi|Pay)$/.test(n)) ? [n, strip(n)] : n);
  answers.push(
    ["Google Search", "Google", "Search"], ["Google Photos", "Photos"], ["Google Lens", "Lens"], ["Google Play", "Play Store", "Google Play Store", "Play"], ["Google Wallet", "Wallet"], ["Google Pay", "GPay"],
    ["Waze"], ["Fitbit"], ["Files by Google"], ["Gboard"], ["Google Authenticator", "Authenticator"], ["Family Link", "Google Family Link"], ["Google One"], ["Google TV"],
    ["YouTube Music"], ["YouTube Kids"], ["YouTube Shorts", "Shorts"], ["YouTube Premium"], ["YouTube Studio"], ["Snapseed"], ["Google Home", "Home"], ["Google Messages", "Messages"],
    ["Google Docs", "Docs"], ["Google Sheets", "Sheets"], ["Google Slides", "Slides"], ["Google Classroom", "Classroom"], ["Chromebook"], ["Chromecast"], ["Stadia"], ["Bard"],
    ["Gemini", "Google Gemini"], ["NotebookLM"], ["Google Nest", "Nest"], ["Pixel", "Google Pixel", "Pixel phone"], ["Pixel Watch"], ["Pixel Buds"], ["Pixelbook"], ["Wear OS"],
    ["Google Find My Device", "Find My Device", "Find Hub"], ["Google Password Manager"], ["Google Podcasts"], ["Google Hangouts", "Hangouts"], ["Google Duo", "Duo"], ["Google Allo", "Allo"],
    ["Google Glass", "Glass"], ["Google+", "Google Plus"], ["Google Reader"], ["Picasa"], ["Inbox by Gmail", "Inbox"], ["Google Assistant", "Hey Google", "OK Google"], ["Google Workspace", "G Suite"],
    ["Google Cloud"], ["Google Fonts"], ["Google Earth"], ["Google Street View", "Street View"], ["Google Maps", "Maps"], ["Google Drive", "Drive"], ["Google Translate", "Translate"],
    ["Google Calendar", "Calendar"], ["Google Meet", "Meet"], ["Google Forms", "Forms"], ["Google Keep", "Keep"], ["Google Chrome", "Chrome"], ["Android"], ["ChromeOS", "Chrome OS"],
    ["Google Doodle", "Doodle"], ["Google Arts & Culture"], ["Google Fit"], ["Google Go"], ["Google Recorder", "Recorder"], ["Google Camera"], ["Google Flights"], ["Google Scholar"], ["Google News"],
    ["Google Images", "Images"], ["Google Books"], ["Google Analytics"], ["Google Ads", "AdWords"], ["AdSense"], ["Google Trends"], ["Google Sites"], ["Google Groups"], ["Google Chat"], ["Google Voice"],
    ["Google Colab", "Colab"], ["Google Jamboard", "Jamboard"], ["Google Expeditions"], ["Google Cardboard", "Cardboard"], ["Daydream"], ["Google Wifi"], ["Google Fiber"], ["Google Dino", "Chrome Dino", "Dinosaur game", "T-Rex game"]
  );
  add({
    prompt: "A Google app or service",
    answers: uniqLists(answers),
    reject: ["Bing", "Safari", "Siri", "Alexa", "Outlook", "iCloud", "Firefox", "Yahoo", "Instagram", "TikTok", "Microsoft Teams", "Zoom"],
    knowable: 12, topShare: 0.3, ease: 88,
    explanation: "YouTube, Gmail, Chrome, Maps, Drive, Docs, Translate, Classroom and the Play Store are all Google's.",
    sources: [W("List_of_Google_products"), W("List_of_Android_apps_by_Google"), W("List_of_Google_products#Discontinued_products_and_services")],
    completeness: "near-complete: every current and discontinued product on Wikipedia's list, plus the Android apps; YouTube and its apps, Fitbit, Waze and Nest count as Google-owned. Very obscure developer tools are omitted."
  });
}

// ---------- 6. Minecraft mob ----------
add({
  prompt: "A mob in Minecraft",
  answers: uniqLists([
    "Creeper", "Zombie", "Skeleton", ["Spider"], "Cave Spider", "Enderman", ["Ender Dragon", "Dragon", "Enderdragon"], "Wither", "Wither Skeleton", "Blaze", "Ghast", "Happy Ghast", "Magma Cube", "Slime", "Witch",
    "Phantom", "Drowned", "Husk", "Stray", "Bogged", "Parched", "Guardian", "Elder Guardian", "Shulker", "Endermite", "Silverfish", "Vex", "Evoker", "Vindicator", "Pillager", "Ravager", "Illusioner",
    ["Piglin"], "Piglin Brute", ["Zombified Piglin", "Zombie Pigman", "Pigman", "Zombie Pig Man"], "Hoglin", "Zoglin", "Strider", "Warden", "Breeze", "Creaking",
    ["Zombie Villager"], ["Villager", "Testificate"], ["Wandering Trader"], ["Iron Golem", "Golem"], ["Snow Golem", "Snowman"], "Copper Golem", "Allay",
    "Pig", "Cow", "Sheep", "Chicken", "Horse", "Donkey", "Mule", "Llama", "Trader Llama", ["Skeleton Horse"], ["Zombie Horse"], "Camel", "Camel Husk",
    ["Mooshroom", "Mushroom Cow"], "Rabbit", ["Killer Bunny", "Killer Rabbit"], "Wolf", ["Dog"], "Cat", "Ocelot", "Fox", "Panda", "Polar Bear", "Parrot", "Bat", "Bee", "Goat", "Frog", "Tadpole", "Axolotl",
    "Turtle", "Dolphin", "Squid", "Glow Squid", "Cod", "Salmon", "Pufferfish", "Tropical Fish", "Sniffer", "Armadillo", "Nautilus", "Zombie Nautilus", "Sulfur Cube", "Giant", ["Agent"], ["NPC"],
    ["Chicken Jockey"], ["Spider Jockey"], ["Skeleton Horseman", "Skeleton Trap"], ["Baby Zombie"], ["Illager"], ["Iceologer"], ["Glare"], ["Moobloom"], ["Mannequin"]
  ]),
  reject: ["Steve", "Alex", "Herobrine", "Notch", "Sphinx", "Ender Pearl", "Diamond", "Netherite", "Dinosaur"],
  knowable: 20, topShare: 0.4, ease: 86,
  explanation: "From creepers, zombies and Endermen to pigs, axolotls, the Warden and the Ender Dragon.",
  sources: ["https://minecraft.wiki/w/Mob"],
  completeness: "complete: every mob on the Minecraft Wiki's Mob page (Java and Bedrock, including removed and joke mobs players remember, like the Moobloom and Iceologer), plus jockey names and the 'Zombie Pigman' / 'Snowman' nicknames."
});

// ---------- 7. Web browser ----------
{
  const t = fs.readFileSync(DL + "/wp/List_of_web_browsers.txt", "utf8");
  const names = new Set();
  for (const line of t.split("\n")) { if (!/^\*/.test(line)) continue; const m = line.match(/\[\[([^\]|#]+)(?:\|([^\]]+))?\]\]/); if (m) names.add((m[2] || m[1]).trim()); }
  const skip = /^(Gecko|Servo|Presto|Trident|EdgeHTML|Tasman|KHTML|WebKit|Blink|Yahoo!|Baidu|Qihoo|Phoenix|Steel|Arc|Links|Bolt|Epic|Torch|Voyager|Arena|Miro|Hello|surf|es|Comparison.*|History.*|Timeline.*|List.*|Usage.*|Browser wars|Mozilla Firefox|Apple Safari|Microsoft Edge \[Legacy|Qt WebEngine)$/;
  const base = [...names].filter(n => !skip.test(n)).map(n => n.replace(/ \(.*\)$/, ""));
  const answers = [
    ["Google Chrome", "Chrome"], ["Safari", "Apple Safari"], ["Firefox", "Mozilla Firefox", "Mozilla"], ["Microsoft Edge", "Edge"], ["Opera"], ["Opera GX"], ["Internet Explorer", "IE", "Explorer"],
    ["Brave"], ["DuckDuckGo", "DuckDuckGo browser"], ["Samsung Internet", "Samsung Browser"], ["Vivaldi"], ["Tor", "Tor Browser"], ["Arc", "Arc browser"], ["Netscape", "Netscape Navigator"], ["Mosaic", "NCSA Mosaic"],
    ["UC Browser"], ["Yandex Browser", "Yandex"], ["Amazon Silk", "Silk"], ["Chromium"], ["Ecosia", "Ecosia browser"], ["Opera Mini"], ["Dia"], ["Comet", "Perplexity Comet"], ["ChatGPT Atlas", "Atlas"], ["Zen", "Zen Browser"],
    ["Epic Privacy Browser", "Epic"], ["Puffin"], ["Dolphin"], ["Kiwi Browser"], ["Aloha Browser"], ["Mullvad Browser"], ["Ladybird"], ["Lynx"], ["Konqueror"], ["GNOME Web", "Epiphany"], ["Midori"], ["Pale Moon"], ["Waterfox"], ["LibreWolf"], ["SeaMonkey"],
    ...base
  ];
  add({
    prompt: "A web browser (not a search engine)",
    answers: uniqLists(answers),
    reject: ["Google", "Bing", "Yahoo", "Ask Jeeves", "Baidu", "Wikipedia", "Windows", "Internet"],
    knowable: 6, topShare: 0.55, ease: 86,
    explanation: "Chrome, Safari, Firefox, Edge, Opera (and Opera GX), Internet Explorer and Brave.",
    sources: [W("List_of_web_browsers")],
    completeness: "complete: every browser on Wikipedia's list plus 2025 AI browsers (ChatGPT Atlas, Comet, Dia). Search engines are rejected; 'Google' is the likeliest near-miss, hence the clarifier."
  });
}

// ---------- 8. Keyboard key ----------
{
  const fkeys = []; for (let i = 1; i <= 24; i++) fkeys.push([`F${i}`]);
  add({
    prompt: "A key on a computer keyboard, besides letters and numbers",
    answers: uniqLists([
      ["Enter", "Return"], ["Shift"], ["Space", "Spacebar", "Space bar"], ["Tab"], ["Caps Lock", "Caps"], ["Control", "Ctrl"], ["Alt"], ["Alt Gr", "AltGr"], ["Escape", "Esc"], ["Backspace", "Back space"],
      ["Delete", "Del"], ["Insert", "Ins"], ["Home"], ["End"], ["Page Up", "PgUp"], ["Page Down", "PgDn"], ["Arrow keys", "Arrow", "Up arrow", "Down arrow", "Left arrow", "Right arrow", "Up", "Down", "Left", "Right", "Arrow key"],
      ["Function key", "Fn", "Function"], ...fkeys, ["Windows key", "Windows", "Win", "Start", "Windows logo key"], ["Command", "Cmd", "Command key"], ["Option", "Option key"], ["Globe key", "Globe"],
      ["Print Screen", "PrtSc", "Prt Sc", "PrintScreen"], ["Scroll Lock"], ["Pause", "Break", "Pause Break"], ["Num Lock", "Number Lock"], ["Menu key", "Menu", "Context menu"], ["Copilot key", "Copilot"],
      ["Clear"], ["Eject"], ["Power", "Power button"], ["Sleep"], ["Volume up", "Volume", "Volume down"], ["Mute"], ["Brightness"], ["Play", "Play/Pause", "Media keys"], ["Help"], ["SysRq", "System Request"],
      ["Comma"], ["Full stop", "Period", "Dot"], ["Slash", "Forward slash"], ["Backslash"], ["Semicolon"], ["Colon"], ["Apostrophe", "Quote"], ["Hash", "Pound"], ["Hyphen", "Minus", "Dash"], ["Equals", "Equal"],
      ["Plus"], ["Square bracket", "Bracket", "Left bracket", "Right bracket"], ["Tilde"], ["Backtick", "Grave"], ["At sign", "At"], ["Asterisk", "Star"], ["Question mark"], ["Exclamation mark"], ["Pipe"], ["Underscore"],
      ["Numpad", "Number pad", "Keypad"], ["Compose"], ["Super"], ["Meta"]
    ]),
    reject: ["Mouse", "Trackpad", "Click", "Cursor", "Keyboard"],
    knowable: 12, topShare: 0.3, ease: 88,
    explanation: "Space, Enter, Shift, Tab, Backspace, Caps Lock, Ctrl, Alt, Esc, Delete and the F1-F12 keys, among others.",
    sources: [W("Computer_keyboard"), W("List_of_keys_on_a_standard_keyboard"), W("Copilot_key")],
    completeness: "complete: every standard PC and Mac key including the 2024 Copilot key and punctuation keys by name. Symbols typed as symbols can't be matched (the matcher strips punctuation)."
  });
}

// ---------- 9. Nintendo console ----------
add({
  prompt: "A games console made by Nintendo",
  answers: uniqLists([
    ["Nintendo Switch", "Switch", "Switch OLED", "Switch Lite", "Nintendo Switch Lite", "Nintendo Switch OLED"], ["Nintendo Switch 2", "Switch 2"],
    ["Wii"], ["Wii U"], ["GameCube", "Nintendo GameCube", "NGC"], ["Nintendo 64", "N64", "64"], ["Super Nintendo", "SNES", "Super Nintendo Entertainment System", "Super Famicom"],
    ["Nintendo Entertainment System", "NES", "Famicom"], ["Game Boy", "Gameboy", "Game Boy Pocket", "Game Boy Light"], ["Game Boy Color", "GBC", "Game Boy Colour"], ["Game Boy Advance", "GBA", "Game Boy Advance SP", "GBA SP", "Game Boy Micro"],
    ["Nintendo DS", "DS", "DS Lite", "DSi", "DSi XL"], ["Nintendo 3DS", "3DS", "3DS XL", "New 3DS", "New Nintendo 3DS"], ["Nintendo 2DS", "2DS", "2DS XL", "New 2DS XL"],
    ["Virtual Boy"], ["Game & Watch", "Game and Watch"], ["Color TV-Game", "Colour TV-Game"], ["Pokémon Mini", "Pokemon Mini"], ["NES Classic Mini", "NES Classic", "NES Mini"], ["SNES Classic Mini", "SNES Classic", "SNES Mini"],
    ["64DD"], ["Satellaview"], ["Nintendo Labo"], ["Wii Mini"], ["Wii Family Edition"]
  ]),
  reject: ["PlayStation", "PS5", "Xbox", "Mega Drive", "Sega Genesis", "Game Gear", "PSP", "Atari", "Steam Deck", "Dreamcast", "Wii Fit", "Wii Sports", "Mario"],
  knowable: 8, topShare: 0.45, ease: 86,
  explanation: "From the NES, Game Boy and N64 to the Wii, DS, 3DS, Switch and Switch 2 (2025).",
  sources: [W("Nintendo_video_game_consoles")],
  completeness: "complete: every Nintendo home and handheld console and major revision, including the Switch 2 (June 2025)."
});

// ---------- 10. Microsoft Office app ----------
add({
  prompt: "An app in Microsoft Office or Microsoft 365",
  answers: uniqLists([
    ["Word", "Microsoft Word"], ["Excel", "Microsoft Excel"], ["PowerPoint", "Microsoft PowerPoint", "Power Point"], ["Outlook", "Microsoft Outlook"], ["OneNote"], ["Access", "Microsoft Access"], ["Publisher", "Microsoft Publisher"],
    ["Teams", "Microsoft Teams"], ["OneDrive"], ["Visio"], ["Project", "Microsoft Project"], ["SharePoint"], ["Forms", "Microsoft Forms"], ["Sway"], ["Planner"], ["To Do", "Microsoft To Do", "To-Do"], ["Loop", "Microsoft Loop"],
    ["Clipchamp"], ["Copilot", "Microsoft 365 Copilot"], ["Bookings"], ["Stream", "Microsoft Stream"], ["Delve"], ["Yammer", "Viva Engage", "Viva"], ["Whiteboard", "Microsoft Whiteboard"], ["Lens", "Office Lens"],
    ["Exchange"], ["Skype for Business", "Lync"], ["Skype"], ["InfoPath"], ["FrontPage"], ["Binder"], ["Entourage"], ["Groove"], ["Picture Manager"], ["Kaizala"], ["Designer", "Microsoft Designer"], ["Lists", "Microsoft Lists"], ["Power BI"], ["Power Apps"], ["Power Automate"], ["Defender", "Microsoft Defender"], ["Family Safety"]
  ]),
  reject: ["Paint", "Notepad", "Edge", "Google Docs", "Google Sheets", "Pages", "Keynote", "Numbers", "Windows", "Calculator", "Minecraft"],
  knowable: 6, topShare: 0.4, ease: 84,
  explanation: "Word, Excel, PowerPoint, Outlook, Teams, OneNote, OneDrive, Access and Publisher.",
  sources: [W("Microsoft_Office"), W("Microsoft_365")],
  completeness: "complete: every current and former Office/Microsoft 365 app (Publisher retires in 2026 but counts)."
});

// ---------- 11. Storage unit ----------
add({
  prompt: "A unit of computer storage",
  answers: uniqLists([
    ["Bit"], ["Nibble", "Nybble"], ["Byte"], ["Kilobyte", "KB", "K"], ["Megabyte", "MB", "Meg", "Megs"], ["Gigabyte", "GB", "Gig", "Gigs"], ["Terabyte", "TB"], ["Petabyte", "PB"], ["Exabyte", "EB"], ["Zettabyte", "ZB"], ["Yottabyte", "YB"],
    ["Ronnabyte"], ["Quettabyte"], ["Brontobyte"], ["Kibibyte", "KiB"], ["Mebibyte", "MiB"], ["Gibibyte", "GiB"], ["Tebibyte", "TiB"], ["Pebibyte"], ["Exbibyte"], ["Zebibyte"], ["Yobibyte"],
    ["Kilobit", "Kb"], ["Megabit", "Mb"], ["Gigabit", "Gb"], ["Terabit"], ["Word"], ["Octet"]
  ]),
  reject: ["Gigahertz", "Megahertz", "Hertz", "Megapixel", "Pixel", "Kilowatt", "Gram", "Megaton", "Bitcoin"],
  knowable: 6, topShare: 0.4, ease: 80,
  explanation: "Bit, nibble, byte, then kilobyte, megabyte, gigabyte, terabyte and petabyte.",
  sources: [W("Units_of_information"), W("Byte")],
  completeness: "complete: decimal and binary prefixes through quetta-, plus bit, nibble, byte and word. 'Brontobyte' (unofficial) is accepted."
});

// ---------- 12. Smash Ultimate ----------
add({
  prompt: "A fighter in Super Smash Bros. Ultimate",
  answers: uniqLists([
    "Mario", ["Donkey Kong", "DK"], "Link", "Samus", "Dark Samus", "Yoshi", "Kirby", "Fox", "Pikachu", "Luigi", "Ness", ["Captain Falcon", "Falcon"], "Jigglypuff", ["Peach", "Princess Peach"], ["Daisy", "Princess Daisy"], "Bowser",
    ["Ice Climbers", "Popo", "Nana", "Ice Climber"], "Sheik", ["Zelda", "Princess Zelda"], ["Dr. Mario", "Doctor Mario"], "Pichu", "Falco", "Marth", "Lucina", ["Young Link"], ["Ganondorf", "Ganon"], "Mewtwo", "Roy", "Chrom",
    ["Mr. Game & Watch", "Mr Game and Watch", "Game & Watch"], ["Meta Knight"], "Pit", "Dark Pit", ["Zero Suit Samus", "ZSS"], "Wario", ["Snake", "Solid Snake"], "Ike", ["Pokémon Trainer", "Pokemon Trainer"], "Squirtle", "Ivysaur", "Charizard",
    "Diddy Kong", "Lucas", "Sonic", ["King Dedede", "Dedede"], ["Olimar", "Captain Olimar"], "Alph", "Lucario", ["R.O.B.", "ROB", "Robot"], ["Toon Link"], "Wolf", "Villager", ["Mega Man", "Megaman"], ["Wii Fit Trainer"], ["Rosalina", "Rosalina & Luma", "Luma"],
    ["Little Mac"], "Greninja", ["Mii Brawler", "Mii", "Mii Fighter"], ["Mii Swordfighter"], ["Mii Gunner"], "Palutena", ["Pac-Man", "Pacman"], "Robin", "Shulk", ["Bowser Jr.", "Bowser Junior"],
    "Larry", ["Roy Koopa"], "Wendy", "Iggy", "Morton", "Lemmy", "Ludwig", ["Duck Hunt", "Duck Hunt Duo", "Duck Hunt Dog"], "Ryu", "Ken", "Cloud", "Corrin", "Bayonetta", "Inkling", "Ridley", ["Simon", "Simon Belmont"],
    ["Richter", "Richter Belmont"], ["King K. Rool", "K. Rool", "King K Rool"], "Isabelle", "Incineroar", ["Piranha Plant"], "Joker", ["Hero", "Luminary", "Erdrick", "Solo", "Eight"], ["Banjo & Kazooie", "Banjo", "Kazooie", "Banjo-Kazooie"],
    ["Terry", "Terry Bogard"], "Byleth", ["Min Min"], "Steve", "Alex", ["Zombie"], ["Enderman"], "Sephiroth", ["Pyra"], ["Mythra"], ["Pyra/Mythra", "Pyra and Mythra"], ["Kazuya", "Kazuya Mishima"], "Sora"
  ]),
  reject: ["Waluigi", "Shadow", "Tails", "Crash", "Spyro", "Master Chief", "Goku", "Geno", "Rayman", "Shovel Knight", "Skull Kid", "Funky Kong", "Toad", "Navi"],
  knowable: 15, topShare: 0.3, ease: 80,
  explanation: "89 fighters, from Mario, Link and Pikachu to guests like Sonic, Pac-Man, Steve and Sora.",
  sources: ["https://www.ssbwiki.com/Super_Smash_Bros._Ultimate", W("Super_Smash_Bros._Ultimate")],
  completeness: "complete: all 89 fighters counting Pokémon Trainer's three Pokémon, Pyra/Mythra and the three Mii Fighters; alternate-costume characters (Alph, the Koopalings, Alex, Zombie, Enderman, Popo/Nana, the Dragon Quest heroes) are also accepted."
});

// ---------- 13. Input device ----------
add({
  prompt: "An input device for a computer",
  answers: uniqLists([
    ["Keyboard"], ["Mouse"], ["Microphone", "Mic"], ["Webcam", "Camera", "Web camera", "Digital camera"], ["Scanner", "Flatbed scanner"], ["Touchscreen", "Touch screen"], ["Trackpad", "Touchpad"], ["Joystick"],
    ["Game controller", "Controller", "Gamepad", "Joypad"], ["Graphics tablet", "Drawing tablet", "Digitiser", "Wacom"], ["Stylus", "Pen", "Digital pen"], ["Light pen"], ["Barcode scanner", "Barcode reader"], ["Trackball"],
    ["Sensor"], ["Card reader", "Chip and PIN", "Chip and PIN reader", "Magnetic stripe reader"], ["QR code scanner", "QR reader"], ["Fingerprint scanner", "Fingerprint reader", "Biometric scanner"], ["Remote control", "Remote"],
    ["MIDI keyboard"], ["Optical mark reader", "OMR"], ["OCR", "Optical character reader"], ["MICR", "Magnetic ink character reader"], ["Motion sensor"], ["VR controller"], ["Kinect"], ["Steering wheel", "Racing wheel"],
    ["Pedals"], ["Dance mat"], ["Keypad", "Numeric keypad", "Number pad"], ["Wii Remote", "Wiimote"], ["Eye tracker"], ["RFID reader"], ["Light gun"], ["Graphics pad"], ["Pointing stick", "TrackPoint"], ["Thermometer"], ["Interactive whiteboard", "Smartboard"], ["Headset"], ["Webcam"]
  ]),
  reject: ["Monitor", "Screen", "Printer", "Speaker", "Speakers", "Headphones", "Projector", "Plotter", "CPU", "Hard drive", "USB stick"],
  knowable: 6, topShare: 0.45, ease: 82,
  explanation: "Keyboard, mouse, microphone, webcam, scanner, touchscreen, joystick and game controller.",
  sources: [W("Input_device"), "https://www.bbc.co.uk/bitesize/guides/zr9fhyc/revision/1"],
  completeness: "near-complete: GCSE computing input devices plus gaming controllers; a headset is accepted because of its microphone. Add any other device players type."
});

// ---------- 14. Website ending ----------
{
  const tlds = fs.readFileSync(DL + "/tlds.txt", "utf8").split("\n").filter(l => l && !l.startsWith("#")).map(s => s.trim().toLowerCase()).filter(s => s !== "com" && !s.startsWith("xn--"));
  const sld = ["co.uk", "org.uk", "ac.uk", "gov.uk", "sch.uk", "nhs.uk", "ltd.uk", "plc.uk", "me.uk", "net.uk", "police.uk", "mod.uk", "com.au", "co.nz", "co.jp", "co.in", "com.br", "co.za", "com.cn", "co.kr", "com.mx", "edu.au", "gov.au", "ac.nz", "org.au", "net.au", "co.ie"];
  const first = ["uk", "org", "net", "co.uk", "gov", "edu", "io", "tv", "ai", "gg", "me", "fr", "de", "es", "ie", "us", "info", "biz", "app", "dev", "xyz", "eu", "ca", "au", "nz", "in", "jp", "cn", "ru", "it", "nl"];
  const all = [...new Set([...first, ...sld, ...tlds])];
  add({
    prompt: "A web address ending, other than .com",
    answers: all.map(s => "." + s),
    reject: [".com", "com", "www", "http", "https", ".html", "html", "@"],
    knowable: 6, topShare: 0.4, ease: 75,
    explanation: ".co.uk, .org, .net, .uk, .gov.uk, .io, .tv and .ai are a few of the 1,400-plus endings.",
    sources: ["https://data.iana.org/TLD/tlds-alpha-by-domain.txt", W("List_of_Internet_top-level_domains"), W(".uk")],
    completeness: "complete for top-level domains (IANA root zone list, version 2026121201) plus common second-level endings such as .co.uk, .ac.uk, .sch.uk and .com.au."
  });
}

// ---------- 15. Sonic character ----------
add({
  prompt: "A Sonic the Hedgehog character, besides Sonic",
  answers: uniqLists([
    ["Tails", "Miles Prower", "Miles Tails Prower"], ["Knuckles", "Knuckles the Echidna"], ["Shadow", "Shadow the Hedgehog"], ["Amy Rose", "Amy"], ["Doctor Eggman", "Eggman", "Dr. Eggman", "Robotnik", "Dr. Robotnik", "Ivo Robotnik"],
    ["Silver", "Silver the Hedgehog"], ["Rouge", "Rouge the Bat"], ["Cream", "Cream the Rabbit"], ["Cheese"], ["Big", "Big the Cat"], ["Blaze", "Blaze the Cat"], ["Metal Sonic"], ["Chaos"], ["Tikal"], ["Vector", "Vector the Crocodile"],
    ["Espio", "Espio the Chameleon"], ["Charmy", "Charmy Bee"], ["Mighty", "Mighty the Armadillo"], ["Ray", "Ray the Flying Squirrel"], ["E-123 Omega", "Omega"], ["E-102 Gamma", "Gamma"], ["Jet", "Jet the Hawk"], ["Wave", "Wave the Swallow"], ["Storm", "Storm the Albatross"],
    ["Fang", "Fang the Sniper", "Nack"], ["Bean", "Bean the Dynamite"], ["Bark", "Bark the Polar Bear"], ["Marine", "Marine the Raccoon"], ["Sticks", "Sticks the Badger"], ["Tangle", "Tangle the Lemur"], ["Whisper", "Whisper the Wolf"],
    ["Sage"], ["Infinite"], ["Zavok"], ["Deadly Six", "Zazz", "Zeena", "Zomom", "Master Zik", "Zor"], ["Orbot"], ["Cubot"], ["Chao"], ["Wisps", "Wisp"], ["Gerald Robotnik", "Professor Gerald", "Gerald"], ["Maria", "Maria Robotnik"],
    ["Black Doom"], ["Eggman Nega"], ["Mephiles"], ["Iblis"], ["Solaris"], ["Super Sonic"], ["Hyper Sonic"], ["Classic Sonic"], ["Shade", "Shade the Echidna"], ["Honey", "Honey the Cat"], ["Emerl"], ["Cosmo"],
    ["Chris Thorndyke", "Chris"], ["Sally Acorn", "Sally"], ["Scratch"], ["Grounder"], ["Coconuts"], ["Tom Wachowski", "Tom"], ["Maddie Wachowski", "Maddie"], ["Agent Stone", "Stone"], ["Lyric"], ["Dark Gaia"], ["Perfect Chaos"], ["Mecha Sonic"], ["Silver Sonic"], ["Egg Robo"], ["Pachacamac"], ["Knuckles Chaotix", "Team Chaotix", "Chaotix"], ["Babylon Rogues"], ["Metal Knuckles"], ["Dr. Starline", "Starline"], ["Rocket Metal"]
  ]),
  reject: ["Sonic", "Mario", "Crash", "Spyro", "Bowser", "Luigi", "Rayman", "Pac-Man"],
  knowable: 7, topShare: 0.4, ease: 74,
  explanation: "Tails, Knuckles, Shadow, Amy, Dr Eggman, Silver, Rouge, Cream and Big the Cat.",
  sources: [W("List_of_Sonic_the_Hedgehog_characters"), "https://sonic.fandom.com/wiki/List_of_characters"],
  completeness: "near-complete: all main game characters and villains, the Archie/IDW and TV leads, and the film characters (Tom, Maddie, Agent Stone). Very minor bosses and comic-only characters may be missing."
});

// ---------- 16. Hand emoji ----------
add({
  prompt: "A hand-gesture emoji",
  answers: uniqLists([
    ["Thumbs up", "Thumb up", "Like"], ["Thumbs down", "Thumb down", "Dislike"], ["OK hand", "OK", "OK sign", "Okay"], ["Victory hand", "Peace sign", "Peace", "Victory", "V sign"], ["Crossed fingers", "Fingers crossed"],
    ["Waving hand", "Wave", "Waving"], ["Clapping hands", "Clap", "Clapping"], ["Raised fist", "Fist"], ["Oncoming fist", "Fist bump", "Punch"], ["Left-facing fist"], ["Right-facing fist"], ["Folded hands", "Praying hands", "Prayer", "Pray", "High five", "Please"],
    ["Pinching hand", "Pinch"], ["Pinched fingers", "Italian hand", "Chef's kiss hand"], ["Love-you gesture", "Love you", "I love you hand", "ILY"], ["Call me hand", "Call me", "Shaka", "Hang loose"], ["Sign of the horns", "Rock on", "Horns", "Devil horns", "Metal"],
    ["Middle finger", "Reversed hand with middle finger extended"], ["Writing hand", "Writing"], ["Handshake", "Shaking hands"], ["Raised hand", "Hand up", "Stop", "High five"], ["Raised back of hand"], ["Hand with fingers splayed", "Splayed hand"],
    ["Vulcan salute", "Spock", "Live long and prosper"], ["Index pointing up", "Pointing up", "Point up"], ["Backhand index pointing up"], ["Backhand index pointing down", "Pointing down", "Point down"], ["Backhand index pointing left", "Pointing left", "Point left"],
    ["Backhand index pointing right", "Pointing right", "Point right", "Pointing finger", "Pointing"], ["Index pointing at the viewer", "Pointing at you", "You"], ["Open hands", "Jazz hands"], ["Palms up together", "Palms up"], ["Raising hands", "Hands up", "Celebration hands", "Praise"],
    ["Heart hands", "Heart hand"], ["Palm down hand", "Palm down"], ["Palm up hand", "Palm up"], ["Leftwards hand"], ["Rightwards hand"], ["Leftwards pushing hand", "Pushing hand"], ["Rightwards pushing hand"], ["Hand with index finger and thumb crossed", "Finger heart", "Money fingers"],
    ["Flexed biceps", "Flex", "Muscle", "Bicep", "Biceps"], ["Nail polish"], ["Selfie"], ["Mechanical arm"]
  ]),
  reject: ["Smiley", "Heart", "Skull", "Crying", "Laughing", "Fire", "Eyes", "Thinking face", "Facepalm", "Shrug"],
  knowable: 8, topShare: 0.45, ease: 72,
  explanation: "Thumbs up, peace sign, OK hand, crossed fingers, waving, clapping, fist bump and praying hands.",
  sources: ["https://unicode.org/emoji/charts/full-emoji-list.html#hand-fingers-open", "https://emojipedia.org/people/"],
  completeness: "near-complete: every emoji in Unicode's hand subgroups (hand-fingers-open/partial/single/closed, hands, hand-prop) with common nicknames; flexed biceps, nail polish and selfie are accepted from the adjacent body-part subgroup. Facepalm and shrug are person emoji, so rejected."
});

// ---------- 17. Mario Kart item ----------
add({
  prompt: "An item in Mario Kart",
  answers: uniqLists([
    ["Banana", "Banana peel", "Bananas", "Triple Bananas"], ["Giant Banana"], ["Green Shell", "Triple Green Shells"], ["Red Shell", "Triple Red Shells"], ["Spiny Shell", "Blue Shell"], ["Mushroom", "Triple Mushrooms", "Speed boost"], ["Golden Mushroom", "Gold Mushroom"],
    ["Mega Mushroom"], ["Mini Mushroom"], ["Star", "Super Star", "Invincibility star"], ["Lightning", "Lightning bolt", "Thunderbolt"], ["Thunder Cloud", "Cloud"], ["Bob-omb", "Bomb"], ["Bullet Bill"], ["Blooper", "Squid", "Ink"], ["Boo", "Ghost"],
    ["Fake Item Box", "Fake item"], ["Fire Flower"], ["Ice Flower"], ["Boomerang Flower", "Boomerang"], ["Piranha Plant", "Potted Piranha Plant"], ["Super Horn", "Horn"], ["Crazy Eight", "Crazy 8"], ["Super Leaf", "Tanooki tail", "Leaf"],
    ["Coin", "Coins"], ["Feather", "Super Feather"], ["Hammer"], ["Coin Shell"], ["Kamek"], ["Chain Chomp"], ["Heart"], ["Bowser's Shell", "Bowser Shell"], ["Yoshi Egg", "Egg"], ["Birdo Egg"], ["Fireballs", "Fireball"], ["Lucky Seven", "Lucky 7"],
    ["POW Block", "POW"], ["Golden Dash"], ["Banana Barrels"], ["Bubble"], ["Hammer Bro"], ["Dash Food"], ["Ghost (SNES)"], ["Item Box", "Mystery box"]
  ]),
  reject: ["Mario", "Luigi", "Peach", "Toad", "Kart", "Glider", "Wheels", "Rainbow Road", "Mushroom Cup", "Rocket"],
  knowable: 8, topShare: 0.35, ease: 72,
  explanation: "Banana, green, red and blue shells, mushrooms, star, lightning, Bullet Bill and Blooper.",
  sources: [W("Mario_Kart"), "https://www.mariowiki.com/List_of_Mario_Kart_items", "https://www.mariowiki.com/Mario_Kart_World"],
  completeness: "near-complete: every item from Super Mario Kart to Mario Kart World (2025), including Double Dash!! special items and World's Coin Shell, Kamek, Hammer and Feather. 'Item Box' itself is accepted since players call it an item; Mario Kart Tour-only specials are not listed."
});

// ---------- 18. Laptop brand ----------
add({
  prompt: "A brand of laptop",
  answers: uniqLists([
    ["HP", "Hewlett-Packard", "Hewlett Packard"], ["Dell"], ["Lenovo", "ThinkPad", "IdeaPad"], ["Apple", "MacBook", "Mac"], ["Acer"], ["Asus", "ROG", "Republic of Gamers", "Zenbook", "Vivobook"], ["Microsoft", "Surface", "Surface Laptop"],
    ["Samsung", "Galaxy Book"], ["MSI"], ["Razer", "Razer Blade"], ["Alienware"], ["Toshiba"], ["Dynabook"], ["Sony", "Vaio"], ["LG", "LG Gram"], ["Huawei", "MateBook"], ["Honor"], ["Xiaomi"], ["Google", "Pixelbook", "Chromebook Pixel"],
    ["Fujitsu"], ["Panasonic", "Toughbook"], ["Gigabyte", "Aorus"], ["Medion"], ["Chuwi"], ["Framework"], ["System76"], ["Clevo"], ["Corsair"], ["Getac"], ["Packard Bell"], ["Compaq"], ["IBM"], ["Gateway"], ["eMachines"],
    ["Sharp"], ["NEC"], ["Haier"], ["Realme"], ["Infinix"], ["Tecno"], ["Jio"], ["Positivo"], ["Purism"], ["Origin PC"], ["CyberPowerPC"], ["PC Specialist", "PCSpecialist"], ["Scan", "3XS"], ["Eurocom"], ["Schenker", "XMG"], ["Tuxedo"],
    ["Hyundai"], ["Amstrad"], ["Commodore"], ["Olivetti"], ["Philips"], ["Hitachi"], ["Epson"], ["Canon"], ["BenQ"], ["HTC"], ["Nokia"], ["Walmart", "Onn"], ["Geo", "Geobook"], ["Mecer"], ["Acemagic"], ["Teclast"], ["Alldocube"], ["GPD"], ["OneXPlayer"], ["Ayaneo"], ["Thomson"], ["Avita"], ["Vestel"], ["Grundig"], ["Wortmann", "Terra"]
  ]),
  reject: ["Chromebook", "Windows", "Intel", "AMD", "Nvidia", "Logitech", "Currys", "PC World", "Argos"],
  knowable: 6, topShare: 0.35, ease: 72,
  explanation: "HP, Dell, Lenovo, Apple, Acer, Asus, Microsoft Surface, Samsung, MSI and Razer.",
  sources: [W("List_of_laptop_brands_and_manufacturers")],
  completeness: "near-complete: every brand on Wikipedia's list a UK player might type plus UK builders (PC Specialist, Scan). 'Chromebook' is a type of laptop, not a brand, so it is rejected; consider accepting if it proves unpopular."
});

// ---------- 19. Sidemen ----------
add({
  prompt: "A member of the Sidemen",
  answers: [
    ["KSI", "JJ", "Olajide Olatunji", "Olatunji"], ["Miniminter", "Simon", "Simon Minter", "Mini Minter"], ["Zerkaa", "Josh", "Josh Bradley", "Joshua Bradley"], ["TBJZL", "Tobi", "Tobi Brown", "Tobit Brown", "Tobjizzle"],
    ["Behzinga", "Ethan", "Ethan Payne"], ["Vikkstar123", "Vikkstar", "Vik", "Vikram Barn", "Vikram"], ["W2S", "Harry", "Harry Lewis", "Wroetoshaw"]
  ],
  reject: ["Logan Paul", "MrBeast", "Chunkz", "Niko", "Sharky", "Randolph", "Calfreezy", "Theo Baker", "Speed", "IShowSpeed", "Callux", "Danny Aarons", "Max Fosh"],
  knowable: 5, topShare: 0.5, ease: 66,
  explanation: "KSI, Miniminter, Zerkaa, TBJZL, Behzinga, Vikkstar123 and W2S.",
  sources: [W("Sidemen")],
  completeness: "complete: the seven members since 2014. Regular guests and the 'Sidemen Sundays' supporting cast (Randolph, Calfreezy, Chunkz) are rejected."
});

// ---------- 20. Part inside a computer ----------
add({
  prompt: "A part inside a computer",
  answers: uniqLists([
    ["CPU", "Processor", "Central processing unit", "Chip", "Microprocessor"], ["GPU", "Graphics card", "Graphics processing unit", "Video card"], ["RAM", "Memory", "Random access memory", "Main memory"], ["Motherboard", "Mainboard", "Logic board"],
    ["Hard drive", "Hard disk", "HDD", "Hard disk drive"], ["SSD", "Solid state drive", "M.2", "NVMe"], ["Power supply", "PSU", "Power supply unit"], ["Fan", "Cooling fan", "Case fan"], ["Heat sink", "Heatsink"], ["CPU cooler", "Cooler", "Water cooling", "AIO", "Liquid cooler", "Radiator", "Pump"],
    ["ROM", "Read-only memory"], ["BIOS", "UEFI"], ["Cache"], ["Network card", "NIC", "Network interface card", "Ethernet card", "Wi-Fi card", "WiFi card", "Wireless card"], ["Sound card", "Audio card"], ["Optical drive", "DVD drive", "CD drive", "Blu-ray drive", "Disc drive", "CD-ROM drive"],
    ["Floppy drive", "Floppy disk drive"], ["CMOS battery", "Battery", "CMOS"], ["Cables", "Cable", "SATA cable", "Ribbon cable", "Wires"], ["Chipset", "Northbridge", "Southbridge"], ["Capacitor"], ["Transistor"], ["Registers", "Register"], ["ALU", "Arithmetic logic unit"],
    ["Control unit", "CU"], ["Clock", "System clock"], ["Bus", "Data bus", "Address bus"], ["Expansion card", "PCIe card", "Expansion slot", "PCIe slot"], ["Thermal paste"], ["Heat pipe"], ["VRAM"], ["Storage", "Secondary storage"], ["Flash memory"],
    ["Bluetooth card", "Bluetooth module"], ["Capture card"], ["TPM", "Trusted Platform Module"], ["Card reader"], ["Speaker", "Internal speaker"], ["Case", "Chassis", "Tower"], ["Circuit board", "PCB"], ["Socket", "CPU socket"], ["Dongle"], ["Silicon", "Die"]
  ]),
  reject: ["Monitor", "Keyboard", "Mouse", "Printer", "Webcam", "Screen", "Headphones", "Router", "Windows", "USB stick"],
  knowable: 6, topShare: 0.3, ease: 66,
  explanation: "CPU, graphics card, RAM, motherboard, hard drive or SSD, power supply and fans.",
  sources: [W("Personal_computer_hardware"), "https://www.bbc.co.uk/bitesize/guides/zws8d2p/revision/1"],
  completeness: "near-complete: all standard desktop/laptop components and GCSE CPU parts (ALU, control unit, registers, cache). The case/chassis is accepted though arguably not 'inside'."
});

// ---------- 21. Port ----------
add({
  prompt: "A port for plugging things into a computer",
  answers: uniqLists([
    ["USB", "USB-A", "USB port"], ["USB-C", "Type-C", "USB Type-C", "USB C"], ["Micro USB", "Micro-USB", "Mini USB"], ["HDMI", "Mini HDMI", "Micro HDMI"], ["Ethernet", "RJ45", "LAN", "Network port"], ["VGA"], ["DVI"],
    ["DisplayPort", "Display Port", "Mini DisplayPort"], ["Thunderbolt"], ["Lightning"], ["Headphone jack", "Audio jack", "3.5mm jack", "Aux", "Headphone port", "Audio port", "Jack"], ["Microphone jack", "Mic jack", "Line in", "Line out"],
    ["SD card slot", "SD card", "Card reader", "SD slot", "MicroSD"], ["PS/2", "PS2"], ["Serial port", "COM port", "RS-232"], ["Parallel port", "Printer port", "LPT"], ["FireWire", "IEEE 1394"], ["MagSafe"], ["Power port", "Charging port", "DC jack", "Power socket", "Barrel jack"],
    ["eSATA"], ["SATA"], ["S/PDIF", "Optical audio", "Toslink", "Optical"], ["Modem port", "RJ11", "Phone port"], ["SCSI"], ["Game port", "MIDI port", "MIDI"], ["PCIe", "PCI Express", "Expansion slot"], ["Kensington lock"], ["Docking port", "Dock connector"], ["Composite", "S-Video", "RCA"]
  ]),
  reject: ["Wi-Fi", "Bluetooth", "Router", "Plug", "Socket", "Adapter", "Port 80"],
  knowable: 5, topShare: 0.45, ease: 60,
  explanation: "USB and USB-C, HDMI, Ethernet, headphone jack, DisplayPort, Thunderbolt and VGA.",
  sources: [W("Computer_port_(hardware)")],
  completeness: "complete: every external port on Wikipedia's computer port article plus Apple's Lightning and MagSafe."
});

// ---------- 22. Windows version ----------
add({
  prompt: "A version of Microsoft Windows",
  answers: [
    ["Windows 1.0", "Windows 1", "1.0", "1"], ["Windows 2.0", "Windows 2", "2.0", "2"], ["Windows 3.0", "Windows 3", "3.0", "3"], ["Windows 3.1", "3.1"], ["Windows 95", "95"], ["Windows 98", "98"], ["Windows ME", "ME", "Millennium", "Windows Millennium Edition"],
    ["Windows 2000", "2000"], ["Windows NT", "NT"], ["Windows XP", "XP"], ["Windows Vista", "Vista"], ["Windows 7", "7", "Seven"], ["Windows 8", "8"], ["Windows 8.1", "8.1"], ["Windows 10", "10"], ["Windows 11", "11"],
    ["Windows RT", "RT"], ["Windows Server", "Server"], ["Windows CE", "CE"], ["Windows Mobile"], ["Windows Phone"], ["Windows 10 Mobile"], ["Windows Home Server"], ["Windows Longhorn", "Longhorn"], ["Windows S Mode", "S Mode", "Windows 10 S"]
  ],
  reject: ["Windows 9", "Windows 12", "macOS", "Linux", "Ubuntu", "Chrome OS", "Office", "Xbox", "Windows Phone 9"],
  knowable: 5, topShare: 0.4, ease: 62,
  explanation: "Windows 11, 10, 8, 7, Vista, XP, 2000, ME, 98 and 95, back to Windows 1.0 in 1985.",
  sources: [W("List_of_Microsoft_Windows_versions")],
  completeness: "complete: all client releases plus Server, NT, CE, Mobile, Phone and RT. There was no Windows 9; no Windows 12 had shipped by December 2026."
});

// ---------- 23. PEGI ----------
add({
  prompt: "A PEGI age rating for video games",
  answers: [["3", "PEGI 3"], ["7", "PEGI 7"], ["12", "PEGI 12"], ["16", "PEGI 16"], ["18", "PEGI 18"], ["4", "PEGI 4"], ["6", "PEGI 6"]],
  reject: [],
  knowable: 5, topShare: 0.35, ease: 58,
  explanation: "PEGI 3, 7, 12, 16 and 18 (Portugal also used 4 and 6).",
  sources: [W("PEGI")],
  completeness: "complete: the five standard ratings, plus Portugal's 4 and 6. Answers are numbers, so the matcher needs the exact number (13 and 15 are wrong)."
});

// ---------- 24. Switch Sports ----------
add({
  prompt: "A sport in Nintendo Switch Sports",
  answers: [["Tennis"], ["Bowling"], ["Badminton"], ["Volleyball"], ["Chambara", "Swordplay", "Sword fighting", "Swords", "Sword"], ["Football", "Soccer"], ["Golf"], ["Basketball"]],
  reject: ["Baseball", "Boxing", "Archery", "Table tennis", "Cricket", "Rugby", "Frisbee", "Cycling", "Canoeing"],
  knowable: 6, topShare: 0.35, ease: 56,
  explanation: "Tennis, bowling, badminton, volleyball, chambara, football, golf (2022) and basketball (2025).",
  sources: [W("Nintendo_Switch_Sports")],
  completeness: "complete: six launch sports, golf added November 2022, basketball added July 2025. Baseball and boxing were in the original Wii Sports only, so they are rejected."
});

// ---------- 25. Programming language ----------
{
  const t = fs.readFileSync(DL + "/wp/List_of_programming_languages.txt", "utf8");
  const names = new Set();
  for (const line of t.split("\n")) { if (!/^\*/.test(line)) continue; const m = line.match(/\[\[([^\]|#]+)(?:\|([^\]]+))?\]\]/); if (m) names.add((m[2] || m[1]).trim()); }
  const skip = /^(:Category.*|Comparison.*|History.*|List.*|Lists.*|Computer Sciences Corporation|Zebra, ZPL, ZPL2|Machine code|Microcode)$/;
  const clean = [...names].filter(n => !skip.test(n)).map(n => {
    const m = n.match(/^(.*?) \((.*)\)$/);
    if (!m) return n;
    const inner = m[2];
    if (/^[A-Z0-9#+ .\/-]{1,12}$/.test(inner)) return [m[1], inner]; // e.g. F# (F sharp) -> keep both
    return [m[1]];
  });
  const answers = [
    ["Python"], ["Java"], ["JavaScript", "JS"], ["C"], ["C++", "C plus plus", "CPP"], ["C#", "C sharp"], ["Scratch"], ["SQL", "MySQL"], ["Ruby"], ["Swift"], ["Kotlin"], ["Go", "Golang"], ["Rust"], ["PHP"], ["Lua", "Luau"],
    ["Visual Basic", "VB", "VB.NET", "VBA", "Visual Basic for Applications"], ["BASIC"], ["Assembly", "Assembly language", "Assembler", "Machine code"], ["TypeScript"], ["R"], ["MATLAB"], ["Perl"], ["Haskell"], ["Pascal"], ["Fortran"], ["COBOL"],
    ["Dart"], ["Scala"], ["Objective-C"], ["Lisp"], ["Prolog"], ["Julia"], ["Bash", "Shell", "Shell script"], ["PowerShell"], ["Logo"], ["GDScript"], ["Blockly", "Block-based coding"], ["Small Basic", "Microsoft Small Basic"], ["MakeCode", "Microsoft MakeCode"],
    ["Haggis"], ["OCR Reference Language", "OCR ERL"], ["Pseudocode"], ["Python 3"], ["Snap!", "Snap"], ["App Inventor"], ["Elixir"], ["Erlang"], ["Zig"], ["Mojo"], ["Carbon"], ["Solidity"], ["Groovy"], ["F#", "F sharp"], ["Delphi"], ["Ada"], ["Clojure"], ["Elm"], ["Nim"], ["Crystal"], ["V"], ["Raku"], ["Smalltalk"], ["Simula"], ["ALGOL"], ["APL"], ["Forth"], ["Scheme"], ["Racket"], ["OCaml"], ["Erlang"], ["Verse"], ["GML", "GameMaker Language"], ["Arduino"], ["Processing"], ["LabVIEW"], ["Batch", "Batch file"], ["Wolfram", "Mathematica"], ["AutoHotkey"], ["Hack"], ["Apex"], ["ABAP"], ["Q#"], ["CUDA"], ["WebAssembly", "Wasm"],
    ...clean
  ];
  add({
    prompt: "A programming language (HTML doesn't count)",
    answers: uniqLists(answers),
    reject: ["HTML", "CSS", "XML", "JSON", "Markdown", "YAML", "Binary", "Hexadecimal", "Python snake", "English", "Java Script"],
    knowable: 4, topShare: 0.45, ease: 55,
    explanation: "Python, Java, JavaScript, C, C++, C#, Scratch, SQL and Swift are among hundreds.",
    sources: [W("List_of_programming_languages")],
    completeness: "near-complete: every language on Wikipedia's 700-entry list plus school teaching languages (Haggis, OCR ERL, MakeCode, Small Basic). HTML and CSS are markup/style languages, hence the clarifier; SQL is accepted."
  });
}

// ---------- 26. Image format ----------
add({
  prompt: "An image file format",
  answers: uniqLists([
    ["JPEG", "JPG", "Jpeg image"], ["PNG"], ["GIF", "Gif"], ["BMP", "Bitmap"], ["TIFF", "TIF"], ["WebP"], ["HEIC", "HEIF"], ["SVG"], ["RAW", "CR2", "CR3", "NEF", "ARW", "DNG", "ORF", "RW2"], ["PSD", "Photoshop"], ["ICO", "Icon"], ["AVIF"],
    ["EPS"], ["AI", "Illustrator"], ["XCF"], ["TGA", "Targa"], ["PCX"], ["JPEG 2000", "JP2"], ["JPEG XL", "JXL"], ["APNG"], ["DDS"], ["EXR", "OpenEXR"], ["HDR"], ["PBM"], ["PGM"], ["PPM"], ["PNM"], ["WMF"], ["EMF"], ["CGM"], ["DjVu"], ["JFIF"],
    ["PICT"], ["ICNS"], ["CUR"], ["XPM"], ["XBM"], ["CDR"], ["ODG"], ["KRA"], ["Procreate"], ["CLIP"], ["PDN"], ["DXF"], ["QOI"], ["FITS"], ["DICOM"], ["ECW"], ["FLIF"], ["BPG"], ["JPEG XR", "JXR", "HD Photo"], ["ILBM", "IFF"], ["SGI"], ["Sun Raster"], ["PCD", "Photo CD"], ["PLBM"]
  ]),
  reject: ["PDF", "MP4", "MP3", "MOV", "DOCX", "TXT", "ZIP", "WAV", "PPT", "Pixel"],
  knowable: 4, topShare: 0.4, ease: 55,
  explanation: "JPEG, PNG, GIF, BMP, TIFF, WebP, HEIC (iPhone photos) and SVG.",
  sources: [W("Image_file_format")],
  completeness: "near-complete: every raster and vector format on Wikipedia's image file format article plus camera RAW extensions. PDF is a document format, so rejected (reviewers may prefer to accept it)."
});

// ---------- 27. Tetris ----------
add({
  prompt: "A Tetris piece, by its letter",
  answers: [["I", "I piece", "Line", "Straight", "Long bar"], ["O", "O piece", "Square"], ["T", "T piece"], ["S", "S piece"], ["Z", "Z piece"], ["J", "J piece"], ["L", "L piece"]],
  reject: ["U", "V", "X", "N", "P", "F", "W", "Y"],
  knowable: 4, topShare: 0.35, ease: 45,
  explanation: "Seven tetrominoes: I, O, T, S, Z, J and L.",
  sources: [W("Tetromino"), "https://tetris.wiki/Tetromino"],
  completeness: "complete: the seven one-sided tetrominoes. The other letters listed are pentomino names, rejected."
});

// ---------- 28. FC position ----------
add({
  prompt: "A position abbreviation in EA Sports FC",
  answers: ["GK", "RB", "LB", "CB", "RWB", "LWB", "CDM", "CM", "CAM", "RM", "LM", "RW", "LW", "CF", "ST"],
  reject: ["SW", "DM", "AM", "FW", "DF", "MF", "FB", "WB", "RF", "LF"],
  knowable: 8, topShare: 0.3, ease: 46,
  explanation: "GK, CB, LB, RB, CDM, CM, CAM, LM, RM, LW, RW, CF and ST.",
  sources: ["https://www.ea.com/games/ea-sports-fc/fc-26", W("Association_football_positions")],
  completeness: "complete: the 15 positions used in EA Sports FC 24–26 (and FIFA before). LF and RF were removed in FC 25; reviewers could accept them since older players will remember them."
});

// ---------- 29. YouTube award ----------
add({
  prompt: "A YouTube Creator Award (play button)",
  answers: [["Silver", "Silver Play Button", "Silver Creator Award"], ["Gold", "Gold Play Button", "Golden Play Button"], ["Diamond", "Diamond Play Button"], ["Custom", "Ruby", "Custom Creator Award", "Ruby Play Button"], ["Red Diamond", "Red Diamond Play Button"],
    ["200M Award", "200 million"], ["300M Award", "300 million"], ["400M Award", "400 million"], ["500M Award", "500 million"]],
  reject: ["Bronze", "Platinum", "Emerald", "Sapphire", "Opal", "Graphite", "Black"],
  knowable: 3, topShare: 0.4, ease: 45,
  explanation: "Silver (100K subscribers), Gold (1M), Diamond (10M), Custom/Ruby (50M) and Red Diamond (100M); MrBeast has one-off awards beyond that.",
  sources: [W("YouTube_Creator_Awards")],
  completeness: "complete: the five standard tiers plus MrBeast's special 200M-500M awards. Graphite, Opal and Bronze were benefit levels with no physical award, so rejected."
});

// ---------- 30. Japanese game company ----------
{
  const t = fs.readFileSync(DL + "/wp/List_of_video_game_developers.txt", "utf8");
  const rows = t.split(/\n\|-/); const devs = [];
  for (const r of rows) { if (!/Japan/.test(r)) continue; const m = r.match(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/); if (m) devs.push((m[2] || m[1]).trim()); }
  const answers = [
    ["Nintendo"], ["Sony", "Sony Interactive Entertainment", "PlayStation", "SIE"], ["Sega"], ["Capcom"], ["Square Enix", "Square", "Enix"], ["Konami"], ["Bandai Namco", "Namco", "Bandai"], ["Koei Tecmo", "Koei", "Tecmo"], ["FromSoftware", "From Software"],
    ["Atlus"], ["Game Freak"], ["The Pokémon Company", "Pokemon Company"], ["HAL Laboratory", "HAL"], ["Level-5", "Level 5"], ["Taito"], ["SNK"], ["Hudson Soft", "Hudson"], ["PlatinumGames", "Platinum Games"], ["Kojima Productions"],
    ["Intelligent Systems"], ["Monolith Soft"], ["Retro Studios"], ["Arc System Works"], ["Spike Chunsoft"], ["Marvelous"], ["Cygames"], ["Nihon Falcom", "Falcom"], ["Team Ninja"], ["Polyphony Digital"], ["Sonic Team"], ["Ryu Ga Gotoku Studio", "RGG Studio"],
    ["Tango Gameworks"], ["Grasshopper Manufacture"], ["Q-Games"], ["Genius Sonority"], ["Camelot"], ["Good-Feel"], ["Next Level Games"], ["Irem"], ["Jaleco"], ["Sunsoft"], ["Toaplan"], ["Technos"], ["Data East"], ["Enix"], ["Treasure"], ["Vanillaware"],
    ["Nippon Ichi", "NIS"], ["Idea Factory"], ["Gust"], ["tri-Ace"], ["Mistwalker"], ["Clover Studio"], ["Team Ico"], ["Japan Studio"], ["Team Asobi"], ["Sega Sammy"], ["Bandai Namco Studios"], ["DeNA"], ["GungHo", "GungHo Online Entertainment"], ["Mixi"], ["Kairosoft"], ["Square Enix Montreal"], ["Inti Creates"],
    ["CyberConnect2"], ["Dimps"], ["Grezzo"], ["Ganbarion"], ["Nex Entertainment"], ["Alfa System"], ["Bandai Namco Entertainment"], ["Imageepoch"], ["Love-de-Lic"], ["Natsume"], ["Success"], ["Sting"], ["Tose"], ["Yuke's"], ["Omega Force"], ["Acquire"], ["Artdink"], ["Arzest"], ["Nexon"], ["Toylogic"], ["Compile"], ["Chunsoft"], ["Cave"], ["Hamster"], ["Pocketpair"], ["NetEase Japan"], ["Nintendo EPD", "EPD"], ["Creatures Inc.", "Creatures"],
    ...devs
  ];
  add({
    prompt: "A Japanese video game company",
    answers: uniqLists(answers),
    reject: ["Samsung", "Ubisoft", "EA", "Electronic Arts", "Activision", "Rockstar", "Epic Games", "Microsoft", "Tencent", "Nexon Korea", "Krafton", "miHoYo", "HoYoverse", "Supercell", "Atari"],
    knowable: 5, topShare: 0.5, ease: 48,
    explanation: "Nintendo, Sony, Sega, Capcom, Square Enix, Konami, Bandai Namco and FromSoftware.",
    sources: [W("List_of_video_game_developers"), W("Video_games_in_Japan")],
    completeness: "near-complete: all 157 Japan-based studios on Wikipedia's developer list plus major publishers; Sony counts (Sony Group is Japanese, though SIE is now run from California). Retro Studios (US, Nintendo-owned) is accepted generously; reviewers may remove it."
  });
}

// ---------- 31. Microsoft-owned series ----------
add({
  prompt: "A video game series owned by Microsoft",
  answers: uniqLists([
    ["Minecraft", "Minecraft Dungeons", "Minecraft Legends"], ["Halo", "Halo Infinite", "Halo Wars"], ["Call of Duty", "COD", "Warzone", "Modern Warfare", "Black Ops"], ["Forza", "Forza Horizon", "Forza Motorsport"], ["Gears of War", "Gears"],
    ["Candy Crush", "Candy Crush Saga", "Candy Crush Soda Saga"], ["Fallout"], ["The Elder Scrolls", "Elder Scrolls", "Skyrim", "Oblivion", "Morrowind", "Elder Scrolls Online"], ["Doom"], ["Quake"], ["Wolfenstein"], ["Starfield"], ["Dishonored"], ["Prey"], ["Deathloop"], ["The Evil Within", "Evil Within"], ["Rage"], ["Ghostwire: Tokyo", "Ghostwire"], ["Redfall"], ["Commander Keen"], ["Heretic"], ["Hexen"],
    ["World of Warcraft", "WoW", "Warcraft"], ["Overwatch"], ["Diablo"], ["StarCraft"], ["Hearthstone"], ["Heroes of the Storm"], ["The Lost Vikings", "Lost Vikings"],
    ["Crash Bandicoot", "Crash"], ["Spyro", "Spyro the Dragon"], ["Tony Hawk's Pro Skater", "Tony Hawk", "Tony Hawk's"], ["Guitar Hero"], ["Skylanders"], ["Pitfall!", "Pitfall"], ["Prototype"], ["True Crime"], ["King's Quest"], ["Space Quest"], ["Zork"], ["DJ Hero"], ["Gabriel Knight"], ["Quest for Glory"], ["Singularity"],
    ["Age of Empires"], ["Age of Mythology"], ["Microsoft Flight Simulator", "Flight Simulator"], ["Sea of Thieves"], ["Banjo-Kazooie", "Banjo"], ["Conker"], ["Perfect Dark"], ["Viva Piñata", "Viva Pinata"], ["Killer Instinct"], ["Battletoads"], ["State of Decay"], ["Ori", "Ori and the Blind Forest"], ["Grounded"],
    ["Psychonauts"], ["Fable"], ["Crackdown"], ["Project Gotham Racing", "PGR"], ["Microsoft Solitaire", "Solitaire"], ["Minesweeper"], ["Zoo Tycoon"], ["Rise of Nations"], ["Kinect Sports"], ["Hellblade", "Senua's Saga"], ["The Outer Worlds", "Outer Worlds"], ["Pillars of Eternity"], ["Avowed"], ["Wasteland"],
    ["South of Midnight"], ["Keeper"], ["Costume Quest"], ["Brütal Legend", "Brutal Legend"], ["Stacking"], ["Crimson Skies"], ["Midtown Madness"], ["Motocross Madness"], ["MechAssault"], ["Lost Odyssey"], ["Fuzion Frenzy"], ["Pinball FX"], ["Farm Heroes Saga"], ["Bubble Witch Saga", "Bubble Witch"], ["Pet Rescue Saga"], ["Pyramid Solitaire Saga"], ["Microsoft Combat Flight Simulator"], ["Clockwork Revolution"], ["Towerborne"], ["Everwild"]
  ]),
  reject: ["Fortnite", "Roblox", "Destiny", "GTA", "Grand Theft Auto", "FIFA", "EA FC", "Assassin's Creed", "Hi-Fi Rush", "Indiana Jones", "Mass Effect", "Battlefield", "Apex Legends", "The Sims", "Uncharted", "Halo Infinite?"],
  knowable: 4, topShare: 0.45, ease: 42,
  explanation: "Minecraft, Halo, Call of Duty, Forza, Candy Crush, Fallout, Skyrim, Doom, World of Warcraft and Crash Bandicoot.",
  sources: [W("Xbox_Game_Studios"), W("Activision_Blizzard"), W("Bethesda_Softworks"), W("King_(company)"), W("List_of_Microsoft_video_games")],
  completeness: "near-complete: franchises of Xbox Game Studios (incl. Mojang, Rare, Double Fine, inXile, Obsidian, Ninja Theory), Bethesda/ZeniMax, Activision, Blizzard and King. Hi-Fi Rush was sold to Krafton in 2025 and Indiana Jones is licensed from Lucasfilm, so both are rejected."
});

// ---------- 32. Angry Birds ----------
add({
  prompt: "An Angry Birds character",
  answers: uniqLists([
    ["Red"], ["Chuck"], ["Bomb"], ["Matilda"], ["The Blues", "Blues", "Jay", "Jake", "Jim", "Blue birds", "Blue bird"], ["Terence"], ["Hal"], ["Bubbles"], ["Stella"], ["Silver"], ["Mighty Eagle", "Eagle"],
    ["King Pig", "Leonard", "King Leonard"], ["Corporal Pig"], ["Foreman Pig"], ["Chef Pig"], ["Professor Pig"], ["Minion Pig", "Minion Pigs", "Pig", "Pigs"], ["Ross"], ["Zeta"], ["Gale"], ["Poppy"], ["Willow"], ["Dahlia"], ["Luca"], ["Judge Peckinpah", "Peckinpah"],
    ["Courtney"], ["Garry"], ["Debbie"], ["Zoe"], ["Hatchlings", "Hatchling", "Eggs"], ["Ice Bird"], ["Lazer Bird"], ["Firebomb"], ["Space Eagle"], ["Super Red"], ["Hambo"], ["Bad Piggies"], ["Bomb Chicken"], ["Mighty Dragon"], ["Pirate Pig", "Captain Pig"], ["Ross the Pig"], ["Big Brother Pig"], ["Mustache Pig", "Moustache Pig"]
  ]),
  reject: ["Flappy Bird", "Tweety", "Woody Woodpecker", "Kevin", "Yellow Bird", "Black Bird", "White Bird"],
  knowable: 4, topShare: 0.45, ease: 38,
  explanation: "Red, Chuck, Bomb, Matilda, the Blues, Terence, Silver, Stella and the Mighty Eagle, against King Pig (Leonard).",
  sources: [W("Angry_Birds"), "https://angrybirds.fandom.com/wiki/Flock"],
  completeness: "near-complete: the main flock, Stella's gang, Angry Birds Space birds, the major pigs and film characters (Zeta, Courtney, Peckinpah). Players who type colours ('yellow bird') are rejected; reviewers could accept 'Yellow bird'=Chuck, 'Black bird'=Bomb, 'White bird'=Matilda if that feels fairer."
});

// ---------- 33. PvZ plants ----------
add({
  prompt: "A plant in the original Plants vs. Zombies",
  answers: [
    "Peashooter", "Sunflower", ["Cherry Bomb"], ["Wall-nut", "Wallnut", "Walnut"], ["Potato Mine"], ["Snow Pea"], "Chomper", "Repeater", ["Puff-shroom", "Puffshroom"], ["Sun-shroom", "Sunshroom"], ["Fume-shroom", "Fumeshroom"],
    ["Grave Buster"], ["Hypno-shroom", "Hypnoshroom"], ["Scaredy-shroom", "Scaredyshroom"], ["Ice-shroom", "Iceshroom"], ["Doom-shroom", "Doomshroom"], ["Lily Pad", "Lilypad"], "Squash", "Threepeater", ["Tangle Kelp"],
    ["Jalapeño", "Jalapeno"], "Spikeweed", "Torchwood", ["Tall-nut", "Tallnut"], ["Sea-shroom", "Seashroom"], "Plantern", "Cactus", "Blover", ["Split Pea"], "Starfruit", ["Pumpkin"], ["Magnet-shroom", "Magnetshroom"],
    ["Cabbage-pult", "Cabbage pult", "Cabbage"], ["Flower Pot"], ["Kernel-pult", "Kernel pult", "Corn"], ["Coffee Bean"], "Garlic", ["Umbrella Leaf"], "Marigold", ["Melon-pult", "Melon pult", "Melon"], ["Gatling Pea"], ["Twin Sunflower"],
    ["Gloom-shroom", "Gloomshroom"], "Cattail", ["Winter Melon"], ["Gold Magnet"], "Spikerock", ["Cob Cannon"], ["Imitater", "Imitator"], ["Explode-o-nut", "Explodonut"], ["Giant Wall-nut", "Giant Wallnut"], ["Sprout"]
  ],
  reject: ["Bonk Choy", "Snapdragon", "Coconut Cannon", "Lightning Reed", "Kernel Corn", "Iceberg Lettuce", "Pea Pod", "Citron", "Rose", "Cactus Jack", "Crazy Dave", "Zombie"],
  knowable: 6, topShare: 0.45, ease: 34,
  explanation: "49 plants, from Peashooter, Sunflower, Wall-nut and Cherry Bomb to Chomper, Snow Pea and the Cob Cannon.",
  sources: [W("Plants_vs._Zombies_(video_game)"), "https://plantsvszombies.fandom.com/wiki/Plants_(PvZ)"],
  completeness: "complete: the 49 Almanac plants plus the Explode-o-nut and Giant Wall-nut from mini-games and the Zen Garden sprout. Plants first seen in PvZ 2 (Bonk Choy, Snapdragon, Iceberg Lettuce...) are rejected. The 2025 remaster, PvZ: Replanted, keeps the same roster (verify no new plants)."
});

// ---------- 34. Malware ----------
add({
  prompt: "A type of malware, other than a virus",
  answers: uniqLists([
    ["Worm"], ["Trojan", "Trojan horse"], ["Ransomware"], ["Spyware"], ["Adware"], ["Keylogger", "Key logger"], ["Rootkit"], ["Botnet", "Bot", "Zombie"], ["Scareware", "Rogue security software", "Fake antivirus"], ["Backdoor", "Back door"],
    ["Logic bomb", "Time bomb"], ["RAT", "Remote access trojan"], ["Cryptojacker", "Cryptominer", "Cryptojacking"], ["Wiper"], ["Dropper"], ["Fileless malware"], ["Bootkit"], ["Grayware", "Greyware", "PUP", "Potentially unwanted program"], ["Infostealer", "Stealer", "Password stealer"],
    ["Banking trojan"], ["Stalkerware"], ["Polymorphic malware"], ["Malvertising"], ["Browser hijacker", "Hijacker"], ["Dialer"], ["Rabbit", "Fork bomb"], ["Exploit kit"], ["Loader"], ["Keystroke logger"]
  ]),
  reject: ["Virus", "Phishing", "Firewall", "Antivirus", "Hacking", "Spam", "DDoS", "Brute force", "Pharming", "Bloatware", "Cookie"],
  knowable: 4, topShare: 0.4, ease: 36,
  explanation: "Worms, trojans, ransomware, spyware, adware, keyloggers and rootkits.",
  sources: [W("Malware"), "https://www.bbc.co.uk/bitesize/guides/zd92fg8/revision/2"],
  completeness: "complete for named malware types on Wikipedia's Malware article and GCSE specs. Attack methods that aren't malware (phishing, DDoS, brute force) are rejected."
});

// ---------- 35. FNAF ----------
add({
  prompt: "An animatronic in FNAF 1, besides Freddy",
  answers: [["Bonnie"], ["Chica"], ["Foxy"], ["Golden Freddy", "Gold Freddy", "Yellow Freddy"], ["Mr. Cupcake", "Cupcake", "Carl the Cupcake", "Carl"], ["Endoskeleton", "Endo"]],
  reject: ["Freddy", "Freddy Fazbear", "Springtrap", "Mangle", "Balloon Boy", "Puppet", "Marionette", "Toy Freddy", "Toy Bonnie", "Toy Chica", "Circus Baby", "Ballora", "Vanny", "Glamrock Freddy", "Roxy", "Monty", "Purple Guy", "Withered Bonnie"],
  knowable: 3, topShare: 0.35, ease: 30,
  explanation: "Bonnie, Chica, Foxy and the secret Golden Freddy.",
  sources: [W("Five_Nights_at_Freddy's"), W("Five_Nights_at_Freddy's_(film)"), "https://freddy-fazbears-pizza.fandom.com/wiki/Five_Nights_at_Freddy%27s"],
  completeness: "complete: the four animatronics of the 2014 game plus the bare endoskeleton; the cupcake is accepted because it is an animatronic in the 2023 film. Later-game characters are rejected."
});

// ---------- 36. Zelda game ----------
add({
  prompt: "A Legend of Zelda game",
  answers: uniqLists([
    ["Breath of the Wild", "BOTW"], ["Tears of the Kingdom", "TOTK"], ["Ocarina of Time", "OOT", "Ocarina of Time 3D"], ["Majora's Mask", "Majoras Mask", "Majora's Mask 3D"], ["The Wind Waker", "Wind Waker", "Wind Waker HD"],
    ["Twilight Princess", "Twilight Princess HD"], ["Skyward Sword", "Skyward Sword HD"], ["A Link to the Past", "Link to the Past", "ALTTP"], ["Link's Awakening", "Links Awakening", "Link's Awakening DX"], ["The Minish Cap", "Minish Cap"],
    ["Four Swords", "Four Swords Adventures"], ["Phantom Hourglass"], ["Spirit Tracks"], ["A Link Between Worlds", "Link Between Worlds"], ["Tri Force Heroes", "Triforce Heroes"], ["Echoes of Wisdom"],
    ["The Legend of Zelda", "Legend of Zelda", "Zelda", "Zelda 1"], ["The Adventure of Link", "Zelda II", "Zelda 2", "Adventure of Link"], ["Oracle of Seasons"], ["Oracle of Ages"], ["Hyrule Warriors"], ["Age of Calamity", "Hyrule Warriors: Age of Calamity"],
    ["Age of Imprisonment", "Hyrule Warriors: Age of Imprisonment"], ["Cadence of Hyrule"], ["Link: The Faces of Evil", "Faces of Evil"], ["Zelda: The Wand of Gamelon", "Wand of Gamelon"], ["Zelda's Adventure"], ["BS The Legend of Zelda", "BS Zelda"],
    ["Ancient Stone Tablets"], ["Link's Crossbow Training", "Crossbow Training"], ["Freshly-Picked Tingle's Rosy Rupeeland", "Tingle's Rosy Rupeeland"], ["Ripened Tingle's Balloon Trip of Love"], ["Tingle's Balloon Fight"], ["Ocarina of Time Master Quest", "Master Quest"], ["Zelda Game & Watch"]
  ]),
  reject: ["Zelda film", "Skyrim", "Elden Ring", "Genshin Impact", "Kingdom Hearts", "Link's Adventure", "Hyrule"],
  knowable: 3, topShare: 0.4, ease: 32,
  explanation: "Breath of the Wild, Tears of the Kingdom, Ocarina of Time, Majora's Mask, Wind Waker and Twilight Princess, among 20-plus.",
  sources: [W("The_Legend_of_Zelda"), "https://zelda.fandom.com/wiki/The_Legend_of_Zelda_(Series)"],
  completeness: "complete: every main-series game, the spin-offs (Hyrule Warriors, Cadence of Hyrule, Tingle games), the CD-i games and remakes. Wikipedia mentions an 'Ocarina of Time' 2026 release; it's covered by the existing answer. Typing just 'Zelda' counts (the 1986 original)."
});

// ---------- 37. Logic gate ----------
add({
  prompt: "A logic gate",
  answers: [["AND"], ["OR"], ["NOT", "Inverter"], ["NAND"], ["NOR"], ["XOR", "Exclusive OR", "EOR"], ["XNOR", "Exclusive NOR", "ENOR"], ["Buffer"], ["IMPLY"], ["NIMPLY"]],
  reject: ["IF", "BUT", "YES", "NO", "NOR gate?"],
  knowable: 3, topShare: 0.45, ease: 30,
  explanation: "AND, OR and NOT, plus NAND, NOR, XOR and XNOR.",
  sources: [W("Logic_gate")],
  completeness: "complete: the seven standard gates plus buffer and the IMPLY/NIMPLY gates."
});

// ---------- 38. Minecraft enchantment ----------
add({
  prompt: "A Minecraft enchantment",
  answers: [
    "Sharpness", "Smite", ["Bane of Arthropods"], "Knockback", ["Fire Aspect"], "Looting", ["Sweeping Edge", "Sweeping"], "Efficiency", ["Silk Touch"], "Fortune", "Unbreaking", "Mending", "Protection", ["Fire Protection"],
    ["Blast Protection"], ["Projectile Protection"], ["Feather Falling"], "Respiration", ["Aqua Affinity"], "Thorns", ["Depth Strider"], ["Frost Walker"], ["Soul Speed"], ["Swift Sneak"], "Power", "Punch", "Flame", "Infinity",
    ["Luck of the Sea"], "Lure", "Loyalty", "Riptide", "Channeling", "Impaling", "Multishot", "Piercing", ["Quick Charge"], ["Curse of Binding", "Binding"], ["Curse of Vanishing", "Vanishing"], "Density", "Breach", ["Wind Burst"], "Lunge", "Cleaving"
  ],
  reject: ["Strength", "Speed", "Regeneration", "Night Vision", "Invisibility", "Haste", "Fire Resistance", "Sharpening", "Lifesteal", "Durability"],
  knowable: 6, topShare: 0.3, ease: 30,
  explanation: "Sharpness, Efficiency, Unbreaking, Mending, Fortune, Silk Touch and Protection.",
  sources: ["https://minecraft.wiki/w/Enchantment"],
  completeness: "complete: all enchantments in Java and Bedrock including the mace's Density, Breach and Wind Burst (2024) and the spear's Lunge (2025); experimental Cleaving accepted. Potion effects (Strength, Speed) are rejected."
});

// ---------- 39. Pokémon region ----------
add({
  prompt: "A region in the Pokémon games",
  answers: [["Kanto"], ["Johto"], ["Hoenn"], ["Sinnoh"], ["Unova"], ["Kalos"], ["Alola"], ["Galar"], ["Paldea"], ["Hisui"], ["Kitakami"], ["Blueberry Academy", "Unova Blueberry"], ["Orre"], ["Fiore"], ["Almia"], ["Oblivia"], ["Ransei"], ["Pasio"], ["Lental"], ["Aeos"], ["Ferrum"], ["Sevii Islands", "Sevii"], ["Lumiose", "Lumiose City"], ["Isle of Armor"], ["Crown Tundra"], ["Orange Islands"]],
  reject: ["Pallet Town", "Viridian", "Hyrule", "Mushroom Kingdom", "Kalimdor", "Tokyo"],
  knowable: 4, topShare: 0.45, ease: 26,
  explanation: "Kanto, Johto, Hoenn, Sinnoh, Unova, Kalos, Alola, Galar and Paldea, plus Hisui in Legends: Arceus.",
  sources: ["https://github.com/PokeAPI/pokeapi/blob/master/data/v2/csv/region_names.csv", "https://bulbapedia.bulbagarden.net/wiki/Region", "https://kotaku.com/pokemon-winds-waves-pokedex-region-starters-leaks-rumors-2000719174"],
  completeness: "near-complete: all main-series and spin-off regions; Legends Z-A (2025) is set in Lumiose City, Kalos, so 'Lumiose' is accepted. The Gen 10 region of Winds and Waves (2027) had no official name as of December 2026: add it when announced."
});

// ---------- 40. GPU maker ----------
add({
  prompt: "A company that makes PC graphics cards",
  answers: uniqLists([
    ["Nvidia", "GeForce", "RTX"], ["AMD", "Radeon", "ATI"], ["Intel", "Arc", "Intel Arc"], ["Asus", "ROG"], ["MSI"], ["Gigabyte", "Aorus"], ["Zotac"], ["EVGA"], ["Sapphire"], ["PNY"], ["Palit"], ["Gainward"], ["XFX"], ["PowerColor"], ["ASRock"],
    ["Inno3D"], ["Galax", "KFA2"], ["Colorful"], ["Matrox"], ["3dfx", "Voodoo"], ["S3"], ["Diamond Multimedia", "Diamond"], ["Club 3D"], ["HIS"], ["VisionTek"], ["Manli"], ["Biostar"], ["Elsa"], ["Leadtek"], ["Sparkle"], ["Acer", "Predator"], ["Yeston"], ["Maxsun"], ["Moore Threads"], ["Gunnir"], ["Point of View"], ["Gainward"], ["Apple"], ["Qualcomm", "Adreno"], ["Arm", "Mali"], ["Imagination", "PowerVR"]
  ]),
  reject: ["Corsair", "Razer", "Logitech", "Dell", "HP", "Lenovo", "Samsung", "Seagate", "Western Digital", "Kingston", "Crucial", "RGB"],
  knowable: 3, topShare: 0.55, ease: 28,
  explanation: "Nvidia, AMD and Intel design the chips; Asus, MSI, Gigabyte, Zotac, Sapphire, PNY and XFX build cards.",
  sources: [W("Graphics_card"), W("List_of_graphics_card_manufacturers"), W("Graphics_processing_unit")],
  completeness: "near-complete: GPU designers past and present plus major board partners. Apple, Qualcomm, Arm and Imagination design GPUs but not add-in cards; accepted generously since players typing them are reasoning correctly about graphics chips."
});

// ---------- 41. GamePigeon ----------
add({
  prompt: "A game on GamePigeon",
  answers: [["8-Ball", "8 Ball", "Eight Ball", "Pool"], ["9-Ball", "9 Ball", "Nine Ball"], ["Mini Golf", "Golf", "Minigolf"], ["Basketball"], ["Cup Pong", "Beer Pong"], ["Archery"], ["Darts"], ["Tanks"], ["Sea Battle", "Battleship", "Battleships"], ["Anagrams"],
    ["Mancala"], ["Knockout"], ["Shuffleboard"], ["Chess"], ["Checkers", "Draughts"], ["Four in a Row", "Connect Four", "Connect 4"], ["Gomoku"], ["Reversi", "Othello"], ["20 Questions", "Twenty Questions"], ["Dots and Boxes", "Dots & Boxes"],
    ["Word Hunt"], ["Word Bites"], ["Filler"], ["Crazy 8", "Crazy Eights"], ["Paintball"], ["Poker"]],
  reject: ["Wordle", "Uno", "Snake", "Tic-tac-toe", "Bowling", "Scrabble", "Monopoly", "Words with Friends"],
  knowable: 5, topShare: 0.3, ease: 32,
  explanation: "8-Ball, Cup Pong, Word Hunt, Mini Golf, Sea Battle, Anagrams, Darts, Archery and more in iMessage.",
  sources: ["https://apps.apple.com/gb/app/gamepigeon/id1124197642", W("GamePigeon")],
  completeness: "complete: the 24 games in the current App Store description plus Paintball (in Wikipedia's list) and Poker (removed after launch)."
});

// ---------- 42. Kong ----------
add({
  prompt: "A Kong in Donkey Kong games, besides Donkey Kong",
  answers: [["Diddy Kong", "Diddy"], ["Dixie Kong", "Dixie"], ["Cranky Kong", "Cranky"], ["Funky Kong", "Funky"], ["Candy Kong", "Candy"], ["Wrinkly Kong", "Wrinkly"], ["Kiddy Kong", "Kiddy"], ["Lanky Kong", "Lanky"], ["Tiny Kong", "Tiny"],
    ["Chunky Kong", "Chunky"], ["Swanky Kong", "Swanky"], ["Donkey Kong Jr.", "DK Jr", "Donkey Kong Junior", "Junior"], ["Baby Donkey Kong", "Baby DK"], ["Void Kong"], ["Bluster Kong"]],
  reject: ["Donkey Kong", "DK", "King K. Rool", "King Kong", "Pauline", "Squawks", "Rambi", "Enguarde", "Kremling"],
  knowable: 3, topShare: 0.55, ease: 24,
  explanation: "Diddy, Dixie, Cranky, Funky, Candy, Lanky, Tiny, Chunky and Kiddy Kong.",
  sources: [W("Donkey_Kong_(character)"), "https://www.mariowiki.com/Kong", "https://www.mariowiki.com/Donkey_Kong_Bananza"],
  completeness: "near-complete: every Kong-named ally from the Country, 64 and Bananza (2025) games, plus Donkey Kong Jr. and Baby DK. Void Kong (Bananza's villain) and Bluster Kong (Country Returns) are Kongs, so accepted."
});

// ---------- 43. Valve ----------
add({
  prompt: "A game series made by Valve",
  answers: [["Half-Life", "Half Life", "Half-Life 2", "Half-Life: Alyx", "Alyx"], ["Portal", "Portal 2"], ["Counter-Strike", "CS", "CS:GO", "CS2", "Counter Strike", "CSGO"], ["Team Fortress", "Team Fortress 2", "TF2"], ["Left 4 Dead", "L4D", "Left for Dead"],
    ["Dota", "Dota 2", "Dota Underlords", "Underlords"], ["Artifact"], ["Day of Defeat"], ["Ricochet"], ["Deathmatch Classic"], ["Alien Swarm"], ["The Lab"], ["Aperture Desk Job"], ["Deadlock"]],
  reject: ["Steam", "Steam Deck", "Fortnite", "Call of Duty", "Overwatch", "Apex Legends", "Valorant", "Garry's Mod", "Black Mesa", "Rust", "League of Legends"],
  knowable: 3, topShare: 0.4, ease: 20,
  explanation: "Half-Life, Portal, Counter-Strike, Team Fortress, Left 4 Dead and Dota 2.",
  sources: [W("Valve_Corporation"), W("List_of_Valve_games")],
  completeness: "complete: every game Valve developed, including Deadlock (early access 2024) and Aperture Desk Job (2022). Fan/third-party games on Valve's engine (Garry's Mod, Black Mesa) are rejected."
});

// ---------- 44. macOS ----------
add({
  prompt: "A version name of macOS",
  answers: [["Cheetah"], ["Puma"], ["Jaguar"], ["Panther"], ["Tiger"], ["Leopard"], ["Snow Leopard"], ["Lion"], ["Mountain Lion"], ["Mavericks"], ["Yosemite"], ["El Capitan"], ["Sierra"], ["High Sierra"], ["Mojave"], ["Catalina"], ["Big Sur"], ["Monterey"], ["Ventura"], ["Sonoma"], ["Sequoia"], ["Tahoe"], ["Golden Gate"]],
  reject: ["Cougar", "Lynx", "Cheeta", "Yellowstone", "Malibu", "Napa", "Rainier", "Mammoth", "Redwood", "Kodiak"],
  knowable: 3, topShare: 0.3, ease: 15,
  explanation: "Big cats from Cheetah to Mountain Lion, then California places from Mavericks and Yosemite to Sonoma, Sequoia, Tahoe and Golden Gate.",
  sources: [W("MacOS_version_history")],
  completeness: "complete: Mac OS X 10.0 Cheetah to macOS 27 Golden Gate (released 14 September 2026, per Wikipedia). Recent: confirm 'Golden Gate' is correct before scheduling."
});

// ---------- 45. Android desserts ----------
add({
  prompt: "An Android version named after a sweet treat",
  answers: [["Cupcake"], ["Donut", "Doughnut"], ["Eclair", "Éclair"], ["Froyo", "Frozen yoghurt", "Frozen yogurt"], ["Gingerbread"], ["Honeycomb"], ["Ice Cream Sandwich"], ["Jelly Bean"], ["KitKat", "Kit Kat"], ["Lollipop"], ["Marshmallow"], ["Nougat"], ["Oreo"], ["Pie"],
    ["Quince Tart"], ["Red Velvet Cake", "Red Velvet"], ["Snow Cone"], ["Tiramisu"], ["Upside Down Cake"], ["Vanilla Ice Cream"], ["Baklava"], ["Cinnamon Bun"], ["Key Lime Pie"]],
  reject: ["Brownie", "Cookie", "Muffin", "Cheesecake", "Pudding", "Toffee", "Fudge", "Macaron", "Waffle", "Pancake", "Apple Pie"],
  knowable: 3, topShare: 0.3, ease: 14,
  explanation: "Cupcake, Donut, Eclair, Froyo and Gingerbread through KitKat, Lollipop, Marshmallow, Nougat, Oreo and Pie, with internal names like Tiramisu and Baklava since.",
  sources: [W("Android_version_history")],
  completeness: "complete: public names 1.5 Cupcake to 9 Pie, internal codenames 10 Quince Tart to 17 Cinnamon Bun (released June 2026), plus Key Lime Pie (the working name of 4.4 KitKat). Android 18 is in beta (Dec 2026) and its codename should be added when confirmed."
});

// ---------- validate & write ----------
const prompts = new Set();
for (const q of Q) {
  if (prompts.has(q.prompt)) throw new Error("dup " + q.prompt); prompts.add(q.prompt);
  if (q.prompt.length >= 60) throw new Error("long prompt " + q.prompt);
  if (q.knowable < 3 || (q.ease >= 70 && q.knowable < 6)) throw new Error("knowable rule " + q.prompt);
  // drop reject entries that are also answers
  const ans = new Set(q.answers.flat().map(s => s.toLowerCase()));
  q.reject = [...new Set(q.reject.filter(r => !ans.has(r.toLowerCase()) && !/\?$/.test(r)))];
}
const ordered = Q.map(q => ({ prompt: q.prompt, category: q.category, answers: q.answers, reject: q.reject, knowable: q.knowable, topShare: q.topShare, ease: q.ease, explanation: q.explanation, sources: q.sources, completeness: q.completeness }));
fs.writeFileSync(out, JSON.stringify(ordered, null, 1));
console.log(Q.length, "questions;", "easy", Q.filter(q => q.ease >= 75).length, "medium", Q.filter(q => q.ease >= 45 && q.ease < 75).length, "hard", Q.filter(q => q.ease < 45).length);
for (const q of Q) console.log(q.ease, q.knowable, q.topShare, q.answers.length, q.prompt);
