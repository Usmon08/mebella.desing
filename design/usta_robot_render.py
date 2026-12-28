import bpy, math
from mathutils import Vector
from pathlib import Path
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
def mat(name,c,metal=0,rough=.4):
 m=bpy.data.materials.new(name);m.diffuse_color=(*c,1);m.use_nodes=True;n=m.node_tree.nodes.get("Principled BSDF");n.inputs["Base Color"].default_value=(*c,1);n.inputs["Metallic"].default_value=metal;n.inputs["Roughness"].default_value=rough;return m
wood=mat("Oiled European oak",(.43,.21,.075),0,.33)
n=wood.node_tree.nodes;l=wood.node_tree.links;bs=n.get("Principled BSDF")
tc=n.new('ShaderNodeTexCoord');mp=n.new('ShaderNodeVectorMath');mp.operation='MULTIPLY';mp.inputs[1].default_value=(2.5,2.5,23);l.new(tc.outputs['Generated'],mp.inputs[0])
noise=n.new('ShaderNodeTexNoise');noise.inputs['Scale'].default_value=4;noise.inputs['Detail'].default_value=3;noise.inputs['Roughness'].default_value=.7;l.new(mp.outputs[0],noise.inputs['Vector'])
r=n.new('ShaderNodeValToRGB');r.color_ramp.elements[0].position=.2;r.color_ramp.elements[0].color=(.22,.082,.024,1);r.color_ramp.elements[1].position=.78;r.color_ramp.elements[1].color=(.67,.39,.16,1);l.new(noise.outputs['Fac'],r.inputs[0]);l.new(r.outputs['Color'],bs.inputs['Base Color'])
b=n.new('ShaderNodeBump');b.inputs['Strength'].default_value=.12;b.inputs['Distance'].default_value=.024;l.new(noise.outputs['Fac'],b.inputs['Height']);l.new(b.outputs['Normal'],bs.inputs['Normal'])
steel=mat('Brushed titanium',(.35,.38,.40),.78,.29);dark=mat('Graphite rubber',(.025,.033,.038),.1,.42);red=mat('Rust red jacket',(.44,.08,.045),0,.66);denim=mat('Petrol blue workshop overalls',(.045,.16,.20),0,.74);leather=mat('Leather boots and belt',(.13,.06,.026),0,.55);gold=mat('Brass fittings',(.8,.43,.10),.55,.29);yellow=mat('Pencil',(.95,.62,.08),0,.35);pencil=mat('Pencil cedar',(.75,.47,.24));eraser=mat('Eraser',(.65,.23,.20));glass=mat('Lens black glass',(.012,.026,.034),.3,.16);mint=mat('Mint display',(.08,.85,.53),.05,.23)
p=mint.node_tree.nodes.get('Principled BSDF');p.inputs['Emission Color'].default_value=(.035,.7,.25,1);p.inputs['Emission Strength'].default_value=.65
def finish(o,material):
 o.data.materials.append(material)
 for face in o.data.polygons:face.use_smooth=True
 return o
def box(name,pos,dim,material,bevel=.09):
 bpy.ops.mesh.primitive_cube_add(size=1,location=pos);o=bpy.context.object;o.name=name;o.dimensions=dim;bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
 mod=o.modifiers.new('Rounded manufactured edges','BEVEL');mod.width=bevel;mod.segments=5;mod=o.modifiers.new('Weighted normals','WEIGHTED_NORMAL');return finish(o,material)
def ball(name,pos,scale,material):
 bpy.ops.mesh.primitive_uv_sphere_add(segments=32,ring_count=16,location=pos);o=bpy.context.object;o.name=name;o.scale=scale;return finish(o,material)
def cylinder(name,a,b,r,material,verts=48):
 a,b=Vector(a),Vector(b);d=b-a;bpy.ops.mesh.primitive_cylinder_add(vertices=verts,radius=r,depth=d.length,location=(a+b)/2);o=bpy.context.object;o.name=name;o.rotation_euler=d.to_track_quat('Z','Y').to_euler();mod=o.modifiers.new('Edge chamfer','BEVEL');mod.width=min(.025,r*.18);mod.segments=3;o.modifiers.new('Normals','WEIGHTED_NORMAL');return finish(o,material)
def curve(name,pts,width,material):
 data=bpy.data.curves.new(name,'CURVE');data.dimensions='3D';data.bevel_depth=width;data.bevel_resolution=4;s=data.splines.new('POLY');s.points.add(len(pts)-1)
 for p,v in zip(s.points,pts):p.co=(*v,1)
 o=bpy.data.objects.new(name,data);bpy.context.collection.objects.link(o);data.materials.append(material);return o
# work boots / articulated metal knees and practical overalls
for x in (-.28,.28):
 box('Toe boot',(x,-.13,.16),(.43,.68,.30),leather,.10);box('Rubber sole',(x,-.13,.06),(.45,.70,.09),dark,.035)
 cylinder('Lower leg',(x,0,.29),(x,0,.67),.16,denim)
 ball('Knee bearing',(x,0,.68),(.18,.18,.18),steel)
 cylinder('Upper leg',(x,0,.69),(x,0,1.16),.18,denim)
