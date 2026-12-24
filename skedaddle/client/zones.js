// The route: eight galleries, two or three questions each, with the head behind him the whole way.
/** mode: how he moves. foot | swim | seat. */
export const ZONES = [
  { id: "dino", name: "Dinosaur Hall", from: 1, to: 3 },
  { id: "egypt", name: "Egyptian Gallery", from: 4, to: 5 },
  { id: "statues", name: "Sculpture Court", from: 6, to: 7 },
  { id: "aquarium", name: "Aquarium", from: 8, to: 9, mode: "swim" },
  { id: "space", name: "Space Hall", from: 10, to: 12, mode: "seat" },
  { id: "armoury", name: "Armoury", from: 13, to: 14 },
  { id: "stores", name: "Museum Stores", from: 15, to: 17, mode: "seat" },
  { id: "roof", name: "Rooftop", from: 18, to: 20, mode: "seat" }
];
export const zoneIndex = round => { const i = ZONES.findIndex(z => round >= z.from && round <= z.to); return i < 0 ? (round > 20 ? ZONES.length - 1 : 0) : i; };
export const zoneFor = round => ZONES[zoneIndex(round)];
/** How the screen wipes from one zone into the next. */
export const WIPES = { statues: { color: [190, 205, 220] }, aquarium: { color: [120, 205, 212] }, armoury: { color: [22, 12, 8] }, roof: { color: [255, 214, 160] } };
