import json
# Flat-vector hero rig: bean body, dot eyes, thick round-capped limbs (viewBox 200x400)
INK="#1d1d1f"; SKIN="#f4efe6"; ACC="#f5a623"
def limb(pts):
    d="M"+" L".join(f"{x} {y}" for x,y in pts)
    return f'<path d="{d}" fill="none" stroke="{INK}" stroke-width="26" stroke-linecap="round" stroke-linejoin="round"/><path d="{d}" fill="none" stroke="{SKIN}" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"/>'
def face(kind):
    if kind=="determined":
        brows=f'<path d="M80 62 L96 68 M120 62 L104 68" stroke="{INK}" stroke-width="4" stroke-linecap="round"/>'
        mouth=f'<path d="M88 92 Q100 98 112 92" fill="none" stroke="{INK}" stroke-width="4" stroke-linecap="round"/>'
    elif kind=="tired":
        brows=f'<path d="M80 66 L96 66 M104 66 L120 66" stroke="{INK}" stroke-width="3" stroke-linecap="round"/>'
        mouth=f'<path d="M90 96 L110 96" stroke="{INK}" stroke-width="4" stroke-linecap="round"/>'
    elif kind=="sad":
        brows=f'<path d="M80 66 L96 60 M104 60 L120 66" stroke="{INK}" stroke-width="3" stroke-linecap="round"/>'
        mouth=f'<path d="M88 100 Q100 92 112 100" fill="none" stroke="{INK}" stroke-width="4" stroke-linecap="round"/>'
    else:  # calm/smile
        brows=""
        mouth=f'<path d="M88 92 Q100 102 112 92" fill="none" stroke="{INK}" stroke-width="4" stroke-linecap="round"/>'
    eyes=f'<circle cx="88" cy="78" r="5" fill="{INK}"/><circle cx="112" cy="78" r="5" fill="{INK}"/>'
    return brows+eyes+mouth
TORSO=f'<path d="M62 132 Q100 118 138 132 Q150 200 136 252 Q100 266 64 252 Q50 200 62 132Z" fill="{ACC}" stroke="{INK}" stroke-width="6"/>'
HEAD=f'<circle cx="100" cy="80" r="40" fill="{SKIN}" stroke="{INK}" stroke-width="6"/>'
POSES={
 "stand":dict(arms=[[(72,142),(60,210)],[(128,142),(140,210)]],legs=[[(88,252),(84,350)],[(112,252),(116,350)]],face="calm"),
 "walk":dict(arms=[[(72,142),(52,200)],[(128,142),(150,190)]],legs=[[(88,252),(70,346)],[(112,252),(132,350)]],face="determined"),
 "run":dict(arms=[[(72,142),(56,168),(74,128)],[(128,142),(150,120),(136,96)]],legs=[[(88,252),(64,300),(56,340)],[(112,252),(140,284),(158,276)]],face="determined"),
 "sit":dict(arms=[[(72,142),(64,210)],[(128,142),(136,210)]],legs=[[(88,252),(150,256),(150,340)],[(112,252),(160,262),(160,340)]],face="tired"),
 "punch":dict(arms=[[(72,142),(92,150),(160,146)],[(128,142),(116,166),(104,140)]],legs=[[(88,252),(78,340)],[(112,252),(124,340)]],face="determined"),
 "climb":dict(arms=[[(72,142),(80,96),(92,60)],[(128,142),(144,104),(124,70)]],legs=[[(88,252),(72,306),(60,340)],[(112,252),(140,300),(150,262)]],face="determined"),
}
manifest={}
import os
os.makedirs("out",exist_ok=True)
for name,p in POSES.items():
    body="".join(limb(a) for a in p["arms"])+"".join(limb(l) for l in p["legs"])+TORSO+HEAD+face(p["face"])
    svg=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 400" width="200" height="400">{body}</svg>'
    open(f"out/hero_{name}.svg","w").write(svg)
    manifest[name]={"file":f"characters/flat/hero_{name}.svg","viewBox":[200,400],"anchor":{"x":100,"yFeet":350}}
json.dump(manifest,open("out/manifest.json","w"),indent=2)
print("ok",list(POSES))
