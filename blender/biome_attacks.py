"""Bake the six Vale bosses with Blender 4.3 -b -P blender/biome_attacks.py.
Pivots in biome-pivots.json follow the native skin palette, in game Y-up space.
Each Action has 3 sections: windup / contact / return. Local pivots, Ry Rx Rz.
"""
from pathlib import Path
import base64, json, math, struct
import bpy
from mathutils import Vector
root=Path(__file__).resolve().parent
rigs=json.loads((root/'biome-pivots.json').read_text())
# Anticipation, first impact and follow-through: chest pitch, yaw, roll,
# elevation, then shoulder pitch / spread / elbow bend on either side.
keys={
'escriba':{
 'ruling':[(.02,.49,-.11,.02,-.45,.3,-.87,-1.74,.25,-.71),
           (.24,-.45,.08,-.04,-.51,.31,-.21,-1.53,-.32,-.15),
           (.16,.32,-.06,-.02,-1.55,-.24,-.13,-.48,.29,-.43)],
 'seal':[(-.17,-.09,.05,.04,-1.91,-.07,-.59,-1.85,-.07,-.72),
         (.25,.15,-.05,-.04,-1.14,-.44,-.23,-1.21,-.42,-.2),
         (-.08,-.1,.03,.01,-1.23,.72,-.5,-1.21,.73,-.49)]},
'colosso':{
 'fault':[(.04,.54,-.09,-.047,-.46,.06,-.69,-1.96,.21,-.62),
          (.68,-.32,.07,-.165,.23,.12,-.46,-1.03,-.24,.09),
          (.49,-.38,.06,-.12,-.07,.21,-.41,-1.36,-.27,-.13)],
 'pincer':[(.04,-.14,.06,-.045,-.73,.75,-.56,-.62,.85,-.52),
           (.25,.03,0,-.07,-1.35,.29,-.41,-1.32,.32,-.47),
           (.36,.06,.02,-.08,-1.58,-.46,-.17,-1.54,-.47,-.22)]},
'fornalha':{
 'kiln':[(.32,-.13,.07,-.094,.19,.07,-1.11,.33,.02,-1.03),
         (-.12,.13,-.04,.023,-1.38,.52,-.64,-1.53,.49,-.58),
         (.095,.22,-.02,-.04,-.59,.68,-.27,-.76,.65,-.39)],
 'anvil':[(-.16,-.44,.115,.01,-1.89,.13,-.66,-.36,.1,-.85),
          (.64,.35,-.10,-.156,-.96,-.21,.08,-1.98,.16,-.53),
          (.65,-.32,.10,-.16,-1.02,-.14,-.04,-1.03,-.21,.06)]},
'matriarca':{
 'roots':[(.14,-.34,.1,-.04,-.23,.19,0,.19,.25,0),
          (-.13,.36,-.1,.07,-1.34,.15,0,-.41,.12,0),
          (-.085,-.36,.095,.04,-.54,.22,0,-1.39,.18,0)],
 'spores':[(-.12,.18,-.07,.045,-1.21,.72,0,-1.34,.68,0),
           (.07,-.07,.04,.024,-.84,.36,0,-.96,.44,0),
           (.24,-.18,.065,-.051,-.68,-.34,0,-.71,-.35,0)]},
'imperatriz':{
 'prism':[(.14,.19,-.05,-.03,-.83,-.29,0,-.91,-.32,0),
          (-.15,-.23,.06,.079,-1.29,.44,0,-1.42,.46,0),
          (-.05,-.1,.01,.045,-.77,.67,0,-.73,.65,0)],
 'mirror':[(.02,.6,-.105,.033,-.22,.15,0,-1.39,.46,0),
           (.16,-.47,.085,-.014,-1.05,.55,0,-1.08,-.37,0),
           (.14,.43,-.085,-.01,-1.16,-.36,0,-.75,.5,0)]},
'artesao':{
 'press':[(.04,.29,-.085,.042,0,0,0,0,0,0),(.21,-.23,.07,-.039,0,0,0,0,0,0),
          (.16,.18,-.07,-.02,0,0,0,0,0,0)],
 'loom':[(-.11,-.45,.11,.061,0,0,0,0,0,0),(.12,.32,-.053,.026,0,0,0,0,0,0),
         (.07,-.36,.09,.012,0,0,0,0,0,0)]}}
# Align each second accent to its delayed damage time within the active section.
accent=dict(ruling=26,seal=27,fault=26,pincer=26,kiln=26,anvil=21,
            roots=26,spores=27,prism=25,mirror=27,press=27,loom=27)
def xyz(rx=0,ry=0,rz=0,x=0,y=0,z=0):
 return (x,y,z,rx,ry,rz,1,1,1)
