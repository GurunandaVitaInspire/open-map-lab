/**
 * Writes the Tinglish voice script (about 70% Telugu, 30% English) for the games:
 *   telugu-audio/script.txt  only the spoken words, to paste into the voice generator
 *   telugu-audio/lines.txt   number | key | English on screen | Tinglish, to match the recording back to the app
 *   src/data/voiceClips.ts   the recorded clip of every line (assets/voice/te/<key>.mp3), for say() in src/lib/sound.ts
 * Run: node scripts/build-telugu-script.mjs
 */
import assert from 'node:assert';
import fs from 'node:fs';

const read = (name) => JSON.parse(fs.readFileSync(new URL(`../src/data/generated/${name}.json`, import.meta.url), 'utf8'));
const india = read('india');
const world = read('world').regions.filter((r) => r.playable);
const rivers = read('india-rivers');

const STATES = {
  'Andaman and Nicobar Islands': 'అండమాన్ నికోబార్ దీవులు', 'Andhra Pradesh': 'ఆంధ్రప్రదేశ్', 'Arunachal Pradesh': 'అరుణాచల్ ప్రదేశ్',
  Assam: 'అస్సాం', Bihar: 'బీహార్', Chandigarh: 'చండీగఢ్', Chhattisgarh: 'ఛత్తీస్ గఢ్',
  'Dadra and Nagar Haveli and Daman and Diu': 'దాద్రా నగర్ హవేలీ మరియు డామన్ డయ్యూ', Delhi: 'ఢిల్లీ', Goa: 'గోవా', Gujarat: 'గుజరాత్',
  Haryana: 'హర్యానా', 'Himachal Pradesh': 'హిమాచల్ ప్రదేశ్', 'Jammu and Kashmir': 'జమ్మూ కాశ్మీర్', Jharkhand: 'జార్ఖండ్',
  Karnataka: 'కర్ణాటక', Kerala: 'కేరళ', Ladakh: 'లడఖ్', 'Madhya Pradesh': 'మధ్యప్రదేశ్', Maharashtra: 'మహారాష్ట్ర', Manipur: 'మణిపూర్',
  Meghalaya: 'మేఘాలయ', Mizoram: 'మిజోరం', Nagaland: 'నాగాలాండ్', Odisha: 'ఒడిశా', Puducherry: 'పుదుచ్చేరి', Punjab: 'పంజాబ్',
  Rajasthan: 'రాజస్థాన్', Sikkim: 'సిక్కిం', 'Tamil Nadu': 'తమిళనాడు', Telangana: 'తెలంగాణ', Tripura: 'త్రిపుర',
  'Uttar Pradesh': 'ఉత్తరప్రదేశ్', Uttarakhand: 'ఉత్తరాఖండ్', 'West Bengal': 'పశ్చిమ బెంగాల్',
};

const RIVERS = {
  Ganga: 'గంగా', Yamuna: 'యమునా', Brahmaputra: 'బ్రహ్మపుత్ర', 'Indus (Sindhu)': 'సింధు', Godavari: 'గోదావరి', Krishna: 'కృష్ణా',
  Kaveri: 'కావేరి', Narmada: 'నర్మదా', Tapi: 'తపతి', Mahanadi: 'మహానది', Sutlej: 'సట్లెజ్', Beas: 'బియాస్', Chenab: 'చీనాబ్', Jhelum: 'జీలం',
  Chambal: 'చంబల్', Son: 'సోన్', Gandak: 'గండక్', Ghaghara: 'ఘాఘరా', Tungabhadra: 'తుంగభద్ర', Teesta: 'తీస్తా',
};

