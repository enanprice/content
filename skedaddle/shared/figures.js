// Whose statue loses its head today. Same accident every day, new historical figure.
// Each has assets3d/heads/<id>.glb and <id>_arm.webp (how they're made: assets3d/CREDITS.md), and every
// scheduled day has one question about its figure, marked `figure: "<id>"` in data/questions (tested).
export const FIGURES = {
  lincoln: "Abraham Lincoln", darwin: "Charles Darwin", victoria: "Queen Victoria", shakespeare: "William Shakespeare",
  caesar: "Julius Caesar", homer: "Homer", franklin: "Benjamin Franklin", davinci: "Leonardo da Vinci",
  napoleon: "Napoleon Bonaparte", socrates: "Socrates", alexander: "Alexander the Great", hadrian: "Emperor Hadrian",
  freud: "Sigmund Freud", washington: "George Washington", mozart: "Wolfgang Amadeus Mozart", ramesses: "Ramesses the Great",
  beethoven: "Ludwig van Beethoven", haydn: "Joseph Haydn", caligula: "Emperor Caligula", constantine: "Constantine the Great",
  plato: "Plato", nefertiti: "Queen Nefertiti", aurelius: "Marcus Aurelius",
  // No question written for these yet: they fill in once the days above are used up.
  trajan: "Emperor Trajan",
  vespasian: "Emperor Vespasian", tiberius: "Emperor Tiberius", euripides: "Euripides", amenhotep: "Amenhotep III"
};
export const FIRST_DAY = "2026-12-25";
const IDS = Object.keys(FIGURES), DAY = 86400000;

/** The figure for a "YYYY-MM-DD" day: one a day in the order above, then round again. */
export function figureFor(date) {
  const n = Math.max(0, Math.round((Date.parse(date) - Date.parse(FIRST_DAY)) / DAY) || 0), id = IDS[n % IDS.length];
  return { id, name: FIGURES[id], possessive: FIGURES[id] + (/s$/.test(FIGURES[id]) ? "'" : "'s") };
}
