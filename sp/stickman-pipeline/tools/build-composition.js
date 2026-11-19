const fs = require('fs');
const path = require('path');
const script = JSON.parse(fs.readFileSync(process.env.SCRIPT_FILE || (process.env.PROFILE ? JSON.parse(fs.readFileSync('config/profiles.json','utf8'))[process.env.PROFILE].script : 'scripts/short.json'), 'utf8'));
const WORDS = fs.existsSync('work/word_boundaries.json') ? JSON.parse(fs.readFileSync('work/word_boundaries.json','utf8')) : [];
const VISEMES = fs.existsSync('work/phoneme_visemes.json') ? JSON.parse(fs.readFileSync('work/phoneme_visemes.json','utf8')).words : [];
const AUDIO_DURATIONS = fs.existsSync('work/scene_durations.json') ? JSON.parse(fs.readFileSync('work/scene_durations.json','utf8')) : {};
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const STYLES = {
  'Prehistoric Cave': {bg:'#f4e4c1', ground:'#d4b896', text:'#2a1a0a', accent:'#9b6840'},
  'History Parchment': {bg:'#eee0bd', ground:'#c9ae7d', text:'#302314', accent:'#8e6737'},
  'Ancient Egypt': {bg:'#f3dfaa', ground:'#d9bd78', text:'#352712', accent:'#bd8b2e'},
  'Medieval': {bg:'#d9e0e8', ground:'#9aa7b6', text:'#172433', accent:'#52677e'},
  'Science Lab': {bg:'#e8f4f5', ground:'#b7d5d8', text:'#15363a', accent:'#4b9da5'},
  'Ice Age': {bg:'#dcecf4', ground:'#a9c9d8', text:'#17354a', accent:'#5d91ad'},
  'Ancient Egypt': {bg:'#f3dfaa', ground:'#d9bd78', text:'#352712', accent:'#bd8b2e'},
  'Space': {bg:'#10182f', ground:'#26345b', text:'#ffffff', accent:'#7e8cff'},
  'default': {bg:'#ffffff', ground:'#e8e8e8', text:'#111111', accent:'#777777'}
};
const defaultStyle = STYLES[script.style] || STYLES.default;
let sceneStart = 0, totalDur = 0, sceneMarkup = '', captionMarkup = '', animationMarkup = '';
const actors = Array.isArray(script.actors) && script.actors.length ? script.actors : [{id:'hero', x:960, color:'#222222', scale:1}];
const actorDefs = [];
function inferCharacterType(actor) {
  if (actor.characterType) return String(actor.characterType).toLowerCase();
  const id = String(actor.id || '').toLowerCase();
  if (/animal|tiger|beast|saber/.test(id)) return 'dangerous_animal';
  if (/guide|narrator|host/.test(id)) return 'modern_narrator';
  if (/hunter/.test(id)) return 'hunter';
  if (/cave/.test(id)) return 'cave_man';
  if (/old|elder|grand/.test(id)) return 'old_man';
  if (/girl/.test(id)) return 'girl';
  if (/boy|child/.test(id)) return 'boy';
  return 'ancient_human';
}
function actorTravelMarkup(actorId, beats, start) {
  let t = start, offset = 0, markup = `tl.set(puppets['${actorId}'].travel,{x:0,y:0},${start});`;
  (beats || []).forEach(beat => {
    const action = String(beat.action === 'mocap' ? (beat.clip || '') : (beat.action || '')).toLowerCase();
    const defaultDur = action === 'wave' ? 1.022 : action === 'jump' || action === 'leap' ? 0.9 : action === 'hold' || action === 'pose' ? (beat.doubleTake ? 0.65 : 0.5) : action === 'morph' ? 0.3 : action === 'anticipate' ? 0.4 : ['walk','run','sprint','flee','march','sneak','injured_walk','crawl','backward_walk','shuffle','climb','swim','carry','haul','sail','rowing'].includes(action) || beat.action === 'mocap' ? 2 : 0.8;
    const dur = Math.max(0.12, action === 'wave' || action === 'jump' || action === 'leap' ? defaultDur : Number(beat.dur) || defaultDur);
    const walking = ['walk','march','sneak','injured_walk','crawl','backward_walk','shuffle','carry','haul'].includes(action);
    const running = ['run','sprint','flee'].includes(action);
    if (walking || running) {
      const defaultDistance = (running ? 150 : 72) * dur / 2;
      const distance = Math.max(0, Math.min(700, Number.isFinite(Number(beat.distance)) ? Number(beat.distance) : defaultDistance));
      const direction = beat.direction === 'left' || Number(beat.direction) < 0 ? -1 : 1;
      offset += direction * distance;
      markup += `tl.to(puppets['${actorId}'].travel,{x:${offset},duration:${dur},ease:'none'},${t});`;
    }
    t += dur;
  });
  return markup;
}
actors.forEach((a, i) => actorDefs.push({id:String(a.id || `actor${i+1}`).replace(/[^a-zA-Z0-9_-]/g,''), x:Number(a.x ?? (actors.length===1?960:640+i*640)), color:a.color || ['#222222','#315b8a','#9b3d32','#3b754b'][i%4], scale:Number(a.scale || 1), characterType:inferCharacterType(a)}));
const actorScript = script.actors || [{id:'hero', x:960, beats:null}];
const sceneDurations = [];
(script.scenes || []).forEach((s, si) => {
  const style = STYLES[s.style || script.style] || defaultStyle;
  const beats = s.beats || [{action:'hold',pose:'idle',dur:2}];
  const beatDuration = beats.reduce((sum,b) => sum + (b.action==='wave'?1.4:b.action==='jump'?0.85:(Number(b.dur)||0.5)), 0);
  const estimatedNarrationDuration = Math.max(0, String(s.narration || '').trim().split(/\s+/).filter(Boolean).length / 2.05);
  const narrationDuration = Number(AUDIO_DURATIONS[String(si)] || estimatedNarrationDuration);
  const duration = Math.max(beatDuration, narrationDuration, 1.5);
  const start = sceneStart;
  const envId = `env${si}`;
  const declaredCharacters = Array.isArray(s.characters) ? s.characters
    : Array.isArray(s.continuity && s.continuity.character_ids) ? s.continuity.character_ids
    : (s.actorBeats && Object.keys(s.actorBeats).length) ? Object.keys(s.actorBeats)
    : actorDefs.map(a => a.id);
  const visibleCharacters = new Set(declaredCharacters.map(String));
  const speakerId = String(s.speaker || actorDefs.find(a => visibleCharacters.has(a.id))?.id || actorDefs[0]?.id || '');
  const bgType = s.environment || s.background || 'plain';
  const habitatType = String(s.habitation || '');
  let scenery = '';
  if (['nomadic_camp','nomadic_shelter'].includes(habitatType)) {
    scenery = `<path d="M0 760Q450 690 920 760T1920 730" fill="none" stroke="#b99a6c" stroke-width="22" opacity=".35"/><path d="M250 850L385 620 525 850Z M1170 850L1305 640 1440 850Z" fill="#c4a875" stroke="#60452c" stroke-width="9"/><path d="M385 620L385 850M1305 640V850" stroke="#60452c" stroke-width="8"/><circle cx="740" cy="835" r="42" fill="#ef762d" opacity=".8"/>`;
  } else if (habitatType === 'jericho_settlement') {
    scenery = `<path d="M0 745H310V665H610V735H890V650H1190V735H1510V670H1920V830H0Z" fill="#9e815f" stroke="#594735" stroke-width="12" opacity=".75"/><rect x="385" y="510" width="170" height="340" fill="#b89a70" stroke="#594735" stroke-width="10"/><ellipse cx="470" cy="510" rx="85" ry="32" fill="#c9ac82" stroke="#594735" stroke-width="10"/><path d="M280 855V725H400V855 M650 855V740H790V855 M1220 855V735H1370V855 M1580 855V730H1740V855" fill="#b88951" stroke="#60452c" stroke-width="8"/>`;
  } else if (['early_village','mudbrick_village','grain_village','early_city','dense_ancient_city'].includes(habitatType)) {
    scenery = Array.from({length:8},(_,i)=>{const x=70+i*245,h=150+(i%3)*28;return `<rect x="${x}" y="${820-h}" width="190" height="${h}" fill="#b88951" stroke="#60452c" stroke-width="7" opacity=".78"/><path d="M${x-8} ${820-h}h206 M${x+70} 820v-78h48v78" fill="none" stroke="#60452c" stroke-width="8"/>`}).join('') + `<path d="M0 845H1920" stroke="#92754f" stroke-width="14" opacity=".55"/>`;
  } else if (['mesopotamian_city','uruk','temple_city'].includes(habitatType)) {
    scenery = Array.from({length:7},(_,i)=>{const x=35+i*275,h=160+(i%2)*42;return `<rect x="${x}" y="${800-h}" width="205" height="${h}" fill="#b88951" stroke="#60452c" stroke-width="7" opacity=".78"/><path d="M${x-5} ${800-h}h215 M${x+76} 800v-70h50v70" fill="none" stroke="#60452c" stroke-width="8"/>`}).join('') + `<path d="M760 600h400v55h-55v55h-55v55h-55v55H870v-55h-55v-55h-55Z" fill="#a87d4b" stroke="#594735" stroke-width="8" opacity=".82"/>`;
  } else if (['indus_city','indus_grid','indus_drainage'].includes(habitatType)) {
    scenery = Array.from({length:6},(_,i)=>{const x=80+i*300;return `<rect x="${x}" y="600" width="220" height="230" fill="#b96d48" stroke="#593e31" stroke-width="8" opacity=".78"/><path d="M${x+110} 600v230 M${x+28} 650h54v58h-54Z M${x+140} 742h48v88h-48Z" fill="none" stroke="#593e31" stroke-width="7"/>`}).join('') + `<path d="M0 850H1920 M0 868H1920" stroke="#725a48" stroke-width="9" opacity=".8"/>`;
  } else if (habitatType === 'lothal_port') {
    scenery = `<rect x="260" y="560" width="1400" height="275" fill="#8c7158" stroke="#5b4938" stroke-width="12"/><rect x="420" y="610" width="1080" height="185" fill="#4d9fbd" stroke="#d2ad78" stroke-width="18"/><path d="M330 530H1570M330 850H1570" stroke="#594735" stroke-width="14"/>`;
  } else if (bgType === 'cave' || bgType === 'plain') {
    scenery = `<path d="M0 690 Q180 470 390 650 T800 610 T1260 650 T1920 590 L1920 902 L0 902Z" fill="${style.accent}" opacity=".12"/><path d="M0 820 Q400 780 780 830 T1500 810 T1920 825" stroke="${style.accent}" stroke-width="5" fill="none" opacity=".25"/>`;
  } else if (bgType === 'pyramids' || bgType === 'desert') {
    scenery = `<path d="M180 900 L500 470 L820 900Z M850 900 L1180 520 L1510 900Z" fill="${style.accent}" opacity=".32"/><circle cx="1600" cy="190" r="76" fill="#e6b94f" opacity=".8"/>`;
  } else if (bgType === 'castle' || bgType === 'medieval') {
    scenery = `<path d="M220 900V560H360V470H470V560H610V900Z M1250 900V570H1390V450H1510V570H1660V900Z" fill="${style.accent}" opacity=".3"/><path d="M300 560V420H390V560 M1340 570V400H1450V570" fill="none" stroke="${style.accent}" stroke-width="16"/>`;
  } else if (bgType === 'city') {
    scenery = Array.from({length:12},(_,i)=>{let x=i*165,h=180+(i*73%300);return `<rect x="${x}" y="${902-h}" width="130" height="${h}" fill="${style.accent}" opacity=".2"/><path d="${Array.from({length:3},(_,j)=>`M${x+25+j*35} ${902-h+35}v${Math.max(25,h-60)}`).join(' ')}" stroke="${style.text}" opacity=".2" stroke-width="8"/>`}).join('');
  } else if (bgType === 'space') {
    scenery = Array.from({length:70},(_,i)=>`<circle cx="${(i*293)%1920}" cy="${(i*137)%850}" r="${i%3+2}" fill="#fff" opacity=".${i%6+3}"/>`).join('') + `<circle cx="1550" cy="260" r="125" fill="#7569c9" opacity=".5"/><circle cx="1510" cy="220" r="125" fill="none" stroke="#b9b1ff" stroke-width="18" opacity=".5"/>`;
  } else if (['prehistoric_forest','forest','jungle'].includes(bgType)) {
    scenery = `<circle cx="1580" cy="180" r="82" fill="#f4d37a" opacity=".72"/>` + Array.from({length:15},(_,i)=>{const x=i*145-20,h=250+(i*97%330);return `<path d="M${x} 900V${900-h} q-85 40 -72 115 q-65 -25 -66 45 q55 50 138 5 q85 45 145 -8 q0 -80 -70 -76 q25 -72 -75 -81Z" fill="${i%2?'#386c4d':'#477e50'}" opacity=".72"/>`}).join('') + `<path d="M0 800 Q480 730 900 820 T1920 780" fill="none" stroke="#7aa66b" stroke-width="35" opacity=".4"/>`;
  } else if (['mountain','ice_age','snow'].includes(bgType)) {
    scenery = `<path d="M0 900L330 330 650 900 980 250 1390 900 1650 390 1920 900Z" fill="#7c9aaa" opacity=".48"/><path d="M210 545l120 -215 120 215 -120 -70Z M850 475l130 -225 145 225 -140 -85Z M1530 590l120 -200 120 200 -120 -65Z" fill="#fff" opacity=".88"/><path d="M0 860Q400 810 800 870T1600 850T1920 860" fill="none" stroke="#fff" stroke-width="26" opacity=".7"/>`;
  } else if (['river','ocean'].includes(bgType)) {
    scenery = `<path d="M0 620 Q280 560 520 650 T1050 640 T1500 650 T1920 600 L1920 902 L0 902Z" fill="#4d9fbd" opacity=".72"/><path d="M0 700 Q280 650 520 715 T1050 705 T1500 715 T1920 665 M0 790 Q280 740 520 805 T1050 795 T1500 805 T1920 755" fill="none" stroke="#d5f4fa" stroke-width="12" opacity=".8"/>`;
  } else if (['ancient_village','ancient_egypt'].includes(bgType)) {
    scenery = Array.from({length:7},(_,i)=>{const x=120+i*260;return `<path d="M${x} 900V650l110 -100 110 100v250Z" fill="#b88951" opacity=".7"/><path d="M${x+75} 900V760h70v140" fill="#60452c" opacity=".8"/>`}).join('') + `<circle cx="1580" cy="190" r="72" fill="#e6b94f" opacity=".8"/>`;
  } else if (bgType === 'battlefield') {
    scenery = `<path d="M0 900L250 710 520 900 860 670 1170 900 1490 690 1920 900Z" fill="#776c5b" opacity=".42"/><path d="M180 760v-220m-30 50 30 -50 30 50 M1680 760v-240m-30 55 30 -55 30 55" stroke="#594735" stroke-width="12" fill="none"/>`;
  } else if (bgType === 'lab') {
    scenery = `<rect x="140" y="260" width="330" height="390" rx="22" fill="#fff" stroke="${style.accent}" stroke-width="12" opacity=".55"/><rect x="1450" y="220" width="300" height="430" rx="22" fill="#fff" stroke="${style.accent}" stroke-width="12" opacity=".55"/><path d="M180 560h250 M1490 550h220" stroke="${style.accent}" stroke-width="16"/>`;
  }
  let props = '';
  (s.props || []).forEach((p, pi) => {
    const propStart=props.length;
    const x=Number(p.x||960), y=Number(p.y||700), label=esc(p.label||'');
    if (p.type==='arrow') props += `<path d="M${x-80} ${y}h160m-35 -30 35 30 -35 30" fill="none" stroke="${p.color||style.accent}" stroke-width="12" stroke-linecap="round"/>`;
    else if (p.type==='spear') props += `<g class="moving-prop"><path d="M${x-95} ${y+35}L${x+75} ${y-35}" stroke="#805b35" stroke-width="13"/><path d="M${x+75} ${y-35}l-42 -2 20 34Z" fill="#aeb9c0" stroke="#34404a" stroke-width="4"/></g>`;
    else if (p.type==='stone') props += `<path d="M${x-65} ${y+35}l-35 -38 28 -54 82 -8 45 48 -22 48Z" fill="#8a8176" stroke="#403b35" stroke-width="6"/>`;
    else if (p.type==='fire') props += `<g class="flicker"><path d="M${x} ${y+65}Q${x-75} ${y+5} ${x-12} ${y-100}Q${x+4} ${y-38} ${x+35} ${y-85}Q${x+95} ${y+8} ${x} ${y+65}Z" fill="#ef762d"/><path d="M${x} ${y+48}Q${x-35} ${y+5} ${x+7} ${y-48}Q${x+58} ${y+20} ${x} ${y+48}Z" fill="#ffd45d"/></g>`;
    else if (p.type==='animal') props += `<g class="tiger-animal"><path d="M${x-118} ${y-8} Q${x-75} ${y-88} ${x+10} ${y-70} Q${x+72} ${y-62} ${x+95} ${y-18} L${x+120} ${y+18} Q${x+82} ${y+55} ${x-65} ${y+42} Q${x-118} ${y+34} ${x-118} ${y-8}Z" fill="#d88a32" stroke="#30251d" stroke-width="7"/><path d="M${x-82} ${y+25}v72q-5 18 -26 12 M${x-28} ${y+36}v62q-5 18 -26 10 M${x+55} ${y+30}v68q-4 18 -25 10 M${x+93} ${y+15}v76q-4 18 -24 10" fill="none" stroke="#30251d" stroke-width="14" stroke-linecap="round"/><path d="M${x-112} ${y-10}Q${x-170} ${y-70} ${x-180} ${y-120}Q${x-150} ${y-78} ${x-128} ${y-88}" fill="none" stroke="#30251d" stroke-width="9"/><path d="M${x-75} ${y-53}l-18 42m54 -47 -15 52m58 -47 -10 48m48 -34 -6 42" stroke="#30251d" stroke-width="12" fill="none"/><circle cx="${x+88}" cy="${y-45}" r="42" fill="#df9138" stroke="#30251d" stroke-width="7"/><path d="M${x+60} ${y-76}l-12 -38 38 22 M${x+105} ${y-78}l20 -35 9 46" fill="#d88a32" stroke="#30251d" stroke-width="6"/><path d="M${x+112} ${y-39}q22 8 14 34q-20 22 -39 2" fill="#8c2d24" stroke="#30251d" stroke-width="5"/><circle cx="${x+101}" cy="${y-54}" r="5" fill="#171717"/></g>`;
    else if (p.type==='map') props += `<g><path d="M${x-150} ${y-70}l100 -25 100 25 100 -25v160l-100 25 -100 -25 -100 25Z" fill="#d8c79e" stroke="#6e5a3d" stroke-width="7"/><path d="M${x-50} ${y-95}v160 M${x+50} ${y-70}v160" stroke="#8c7958" stroke-width="5"/><circle cx="${x}" cy="${y}" r="13" fill="#b43d32"/></g>`;
    else if (p.type==='tree') props += `<path d="M${x-15} ${y+95}v-115" stroke="#735032" stroke-width="28"/><circle cx="${x}" cy="${y-50}" r="85" fill="#4d8752" stroke="#315b38" stroke-width="6"/>`;
    else if (p.type==='house') props += `<path d="M${x-100} ${y+65}v-105l100 -75 100 75v105Z" fill="#b88951" stroke="#60452c" stroke-width="7"/><path d="M${x-28} ${y+65}v-75h56v75" fill="#60452c"/>`;
    else if (p.type==='chart') props += `<g><path d="M${x-110} ${y+65}v-125 M${x-110} ${y+65}h230" stroke="${style.text}" stroke-width="7"/><rect x="${x-80}" y="${y-5}" width="38" height="70" fill="#6b9d75"/><rect x="${x-20}" y="${y-45}" width="38" height="110" fill="#d2a34a"/><rect x="${x+40}" y="${y-90}" width="38" height="155" fill="#668eb5"/></g>`;
    else if (p.type==='tablet') props += `<g><path d="M${x-82} ${y-95}Q${x} ${y-112} ${x+82} ${y-95}L${x+72} ${y+91}Q${x} ${y+111} ${x-76} ${y+90}Z" fill="#b8794d" stroke="#33271f" stroke-width="8"/><path d="M${x-48} ${y-54}l18 -10 7 18m20 -16 18 -9 5 19m-68 28 18 -10 7 19m20 -17 18 -8 5 18m-68 28 18 -10 7 19m20 -17 18 -8 5 18" fill="none" stroke="#633e2b" stroke-width="8" stroke-linecap="round"/><path d="M${x-58} ${y-70}h112 M${x-58} ${y+56}h112" stroke="#dba477" stroke-width="4" opacity=".7"/></g>`;
    else if (p.type==='log') props += `<g class="rolling"><rect x="${x-115}" y="${y-27}" width="230" height="54" rx="24" fill="#95683c" stroke="#36281d" stroke-width="7"/><ellipse cx="${x-108}" cy="${y}" rx="15" ry="25" fill="#c39460" stroke="#36281d" stroke-width="5"/><path d="M${x-35} ${y-22}q18 22 0 44m58 -44q18 22 0 44" fill="none" stroke="#614329" stroke-width="5"/></g>`;
    else if (p.type==='load') props += `<g><path d="M${x-100} ${y+30}l-22 -58 42 -53 125 4 36 58 -26 55Z" fill="#777066" stroke="#302923" stroke-width="8"/><path d="M${x-112} ${y-28}q100 20 205 0M${x-70} ${y-68}q76 18 147 4" fill="none" stroke="#40352b" stroke-width="8"/><path d="M${x-132} ${y+43}q105 22 220 0" fill="none" stroke="#95683c" stroke-width="9"/></g>`;
    else if (p.type==='wheel') props += `<g class="wheel-spin"><circle cx="${x}" cy="${y}" r="70" fill="#a87740" stroke="#30251d" stroke-width="11"/><circle cx="${x}" cy="${y}" r="13" fill="#30251d"/><path d="M${x} ${y-60}v120 M${x-60} ${y}h120 M${x-42} ${y-42}l84 84 M${x+42} ${y-42}l-84 84" stroke="#30251d" stroke-width="9"/></g>`;
    else if (p.type==='cart') { const spoked=(p.wheel_style||'solid')==='spoked'; const wheel=(wx)=>spoked?`<g class="wheel-spin"><circle cx="${wx}" cy="${y+43}" r="36" fill="#9b6b3c" stroke="#30251d" stroke-width="8"/><circle cx="${wx}" cy="${y+43}" r="7" fill="#30251d"/><path d="M${wx} ${y+11}v64 M${wx-32} ${y+43}h64 M${wx-23} ${y+20}l46 46 M${wx+23} ${y+20}l-46 46" stroke="#30251d" stroke-width="5"/></g>`:`<g class="wheel-spin"><circle cx="${wx}" cy="${y+43}" r="36" fill="#70452b" stroke="#30251d" stroke-width="8"/><circle cx="${wx}" cy="${y+43}" r="8" fill="#30251d"/></g>`; props += `<g><path d="M${x-125} ${y-87}h205l45 62h-245Z" fill="#b98243" stroke="#30251d" stroke-width="8"/><path d="M${x-104} ${y-72}h158m-140 0v39m54 -39v39m54 -39v39" stroke="#70452b" stroke-width="7"/>${wheel(x-68)}${wheel(x+70)}<path d="M${x-75} ${y-25}v26m145 -26v26" stroke="#30251d" stroke-width="8"/></g>`; }
    else if (p.type==='ox_cart') props += `<g><path d="M${x-220} ${y-105}Q${x-184} ${y-170} ${x-106} ${y-143}L${x-60} ${y-102}Q${x-65} ${y-42} ${x-142} ${y-35}L${x-205} ${y-52}Z" fill="#a46b3c" stroke="#30251d" stroke-width="8"/><path d="M${x-83} ${y-119}Q${x-42} ${y-155} ${x-10} ${y-120}L${x+6} ${y-76}Q${x-15} ${y-42} ${x-61} ${y-56}Z" fill="#b77a45" stroke="#30251d" stroke-width="8"/><path d="M${x-50} ${y-136}q-18 -38 -48 -24m88 21q23 -36 48 -22M${x-29} ${y-96}h7m-78 27q42 18 69 -1" fill="none" stroke="#30251d" stroke-width="8" stroke-linecap="round"/><g class="ox-leg ox-leg-0"><path d="M${x-190} ${y-54}q-8 48 -2 92m-7 -3h25" fill="none" stroke="#30251d" stroke-width="15" stroke-linecap="round"/></g><g class="ox-leg ox-leg-1"><path d="M${x-150} ${y-51}q4 45 7 86m-5 -2h23" fill="none" stroke="#30251d" stroke-width="15" stroke-linecap="round"/></g><g class="ox-leg ox-leg-2"><path d="M${x-105} ${y-58}q-2 49 2 93m-6 -2h24" fill="none" stroke="#30251d" stroke-width="15" stroke-linecap="round"/></g><g class="ox-leg ox-leg-3"><path d="M${x-67} ${y-67}q8 51 7 101m-5 -2h23" fill="none" stroke="#30251d" stroke-width="15" stroke-linecap="round"/></g><path d="M${x-35} ${y-82}L${x+40} ${y-65}M${x+25} ${y-72}h245l-22 78H${x+52}Z" fill="none" stroke="#30251d" stroke-width="8"/><path d="M${x+40} ${y-65}l18 0 18 46h150v-46" fill="#bd884a" stroke="#30251d" stroke-width="8"/><g class="wheel-spin"><circle cx="${x+95}" cy="${y+35}" r="31" fill="#70452b" stroke="#30251d" stroke-width="8"/></g><g class="wheel-spin"><circle cx="${x+220}" cy="${y+35}" r="31" fill="#70452b" stroke="#30251d" stroke-width="8"/></g></g>`;
    else if (p.type==='bicycle') props += `<g><circle cx="${x-92}" cy="${y+20}" r="58" fill="none" stroke="#30251d" stroke-width="8"/><circle cx="${x+95}" cy="${y+20}" r="58" fill="none" stroke="#30251d" stroke-width="8"/><path d="M${x-92} ${y+20}l65 -88 42 88h-107l64 -88h76m-75 0h-38m106 0 29 -18" fill="none" stroke="#416b8c" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/></g>`;
    else if (p.type==='airplane') props += `<path d="M${x-130} ${y+4}l88 -16 55 -66 24 4 -25 60 83 -4 44 -29 18 5 -19 41 19 38 -18 5 -44 -26 -83 -2 25 59 -24 4 -55 -64 -88 -10Z" fill="#d8e2e8" stroke="#30251d" stroke-width="7"/>`;
    else if (p.type==='circle') props += `<circle cx="${x}" cy="${y}" r="${p.r||65}" fill="${p.color||style.accent}" opacity=".28" stroke="${style.text}" stroke-width="5"/>`;
    else props += `<rect x="${x-100}" y="${y-48}" width="200" height="96" rx="16" fill="${p.color||style.accent}" opacity=".2" stroke="${style.text}" stroke-width="5"/>`;
    if(label) props += `<text x="${x}" y="${y+(p.type==='tablet'?142:p.type==='cart'?-118:9)}" text-anchor="middle" font-size="34" font-family="Ink Hindi, Arial, sans-serif" fill="${style.text}" font-weight="bold">${label}</text>`;
    const fragment=props.slice(propStart); props=props.slice(0,propStart)+`<g id="prop-${si}-${pi}">${fragment}</g>`;
    const motion=p.motion||'none';
    const interactionKinds=['pickup','drop','throw','push','pull','swing','burn','pulse','break','float','sway'];
    if(interactionKinds.includes(motion)) animationMarkup += `CharacterInteractions.prop(tl,document.getElementById('prop-${si}-${pi}'),'${motion}',{start:${start+Number(p.motion_at||0)},dur:${Number(p.motion_duration||duration)},distance:${Number(p.distance||180)}});`;
    else if(motion==='throw'||motion==='fly') animationMarkup += `tl.to('#prop-${si}-${pi}',{x:${motion==='throw'?260:420},y:-150,rotation:${motion==='throw'?35:8},transformOrigin:'50% 50%',duration:${Number(p.motion_duration||1.1)},ease:'power2.in'},${start+Number(p.motion_at||0)});`;
    else if(motion==='float'||motion==='sail') animationMarkup += `tl.to('#prop-${si}-${pi}',{x:90,y:-18,duration:2.4,yoyo:true,repeat:Math.max(0,Math.floor(${duration}/4.8)-1),ease:'sine.inOut'},${start});`;
    else if(motion==='pulse'||motion==='burn'||motion==='attack') animationMarkup += `tl.to('#prop-${si}-${pi}',{scale:1.12,transformOrigin:'50% 80%',duration:.45,yoyo:true,repeat:Math.max(1,Math.floor(${duration}/.9)-1),ease:'sine.inOut'},${start});`;
    else if(motion==='sway') animationMarkup += `tl.to('#prop-${si}-${pi}',{rotation:5,transformOrigin:'50% 100%',duration:1.8,yoyo:true,repeat:Math.ceil(${duration}/1.8),ease:'sine.inOut'},${start});`;
    else if(motion==='walk'||motion==='run'||motion==='roll') { const dist=Number(p.distance||(motion==='run'?180:motion==='roll'?140:80)), moveDur=Number(p.motion_duration||Math.min(duration,3)), moveAt=start+Number(p.motion_at||0); animationMarkup += `tl.to('#prop-${si}-${pi}',{x:${dist},duration:${moveDur},ease:'power1.inOut'},${moveAt});document.querySelectorAll('#prop-${si}-${pi} .wheel-spin').forEach(el=>tl.to(el,{rotation:${Number(p.rotation_degrees||360)},transformOrigin:'50% 50%',duration:${moveDur},ease:'none'},${moveAt}));document.querySelectorAll('#prop-${si}-${pi} .rolling').forEach(el=>tl.to(el,{rotation:${Number(p.rotation_degrees||360)},transformOrigin:'50% 50%',duration:${moveDur},ease:'none'},${moveAt}));`; if(p.type==='ox_cart'){const pivots=[[x-190,y-54],[x-150,y-51],[x-105,y-58],[x-67,y-67]],legDur=Math.min(.35,moveDur/2),repeats=Math.max(0,Math.floor(moveDur/(2*legDur))-1);pivots.forEach((pivot,li)=>{animationMarkup+=`tl.to('#prop-${si}-${pi} .ox-leg-${li}',{rotation:${li%2===0?18:-18},svgOrigin:'${pivot[0]} ${pivot[1]}',duration:${legDur},yoyo:true,repeat:${repeats},ease:'sine.inOut'},${moveAt});tl.to('#prop-${si}-${pi} .ox-leg-${li}',{rotation:0,svgOrigin:'${pivot[0]} ${pivot[1]}',duration:.12,ease:'power1.out'},${moveAt+moveDur-.12});`;});} }
  });
  if (s.infographic) {
    const info=esc(s.infographic.text||'');
    props += `<g transform="translate(${Number(s.infographic.x||1500)},${Number(s.infographic.y||300)})"><rect x="-210" y="-65" width="420" height="130" rx="18" fill="#fff" opacity=".9" stroke="${style.accent}" stroke-width="6"/><text text-anchor="middle" y="12" font-size="34" font-family="Ink Hindi, Arial, sans-serif" font-weight="bold" fill="#222">${info}</text></g>`;
  }
  let weatherMarkup='';
  if (s.weather==='rain' || s.weather==='storm') weatherMarkup=Array.from({length:90},(_,k)=>`<path class="weather-rain" d="M${(k*211)%1920} ${(k*97)%900}l-18 42" stroke="#8ba9c2" stroke-width="4" opacity=".48"/>`).join('');
  else if (s.weather==='snow') weatherMarkup=Array.from({length:70},(_,k)=>`<circle class="weather-snow" cx="${(k*173)%1920}" cy="${(k*89)%850}" r="${3+k%5}" fill="#fff" opacity=".8"/>`).join('');
  else if (s.weather==='embers') weatherMarkup=Array.from({length:48},(_,k)=>`<circle class="weather-ember" cx="${(k*197)%1920}" cy="${(k*113)%850}" r="${2+k%4}" fill="#ff9b42" opacity=".75"/>`).join('');
  else if (s.weather==='dust' || s.weather==='wind') weatherMarkup=Array.from({length:35},(_,k)=>`<path class="weather-dust" d="M${(k*229)%1920} ${(k*101)%850}h${25+k%70}" stroke="#b99a6c" stroke-width="5" opacity=".35"/>`).join('');
  const sceneKey = `scene_${String(si).padStart(3,'0')}`;
  const aiBgPath = `../assets/generated/${sceneKey}.png`;
  const aiBg = fs.existsSync(path.join('assets','generated',`${sceneKey}.png`)) ? `<image href="${aiBgPath}" x="0" y="0" width="1920" height="1080" preserveAspectRatio="xMidYMid slice"/>` : '';
  const motionDir = path.join('assets','generated','motion',sceneKey);
  let motionMarkup = '';
  let motionFrames = [];
  let motionFps = 15;
  if (fs.existsSync(motionDir)) {
    motionFrames = fs.readdirSync(motionDir).filter(f => /^frame_\d+\.jpg$/.test(f)).sort();
    const manifestPath = path.join(motionDir,'manifest.json');
    if (fs.existsSync(manifestPath)) {
      try { motionFps = Math.max(1, Number(JSON.parse(fs.readFileSync(manifestPath,'utf8')).fps) || 15); } catch (_) {}
    }
    motionMarkup = motionFrames.map((file, fi) => `<image id="motion-${si}-${fi}" href="../assets/generated/motion/${sceneKey}/${file}" x="0" y="0" width="1920" height="1080" preserveAspectRatio="xMidYMid slice" opacity="${fi===0?1:0}"/>`).join('');
    for (let fi=1; fi<motionFrames.length; fi++) {
      const frameAt = start + fi / motionFps;
      if (frameAt < start + duration) animationMarkup += `tl.set('#motion-${si}-${fi-1}',{opacity:0},${frameAt});tl.set('#motion-${si}-${fi}',{opacity:1},${frameAt});`;
    }
  }
  if (aiBg || motionMarkup) scenery = '';
  sceneMarkup += `<g id="${envId}" opacity="${si===0?1:0}"><rect width="1920" height="1080" fill="${style.bg}"/>${aiBg}${motionMarkup}<rect y="902" width="1920" height="178" fill="${style.ground}" opacity="${aiBg||motionMarkup?0.12:1}"/>${scenery}${props}${weatherMarkup}</g>`;
  captionMarkup += `<div class="caption" data-start="${start}" data-duration="${duration}">${esc(s.caption || s.narration || '')}</div>`;
  // Camera options: slow push-in or pan across the scene.
  const shotType = String((s.composition && s.composition.shot) || '').toLowerCase();
  const camera = s.camera || (shotType==='close_detail'?'close':shotType==='medium_action'?'tracking':'wide');
  const cam = camera==='close' ? {sx:-130,sy:-60,ss:1.12,ex:-210,ey:-100,es:1.22} : camera==='pan-left' ? {sx:120,sy:0,ss:1.08,ex:-120,ey:0,es:1.08} : camera==='pan-right' ? {sx:-120,sy:0,ss:1.08,ex:120,ey:0,es:1.08} : camera==='tracking' || camera==='follow' ? {sx:80,sy:0,ss:1.08,ex:-80,ey:0,es:1.10} : camera==='overhead' ? {sx:0,sy:-55,ss:1.12,ex:0,ey:-110,es:1.16} : camera==='focus' ? {sx:-180,sy:-70,ss:1.15,ex:-260,ey:-100,es:1.28} : {sx:0,sy:0,ss:1,ex:0,ey:0,es:1.035};
  animationMarkup += `tl.to('#${envId}', {opacity:1,duration:0.18}, ${start});`;
  animationMarkup += `document.querySelectorAll('#${envId} .flicker').forEach(el=>tl.to(el,{scaleY:1.12,transformOrigin:'50% 100%',duration:.18,yoyo:true,repeat:Math.max(1,Math.floor(${duration}/.36)-1),ease:'sine.inOut'},${start}));`;
  animationMarkup += `document.querySelectorAll('#${envId} .weather-rain').forEach(el=>tl.to(el,{y:90,duration:.55,repeat:Math.ceil(${duration}/.55),ease:'none'},${start})); document.querySelectorAll('#${envId} .weather-snow').forEach((el,i)=>tl.to(el,{y:35+(i%4)*12,x:12,duration:2.8+(i%3),repeat:Math.ceil(${duration}/3),yoyo:true,ease:'sine.inOut'},${start})); document.querySelectorAll('#${envId} .weather-ember').forEach(el=>tl.to(el,{y:-45,opacity:.15,duration:1.5,repeat:Math.ceil(${duration}/1.5),yoyo:true,ease:'sine.inOut'},${start})); document.querySelectorAll('#${envId} .weather-dust').forEach(el=>tl.to(el,{x:120,duration:3,repeat:Math.ceil(${duration}/3),yoyo:true,ease:'sine.inOut'},${start})); document.querySelectorAll('#${envId} .moving-prop').forEach(el=>tl.fromTo(el,{x:-40},{x:40,duration:1.2,yoyo:true,repeat:Math.max(0,Math.floor(${duration}/2.4)-1),ease:'sine.inOut'},${start}));`; 
  if (si > 0) animationMarkup += `tl.to('#env${si-1}', {opacity:0,duration:0.18}, ${start});`;
  animationMarkup += `tl.fromTo('#camera',{attr:{transform:'translate(${cam.sx} ${cam.sy}) scale(${cam.ss})'}},{attr:{transform:'translate(${cam.ex} ${cam.ey}) scale(${cam.es})'},duration:${Math.max(.5,duration)},ease:'sine.inOut'},${start});`;
  if (camera==='shake') animationMarkup += `tl.to('#camera',{x:8,yoyo:true,repeat:12,duration:.045,ease:'none'},${start});`; 
  // Explicit character lists prevent every cast member appearing in every shot.
  actorDefs.forEach(a => {
    const visible = visibleCharacters.has(a.id) ? 1 : 0;
    animationMarkup += `tl.to(puppets['${a.id}'].outer,{attr:{opacity:${visible}},duration:0.12},${start});`;
    const placement = s.composition && s.composition.actor_positions && s.composition.actor_positions[a.id];
    if (placement) {
      const px = Number(placement.x ?? a.x), py = Number(placement.y ?? 640), scale = Number(placement.scale ?? a.scale);
      const footY = a.characterType === 'dangerous_animal' ? 81 : 126;
      const translatedY = py + 262 - footY * scale;
      animationMarkup += `tl.set(puppets['${a.id}'].outer,{attr:{transform:'translate(${px},${translatedY}) scale(${scale})'}},${start});`;
    }
  });
  // Each actor may override beats per scene with scene.actorBeats[id].
  actorDefs.forEach((a, ai) => {
    if (!visibleCharacters.has(a.id)) return;
    const actorBeat = (s.actorBeats && s.actorBeats[a.id]) || (ai===0 ? beats : (s.secondaryBeats || [{action:'hold',pose:'idle',dur:duration}]));
    animationMarkup += `AnimationDirector.run(tl, puppets['${a.id}'], ${JSON.stringify(actorBeat)}, {start:${start},poses:POSES,initialPose:'idle'});`;
    animationMarkup += actorTravelMarkup(a.id, actorBeat, start);
    if (a.characterType === 'dangerous_animal') animationMarkup += `InkExplainerStyle.animateAnimal(tl, puppets['${a.id}'], ${JSON.stringify(actorBeat)}, ${start});`;
    if (a.id === speakerId && s.narration) { const words = VISEMES.filter(w => w.scene === si); if (words.length) animationMarkup += `puppets['${a.id}'].talkVisemes(tl, ${JSON.stringify(words)}, ${start});`; else { const fallback=WORDS.filter(w => w.scene === si); if (fallback.length) animationMarkup += `puppets['${a.id}'].talkWords(tl, ${JSON.stringify(fallback)}, ${start});` ; else animationMarkup += `puppets['${a.id}'].talk(tl, ${start}, ${duration});` } }
    if (s.move && s.move[a.id]) {
      const m=s.move[a.id];
      animationMarkup += `tl.to(puppets['${a.id}'].travel,{x:${Number(m.x||0)},duration:${Number(m.dur||duration)},ease:'power1.inOut'},${start});`;
    }
  });
  sceneDurations.push({start,duration});
  sceneStart += duration;
  totalDur = sceneStart;
});
const actorCreate = actorDefs.map(a => { const footY = a.characterType === 'dangerous_animal' ? 81 : 126; const baseY = 902 - footY * a.scale; return `puppets['${a.id}']=InkPuppet.createV14(mount,{cx:${a.x},ground:902,boil:'boil',headR:54,strokeWidth:7,color:'${a.color}'}); InkExplainerStyle.enhance(puppets['${a.id}'],{headR:54,strokeWidth:4,characterType:'${a.characterType}'}); puppets['${a.id}'].setPose(POSES.idle); puppets['${a.id}'].place(126,0); puppets['${a.id}'].outer.setAttribute('transform','translate(${a.x},${baseY}) scale(${a.scale})'); puppets['${a.id}'].outer.setAttribute('opacity','0'); puppets['${a.id}'].drawIn(tl,{start:0.25}); puppets['${a.id}'].lifeMotion(tl,0,${totalDur});`; }).join('\n');
const html = `<!doctype html><html lang="hi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><script src="https://cdn.jsdelivr.net/npm/gsap@3.12.5/dist/gsap.min.js"></script>
<script src="ink-theater/ink-theater.js"></script><script src="ink-theater/ink-puppet.js"></script><script src="ink-theater/character-rig-v13.js"></script><script src="ink-theater/mocap/clips.js"></script><script src="ink-theater/timing-rules.js"></script><script src="ink-theater/transitions.js"></script><script src="ink-theater/ink-explainer-style.js"></script><script src="ink-theater/motion-library.js"></script><script src="ink-theater/character-interactions.js"></script><script src="ink-theater/animation-director.js"></script>
<style>@font-face{font-family:'Ink Hindi';src:url('ink-theater/assets/NotoSansDevanagari-Regular.ttf') format('truetype')}@font-face{font-family:'Patrick Hand';src:local('Patrick Hand'),url('ink-theater/assets/patrickhand.ttf')}*{box-sizing:border-box}body{margin:0;background:#111}#root{width:1920px;height:1080px;position:relative;overflow:hidden}.caption{position:absolute;top:48px;bottom:auto;left:5%;width:max-content;max-width:90%;padding:10px 22px;text-align:left;font-family:'Ink Hindi','Patrick Hand','Comic Sans MS',sans-serif;font-size:42px;font-weight:bold;color:${defaultStyle.text};background:rgba(255,255,255,.92);border:4px solid ${defaultStyle.text};border-radius:18px;text-shadow:none;opacity:0;line-height:1.15}.caption:empty{display:none}</style></head><body><div id="root" data-composition-id="main" data-start="0" data-duration="${totalDur.toFixed(2)}" data-width="1920" data-height="1080"><svg id="stage" width="1920" height="1080" viewBox="0 0 1920 1080"><g id="camera" transform="translate(0 0) scale(1)">${sceneMarkup}<g id="mount"></g></g></svg>${captionMarkup}</div>
<script>const POSES=${JSON.stringify(JSON.parse(fs.readFileSync('composition/ink-theater/poses.json','utf8')))};const tl=gsap.timeline({paused:true});const mount=document.getElementById('mount');const puppets={};${actorCreate}${animationMarkup}
document.querySelectorAll('.caption').forEach(c=>{const s=+c.dataset.start,d=+c.dataset.duration;tl.to(c,{opacity:1,duration:.16},s).to(c,{opacity:0,duration:.16},s+d-.16)});window.__timeline=tl;if(new URLSearchParams(location.search).has('play'))tl.play();</script></body></html>`;
fs.mkdirSync('composition',{recursive:true}); fs.writeFileSync('composition/index.html',html);
console.log(`Built ${script.scenes.length} scenes, ${actorDefs.length} actors, ${totalDur.toFixed(1)}s`);