const COUNTRIES = {
  Afghanistan: 'అఫ్ఘానిస్తాన్', Armenia: 'ఆర్మేనియా', Azerbaijan: 'అజర్ బైజాన్', Bangladesh: 'బంగ్లాదేశ్', Bhutan: 'భూటాన్', Cambodia: 'కంబోడియా',
  Georgia: 'జార్జియా', India: 'ఇండియా', Indonesia: 'ఇండోనేషియా', Iran: 'ఇరాన్', Iraq: 'ఇరాక్', Japan: 'జపాన్', Jordan: 'జోర్డాన్',
  Kazakhstan: 'కజకిస్తాన్', Kyrgyzstan: 'కిర్గిజిస్తాన్', Laos: 'లావోస్', Malaysia: 'మలేషియా', Mongolia: 'మంగోలియా', Myanmar: 'మయన్మార్',
  Nepal: 'నేపాల్', 'North Korea': 'ఉత్తర కొరియా', Oman: 'ఒమన్', Pakistan: 'పాకిస్తాన్', "People's Republic of China": 'చైనా',
  Philippines: 'ఫిలిప్పీన్స్', 'Saudi Arabia': 'సౌదీ అరేబియా', 'South Korea': 'దక్షిణ కొరియా', 'Sri Lanka': 'శ్రీలంక', Syria: 'సిరియా',
  Taiwan: 'తైవాన్', Tajikistan: 'తజికిస్తాన్', Thailand: 'థాయిలాండ్', Turkey: 'టర్కీ', Turkmenistan: 'తుర్క్మెనిస్తాన్',
  'United Arab Emirates': 'యునైటెడ్ అరబ్ ఎమిరేట్స్', Uzbekistan: 'ఉజ్బెకిస్తాన్', Vietnam: 'వియత్నాం', Yemen: 'యెమెన్',
  Albania: 'అల్బేనియా', Austria: 'ఆస్ట్రియా', Belarus: 'బెలారస్', Belgium: 'బెల్జియం', 'Bosnia and Herzegovina': 'బోస్నియా అండ్ హెర్జెగోవినా',
  Bulgaria: 'బల్గేరియా', Croatia: 'క్రొయేషియా', 'Czech Republic': 'చెక్ రిపబ్లిక్', Denmark: 'డెన్మార్క్', Estonia: 'ఎస్టోనియా', Finland: 'ఫిన్లాండ్',
  France: 'ఫ్రాన్స్', Germany: 'జర్మనీ', Greece: 'గ్రీస్', Hungary: 'హంగేరీ', Iceland: 'ఐస్ లాండ్', Ireland: 'ఐర్లాండ్', Italy: 'ఇటలీ',
  Latvia: 'లాట్వియా', Lithuania: 'లిథువేనియా', Moldova: 'మోల్డోవా', Netherlands: 'నెదర్లాండ్స్', Norway: 'నార్వే', Poland: 'పోలాండ్',
  Portugal: 'పోర్చుగల్', Romania: 'రొమేనియా', Russia: 'రష్యా', Serbia: 'సెర్బియా', Slovakia: 'స్లోవేకియా', Spain: 'స్పెయిన్', Sweden: 'స్వీడన్',
  Switzerland: 'స్విట్జర్లాండ్', Ukraine: 'ఉక్రెయిన్', 'United Kingdom': 'యునైటెడ్ కింగ్ డమ్',
  Algeria: 'అల్జీరియా', Angola: 'అంగోలా', Benin: 'బెనిన్', Botswana: 'బోట్స్వానా', 'Burkina Faso': 'బుర్కినా ఫాసో', Cameroon: 'కామెరూన్',
  'Central African Republic': 'సెంట్రల్ ఆఫ్రికన్ రిపబ్లిక్', Chad: 'చాద్', 'Democratic Republic of the Congo': 'డెమోక్రటిక్ రిపబ్లిక్ ఆఫ్ కాంగో',
  Egypt: 'ఈజిప్ట్', Eritrea: 'ఎరిట్రియా', Ethiopia: 'ఇథియోపియా', Gabon: 'గాబోన్', Ghana: 'ఘానా', Guinea: 'గినియా', 'Ivory Coast': 'ఐవరీ కోస్ట్',
  Kenya: 'కెన్యా', Liberia: 'లైబీరియా', Libya: 'లిబియా', Madagascar: 'మడగాస్కర్', Malawi: 'మలావి', Mali: 'మాలి', Mauritania: 'మౌరిటానియా',
  Morocco: 'మొరాకో', Mozambique: 'మొజాంబిక్', Namibia: 'నమీబియా', Niger: 'నైజర్', Nigeria: 'నైజీరియా', 'Republic of the Congo': 'రిపబ్లిక్ ఆఫ్ కాంగో',
  Senegal: 'సెనెగల్', 'Sierra Leone': 'సియెర్రా లియోన్', Somalia: 'సోమాలియా', 'South Africa': 'దక్షిణ ఆఫ్రికా', 'South Sudan': 'దక్షిణ సూడాన్',
  Sudan: 'సూడాన్', Tanzania: 'టాంజానియా', Togo: 'టోగో', Tunisia: 'ట్యునీషియా', Uganda: 'ఉగాండా', Zambia: 'జాంబియా', Zimbabwe: 'జింబాబ్వే',
  Argentina: 'అర్జెంటీనా', Bolivia: 'బొలీవియా', Brazil: 'బ్రెజిల్', Chile: 'చిలీ', Colombia: 'కొలంబియా', Ecuador: 'ఈక్వెడార్', Guyana: 'గయానా',
  Paraguay: 'పరాగ్వే', Peru: 'పెరూ', Suriname: 'సురినామ్', Uruguay: 'ఉరుగ్వే', Venezuela: 'వెనిజులా',
  Australia: 'ఆస్ట్రేలియా', 'New Zealand': 'న్యూజిలాండ్', 'Papua New Guinea': 'పాపువా న్యూ గినియా',
  Canada: 'కెనడా', 'Costa Rica': 'కోస్టా రికా', Cuba: 'క్యూబా', 'Dominican Republic': 'డొమినికన్ రిపబ్లిక్', Greenland: 'గ్రీన్ లాండ్',
  Guatemala: 'గ్వాటెమాలా', Honduras: 'హోండురాస్', Mexico: 'మెక్సికో', Nicaragua: 'నికరాగువా', Panama: 'పనామా',
  'United States of America': 'యునైటెడ్ స్టేట్స్ ఆఫ్ అమెరికా',
};