def pose(name,values):
 pitch,yaw,roll,lift,*arms=values
 q={'torso':xyz(pitch,yaw,roll,y=lift),'head':xyz(-pitch*.55,-yaw*.62,-roll*.58)}
 for i,side in enumerate('LR'):
  sign=2*i-1
  a,s,b=arms[3*i:3*i+3]
  q['arm_'+side]=xyz(a,sign*.16*s,sign*s)
  q['forearm_'+side]=xyz(b,sign*.05*b)
  q['leg_'+side]=xyz(-abs(lift)*.95+sign*yaw*.16,0,sign*.035)
  q['shin_'+side]=xyz(abs(lift)*1.5)
 q['extra']=xyz(-pitch*.43,-yaw*.5,roll*.6,y=lift*.38)
 return q
def sculptor(g,t,move):
 low=g.endswith('2')
 side=1 if '_R' in g else -1
 if move=='press':
  # Offset the four floating fists to follow the four marked impacts.
  strike=16+(2*low+(side>0))*3.55
  load=min(1,t/9)*max(0,min(1,(strike-t)/4))
  power=math.exp(-((t-strike)/3.35)**2)
  return xyz(.63*power-.48*load,-side*.4*power,side*.18*load,
             side*(.13*load+(-.11 if low else .065)*power),
             .18*load-(.09 if low else .38)*power,.51*power-.075*load)
 a=side*(1 if low else -1)
 tension=min(1,t/10)*min(1,(48-t)/14)
 v=math.sin((t-16)*math.pi/11)*tension
 return xyz(-.43*tension,a*.59*v,side*.36*tension,
            side*(.11*tension+.14*v),a*.15*v,.13*tension+.21*tension*math.cos((t-16)*math.pi/11)**2)
bpy.ops.wm.read_factory_settings(use_empty=True)
output={}
for index,(name,moves) in enumerate(keys.items()):
 bpy.ops.object.armature_add(enter_editmode=True,location=(index%3*1.7,index//3*1.9,0))
 obj=bpy.context.object
 obj.name=name
 obj.rotation_euler.x=math.pi/2
 bones=obj.data.edit_bones
 bones.remove(bones[0])
 for group,p in rigs[name].items():
  bone=bones.new(group)
  bone.head=p
  bone.tail=Vector(p)+Vector((0,.13,0))
  parent='arm_'+group[-1] if group.startswith('forearm') else 'leg_'+group[-1] if group.startswith('shin') else 'torso'
  if group!='torso' and not group.startswith('leg'):bone.parent=bones[parent]
 bpy.ops.object.mode_set(mode='OBJECT')
 for bone in obj.pose.bones:bone.rotation_mode='ZXY'
 output[name]={}
 for move,(load,hit,follow) in moves.items():
  action=bpy.data.actions.new(name+' / '+move)
  action.use_fake_user=True
  obj.animation_data_create().action=action
  channels=[]
  for group in rigs[name]:
   trailing=group.startswith(('forearm','extra','head'))
   frames=[0,4,10,12.6,16,17,accent[move],32,39,48]
   poses=[pose(name,v).get(group,xyz()) for v in (load,hit,follow)]
   if name=='artesao' and group.startswith(('arm','hand')):
    frames=[0,5,9,12,14,16,18,19.55,21,23.1,25,26.65,29,32,37,42,48]
    values=[sculptor(group,t,move) if 0<t<48 else xyz() for t in frames]
   else:
    if trailing:frames[2]+=1;frames[3]+=.72
    def weight(v,k):return tuple(base+(a-base)*k for a,base in zip(v,xyz()))
    values=[xyz(),weight(poses[0],.42),poses[0],weight(poses[0],1.045),poses[1],
            weight(poses[1],1.045 if trailing else 1),poses[2],
            weight(poses[2],.86),weight(poses[2],.40),xyz()]
   for h in range(9):
    path=obj.pose.bones[group].path_from_id(['location','rotation_euler','scale'][h//3])
    f=action.fcurves.new(path,index=h%3,action_group=group)
    f.keyframe_points.add(len(frames))
    for pt,t,v in zip(f.keyframe_points,frames,values):
     pt.co=(t+1,v[h])
     pt.interpolation='BEZIER'
     pt.handle_left_type=pt.handle_right_type='AUTO_CLAMPED'
    f.update()
    channels.append(f)
  buf=b''.join(struct.pack('<h',round(f.evaluate(t+1-t//17)*4096)) for t in range(51) for f in channels)
  output[name][move]=base64.b64encode(buf).decode()
scene=bpy.context.scene
scene.frame_end=49
for frame,title in [(1,'Preparação'),(17,'Impacto'),(33,'Recuperação')]:scene.timeline_markers.new(title,frame=frame)
scene.frame_set(11)
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(root/'biome_attacks.blend'),compress=True)
(root.parent/'vale-doom/src/biome-actions.mjs').write_text('// Blender 4.3, biome_attacks.py. Channel order matches native V3.\nexport const BIOME_ACTIONS='+json.dumps(output,indent=1)+';\n')
