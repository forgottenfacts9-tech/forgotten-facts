/* V13 articulated vector rig. Independent SVG layers/joints; artwork is procedural fallback,
   not a pixel-perfect extraction of hidden parts from the flattened reference sheet. */
(function(root){'use strict';
 const NS='http://www.w3.org/2000/svg';
 const el=(tag,a={})=>{const n=document.createElementNS(NS,tag);Object.keys(a).forEach(k=>n.setAttribute(k,a[k]));return n;};
 function create(mount,opt={}){
  const skin=opt.skin||'#f3d4ae', cloth=opt.cloth||'#b8793e', ink=opt.ink||'#211d1a';
  const svg=el('g',{class:'v13-character-rig', 'data-rig-version':'13'}); mount.appendChild(svg);
  const layers={}; const group=(name,parent=svg)=>{const g=el('g',{'data-layer':name});parent.appendChild(g);layers[name]=g;return g;};
  const line=(p1,p2,w=17,color=skin)=>el('path',{d:`M${p1[0]} ${p1[1]} L${p2[0]} ${p2[1]}`,fill:'none',stroke:color,'stroke-width':w,'stroke-linecap':'round','stroke-linejoin':'round'});
  const joint=(p,r=9)=>el('circle',{cx:p[0],cy:p[1],r,fill:skin,stroke:ink,'stroke-width':3});
  const rootG=group('root');
  const pelvis=group('pelvis',rootG); pelvis.appendChild(el('path',{d:'M-28 2 Q0 -10 28 2 L24 34 Q0 44 -24 34Z',fill:cloth,stroke:ink,'stroke-width':4}));
  const torso=group('torso',rootG); torso.appendChild(el('path',{d:'M-25 -78 Q0 -91 25 -78 L30 8 Q0 23 -30 8Z',fill:cloth,stroke:ink,'stroke-width':4}));
  const neck=group('neck',rootG); neck.appendChild(el('path',{d:'M-9 -91 L9 -91 L10 -75 L-10 -75Z',fill:skin,stroke:ink,'stroke-width':3}));
  const head=group('head',rootG); head.appendChild(el('circle',{cx:0,cy:-119,r:34,fill:skin,stroke:ink,'stroke-width':4}));
  const face=group('face',head); const eyes=group('eyes',face); eyes.appendChild(el('ellipse',{cx:-12,cy:-124,rx:3.5,ry:5,fill:ink}));eyes.appendChild(el('ellipse',{cx:12,cy:-124,rx:3.5,ry:5,fill:ink}));
  const brows=group('brows',face);brows.appendChild(el('path',{d:'M-21 -135 Q-12 -140 -5 -135 M5 -135 Q12 -140 21 -135',fill:'none',stroke:ink,'stroke-width':3,'stroke-linecap':'round'}));
  const mouth=el('path',{d:'M-11 -105 Q0 -99 11 -105',fill:'none',stroke:ink,'stroke-width':3,'stroke-linecap':'round'});face.appendChild(mouth);
  const speechMouth=el('path',{d:'M-11 -105 Q0 -103 11 -105',fill:'none',stroke:ink,'stroke-width':3,'stroke-linecap':'round',opacity:0});face.appendChild(speechMouth);
  const limbs={};
  function arm(side){const s=side==='L'?-1:1, sh=group('arm-'+side,rootG), upper=group('upper-arm-'+side,sh), lower=group('forearm-'+side,sh), hand=group('hand-'+side,sh);
   upper.appendChild(line([s*25,-72],[s*43,-35],15,skin));upper.appendChild(joint([s*43,-35],7));lower.appendChild(line([s*43,-35],[s*47,0],13,skin));
   hand.appendChild(el('circle',{cx:s*47,cy:4,r:7,fill:skin,stroke:ink,'stroke-width':2.5}));
   const fingers=[];for(let i=0;i<5;i++){const f=el('path',{d:`M${s*47} 5 q${s*(i-2)*2} 9 ${s*(i-2)*3} 17`,fill:'none',stroke:ink,'stroke-width':2.5,'stroke-linecap':'round'});hand.appendChild(f);fingers.push(f);}
   limbs['arm'+side]={group:sh,upper,lower,hand,fingers}; }
  function leg(side){const s=side==='L'?-1:1,g=group('leg-'+side,rootG),thigh=group('thigh-'+side,g),shin=group('shin-'+side,g),foot=group('foot-'+side,g);thigh.appendChild(line([s*15,31],[s*20,79],19,skin));thigh.appendChild(joint([s*20,79],7));shin.appendChild(line([s*20,79],[s*22,126],15,skin));foot.appendChild(el('path',{d:`M${s*22} 126 q${s*12} 7 ${s*24} 3`,fill:'none',stroke:ink,'stroke-width':9,'stroke-linecap':'round'}));limbs['leg'+side]={group:g,thigh,shin,foot};}
  arm('L');arm('R');leg('L');leg('R');
  function setExpression(name){const paths={neutral:'M-11 -105 Q0 -103 11 -105',happy:'M-13 -108 Q0 -92 13 -108',sad:'M-12 -99 Q0 -111 12 -99',surprised:'M-5 -106 a5 7 0 1 0 10 0 a5 7 0 1 0 -10 0',angry:'M-12 -103 Q0 -112 12 -103',laugh:'M-14 -109 Q0 -87 14 -109'};mouth.setAttribute('d',paths[name]||paths.neutral);brows.setAttribute('transform',name==='angry'?'translate(0 3) rotate(8)':'');eyes.setAttribute('transform',name==='sad'?'translate(0 2)':'');}
  function setEyeState(state){const ry=state==='closed'?1:state==='narrow'?2.3:state==='wide'?6.5:5;eyes.querySelectorAll('ellipse').forEach(e=>e.setAttribute('ry',ry));}
  function setBrowState(state){const value=state==='raised'?'translate(0 -5)':state==='furrowed'?'translate(0 2) rotate(8 0 -135)':'';brows.setAttribute('transform',value);}
  function pose(p={}){['armL','armR','legL','legR'].forEach(k=>{const l=limbs[k];if(!l)return;const v=p[k]||{};const px=v.pivotX!=null?v.pivotX:(k==='armL'?-25:(k==='armR'?25:(k==='legL'?-15:15)));const py=v.pivotY!=null?v.pivotY:(k.startsWith('arm')?-72:31);l.group.setAttribute('transform',`rotate(${v.angle||0} ${px} ${py})`);if(k.startsWith('arm')){l.lower.setAttribute('transform',`rotate(${v.elbow||0} ${k==='armL'?-43:43} -35)`);l.hand.setAttribute('transform',`rotate(${v.wrist||0} ${k==='armL'?-47:47} 0)`);(v.fingers||[]).forEach((a,i)=>l.fingers[i].setAttribute('transform',`rotate(${a} ${k==='armL'?-47:47} 5)`));}else l.shin.setAttribute('transform',`rotate(${v.knee||0} ${k==='legL'?-20:20} 79)`);});
   if(p.head!=null)head.setAttribute('transform',`rotate(${p.head} 0 -119)`);if(p.torso!=null)torso.setAttribute('transform',`rotate(${p.torso})`);if(p.expression)setExpression(p.expression);if(p.x!=null||p.y!=null)svg.setAttribute('transform',`translate(${p.x||0} ${p.y||0})`);}
  function animate(tl,action,start=0,duration=1){const frames={walk:[{armL:{angle:28,elbow:8},armR:{angle:-28,elbow:8},legL:{angle:-28,knee:12},legR:{angle:28,knee:12}},{armL:{angle:-28},armR:{angle:28},legL:{angle:28,knee:12},legR:{angle:-28,knee:12}}],run:[{armL:{angle:48,elbow:35},armR:{angle:-48,elbow:35},legL:{angle:-48,knee:35},legR:{angle:48,knee:35}},{armL:{angle:-48,elbow:35},armR:{angle:48,elbow:35},legL:{angle:48,knee:35},legR:{angle:-48,knee:35}}],jump:[{legL:{angle:-25,knee:30},legR:{angle:25,knee:30},armL:{angle:-130},armR:{angle:130} }],idle:[{}]};const f=frames[action]||frames.idle;f.forEach((v,i)=>tl.to({}, {duration:duration/f.length,onStart:()=>pose(v)},start+i*duration/f.length));return this;}
  return {svg,layers,limbs,head,face,mouth,speechMouth,setExpression,setEyeState,setBrowState,pose,animate};
 }
 // Simple geometric contact checks + timeline response. Collision is approximate 2D bounding-circle physics.
 function collide(a,b,opts={}){const dx=(a.x||0)-(b.x||0),dy=(a.y||0)-(b.y||0),r=(opts.radiusA||42)+(opts.radiusB||42),hit=dx*dx+dy*dy<=r*r;return {hit,penetration:hit?r-Math.sqrt(dx*dx+dy*dy):0,normal:hit?{x:dx/(Math.hypot(dx,dy)||1),y:dy/(Math.hypot(dx,dy)||1)}:null};}
 function impact(tl,elA,elB,opts={}){if(!tl||!elA||!elB)return false;const c=collide(opts.a||{},opts.b||{},opts);if(!c.hit)return false;const t=opts.start||0,d=opts.duration||.22;tl.to(elA,{x:(c.normal.x||1)*12,rotation:(c.normal.x||1)*-8,duration:d,yoyo:true,repeat:1},t);tl.to(elB,{x:(c.normal.x||1)*-9,rotation:(c.normal.x||1)*7,duration:d,yoyo:true,repeat:1},t);return true;}
 root.InkRigV13={create,collide,impact};
})(window);