const te = (table, name) => {
  assert(table[name], `no Telugu name for ${name}`);
  return table[name];
};
const stateName = (id) => india.regions.find((r) => r.id === id).name;
const spoken = (direction) => direction.replace('-', ' ');

/** The same table the app's tips and hints use, so the voice matches the screen. */
const DIRECTIONS = JSON.parse(fs.readFileSync(new URL('../src/data/state-directions.json', import.meta.url), 'utf8'));
for (const r of india.regions) assert(DIRECTIONS[r.id], `no direction for ${r.name}`);

const rows = [];
const add = (key, english, tinglish) => rows.push({ key, english, tinglish });

// ---- landing page and game setup -----------------------------------------------
add('home', 'Your map adventure starts now! 6 free games: drag, spot, build and draw your way across India and the world.', 'స్వాగతం! మీ map adventure ఇప్పుడే మొదలవుతుంది. ఇక్కడ ఆరు free games ఉన్నాయి. Drag చేస్తూ, గుర్తుపడుతూ, draw చేస్తూ India నీ, world నీ చుట్టేయండి.');
add('game.jigsaw', 'India Jigsaw. Build the labelled map piece by piece', 'India Jigsaw! పేర్లు రాసి ఉన్న India map ని ఒక్కో piece పెడుతూ పూర్తి చేయండి.');
add('game.quiz', 'Name the State. Spot the blinking state, pick its name', 'Name the State! Blink అవుతున్న state ని గుర్తుపట్టి, దాని సరైన పేరు ఎంచుకోండి.');
add('game.drag', 'Drag the State. Drag every state to its home', 'Drag the State! ప్రతి state నీ పట్టుకుని, map మీద దాని సొంత చోటికి చేర్చండి.');
add('game.rivers', 'India Rivers. Draw where each river flows', 'India Rivers! ప్రతి river ఎక్కడ ప్రవహిస్తుందో map మీద మీరే draw చేయండి.');
add('game.quizWorld', 'Name the Country. Spot the blinking country, pick its name', 'Name the Country! Blink అవుతున్న country ని గుర్తుపట్టి, దాని సరైన పేరు ఎంచుకోండి.');
add('game.world', 'World Explorer. Drag countries onto the world map', 'World Explorer! Countries ని ఒక్కొక్కటిగా drag చేసి, world map మీద సరైన చోట పెట్టండి.');
add('setup.drag.outline', "The map shows only India's outer border — you work out where each state sits.", 'ఈ map లో India బయటి border మాత్రమే కనిపిస్తుంది. ఏ state ఎక్కడ ఉంటుందో మీరే ఆలోచించి కనిపెట్టాలి.');
add('setup.drag.inline', 'The map shows state borders, and each shape includes its district boundaries.', 'ఈ map లో అన్ని state borders కనిపిస్తాయి. ప్రతి shape లోపల దాని district borders కూడా ఉంటాయి.');
add('setup.quiz.outline', 'Only India’s border and the blinking state are shown.', 'ఇక్కడ India border, blink అయ్యే ఒక్క state మాత్రమే కనిపిస్తాయి.');
add('setup.quiz.inline', 'All state borders are shown — easier for beginners.', 'ఇక్కడ state borders అన్నీ కనిపిస్తాయి. కొత్తగా నేర్చుకునే వాళ్ళకి ఇది చాలా easy గా ఉంటుంది.');
add('setup.jigsaw.guideOn', 'A faint copy of the map on the board shows where pieces go.', 'Board మీద map లేతగా కనిపిస్తుంది. ఏ piece ఎక్కడ పెట్టాలో అది మీకు చూపిస్తుంది.');
add('setup.jigsaw.guideOff', 'An empty board — use the state names on each piece.', 'Board మొత్తం ఖాళీగా ఉంటుంది. ప్రతి piece మీద ఉన్న state పేర్లు చదివి, దాని చోటు కనిపెట్టండి.');
add('setup.jigsaw.note', 'Pieces come out of the box a few at a time. Drag them onto the board, or tap a piece and then tap its spot.', 'Box లోంచి కొన్ని కొన్ని pieces బయటికి వస్తాయి. వాటిని board మీదకి drag చేయండి. లేదా ముందు piece ని tap చేసి, తర్వాత అది ఉండాల్సిన చోటుని tap చేయండి.');
add('setup.rivers.note', 'Start at the green dot and draw the river with your finger or mouse. Faint state borders help you find your way.', 'Green dot దగ్గర మొదలుపెట్టి, మీ వేలితో గానీ mouse తో గానీ river ని draw చేయండి. లేతగా కనిపించే state borders మీకు దారి చూపిస్తాయి.');