box('Overall hips',(0,0,1.19),(.86,.56,.34),denim,.12);box('Jacket',(0,0,1.63),(.94,.60,.82),red,.15)
box('Overall bib',(0,-.326,1.58),(.65,.11,.55),denim,.07)
for x in (-.27,.27):
 box('Overall strap',(x,-.322,1.91),(.15,.10,.32),denim,.035);cylinder('Rivet',(x,-.386,1.78),(x,-.41,1.78),.052,gold)
box('Chest pocket',(0,-.401,1.54),(.30,.055,.21),denim,.025)
box('Tool belt',(0,-.018,1.23),(.91,.61,.12),leather,.03);box('Belt buckle',(0,-.337,1.23),(.19,.07,.145),gold,.025);box('Pocket tool pouch',(-.35,-.34,1.11),(.23,.20,.30),leather,.05);box('Tape measure',(.37,-.34,1.19),(.23,.17,.23),yellow,.05)
# oak head with friendly face, goggle lenses and pencil
cylinder('Neck',(0,0,1.99),(0,0,2.25),.15,steel)
box('Oak head',(0,0,2.61),(1.25,.83,.79),wood,.14)
for x in (-.315,.315):
 cylinder('Goggle mount',(x,-.385,2.67),(x,-.48,2.67),.253,dark)
 cylinder('Brushed goggle ring',(x,-.48,2.67),(x,-.555,2.67),.243,steel)
 cylinder('Deep lens',(x,-.553,2.67),(x,-.568,2.67),.198,glass)
 ball('Friendly illuminated eye',(x,-.572,2.67),(.087,.035,.112),mint)
 ball('Eye reflection',(x-.026,-.604,2.714),(.023,.018,.023),mat('Soft reflection',(.85,.95,1),.1,.15))
for x in (-.66,.66):cylinder('Ear bearing',(x*.9,0,2.59),(x*1.15,0,2.59),.16,steel)
curve('Smile',[(i*.025,-.419,2.35+.036*(i/5)**2)for i in range(-5,6)],.021,leather)
cylinder('Pencil shaft',(.73,.01,2.46),(.96,.01,3.06),.053,yellow);cylinder('Pencil ferrule',(.95,.01,3.03),(.98,.01,3.12),.057,steel);cylinder('Pencil eraser',(.98,.01,3.12),(1.018,.01,3.21),.053,eraser)
# jointed arms, relaxed left and right friendly raised hand
def arm(shoulder,elbow,wrist,wave=False):
 ball('Shoulder joint',shoulder,(.19,.19,.19),steel);cylinder('Upper sleeve',shoulder,elbow,.154,red);ball('Elbow',elbow,(.14,.14,.14),steel);cylinder('Forearm sleeve',elbow,wrist,.135,red);ball('Wrist joint',wrist,(.112,.112,.112),steel)
 hand=Vector(wrist)+Vector((.03,-.04,.14 if wave else -.12));box('Glove palm',hand,(.22,.19,.23),steel,.06)
 for i in range(4):
  x=hand.x+(i-1.5)*.055;z=hand.z+(.12 if wave else -.11);ball('Finger',(x,hand.y,z),(.036,.06,.093 if wave else .052),steel)
 ball('Thumb',(hand.x-.12,hand.y-.025,hand.z+.025),(.065,.07,.085),steel)
arm((-.53,0,1.77),(-.73,-.02,1.49),(-.69,-.08,1.25))
arm((.53,0,1.77),(.84,-.04,1.95),(.99,-.10,2.28),True)
# Camera and photographic lights
sc=bpy.context.scene
sc.render.engine='CYCLES';sc.cycles.samples=64;sc.cycles.use_denoising=False
sc.render.resolution_x=512;sc.render.resolution_y=512;sc.render.resolution_percentage=100;sc.render.film_transparent=True
sc.render.image_settings.file_format='PNG';sc.render.image_settings.color_mode='RGBA'
sc.world.color=(.25,.25,.25)
def area(name,loc,power,color,size):
 bpy.ops.object.light_add(type='AREA',location=loc);o=bpy.context.object;o.name=name;o.data.energy=power;o.data.color=color;o.data.shape='DISK';o.data.size=size;o.rotation_euler=(Vector((0,0,1.7))-o.location).to_track_quat('-Z','Y').to_euler()
area('Warm softbox',(-3,-4,6),430,(1,.83,.64),4);area('Cool fill',(3,-3,4),320,(.68,.83,1),3);area('Rim',(1,3,5),600,(1,.76,.46),3)
bpy.ops.object.camera_add(location=(3,-8.8,3.65));cam=bpy.context.object;cam.rotation_euler=(Vector((.12,0,1.60))-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.type='ORTHO';cam.data.ortho_scale=3.75;sc.camera=cam
sc.render.filepath='/tmp/usta-robot-r3.png';bpy.ops.wm.save_as_mainfile(filepath=str(Path.cwd()/'design/usta_robot.blend'));bpy.ops.render.render(write_still=True)
