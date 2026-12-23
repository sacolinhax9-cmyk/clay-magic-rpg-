"""Blender 4.3: restore the authored control tracks and bake the new attacks.
Run in this checkout with blender -b -P blender/combate_rapido.py.
The reference commit keeps a second bake from compounding the edits.
"""
from pathlib import Path
import bpy, json, base64, subprocess, math
import numpy as np
root=Path(__file__).resolve().parents[1]
import sys
sys.path.insert(0,str(root/"blender"))
from golpes import tracks
file='vale-doom/src/blender-motion-v3-data.mjs'
source=subprocess.check_output(['git','show','1df06118cdb24ef90450b57c47978bd14be15ae7:'+file],cwd=root).decode()
header,body=source.split('=',1)
data=json.loads(body.strip().rstrip(';'))
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.render.fps=30
# Time maps from preparation, contact and recoil to the source motion.
# Heavy attacks hang at the apex. Casts snap open. Thrusts lead with the chest.
beats={
 'slam':(.83,.26,.036),'volley':(.67,.19,.018),'family':(.74,.22,.022),
 'eruption':(.78,.31,.03),'lunge':(.71,.24,.028),'cast':(.68,.22,.02),
 'titan-sweep':(.77,.32,.017),'titan-fissure':(.8,.26,.021),
 'titan-boulder':(.71,.22,.012),'titan-charge':(.67,.28,.019)}
# Timing study: Higgsfield Fighting library 92/93/105 (loaded changes
# of lead), 125/127 (charged holds), 128 (wide shoulder arc). Keep the
# original Clay poses, exact impact keys and 17 samples per combat phase.
def lead_in(src,move,t,delay):
 # Reach guard early, hold the silhouette, then use several samples for
 # the arc. The old source covers most of a sweep in a single interval.
 start={'titan-sweep':.61,'titan-charge':.68,'slam':.69,
        'eruption':.71,'volley':.72,'cast':.73,'family':.72,'lunge':.695}[move]
 start+=delay*.68
 load=.42 if move in ('slam','eruption','cast','volley','family') else .53
 if t<=start:
  index=np.interp(t,[0,load,start],[0,10.4,13])
  return np.interp(index,np.arange(17),src)
 f=(t-start)/(1-start)
 f=f*f*(3-2*f)
 return src[13]+(src[16]-src[13])*f

for index,(name,model) in enumerate(data.items()):
 bpy.ops.object.armature_add(enter_editmode=True,location=(index%5*2,index//5*2,0))
 obj=bpy.context.object;obj.name=name;arm=obj.data
 arm.edit_bones.remove(arm.edit_bones[0])
 for i,g in enumerate(model['groups']):
  bone=arm.edit_bones.new(g);bone.head=(i*.1,0,0);bone.tail=(i*.1,0,.22)
 bpy.ops.object.mode_set(mode='OBJECT')
 for bone in obj.pose.bones:bone.rotation_mode='ZXY'
 anim=obj.animation_data_create()
 for move,encoded in model['attack'].items():
  action=bpy.data.actions.new(name+' / '+move);action.use_fake_user=True;anim.action=action
  slime=name=='slime';length,width=(65,6) if slime else (51,9)
  original=np.frombuffer(base64.b64decode(encoded),dtype='<i2').reshape(length,-1,width)/4096.
  result=original.copy()
  authored=tracks(name,move)
  for i,g in enumerate(model['groups']):
   for h in range(width):
    samples=original[:,i,h]
    if not np.ptp(samples) and not slime and g not in authored:continue
    prop,channel=divmod(h+(3 if slime else 0),3)
    path=obj.pose.bones[g].path_from_id(['location','rotation_euler','scale'][prop])
    curve=action.fcurves.new(path,index=channel,action_group=g)
    if g in authored:
     # Author a single continuous curve and share boundary samples.
     frames=[0]+[t for t,v in authored[g]]+[48]
     values=[samples[0]]+[v[h] for t,v in authored[g]]+[samples[-1]]
    elif slime:
     # Keep launch and landing on the gameplay clock, add a second compression.
     frames=[0,5,12,16,19,24,32,40,44,47,50,55,60,64]
     vals=np.interp(frames,[0,12,19,32,47,50,55,64],[0,14,19,32,47,51,54,64])
     values=np.interp(vals,np.arange(65),samples)
     if prop==2:values+=np.array([0,0,1,.48,0,0,0,0,0,1,-.46,.1,0,0])*(-.044 if channel==1 else .022)
     for k in (19,47):
      values[frames.index(k)]=1 if prop==2 else 0
    else:
     apex,recoil,weight=beats[move]
     frames=[];values=[]
     delay=.045 if g.startswith(('head','forearm','extra','wing')) else -.024 if g=='torso' else 0
     socket=move in ('titan-boulder','titan-fissure')
     if socket:delay=0
     for phase in range(3):
      src=samples[17*phase:17*phase+17]
      for k in (range(17) if phase==0 and not socket else [0,2,4,6,8,10,12,13,14,15,16]):
       t=k/16
       warp=[-.19,.17,-.12][phase]-delay
       if phase==0:warp+=.69-apex
       if phase==1:warp+=.23-recoil
       u=t+warp*math.sin(math.pi*t)
       value=np.interp(16*u,np.arange(17),src)
       if phase==0 and not socket:
        value=lead_in(src,move,t,delay)
       if phase==2 and move in ('slam','titan-sweep','eruption'):
        # Settle into the impact before pushing upright.
        value=np.interp(16*t*t*(2-t),np.arange(17),src)
       if g=='torso' and prop==1 and channel==0:
        value+=weight*[-1,1,-.36][phase]*math.sin(math.pi*t)**2
       if g.startswith(('arm','forearm','wing','extra')) and prop==1 and name!='titan':
        value+=.085*(value-src[0])*math.sin(math.pi*t)**2
       frames.append(17*phase+k);values.append(value)
    curve.keyframe_points.add(len(frames))
    for point,x,y in zip(curve.keyframe_points,frames,values):
     point.co=(x+1,y);point.interpolation='BEZIER';point.handle_left_type=point.handle_right_type='AUTO_CLAMPED'
    curve.update()
    result[:,i,h]=[curve.evaluate(f+1-(f//17 if g in authored else 0)) for f in range(length)]
  assert np.isfinite(result).all() and np.abs(result).max()<8
  assert np.array_equal(np.rint(result[[0,-1]]*4096),original[[0,-1]]*4096)
  packed=base64.b64encode(np.rint(result*4096).astype('<i2').tobytes()).decode()
  assert packed!=encoded,(name,move)
  model['attack'][move]=packed
scene.frame_end=65
for f,label in [(1,'Preparação'),(18,'Contato'),(35,'Recuperação')]:scene.timeline_markers.new(label,frame=f)
assert len(bpy.data.actions)==53
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(root/'blender/combate_rapido.blend'),compress=True)
(root/file).write_text(header+'='+json.dumps(data,separators=(',',':'))+';\n')
print('53 attacks baked')