// ---- drag games: instructions and feedback ---------------------------------------
add('drag.country', 'Find & place this country. Drag the shape onto the map', 'Screen మీద కనిపిస్తున్న ఈ country ని పట్టుకుని, world map మీద సరైన చోటికి drag చేయండి.');
add('drag.drop', 'Drop it where you think it is!', 'ఇది ఎక్కడ ఉంటుందని మీకు అనిపిస్తుందో, సరిగ్గా అక్కడే drop చేయండి!');
add('drag.skipped', 'Skipped — study the green outline and remember it!', 'దీన్ని skip చేశారు. Green outline ని బాగా గమనించి, ఆ చోటు గుర్తుపెట్టుకోండి!');
add('drag.fix', 'Now drag it into the glowing spot. Placing it yourself helps you remember it. No points, just practice!', 'ఇప్పుడు ఈ shape ని మెరుస్తున్న చోటికి drag చేయండి. మీరే స్వయంగా పెడితే బాగా గుర్తుంటుంది. దీనికి points ఉండవు, ఇది కేవలం practice మాత్రమే!');
add('drag.fixed', 'Great, now you know where it is!', 'చాలా బాగుంది! ఇది map లో ఎక్కడ ఉందో ఇప్పుడు మీకు బాగా తెలుసు.');
for (const d of ['north', 'south', 'east', 'west', 'north-east', 'north-west', 'south-east', 'south-west'])
  add(`tooFar.${d}`, `You were too far ${d}.`, `మీరు దీన్ని కొంచెం ఎక్కువగా ${spoken(d)} వైపు పెట్టారు.`);

