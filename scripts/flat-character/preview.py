from PIL import Image, ImageDraw
import importlib.util, math
spec=importlib.util.spec_from_file_location("g","gen.py")
# re-use geometry by exec without writing svg again
src=open("gen.py").read().split("manifest={}")[0]
ns={}; exec(src,ns)
POSES,INK,SKIN,ACC=ns["POSES"],ns["INK"],ns["SKIN"],ns["ACC"]
def hexc(h): return tuple(int(h[i:i+2],16) for i in (1,3,5))
S=2  # supersample
def thick(d,a,b,w,col):
    d.line([(a[0]*S,a[1]*S),(b[0]*S,b[1]*S)],fill=col,width=int(w*S))
    r=w*S/2
    for x,y in (a,b): d.ellipse([x*S-r,y*S-r,x*S+r,y*S+r],fill=col)
def limb(d,pts,):
    for a,b in zip(pts,pts[1:]):
        thick(d,a,b,26,hexc(INK)); 
    for a,b in zip(pts,pts[1:]):
        thick(d,a,b,16,hexc(SKIN))
def pathq(d,p0,c,p1,fill,outline,ow):
    pts=[]
    for i in range(41):
        t=i/40; x=(1-t)**2*p0[0]+2*(1-t)*t*c[0]+t*t*p1[0]; y=(1-t)**2*p0[1]+2*(1-t)*t*c[1]+t*t*p1[1]; pts.append((x*S,y*S))
    return pts
def draw_pose(name,p):
    im=Image.new("RGB",(200*S,400*S),(255,255,255)); d=ImageDraw.Draw(im)
    for a in p["arms"]: limb(d,[(x,y) for x,y in a])
    for l in p["legs"]: limb(d,[(x,y) for x,y in l])
    # torso: bean path approximated as polygon from quadratic segments
    pts=[]
    segs=[((62,132),(100,118),(138,132)),((138,132),(150,200),(136,252)),((136,252),(100,266),(64,252)),((64,252),(50,200),(62,132))]
    for p0,c,p1 in segs: pts+=pathq(d,p0,c,p1,None,None,None)
    d.polygon(pts,fill=hexc(ACC),outline=hexc(INK),width=6*S)
    d.ellipse([60*S,40*S,140*S,120*S],fill=hexc(SKIN),outline=hexc(INK),width=6*S)
    for ex in (88,112): d.ellipse([(ex-5)*S,(78-5)*S,(ex+5)*S,(78+5)*S],fill=hexc(INK))
    mouth=[(88,92),(100,102),(112,92)] if p["face"] in("calm","determined") else [(90,96),(110,96)]
    d.line([(x*S,y*S) for x,y in mouth],fill=hexc(INK),width=4*S,joint="curve")
    return im.resize((200,400),Image.LANCZOS)
ims=[draw_pose(n,p) for n,p in POSES.items()]
sheet=Image.new("RGB",(200*len(ims),400),(255,255,255))
for i,im in enumerate(ims): sheet.paste(im,(200*i,0))
sheet.save("out/sheet.png"); print("saved")
