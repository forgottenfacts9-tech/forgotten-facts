/* Illustrated prehistoric 2D character styling based on the user's supplied character sheet.
 * The rig remains vector-based so identity, proportions and costume stay consistent. */
(function (root) {
  "use strict";
  var NS = "http://www.w3.org/2000/svg";
  function el(tag, a) { var n=document.createElementNS(NS,tag); if(a) for(var k in a)n.setAttribute(k,a[k]); return n; }
  function enhance(puppet, opts) {
    opts=opts||{};
    var role=String(opts.characterType||"ancient_human").toLowerCase();
    var headR=opts.headR||puppet.headR||54, ink=puppet.ink, pt=puppet.parts;
    var skin="#fffdf8", outline="#171717", tunic="#b7834d", trim="#684326";
    if(role==="modern_narrator"||role==="boy") tunic="#2878bd";
    if(role==="girl") tunic="#bd765e";
    if(role==="hunter"||role==="cave_man") tunic="#98643e";
    if(role==="old_man") tunic="#76563e";
    // Make the head a filled white cartoon head with the same round silhouette in every shot.
    pt.head.setAttribute("fill",skin); pt.head.setAttribute("stroke",outline); pt.head.setAttribute("stroke-width",4.5);
    // Keep limbs bold and connected like the reference sheet.
    [pt.armR,pt.armL,pt.legR,pt.legL].forEach(function(p){p.setAttribute("stroke",outline);p.setAttribute("stroke-width",8);p.setAttribute("stroke-linecap","round");p.setAttribute("stroke-linejoin","round");});
    pt.torso.setAttribute("stroke",outline); pt.torso.setAttribute("stroke-width",4);
    // Filled tunic dynamically follows the shoulder and hip joints.
    var tunicShape=el("path",{fill:tunic,stroke:outline,"stroke-width":4,"stroke-linejoin":"round",class:"character-tunic"});
    var collar=el("path",{fill:"none",stroke:trim,"stroke-width":4,"stroke-linecap":"round"});
    var belt=el("path",{fill:"none",stroke:trim,"stroke-width":7,"stroke-linecap":"round"});
    var hem=el("path",{fill:"none",stroke:trim,"stroke-width":3,"stroke-linecap":"round"});
    var nose=el("path",{fill:"none",stroke:outline,"stroke-width":2.8,"stroke-linecap":"round"});
    var hair=el("path",{fill:role==="old_man"?"#77736c":"#493629",stroke:outline,"stroke-width":3,"stroke-linejoin":"round"});
    var beard=el("path",{fill:"#77736c",stroke:outline,"stroke-width":2.5,"stroke-linejoin":"round"});
    var weapon=el("g",{class:"character-weapon",opacity:(role==="hunter"||role==="cave_man")?"1":"0"});
    weapon.innerHTML='<path d="M0 0 L10 -175" stroke="#76502e" stroke-width="8" stroke-linecap="round"/><path d="M10 -175 L-4 -145 L18 -151 Z" fill="#aeb9c0" stroke="#343434" stroke-width="3"/>';
    // Insert costume behind arms and face, above the torso skeleton.
    ink.insertBefore(tunicShape,pt.armR); ink.insertBefore(collar,pt.armR); ink.insertBefore(belt,pt.armR); ink.insertBefore(hem,pt.armR);
    ink.appendChild(nose); ink.appendChild(hair); ink.appendChild(beard); ink.appendChild(weapon);
    function update(po){
      if(!po.shL||!po.shR||!po.hips||!po.hipL||!po.hipR)return;
      var lx=po.shL[0], rx=po.shR[0], top=(po.shL[1]+po.shR[1])/2+3;
      var hipY=po.hips[1]+30, left=po.hipL[0]-9, right=po.hipR[0]+9;
      var jag=""; for(var i=0;i<=8;i++){var x=right-(right-left)*i/8; jag+=" L "+x.toFixed(1)+" "+(hipY+(i%2?5:-3)).toFixed(1);}
      tunicShape.setAttribute("d","M "+(lx-10)+" "+(top+12)+" Q "+(lx-20)+" "+(top+25)+" "+(left-5)+" "+(hipY-8)+" L "+left+" "+hipY+jag+" L "+(right+5)+" "+(hipY-8)+" Q "+(rx+20)+" "+(top+25)+" "+(rx+10)+" "+(top+12)+" Q 0 "+(top-8)+" "+(lx-10)+" "+(top+12)+" Z");
      collar.setAttribute("d","M "+(lx+13)+" "+(top+2)+" L 0 "+(top+25)+" L "+(rx-13)+" "+(top+2));
      belt.setAttribute("d","M "+(left+4)+" "+(hipY-24)+" Q 0 "+(hipY-18)+" "+(right-4)+" "+(hipY-24));
      hem.setAttribute("d","M "+(left+3)+" "+(hipY+4)+" L "+(right-3)+" "+(hipY+4));
      var h=po.head, hy=h[1]-(headR-46), hx=h[0];
      puppet.face.setAttribute("transform","translate("+hx+","+(hy+182)+") rotate("+Number((po.face||{}).headAngle||0)+" 0 -182)");
      nose.setAttribute("d","M "+(hx+2)+" "+(hy-2)+" q 7 7 0 12");
      if(role==="girl") hair.setAttribute("d","M "+(hx-headR*.72)+" "+(hy-headR*.2)+" Q "+(hx-headR*.8)+" "+(hy-headR*.95)+" "+hx+" "+(hy-headR*.88)+" Q "+(hx+headR*.72)+" "+(hy-headR*.98)+" "+(hx+headR*.82)+" "+(hy-headR*.12)+" Q "+(hx+headR*.4)+" "+(hy-headR*.48)+" "+(hx-headR*.72)+" "+(hy-headR*.2)+" Z");
      else hair.setAttribute("d","");
      beard.setAttribute("d",role==="old_man"?"M "+(hx-headR*.48)+" "+(hy+headR*.12)+" Q "+hx+" "+(hy+headR*1.25)+" "+(hx+headR*.48)+" "+(hy+headR*.12)+" Q "+hx+" "+(hy+headR*.45)+" "+(hx-headR*.48)+" "+(hy+headR*.12)+" Z":"");
      weapon.setAttribute("transform","translate("+(po.shL[0]-30)+" "+(po.shL[1]+75)+") rotate(8)");
    }
    var old=puppet.setPose;
    puppet.setPose=function(po){old.call(this,po);update(po);};
    // Reapply the currently selected pose after adding the new vector layers.
    if(puppet._lastPose) update(puppet._lastPose);
    var oldDraw=puppet.drawIn;
    puppet.drawIn=function(tl,o){var d=oldDraw.call(this,tl,o);[tunicShape,collar,belt,hem,nose,hair,beard,weapon].forEach(function(n){n.style.opacity="0";tl.to(n,{opacity:1,duration:.25},Math.max(0,d-.18));});return d;};
    puppet.characterType=role;
    return puppet;
  }
  root.InkExplainerStyle={enhance:enhance};
})(window);