add('cheer.perfect.1', 'Bullseye!', 'Bullseye! సరిగ్గా గురి చూసి కొట్టారు!');
add('cheer.perfect.2', 'Geo genius!', 'మీరు నిజంగా ఒక geography genius!');
add('cheer.perfect.3', 'Pinpoint perfect!', 'ఒక్క చుక్క కూడా తేడా లేదు, perfect!');
add('cheer.perfect.4', 'Map master!', 'శభాష్! మీరు map master అయిపోయారు!');
add('cheer.perfect.5', 'Nailed it!', 'అదరగొట్టేశారు! మీ ఆట super!');
add('cheer.great.1', 'Awesome!', 'అద్భుతం! చాలా awesome గా చేశారు!');
add('cheer.great.2', 'So close to perfect!', 'Perfect కి చాలా దగ్గరగా వచ్చేశారు!');
add('cheer.great.3', 'Sharp eyes!', 'మీ కళ్ళు చాలా sharp గా ఉన్నాయి!');
add('cheer.great.4', 'Brilliant!', 'భలే చేశారు! ఇది చాలా brilliant!');
add('cheer.good.1', 'Nice!', 'బాగుంది! చాలా nice గా చేశారు!');
add('cheer.good.2', 'Getting there!', 'దగ్గరికి వస్తున్నారు! ఇలాగే try చేస్తూ ఉండండి!');
add('cheer.good.3', 'Good placement!', 'Good! మంచి చోటే ఎంచుకున్నారు!');
add('cheer.close.1', "Almost! Focus on its neighbours and you'll get the next one.", 'కొంచెంలో miss అయ్యింది! చుట్టుపక్కల ఏమున్నాయో గమనించండి. తర్వాతది మీకు తప్పకుండా వస్తుంది.');
add('cheer.close.2', 'Every explorer misses sometimes. Deep breath, you can do this!', 'గొప్ప explorers కూడా అప్పుడప్పుడు miss అవుతారు. ఒక్కసారి గట్టిగా ఊపిరి తీసుకోండి, మీరు చేయగలరు!');
add('cheer.close.3', "You're learning — that's how great map-makers start.", 'మీరు నేర్చుకుంటున్నారు. గొప్ప గొప్ప map makers అందరూ ఇలాగే start చేశారు.');
add('cheer.missed.1', "Don't worry! Look at the green outline and remember it.", 'పర్వాలేదు, కంగారు పడకండి! ఆ green outline వైపు చూసి గుర్తుపెట్టుకోండి.');
add('cheer.missed.2', 'Mistakes draw the map in your memory. Keep going!', 'మనం చేసే mistakes వల్లే map మన మనసులో నిలిచిపోతుంది. ఆగకుండా ముందుకు వెళ్ళండి!');
add('cheer.missed.3', 'Focus mode on — you can totally get the next one!', 'ఇప్పుడు పూర్తి focus పెట్టండి. తర్వాతి question మీరు తప్పకుండా చేయగలరు!');

