/**
 * Writes the English voice script for the games, from the same map data and keys as the Telugu one:
 *   english-audio/script.md   numbered sections, each a block of spoken lines to paste into the voice generator
 *   english-audio/script.txt  every spoken line in one file, for a single recording
 *   english-audio/lines.txt   number | key | spoken line | "new" when Telugu has no line with that key
 *   src/data/voiceClipsEn.ts  the recorded clip of every line (assets/voice/en/<key>.mp3), for say() in src/lib/sound.ts
 * Lines the app says again and again (right, wrong, fit, skip) have two to five wordings, keyed .1 .2 .3,
 * and say() picks one, so the voice does not repeat itself.
 * Run: node scripts/build-english-script.mjs
 */
import assert from 'node:assert';
import fs from 'node:fs';

const read = (path) => fs.readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const json = (name) => JSON.parse(read(`src/data/generated/${name}.json`));
const india = json('india');
const world = json('world').regions.filter((r) => r.playable);
const rivers = json('india-rivers');
const DIRECTIONS = JSON.parse(read('src/data/state-directions.json'));
const teluguKeys = new Set(read('telugu-audio/lines.txt').trim().split('\n').map((l) => l.split(' | ')[1]));

const cap = (s) => s[0].toUpperCase() + s.slice(1);
const list = (xs) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`);
const spoken = (direction) => direction.replace('-', ' ');
const OPPOSITE = { north: 'south', south: 'north', east: 'west', west: 'east', 'north-east': 'south-west', 'north-west': 'south-east', 'south-east': 'north-west', 'south-west': 'north-east' };

const stateById = new Map(india.regions.map((r) => [r.id, r]));
const isPlural = (r) => r.name.endsWith('Islands');
const stateSaid = (r) => (isPlural(r) ? `the ${r.name}` : r.name);
const THE = new Set(['Central African Republic', 'Czech Republic', 'Democratic Republic of the Congo', 'Dominican Republic', 'Netherlands', 'Philippines', 'Republic of the Congo', 'United Arab Emirates', 'United Kingdom', 'United States of America']);
const countrySaid = (name) => (name === "People's Republic of China" ? 'China' : THE.has(name) ? `the ${name}` : name);
const riverSaid = (name) => name.replace(/ \(.*\)$/, ''); // "Indus (Sindhu)" is read as "Indus"

const sections = [];
const section = (title) => sections.push({ title, rows: [] });
const add = (key, text) => sections.at(-1).rows.push({ key, text });
const variants = (key, texts) => texts.forEach((t, i) => add(`${key}.${i + 1}`, t));

// ---- 1-2: landing page and game setup -------------------------------------------------
section('Welcome and the six games');
add('home', 'Welcome to Open Map Lab! Your map adventure starts now. There are six free games here. Drag, spot, build and draw your way across India and the world.');
add('game.jigsaw', 'India Jigsaw. Build the map of India, one labelled piece at a time.');
add('game.quiz', 'Name the State. Watch for the blinking state, then pick its correct name.');
add('game.drag', 'Drag the State. Pick up each state and drop it in its home on the map.');
add('game.rivers', 'India Rivers. Draw the path of each river on the map, all by yourself.');
add('game.quizWorld', 'Name the Country. Watch for the blinking country, then pick its correct name.');
add('game.world', 'World Explorer. Drag each country to its right place on the world map.');

section('Game setup choices');
add('setup.drag.outline', 'This map shows only the outer border of India. You work out where each state sits.');
add('setup.drag.inline', 'This map shows every state border, and each shape shows its district borders too.');
add('setup.quiz.outline', "Only India's border and the blinking state are shown. A real challenge!");
add('setup.quiz.inline', 'All the state borders are shown. This is easier, and great for beginners.');
add('setup.world.outline', 'This map shows only the coastlines, with no country borders. You work out where each country sits.');
add('setup.world.inline', 'This map shows every country border, so you can see where each one fits.');
add('setup.quizWorld.outline', 'Only the coastlines and the blinking country are shown. A real challenge!');
add('setup.quizWorld.inline', 'All the country borders are shown. This is easier, and great for beginners.');
add('setup.jigsaw.guideOn', 'With the picture guide on, a faint copy of the map on the board shows where each piece goes.');
add('setup.jigsaw.guideOff', 'With the picture guide off, the board is empty. Read the state name on each piece to find its spot.');
add('setup.jigsaw.note', 'Pieces come out of the box a few at a time. Drag them onto the board, or tap a piece and then tap its spot.');
add('setup.rivers.note', 'Start at the green dot and draw the river with your finger or mouse. The faint state borders help you find your way.');

// ---- 3-5: drag games ------------------------------------------------------------------
section('Drag the State and World Explorer: instructions');
add('drag.drop', 'Pick up the shape, move it over the map, and drop it where you think it belongs.');
variants('drag.country', [
  'Here is a new country. Drag it to its place on the world map.',
  'Where does this country belong? Drag it onto the map.',
  "Let's find this country's home. Drop it where you think it is.",
]);
variants('drag.skipped', [
  'Skipped. Look at the green outline and remember where it is.',
  'No problem, we skipped this one. The green outline shows its real place.',
  "Let's skip this one. Study the green outline, so you know it next time.",
]);
add('drag.fix', "Now drag it into the glowing spot. Placing it yourself helps you remember. There are no points here, it's just practice!");
variants('drag.fixed', [
  'Great, now you know where it is!',
  "That's the spot. You'll remember it next time.",
  "Well done! Now it's in the right place.",
]);
variants('streak', [
  "That's a streak! You earned bonus points.",
  'Another great one in a row. Bonus points for you!',
  'Your streak is on fire! Keep it going.',
]);

section('Placement tips: too far in one direction');
for (const d of Object.keys(OPPOSITE))
  variants(`tooFar.${d}`, [`You placed it a little too far ${spoken(d)}.`, `That was a bit too far ${spoken(d)}. Next time, move it a little ${spoken(OPPOSITE[d])}.`]);

// Same count and order as CHEERS in src/lib/game.ts: the voice says the line shown on screen, then a little more.
section('Cheers after a drop or a drawn river');
variants('cheer.perfect', [
  'Bullseye! Right on target!',
  "Geo genius! That's exactly right.",
  'Pinpoint perfect! Not even a tiny bit off.',
  'Map master! You really know this map.',
  'Nailed it! What a great answer.',
]);
variants('cheer.great', ['Awesome! That was really good.', 'So close to perfect! Just a tiny bit off.', 'Sharp eyes! You found the right area.', 'Brilliant! Well done.']);
variants('cheer.good', ["Nice! That's a good try.", "Getting there! You're close.", "Good placement! You're in the right region."]);
variants('cheer.close', [
  "Almost! Look at its neighbours, and you'll get the next one.",
  'Every explorer misses sometimes. Take a deep breath, you can do this!',
  "You're learning, and that's how great map makers start.",
]);
variants('cheer.missed', [
  "Don't worry! Look at the green outline and remember it.",
  'Mistakes help draw the map in your memory. Keep going!',
  'Focus mode on! You can totally get the next one.',
]);

// ---- 6-7: quiz games ------------------------------------------------------------------
section('Name the State and Name the Country: questions and answers');
add('quiz.how', "One place on the map is blinking. Tap its correct name from the four choices. If you miss, you'll hear a clue.");
variants('quiz.state', ['Which state is blinking on the map?', 'Look at the blinking state. What is its name?', 'Here is the next one. Can you name this state?']);
variants('quiz.country', ['Which country is blinking on the map?', 'Look at the blinking country. What is its name?', 'Here is the next one. Can you name this country?']);
variants('quiz.wrong', ["Not that one, but you can do it! Here's a clue.", 'Hmm, not quite. Listen to this hint.', "That's a different place. Let this clue guide you."]);
// same order as EUREKA in src/app/quiz/[map].tsx
add('quiz.right.1', 'Eureka! You found it!');
add('quiz.right.2', "Spot on! That's the right answer.");
add('quiz.right.3', 'You got it! Well done.');
variants('quiz.try.1', ['Right on the first try. Perfect!', 'First try, full points. Excellent!', 'You knew it straight away. Perfect score!']);
variants('quiz.try.2', ['You got it on the second try. Well done!', 'Second try, and you found it. Nice work!', "That's right! The clue helped you get there."]);
variants('quiz.try.3', [
  'You found it! Keep practising this one.',
  "There it is! A little more practice and you'll know it by heart.",
  'Got it in the end. Remember this one for next time.',
]);

section('Quiz clues: where it is and who it borders');
for (const d of new Set(Object.values(DIRECTIONS)))
  add(`hint.${d}`, d === 'central' ? 'This state is in central India.' : `This state is in the ${spoken(d)} of India.`);
for (const g of [...new Set(world.map((r) => r.group))].sort()) add(`hint.${g.replace(' ', '-')}`, `This country is in ${g}.`);
const playable = india.regions.filter((r) => r.playable);
for (const id of [...new Set(playable.flatMap((r) => r.neighbors ?? []))].sort())
  add(`hint.border.${id}`, `It shares a border with ${stateSaid(stateById.get(id))}.`);

// ---- 8-10: every state ----------------------------------------------------------------
const ASK = [
  (n, it, is) => `Where ${is} ${n}? Drag ${it} to ${it === 'it' ? 'its' : 'their'} place on the map.`,
  (n, it) => `Find the home of ${n} and drop ${it} there.`,
  (n) => `Now place ${n} on the map.`,
];
section('India states: the question for each state');
playable.forEach((r, i) => add(`state.ask.${r.id}`, cap(ASK[i % ASK.length](stateSaid(r), isPlural(r) ? 'them' : 'it', isPlural(r) ? 'are' : 'is'))));
section('India states: where each state is');
for (const r of playable) {
  const d = DIRECTIONS[r.id];
  add(`state.where.${r.id}`, `${cap(stateSaid(r))} ${isPlural(r) ? 'are' : 'is'} in ${d === 'central' ? 'central India' : `the ${spoken(d)} of India`}.`);
}
section('India states: neighbours of each state');
for (const r of playable) {
  const near = (r.neighbors ?? []).map((id) => stateSaid(stateById.get(id)));
  if (near.length) add(`state.near.${r.id}`, near.length === 1 ? `Its neighbour is ${near[0]}.` : `Its neighbours are ${list(near)}.`);
}

// ---- 11: rivers -----------------------------------------------------------------------
const DRAW = [(n) => `Draw the ${n} river. Start at the green dot.`, (n) => `Now trace the path of the ${n}.`, (n) => `Show where the ${n} flows on the map.`];
section('India Rivers');
add('river.how', "Start at the green dot and trace the river's path with your finger or mouse. When you finish, tap Check my river. To start over, tap Clear.");
add('river.compare', 'The dashed line is your drawing, and the blue line is the real river. See how close you came!');
rivers.forEach((r, i) => add(`river.ask.${r.id}`, DRAW[i % DRAW.length](riverSaid(r.name))));
for (const r of rivers) add(`river.flows.${r.id}`, `The ${riverSaid(r.name)} flows through ${list(r.states)}.`);
add('river.expert', "You're a real river expert now!");

// ---- 12: jigsaw -----------------------------------------------------------------------
section('India Jigsaw');
add('jigsaw.start', 'Drag a piece onto the board, or tap it and then tap its spot.');
variants('jigsaw.selected', ['Now tap where that piece goes on the board.', 'Good pick. Now tap its spot on the board.', 'Where does it fit? Tap the right spot on the board.']);
variants('jigsaw.fit', ['Perfect fit!', 'Click! That one fits perfectly.', "Yes, that's exactly where it goes.", 'Great match! The map is growing.', 'Snapped right into place!']);
variants('jigsaw.miss', [
  "That piece doesn't fit there. Look at the names and shapes again!",
  'Not there. Read the state name on the piece and try another spot.',
  'Hmm, wrong spot. Check the shape and its neighbours, then try again.',
]);
add('jigsaw.stuck', 'Stuck? Tap Peek to see the finished map for a moment, or tap Hint to see where a piece goes.');
variants('jigsaw.hint', ['The glowing spot is where the wiggling piece goes.', 'See the piece wiggling? Put it in the glowing spot.']);
add('jigsaw.done', 'Amazing! You built the whole map of India!');

// ---- 13: end of a round ---------------------------------------------------------------
section('End of a round');
variants('round.complete', ["Round complete! Let's see your score.", "That's the end of the round. Here's how you did.", "All done! Let's look at your results."]);
variants('round.3stars', ['Legendary explorer! That was an amazing round.', "Three stars! You're a true map legend."]);
variants('round.2stars', ['Great expedition! You played really well.', 'Two stars! A strong round, well done.']);
variants('round.1star', ["Good effort! A little more practice and you'll do even better.", "One star! You're on your way. Keep practising."]);
variants('round.0stars', ["Practice makes perfect. Let's go again!", "Every expert started here. Let's try one more round!"]);
variants('round.newBest', ['New best score! Congratulations!', 'You beat your best score! Fantastic!']);
variants('round.practise', ['Practise the names on the screen next time.', 'The names on the screen need a little more practice. Try them again soon.']);

// ---- 14 on: every country, one section per continent ------------------------------------
for (const g of [...new Set(world.map((r) => r.group))]) {
  section(`Countries in ${g}`);
  for (const r of world.filter((x) => x.group === g)) add(`country.${r.id}`, `${cap(countrySaid(r.name))} is in ${g}.`);
}

// ---- checks and output --------------------------------------------------------------------
const rows = sections.flatMap((s) => s.rows);
const keys = new Set();
const texts = new Set();
for (const { key, text } of rows) {
  assert(!keys.has(key) && !texts.has(text), `duplicate: ${key}`); // two equal lines could not be told apart in the recording
  assert(/^[A-Za-z ,.!?']+$/.test(text), `digit or symbol in ${key}: ${text}`); // the voice misreads or skips them
  keys.add(key);
  texts.add(text);
}
// the app's own keys must keep working: every Telugu key, or numbered wordings of it that say() picks from
const split = (k) => [...keys].some((x) => x.startsWith(`${k}.`));
for (const k of teluguKeys) assert(keys.has(k) || split(k), `missing key ${k}`);

const pad = (n) => String(n).padStart(3, '0');
let n = 0;
const md = [
  '# Open Map Lab: English voice script',
  '',
  `${rows.length} lines in ${sections.length} sections. Copy the lines of each section into the voice generator, keep the order, and leave the blank line between lines (it is the pause that splits the recording). Line numbers and keys are in lines.txt. Generated by scripts/build-english-script.mjs.`,
];
sections.forEach((s, i) => {
  const chars = s.rows.reduce((a, r) => a + r.text.length + 2, 0);
  assert(chars < 3000, `section ${s.title} is too long for one generation: ${chars}`);
  md.push('', `## ${i + 1}. ${s.title}`, '', `Lines ${pad(n + 1)} to ${pad(n + s.rows.length)}, ${chars} characters`, '', '```text', s.rows.map((r) => r.text).join('\n\n'), '```');
  n += s.rows.length;
});
fs.mkdirSync(new URL('../english-audio/', import.meta.url), { recursive: true });
const out = (name, text) => fs.writeFileSync(new URL(`../english-audio/${name}`, import.meta.url), text);
out('script.md', md.join('\n') + '\n');
out('script.txt', rows.map((r) => r.text).join('\n\n') + '\n');
fs.writeFileSync(
  new URL('../src/data/voiceClipsEn.ts', import.meta.url),
  `// Generated by scripts/build-english-script.mjs\nexport const VOICE_CLIPS: Record<string, number> = {\n${rows.map((r) => `  '${r.key}': require('../../assets/voice/en/${r.key}.mp3'),\n`).join('')}};\n`,
);
out('lines.txt', rows.map((r, i) => [pad(i + 1), r.key, r.text, ...(teluguKeys.has(r.key) ? [] : ['new'])].join(' | ')).join('\n') + '\n');
console.log(`${rows.length} lines, ${sections.length} sections, ${rows.reduce((a, r) => a + r.text.length, 0)} characters, ${rows.filter((r) => !teluguKeys.has(r.key)).length} keys new to the app`);
