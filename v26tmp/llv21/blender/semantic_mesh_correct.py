"""Blender-side single-view semantic projection helper.
Projects mesh vertices into a front orthographic image plane and creates per-label
vertex groups from SAM masks. It is a correction/weighting aid, not guaranteed
true 3D segmentation. Run on a .blend containing imported mesh objects.
"""
import bpy, sys, json, os
from mathutils import Vector

def args():
    a=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
    if len(a)<3: raise SystemExit('Usage: blender -b rigged.blend --python semantic_mesh_correct.py -- original.png semantic_parts.json masks_dir')
    return a[0],a[1],a[2]
image_path, report_path, masks_dir=args()
report=json.load(open(report_path)); image=bpy.data.images.load(os.path.abspath(image_path),check_existing=False)
w,h=image.size; pix=list(image.pixels[:])
# Blender image pixels are RGBA, bottom-up.
def mask_pixels(path):
    im=bpy.data.images.load(os.path.abspath(os.path.join(masks_dir,path)),check_existing=False)
    data=list(im.pixels[:]); mw,mh=im.size
    vals=[]
    for y in range(mh):
        row=[]
        for x in range(mw): row.append(data[(y*mw+x)*4]>.5)
        vals.append(row)
    bpy.data.images.remove(im)
    return vals,mw,mh
meshes=[o for o in bpy.context.scene.objects if o.type=='MESH']
if not meshes: raise RuntimeError('No mesh objects in blend file')
worldverts=[o.matrix_world @ v.co for o in meshes for v in o.data.vertices]
lo=Vector((min(v.x for v in worldverts),min(v.y for v in worldverts),min(v.z for v in worldverts)))
hi=Vector((max(v.x for v in worldverts),max(v.y for v in worldverts),max(v.z for v in worldverts)))
spanx=max(hi.x-lo.x,1e-6); spanz=max(hi.z-lo.z,1e-6)
created=[]
for part in report.get('parts',[]):
    mask,mw,mh=mask_pixels(part['mask']); label=part['name']; assigned=0
    for obj in meshes:
        vg=obj.vertex_groups.get('SEM_'+label) or obj.vertex_groups.new(name='SEM_'+label)
        indices=[]
        for v in obj.data.vertices:
            p=obj.matrix_world @ v.co
            # Front projection: x left-to-right, z bottom-to-top. Y is intentionally ignored.
            px=max(0,min(mw-1,int((p.x-lo.x)/spanx*(mw-1))))
            py=max(0,min(mh-1,int((hi.z-p.z)/spanz*(mh-1))))
            if mask[py][px]: indices.append(v.index)
        if indices:
            vg.add(indices,1.0,'REPLACE'); assigned+=len(indices)
    created.append({'name':label,'assigned_vertices':assigned,'mask_area':part.get('area',0)})
# Preserve all generated semantic groups for manual review; do not delete or auto-cut geometry.
scene=bpy.context.scene
scene['semantic_projection_note']='Single front-view projection only; inspect groups and correct overlaps before animation.'
out=os.path.splitext(bpy.data.filepath)[0]+'_semantic.blend'
bpy.ops.wm.save_as_mainfile(filepath=out)
print(json.dumps({'saved':out,'groups':created,'warning':'Projection groups are candidates, not validated anatomical segmentation.'},indent=2))
