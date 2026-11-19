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
actors.forEach((a, i) => actorDefs.push({id:String(a.id || `actor${i+1}`).replace(/[^a-zA-Z0-9_-]/g,''), x:Number(a.x ?? (actors.length===1?960:640+i*640)), color:a.color || ['#222222','#315b8a','#9b3d32','#3b754b'][i%4], scale:Number(a.scale || 1), characterType:String(a.characterType || (String(a.id||'').toLowerCase().includes('guide')?'modern_narrator':String(a.id||'').toLowerCase().includes('hunter')?'hunter':String(a.id||'').toLowerCase().includes('old')?'old_man':'ancient_human'))}));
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
  const bgType = s.environment || s.background || 'plain';
  let scenery = '';
  if (bgType === 'cave' || bgType === 'plain') {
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
    else if (p.type==='circle') props += `<circle cx="${x}" cy="${y}" r="${p.r||65}" fill="${p.color||style.accent}" opacity=".28" stroke="${style.text}" stroke-width="5"/>`;
    else props += `<rect x="${x-100}" y="${y-48}" width="200" height="96" rx="16" fill="${p.color||style.accent}" opacity=".2" stroke="${style.text}" stroke-width="5"/>`;
    if(label) props += `<text x="${x}" y="${y+9}" text-anchor="middle" font-size="34" font-family="Ink Hindi, Arial, sans-serif" fill="${style.text}" font-weight="bold">${label}</text>`;
    const fragment=props.slice(propStart); props=props.slice(0,propStart)+`<g id="prop-${si}-${pi}">${fragment}</g>`;
    const motion=p.motion||'none';
    const interactionKinds=['pickup','drop','throw','push','pull','swing','burn','pulse','break','float','sway'];
    if(interactionKinds.includes(motion)) animationMarkup += `CharacterInteractions.prop(tl,document.getElementById('prop-${si}-${pi}'),'${motion}',{start:${start+Number(p.motion_at||0)},dur:${Number(p.motion_duration||duration)},distance:${Number(p.distance||180)}});`;
    else if(motion==='throw'||motion==='fly') animationMarkup += `tl.to('#prop-${si}-${pi}',{x:${motion==='throw'?260:420},y:-150,rotation:${motion==='throw'?35:8},transformOrigin:'50% 50%',duration:${Number(p.motion_duration||1.1)},ease:'power2.in'},${start+Number(p.motion_at||0)});`;
    else if(motion==='float'||motion==='sail') animationMarkup += `tl.to('#prop-${si}-${pi}',{x:90,y:-18,duration:2.4,yoyo:true,repeat:Math.max(0,Math.floor(${duration}/4.8)-1),ease:'sine.inOut'},${start});`;
    else if(motion==='pulse'||motion==='burn'||motion==='attack') animationMarkup += `tl.to('#prop-${si}-${pi}',{scale:1.12,transformOrigin:'50% 80%',duration:.45,yoyo:true,repeat:Math.max(1,Math.floor(${duration}/.9)-1),ease:'sine.inOut'},${start});`;
    else if(motion==='sway') animationMarkup += `tl.to('#prop-${si}-${pi}',{rotation:5,transformOrigin:'50% 100%',duration:1.8,yoyo:true,repeat:Math.ceil(${duration}/1.8),ease:'sine.inOut'},${start});`;
    else if(motion==='walk'||motion==='run') animationMarkup += `tl.to('#prop-${si}-${pi}',{x:${motion==='run'?180:80},duration:${Number(p.motion_duration||2)},ease:'power1.inOut'},${start});`;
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
  const aiBgPath = `../assets/generated/scene_${String(si).padStart(3,'0')}.png`;
  const aiBg = fs.existsSync(path.join('assets','generated',`scene_${String(si).padStart(3,'0')}.png`)) ? `<image href="${aiBgPath}" x="0" y="0" width="1920" height="1080" preserveAspectRatio="xMidYMid slice"/>` : '';
  sceneMarkup += `<g id="${envId}" opacity="${si===0?1:0}"><rect width="1920" height="1080" fill="${style.bg}"/>${aiBg}<rect y="902" width="1920" height="178" fill="${style.ground}" opacity="${aiBg?0.12:1}"/>${scenery}${props}${weatherMarkup}</g>`;
  captionMarkup += `<div class="caption" data-start="${start}" data-duration="${duration}">${esc(s.caption || s.narration || '')}</div>`;
  // Camera options: slow push-in or pan across the scene.
  const camera = s.camera || 'wide';
  const cam = camera==='close' ? {scale:1.22,x:-210,y:-100} : camera==='pan-left' ? {scale:1.08,x:100,y:0} : camera==='pan-right' || camera==='tracking' || camera==='follow' ? {scale:1.10,x:-130,y:0} : camera==='overhead' ? {scale:1.16,x:0,y:-90} : camera==='focus' ? {scale:1.28,x:-260,y:-100} : {scale:1,x:0,y:0};
  animationMarkup += `tl.to('#${envId}', {opacity:1,duration:0.18}, ${start});`;
  animationMarkup += `document.querySelectorAll('#${envId} .flicker').forEach(el=>tl.to(el,{scaleY:1.12,transformOrigin:'50% 100%',duration:.18,yoyo:true,repeat:Math.max(1,Math.floor(${duration}/.36)-1),ease:'sine.inOut'},${start}));`;
  animationMarkup += `document.querySelectorAll('#${envId} .weather-rain').forEach(el=>tl.to(el,{y:90,duration:.55,repeat:Math.ceil(${duration}/.55),ease:'none'},${start})); document.querySelectorAll('#${envId} .weather-snow').forEach((el,i)=>tl.to(el,{y:35+(i%4)*12,x:12,duration:2.8+(i%3),repeat:Math.ceil(${duration}/3),yoyo:true,ease:'sine.inOut'},${start})); document.querySelectorAll('#${envId} .weather-ember').forEach(el=>tl.to(el,{y:-45,opacity:.15,duration:1.5,repeat:Math.ceil(${duration}/1.5),yoyo:true,ease:'sine.inOut'},${start})); document.querySelectorAll('#${envId} .weather-dust').forEach(el=>tl.to(el,{x:120,duration:3,repeat:Math.ceil(${duration}/3),yoyo:true,ease:'sine.inOut'},${start})); document.querySelectorAll('#${envId} .moving-prop').forEach(el=>tl.fromTo(el,{x:-40},{x:40,duration:1.2,yoyo:true,repeat:Math.max(0,Math.floor(${duration}/2.4)-1),ease:'sine.inOut'},${start}));`; 
  if (si > 0) animationMarkup += `tl.to('#env${si-1}', {opacity:0,duration:0.18}, ${start});`;
  animationMarkup += `tl.to('#camera', {attr:{transform:'translate(${cam.x} ${cam.y}) scale(${cam.scale})'},duration:${Math.min(1.1,Math.max(.25,duration*.22))},ease:'power1.inOut'}, ${start});`;
  if (camera==='shake') animationMarkup += `tl.to('#camera',{x:8,yoyo:true,repeat:12,duration:.045,ease:'none'},${start});`; 
  // Each actor may override beats per scene with scene.actorBeats[id].
  actorDefs.forEach((a, ai) => {
    const actorBeat = (s.actorBeats && s.actorBeats[a.id]) || (ai===0 ? beats : (s.secondaryBeats || [{action:'hold',pose:'idle',dur:duration}]));
    animationMarkup += `AnimationDirector.run(tl, puppets['${a.id}'], ${JSON.stringify(actorBeat)}, {start:${start},poses:POSES,initialPose:'idle'});`;
    if (ai === 0 && s.narration) { const words = VISEMES.filter(w => w.scene === si); if (words.length) animationMarkup += `puppets['${a.id}'].talkVisemes(tl, ${JSON.stringify(words)}, ${start});`; else { const fallback=WORDS.filter(w => w.scene === si); if (fallback.length) animationMarkup += `puppets['${a.id}'].talkWords(tl, ${JSON.stringify(fallback)}, ${start});` ; else animationMarkup += `puppets['${a.id}'].talk(tl, ${start}, ${duration});` } }
    if (s.move && s.move[a.id]) {
      const m=s.move[a.id];
      animationMarkup += `tl.to(puppets['${a.id}'].outer,{x:${Number(m.x||0)},duration:${Number(m.dur||duration)},ease:'power1.inOut'},${start});`;
    }
  });
  sceneDurations.push({start,duration});
  sceneStart += duration;
  totalDur = sceneStart;
});
const actorCreate = actorDefs.map(a => `puppets['${a.id}']=InkPuppet.createV14(mount,{cx:${a.x},ground:902,boil:'boil',headR:54,strokeWidth:7,color:'${a.color}'}); InkExplainerStyle.enhance(puppets['${a.id}'],{headR:54,strokeWidth:4,characterType:'${a.characterType}'}); puppets['${a.id}'].setPose(POSES.idle); puppets['${a.id}'].place(262,0); puppets['${a.id}'].outer.setAttribute('transform','translate(${a.x},640) scale(${a.scale})'); puppets['${a.id}'].drawIn(tl,{start:0.25}); puppets['${a.id}'].lifeMotion(tl,0,${totalDur});`).join('\n');
const html = `<!doctype html><html lang="hi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><script src="https://cdn.jsdelivr.net/npm/gsap@3.12.5/dist/gsap.min.js"></script>
<script src="ink-theater/ink-theater.js"></script><script src="ink-theater/ink-puppet.js"></script><script src="ink-theater/character-rig-v13.js"></script><script src="ink-theater/mocap/clips.js"></script><script src="ink-theater/timing-rules.js"></script><script src="ink-theater/transitions.js"></script><script src="ink-theater/ink-explainer-style.js"></script><script src="ink-theater/motion-library.js"></script><script src="ink-theater/character-interactions.js"></script><script src="ink-theater/animation-director.js"></script>
<style>@font-face{font-family:'Ink Hindi';src:url('ink-theater/assets/NotoSansDevanagari-Regular.ttf') format('truetype')}@font-face{font-family:'Patrick Hand';src:local('Patrick Hand'),url('ink-theater/assets/patrickhand.ttf')}*{box-sizing:border-box}body{margin:0;background:#111}#root{width:1920px;height:1080px;position:relative;overflow:hidden}.caption{position:absolute;bottom:58px;left:5%;width:90%;text-align:center;font-family:'Ink Hindi','Patrick Hand','Comic Sans MS',sans-serif;font-size:52px;font-weight:bold;color:${defaultStyle.text};text-shadow:2px 2px 0 #fff,-2px -2px 0 #fff,3px 3px 0 #fff;opacity:0;line-height:1.15}.caption:empty{display:none}</style></head><body><div id="root" data-composition-id="main" data-start="0" data-duration="${totalDur.toFixed(2)}" data-width="1920" data-height="1080"><svg id="stage" width="1920" height="1080" viewBox="0 0 1920 1080"><g id="camera" transform="translate(0 0) scale(1)">${sceneMarkup}<g id="mount"></g></g></svg>${captionMarkup}</div>
<script>const POSES=${JSON.stringify(JSON.parse(fs.readFileSync('composition/ink-theater/poses.json','utf8')))};const tl=gsap.timeline({paused:true});const mount=document.getElementById('mount');const puppets={};${actorCreate}${animationMarkup}
document.querySelectorAll('.caption').forEach(c=>{const s=+c.dataset.start,d=+c.dataset.duration;tl.to(c,{opacity:1,duration:.16},s).to(c,{opacity:0,duration:.16},s+d-.16)});window.__timeline=tl;if(new URLSearchParams(location.search).has('play'))tl.play();</script></body></html>`;
fs.mkdirSync('composition',{recursive:true}); fs.writeFileSync('composition/index.html',html);
console.log(`Built ${script.scenes.length} scenes, ${actorDefs.length} actors, ${totalDur.toFixed(1)}s`);