// ---- quiz games --------------------------------------------------------------------
add('quiz.state', 'Name the blinking state. Which state is this?', 'Map మీద blink అవుతున్న ఈ state పేరు ఏమిటి?');
add('quiz.country', 'Name the blinking country. Which country is this?', 'World map మీద blink అవుతున్న ఈ country పేరు ఏమిటి?');
add('quiz.wrong', 'Not that one — you can do it!', 'అది కాదు, కానీ మీరు చేయగలరు! ఈ hint వినండి.');
add('quiz.right.1', 'Eureka!', 'Eureka! మీరు కనిపెట్టేశారు!');
add('quiz.right.2', 'Spot on!', 'సరిగ్గా చెప్పారు, spot on!');
add('quiz.right.3', 'You got it!', 'అవును, అదే సరైన answer!');
add('quiz.try.1', 'First try — perfect!', 'మొదటి try లోనే సరిగ్గా చెప్పేశారు, perfect!');
add('quiz.try.2', 'Second try — well done!', 'రెండో try లో సాధించారు, చాలా బాగుంది!');
add('quiz.try.3', 'You found it — keep practising!', 'మొత్తానికి కనిపెట్టారు! ఇంకా practice చేస్తూ ఉండండి.');

const playable = india.regions.filter((r) => r.playable);
for (const d of new Set(Object.values(DIRECTIONS)))
  add(`hint.${d}`, d === 'central' ? 'Hint: it is in central India.' : `Hint: it is in the ${d} of India.`, d === 'central' ? 'Hint: ఇది దేశం మధ్యలో, central India లో ఉంది.' : `Hint: ఇది India లో ${spoken(d)} వైపున ఉంది.`);
for (const g of [...new Set(world.map((r) => r.group))].sort()) add(`hint.${g.replace(' ', '-')}`, `Hint: it is in ${g}.`, `Hint: ఈ country ${g} లో ఉంది.`);
for (const id of [...new Set(playable.flatMap((r) => r.neighbors ?? []))].sort())
  add(`hint.border.${id}`, `Hint: it shares a border with ${stateName(id)}.`, `Hint: దీని border పక్కనే ${te(STATES, stateName(id))} ఉంది.`);

// ---- every state: question, where it is, neighbours ----------------------------------
for (const r of playable) {
  const name = te(STATES, r.name);
  const plural = name.endsWith('దీవులు');
  const d = DIRECTIONS[r.id];
  add(`state.ask.${r.id}`, `Find & place this state: ${r.name}`, `${name} ఎక్కడ ${plural ? 'ఉన్నాయో' : 'ఉందో'} map మీద drag చేసి చూపించండి.`);
  add(`state.where.${r.id}`, d === 'central' ? `${r.name} is in central India.` : `${r.name} is in the ${d} of India.`, d === 'central' ? `${name} దేశం మధ్యలో, central India లో ఉంది.` : `${name} India కి ${spoken(d)} వైపున ${plural ? 'ఉన్నాయి' : 'ఉంది'}.`);
  const near = (r.neighbors ?? []).map(stateName);
  if (near.length) add(`state.near.${r.id}`, `Neighbours: ${near.join(', ')}`, `${name} చుట్టూ ఉన్న neighbours: ${near.map((n) => te(STATES, n)).join(', ')}.`);
}

// ---- rivers ------------------------------------------------------------------------
add('river.how', 'Start at the green dot and draw the river’s path with your finger or mouse.', 'Green dot నుంచి మొదలుపెట్టి, river వెళ్ళే దారిని మీ వేలితో లేదా mouse తో draw చేయండి.');
for (const r of rivers) {
  const name = te(RIVERS, r.name);
  add(`river.ask.${r.id}`, `Draw this river: ${r.name}`, `${name} river ఏ దారిలో ప్రవహిస్తుందో map మీద draw చేయండి.`);
  add(`river.flows.${r.id}`, `The ${r.name} flows through ${r.states.join(', ')}.`, `${name} river ${r.states.map((n) => te(STATES, n)).join(', ')} గుండా ప్రవహిస్తుంది.`);
}
add('river.expert', 'River expert!', 'మీరు ఇప్పుడు నిజమైన river expert అయిపోయారు!');

