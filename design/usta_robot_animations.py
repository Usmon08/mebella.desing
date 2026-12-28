# Original 3D model and five animation poses, rendered transparent for mobile.
import bpy, math, os, random
from pathlib import Path
from mathutils import Vector
source=Path('design/usta_robot_render.py').read_text()
exec(source.split("arm((-.53,0,1.77),")[0])
body=list(bpy.context.scene.objects)
# use the same lighting/camera definition as the approved robot
exec(source[source.index('# Camera and photographic lights'):source.index("sc.render.filepath=")])
sc.render.resolution_x=352;sc.render.resolution_y=352
sc.cycles.samples=20;sc.cycles.use_denoising=False;sc.cycles.seed=12
white=mat('Ivory drafting paper',(.88,.91,.92),0,.77)
ink=mat('Blueprint ink',(.012,.095,.25),0,.6)
blade=mat('Tape yellow',(.96,.73,.11),.12,.45)
confetti=[gold,red,mint,denim,white]
root=Path('/tmp/usta-r4-frames');root.mkdir(exist_ok=True)
def position_camera(target,scale):
 cam.location=(2.6,-9.5,4.0);cam.rotation_euler=(Vector(target)-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.ortho_scale=scale
# keep original body positions for jumping
base={o.name:o.location.copy() for o in body}
fixed=set(bpy.context.scene.objects)
def reset():
 for o in list(sc.objects):
  if o not in fixed:bpy.data.objects.remove(o,do_unlink=True)
 for o in body:o.location=base[o.name]
def arms(left,right):
 arm((-.53,0,1.77),left[0],left[1],left[2] if len(left)>2 else False)
 arm((.53,0,1.77),right[0],right[1],right[2] if len(right)>2 else False)
def outline(points,progress):
 count=max(0,min(len(points)-1,progress));whole=int(count);pts=points[:whole+1]
 if whole<len(points)-1 and count>whole:pts=pts+[tuple(Vector(points[whole]).lerp(Vector(points[whole+1]),count-whole))]
 if len(pts)>1:curve('Drawing line',pts,.014,ink)
N=16
for state in ['help','design','cabinet','measure','ready']:
 d=root/state;d.mkdir(exist_ok=True)
 for i in range(N):
  reset();t=i/N;phase=2*math.pi*t;s=math.sin(phase)
  if state=='help':
   position_camera((.07,0,1.65),3.72)
   arms(((-.73,-.02,1.49),(-.69,-.08,1.25)),((.83,-.04,1.98),(1.00+.18*s,-.13,2.44+.06*math.cos(phase)),True))
  elif state=='design':
   position_camera((.05,-.18,1.64),3.90)
   # Slanted drafting stand and a frontal blueprint.  Pencil moves along blueprint edge.
   box('Drawing board',(.02,-.72,1.15),(1.40,.12,.90),wood,.045)
   box('Plan sheet',(.02,-.799,1.15),(1.23,.02,.76),white,.008)
   box('Board foot',(.02,-.68,.54),(1.45,.40,.12),steel,.04)
   for x in (-.60,.64):cylinder('Board leg',(x,-.64,.56),(x,-.62,.11),.045,steel)
   points=[(-.43,-.818,.91),(-.43,-.818,1.42),(.44,-.818,1.42),(.44,-.818,.91),(-.43,-.818,.91),(-.43,-.818,1.17),(.44,-.818,1.17),(.02,-.818,1.17),(.02,-.818,1.42)]
   prog=min(len(points)-1,t/0.85*(len(points)-1))
   outline(points,prog)
   a=min(int(prog),len(points)-2);tip=Vector(points[a]).lerp(Vector(points[a+1]),prog-a)
   # wrist above and to the right of tip, pencil chevron lies on plane
   wrist=tip+Vector((.15,-.17,.21))
   arms(((-.76,-.34,1.5),(-.60,-.86,1.42)),((.70,-.30,1.62),tuple(wrist),False))
   butt=tip+Vector((.23,-.20,.38));shaft=tip+Vector((.045,-.037,.073))
   cylinder('Drawing pencil',tuple(shaft),tuple(butt),.033,yellow);cylinder('Graphite point',tuple(tip),tuple(shaft),.018,dark)
  elif state=='cabinet':
   position_camera((.52,-.06,1.62),4.25)
   # Small cabinet; actual panels, door split and metal handles.
   px=1.37
   box('Cabinet left',(px-.40,0,.67),(.075,.67,1.27),wood,.02)
   box('Cabinet right',(px+.40,0,.67),(.075,.67,1.27),wood,.02)
   box('Cabinet top',(px,0,1.32),(.88,.69,.10),wood,.02)
   box('Cabinet bottom',(px,0,.10),(.88,.69,.12),wood,.02)
   box('Cabinet back',(px,.305,.68),(.78,.06,1.17),wood,.01)
   for dx in (-.20,.20):box('Cabinet door',(px+dx,-.351,.70),(.385,.065,1.10),wood,.025)
   for dx in (-.075,.075):cylinder('Cabinet pull',(px+dx,-.393,.65),(px+dx,-.393,.83),.018,steel)
   # Rising and falling hammer, head meets top on downstroke.
   lift=(1+math.cos(phase*2))/2
   wrist=(.94,-.34,1.43+.57*lift)
   arms(((-.73,-.10,1.48),(-.68,-.20,1.24)),((.73,-.13,1.77),wrist,False))
   basep=Vector(wrist)+Vector((.04,-.03,-.07));head=Vector((1.40,-.22,1.41+.79*lift))
   cylinder('Hammer handle',tuple(basep),tuple(head),.042,leather)
   h=box('Hammer steel head',tuple(head),(.33,.17,.17),steel,.035);h.rotation_euler[1]=-.18*lift
   cylinder('Nail',(1.38,-.23,1.37),(1.38,-.23,1.43-.025*(1-lift)),.018,steel)
   if lift<.16:
    for j in range(5):
     theta=math.pi*(j+1)/6;ball('Impact spark',(1.42+.13*math.cos(theta),-.35,1.42+.14*math.sin(theta)),(.025,.025,.025),gold)
  elif state=='measure':
   position_camera((.02,-.1,1.68),3.85)
   end=.10+.99*(1-math.cos(phase))/2
   arms(((-.75,-.22,1.49),(-.61,-.54,1.34)),((.68,-.18,1.58),(end,-.55,1.34),False))
   box('Tape housing',(-.68,-.69,1.35),(.29,.22,.27),yellow,.07)
   box('Tape housing inset',(-.68,-.81,1.35),(.19,.026,.17),dark,.022)
   start=-.51;length=end-start
   box('Tape blade',((start+end)/2,-.715,1.35),(length,.034,.09),blade,.006)
   for j in range(int(length/.074)+1):
    x=start+j*.074
    box('Tape graduation',(x,-.737,1.36),(.009,.008,.060 if j%5==0 else .030),dark,.001)
   box('Tape hook',(end,-.718,1.34),(.042,.066,.13),steel,.006)
  elif state=='ready':
   position_camera((0,0,1.93),4.42)
   jump=.32*max(0,math.sin(phase))**1.4
   arms(((-.80,-.05,2.00),(-1.10,-.12,2.42),True),((.79,-.05,2.03),(1.10,-.12,2.45),True))
   for o in sc.objects:
    if o in body or o not in fixed:o.location.z+=jump
   rng=random.Random(42)
   for j in range(24):
    x=rng.uniform(-1.6,1.6)+.06*math.sin(phase+j);y=rng.uniform(-.7,.55);z=3.45-((t+rng.random())%1)*2.5
    c=box('Confetti',(x,y,z),(.065,.026,.12),confetti[j%5],.003);c.rotation_euler=(phase+j,phase*.6+j,phase+j*.4)
  sc.render.filepath=str(d/f'{i:02}.png');bpy.ops.render.render(write_still=True)
 print('STATE DONE',state,flush=True)
