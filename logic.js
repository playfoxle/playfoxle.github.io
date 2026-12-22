// Foxle: the puzzle logic, with no page code in it.
const MAX_WORDS = 10;   // words you may spend in a puzzle
const LIE_WINDOW = 6;   // the one lie is always among the first six answers
const WRONG_COST = 2;   // words lost for a wrong call

const isV = c => 'aeiou'.includes(c);
const vowels = w => [...w].filter(isV).length;
const has = c => w => w.includes(c);

// easy:1 marks the rules used in Easy puzzles.
const RULES = [
  { t: 'Has a double letter, like the T in “butter”', easy: 1, f: w => /(.)\1/.test(w) },
  { t: 'Starts and ends with the same letter', easy: 1, f: w => w[0] === w.at(-1) },
  { t: 'Starts with a vowel', easy: 1, f: w => isV(w[0]) },
  { t: 'Ends with a vowel', easy: 1, f: w => isV(w.at(-1)) },
  { t: 'Ends with S', easy: 1, f: w => w.endsWith('s') },
  { t: 'Contains the letter A', easy: 1, f: has('a') },
  { t: 'Contains the letter E', easy: 1, f: has('e') },
  { t: 'Contains the letter O', easy: 1, f: has('o') },
  { t: 'Contains the letter R', easy: 1, f: has('r') },
  { t: 'Contains the letter T', easy: 1, f: has('t') },
  { t: 'Contains the letter L', easy: 1, f: has('l') },
  { t: 'Has more than 5 letters', easy: 1, f: w => w.length > 5 },
  { t: 'Has exactly 5 letters', easy: 1, f: w => w.length === 5 },
  { t: 'Has an even number of letters', easy: 1, f: w => w.length % 2 === 0 },
  { t: 'Has exactly one vowel', easy: 1, f: w => vowels(w) === 1 },
  { t: 'Has exactly two vowels', easy: 1, f: w => vowels(w) === 2 },
  { t: 'Has three or more vowels', easy: 1, f: w => vowels(w) >= 3 },
  { t: 'Never uses the same letter twice', f: w => new Set(w).size === w.length },
  { t: 'Has two vowels side by side', f: w => /[aeiou]{2}/.test(w) },
  { t: 'Has three consonants in a row', f: w => /[^aeiou]{3}/.test(w) },
  { t: 'Second letter is a vowel', f: w => isV(w[1]) },
  { t: 'Starts with two consonants', f: w => /^[^aeiou]{2}/.test(w) },
  { t: 'Ends with two consonants', f: w => /[^aeiou]{2}$/.test(w) },
  { t: 'Starts with a letter from A to M', f: w => w[0] <= 'm' },
  { t: 'First letter comes before the last letter in the alphabet', f: w => w[0] < w.at(-1) },
  { t: 'Switches between vowels and consonants all the way', f: w => !/[aeiou]{2}|[^aeiou]{2}/.test(w) },
  { t: 'Uses only one kind of vowel', f: w => new Set([...w].filter(isV)).size === 1 },
  { t: 'Has at least as many vowels as consonants', f: w => vowels(w) * 2 >= w.length },
  { t: 'Has side-by-side letters that are next to each other in the alphabet, like ST', f: w => [...w].some((c, i) => i && c.charCodeAt(0) - w.charCodeAt(i - 1) === 1) },
];

// A small seeded random generator, so everyone gets the same daily puzzle.
function rng(seed) {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = (h + 0x6D2B79F5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const shuffle = (a, r) => {
  a = [...a];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};

const SAMPLE = WORDS.filter((w, i) => i % 40 === 0 && w.length < 9);
const lower = s => /^(Has|Uses|Starts|Ends|Contains|Never|Switches)/.test(s) ? s[0].toLowerCase() + s.slice(1) : 'the ' + s[0].toLowerCase() + s.slice(1);
const both = (a, b) => ({ t: a.t + ', and ' + lower(b.t), f: w => a.f(w) && b.f(w) });

// Keep a suspect only if it is neither too rare nor too common, and
// clearly different from every suspect already chosen.
function choose(pool, n) {
  const out = [], marks = [];
  for (const s of pool) {
    const m = SAMPLE.map(s.f), rate = m.filter(Boolean).length / m.length;
    if (rate < .04 || rate > .9) continue;
    if (marks.some(k => k.filter((v, i) => v !== m[i]).length < m.length * .08)) continue;
    out.push(s); marks.push(m);
    if (out.length === n) break;
  }
  return out;
}

// level: 'easy' | 'normal' | 'hard'
function makePuzzle(seed, level) {
  const r = rng(seed + '|' + level);
  let suspects = [];
  while (suspects.length < 8) {
    if (level === 'easy') suspects = choose(shuffle(RULES.filter(x => x.easy), r), 8);
    else if (level === 'normal') suspects = choose(shuffle(RULES, r), 12);
    else {
      const base = shuffle(RULES, r).slice(0, 7), pairs = [];
      base.forEach((a, i) => base.slice(i + 1).forEach(b => pairs.push(both(a, b))));
      suspects = choose([...shuffle(pairs, r).slice(0, 14), ...base], 14);
    }
  }
  suspects = shuffle(suspects, r);
  return { suspects, truth: Math.floor(r() * suspects.length), lieAt: Math.floor(r() * LIE_WINDOW) };
}

// What the fox says about word number i.
const answer = (p, w, i) => p.suspects[p.truth].f(w) !== (i === p.lieAt);

// Which answers a suspect disagrees with. words: [{ w, fits }]
const clashes = (s, words) => words.map((x, i) => s.f(x.w) !== x.fits ? i : -1).filter(i => i >= 0);

// Could this suspect still be the rule?
function possible(s, words) {
  const c = clashes(s, words);
  if (c.length > 1 || c.some(i => i >= LIE_WINDOW)) return false;
  return words.length < LIE_WINDOW || c.length === 1;
}

const flair = w => Math.min(25, [...w].reduce((n, c) => n + ('jqxz'.includes(c) ? 10 : 'kvw'.includes(c) ? 5 : 0), 0));
const left = g => MAX_WORDS - g.words.length - g.wrongs * WRONG_COST - (g.stolen || 0);
const score = g => Math.max(100, 500 + 100 * left(g) + g.words.reduce((n, x) => n + flair(x.w), 0) - 100 * g.hints);