// ---- jigsaw --------------------------------------------------------------------------
add('jigsaw.start', 'Drag a piece onto the board — or tap it, then tap its spot.', 'ఒక piece ని board మీదకి drag చేయండి. లేదా దాన్ని tap చేసి, తర్వాత దాని చోటు చూపించండి.');
add('jigsaw.selected', 'Now tap where that piece goes on the board.', 'ఇప్పుడు board మీద ఆ piece ఎక్కడ ఉండాలో, అక్కడ tap చేయండి.');
add('jigsaw.fit', 'Perfect fit!', 'సరిగ్గా సరిపోయింది, perfect fit!');
add('jigsaw.miss', "That piece doesn't fit there — look at the names and shapes!", 'ఆ piece అక్కడ సరిపోదు. పేర్లు, shapes ఇంకోసారి బాగా చూడండి!');
add('jigsaw.hint', 'The glowing spot is where the wiggling piece goes.', 'అటూ ఇటూ ఊగుతున్న piece ని, మెరుస్తున్న ఆ spot లో పెట్టండి.');
add('jigsaw.done', 'You built India!', 'అద్భుతం! మీరు మొత్తం India map ని build చేసేశారు!');

// ---- end of a round -------------------------------------------------------------------
add('round.complete', 'Round complete!', 'ఈ round పూర్తయింది! మీ score చూద్దాం.');
add('round.3stars', 'Legendary explorer!', 'మీరు ఒక legendary explorer! మీ ఆట అద్భుతంగా ఉంది!');
add('round.2stars', 'Great expedition!', 'ఇది చాలా గొప్ప expedition! మీరు బాగా ఆడారు!');
add('round.1star', 'Good effort!', 'మంచి effort పెట్టారు! ఇంకొంచెం ప్రయత్నిస్తే ఇంకా బాగా వస్తుంది.');
add('round.0stars', "Practice makes perfect — let's go again!", 'Practice చేస్తే ఎవరైనా perfect అవుతారు. పదండి, మళ్ళీ ఆడదాం!');
add('round.newBest', 'NEW BEST!', 'ఇది మీ కొత్త best score! అభినందనలు!');
add('round.practise', 'Practise next: …', 'Screen మీద కనిపిస్తున్న ఈ పేర్లను తర్వాత మళ్ళీ practice చేయండి.');

// ---- every country (last, so the recording can stop before it) ---------------------------
for (const r of world) add(`country.${r.id}`, `${r.name} is in ${r.group}.`, `${te(COUNTRIES, r.name)} ${r.group} లో ఉంది.`);

// ---- checks and output ---------------------------------------------------------------------
const keys = new Set();
const texts = new Set();
for (const { key, tinglish } of rows) {
  assert(!keys.has(key) && !texts.has(tinglish), `duplicate: ${key}`); // two equal lines could not be told apart in the recording
  // digits, dashes and symbols get misread or skipped by the voice
  assert(/^[ఀ-౿A-Za-z ,.!?:]+$/.test(tinglish), `symbol or digit in ${key}: ${tinglish}`);
  keys.add(key);
  texts.add(tinglish);
}
const script = [...texts].join('\n\n') + '\n';
const telugu = script.match(/[ఀ-౿]+/g).length;
const english = script.match(/[A-Za-z]+/g).length;
fs.mkdirSync(new URL('../telugu-audio/', import.meta.url), { recursive: true });
fs.writeFileSync(new URL('../telugu-audio/script.txt', import.meta.url), script);
fs.writeFileSync(
  new URL('../telugu-audio/lines.txt', import.meta.url),
  rows.map((r, i) => [String(i + 1).padStart(3, '0'), r.key, r.english, r.tinglish].join(' | ')).join('\n') + '\n',
);
fs.writeFileSync(
  new URL('../src/data/voiceClips.ts', import.meta.url),
  `// Generated by scripts/build-telugu-script.mjs\nexport const VOICE_CLIPS: Record<string, number> = {\n${rows.map((r) => `  '${r.key}': require('../../assets/voice/te/${r.key}.mp3'),\n`).join('')}};\n`,
);
const share = (n) => Math.round((n / (telugu + english)) * 100);
console.log(`${rows.length} lines, ${script.length} characters, Telugu ${share(telugu)}% / English ${share(english)}% of words`);
console.log(`countries start at line ${rows.findIndex((r) => r.key.startsWith('country.')) + 1}`);
