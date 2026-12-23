"""Clay controls in local Ry * Rx * Rz order. Times 0/16/32/48 mark
load / first contact / recovery / locomotion. Angles are radians.
R leads, L covers. The game exchanges sides on the second hit.
"""
# time, chest (pitch,yaw,roll,height), lead shoulder, elbow,
# covering shoulder, elbow. Keep shoulder translations zero.
punch=[
 (4,(.12,.15,-.06,-.04),(.13,.18,.05),-.94,(-.45,.12,.08),-.85),
 (9,(.045,.53,-.115,-.061),(.56,.12,.16),-1.24,(-.79,-.14,.22),-.69),
 (11,(.08,.48,-.09,-.056),(.54,.1,.18),-1.32,(-.83,-.10,.20),-.64),
 (13,(.22,.08,.01,-.035),(-.19,.20,.13),-1.10,(-.49,.11,.04),-.82),
 (15,(.31,-.38,.07,-.01),(-1.37,.31,-.14),-.31,(.13,.12,-.10),-.89),
 (16,(.32,-.51,.09,-.015),(-1.66,.29,-.32),.07,(.32,.14,-.08),-.88),
 (20,(.34,-.56,.105,-.022),(-1.68,.26,-.37),.12,(.41,.16,-.03),-.85),
 (32,(.34,-.54,.10,-.032),(-1.62,.24,-.33),.02,(.35,.16,-.07),-.85),
 (36,(.39,-.46,.09,-.065),(-1.35,.17,-.21),-.19,(.26,.14,-.06),-.89),
 (41,(.21,-.10,.03,-.045),(-.40,.06,-.04),-.64,(-.12,.05,.02),-.68),
 (45,(.05,.05,-.02,-.008),(.10,.03,.02),-.32,(-.04,.04,.07),-.25)]
cast=[
 (4,(.12,.14,-.05,-.02),(-.35,.3,.28),-.68,(-.41,.23,.08),-.56),
 (9,(-.11,.42,-.09,.01),(-.94,.51,.36),-1.03,(-.64,-.01,.31),-.48),
 (11,(-.15,.45,-.06,.024),(-1.19,.42,.27),-.96,(-.78,-.03,.26),-.39),
 (14,(.065,-.04,.04,0),(-1.3,.26,-.03),-.68,(-.29,.21,.06),-.53),
 (16,(.21,-.36,.08,-.015),(-1.66,.18,-.41),.04,(.25,.18,-.32),-.39),
 (21,(.175,-.41,.10,-.013),(-1.76,.16,-.39),.05,(.35,.12,-.35),-.27),
 (32,(.13,-.34,.065,-.02),(-1.56,.19,-.35),-.07,(.17,.04,-.19),-.28),
 (37,(.17,-.22,.035,-.03),(-1.05,.29,-.01),-.1,(.06,.03,-.06),-.39),
 (43,(.025,.035,-.03,.003),(-.24,.17,.13),-.28,(-.27,.08,.06),-.26)]
# time, chest, shoulder, elbow. The trailing side rises later.
hammer=[
 (4,(.22,.06,0,-.075),(.23,.15,.17),-.55),
 (8,(-.075,.13,-.06,-.015),(-.96,.38,.29),-.87),
 (11,(-.24,.11,-.05,.014),(-1.83,.21,-.06),-.82),
 (12,(-.23,.08,-.04,.012),(-1.98,.12,-.12),-.81),
 (14,(.16,.02,-.016,-.036),(-1.87,.04,-.26),-.51),
 (16,(.69,-.045,.017,-.117),(-.96,-.02,-.29),.11),
 (20,(.755,-.07,.025,-.139),(-.88,-.04,-.26),.18),
 (26,(.69,-.08,.022,-.125),(-.94,-.04,-.27),.12),
 (32,(.65,-.08,.02,-.115),(-.99,-.02,-.25),.09),
 (36,(.58,-.07,.01,-.104),(-.92,.01,-.19),-.07),
 (41,(.26,-.02,-.018,-.06),(-.29,.09,.12),-.29),
 (46,(-.02,.01,-.01,.01),(.12,.04,.01),-.1)]
surge=[
 (4,(.15,.11,-.055,-.063),(.31,.1,.02),-.61),
 (9,(.31,.17,-.07,-.081),(-.13,.08,-.12),-.85),
 (12,(.25,.15,-.05,-.064),(-.27,-.06,-.17),-1.01),
 (16,(-.18,-.08,.04,.026),(-1.41,.22,.18),-.48),
 (20,(-.22,-.12,.05,.033),(-1.65,.31,.23),-.36),
 (26,(-.10,-.04,.018,.01),(-1.31,.50,.41),-.38),
 (32,(-.05,.03,-.01,.01),(-1.02,.59,.45),-.39),
 (37,(.18,.08,-.04,-.04),(-.38,.37,.18),-.45),
 (44,(.04,0,.01,-.009),(.15,.13,.06),-.19)]
sweep=[
 (4,(.14,-.36,-.055,-.048),(-.54,-.16,.04),-.68,(-.59,.21,.09),-.8),
 (9,(.12,-.94,-.11,-.068),(-.99,-.32,.22),-.48,(-.85,.39,.27),-.85),
 (11,(.14,-.86,-.1,-.064),(-1.24,-.31,.32),-.41,(-.73,.41,.21),-.91),
 (14,(.25,.01,-.03,-.048),(-1.59,-.32,.31),-.16,(.06,.17,.05),-.65),
 (16,(.31,.65,.06,-.064),(-1.62,-.18,.27),-.01,(.41,.22,.21),-.51),
 (21,(.34,.98,.115,-.081),(-1.63,.20,.16),-.08,(.58,.22,.18),-.46),
 (27,(.29,1.06,.12,-.071),(-1.47,.28,.06),-.32,(.49,.21,.2),-.54),
 (32,(.25,.98,.10,-.061),(-1.13,.26,-.07),-.63,(.28,.09,.18),-.72),
 (39,(.25,.42,.04,-.052),(-.15,.16,-.19),-.71,(-.21,.08,.11),-.65),
 (45,(.04,-.045,-.02,-.005),(.12,.07,-.01),-.23,(-.16,.02,.12),-.31)]

def tracks(name,move):
 if name=='titan' and move!='titan-sweep':return {}
 if name in ('slime','ourico'):return {}
 table={'lunge':punch,'cast':cast,'volley':cast,'slam':hammer,'eruption':surge,'titan-sweep':sweep}.get(move)
 if not table:return {}
 out={}
 def add(bone,t,rot,dy=0):
  out.setdefault(bone,[]).append((t,(0,dy,0,*rot,1,1,1)))
 for t,(pitch,yaw,roll,height),arm,elbow,*other in table:
  # Heavy armour needs more clearance. Narrow casters use tighter arcs.
  width={'fornalha':.11,'golem':.075,'porcelana':-.07,'fundido':.04,'xama':.025}.get(name,0)
  if table is hammer and name in ('colosso','escriba'):
   height*=1.38
   pitch*=1.12
  # Contact offsets measured on skinned finger vertices. During
  # compression let the elbows yield rather than push through the floor.
  if table is hammer and 16<=t<=32:
   height+=dict(golem=[.009,.065,.028,0],colosso=[0,.061,.016,0],
                escriba=[.023,.056,.038,.014],fornalha=[-.084,-.023,-.061,-.062]
                ).get(name,[0]*4)[(16,20,26,32).index(t)]
  if table is punch and 15<=t<=36:
   drop={'errante':.27,'fundido':.19,'porcelana':.12}[name]
   arm=(arm[0]+drop,arm[1],arm[2])
  if name in ('gargula','brasa','matriarca','imperatriz','artesao'):
   # These bodies have a single control for each arm. Keep the robes
   # vertical and use gestures, wing counterbalance and suspended hands.
   height*=.46
   pitch*=.58
   yaw*=.70
   if name=='artesao':
    for side,sign in [('L',-1),('R',1)]:
     for low in (False,True):
      group='hand_'+side+'2' if low else 'arm_'+side
      if table is hammer:
       y,z={4:(-.04,.07),8:(.14,.14),11:(.26,.19),12:(.28,.23),
            14:(.16,.39),16:(-.28,.48),20:(-.3,.44),26:(-.24,.36),
            32:(-.16,.29),36:(-.09,.22),41:(.025,.06),46:(.018,0)}[t]
       lift=y*(.57 if low else 1)
       reach=z*(.62 if low else 1)
       spread=.09 if low else -.085
      else:
       reach=max(0,-arm[0])*(.29 if (sign>0)!=low else .13)
       lift=-.04+reach*(.58 if low else .22)
       spread=-reach*.23 if not low else reach*.24
      out.setdefault(group,[]).append((t,(sign*spread,lift,reach,-lift*2,sign*.25,sign*lift,1,1,1)))
   else:
    for side,sign in [('L',-1),('R',1)]:
     a=arm if sign>0 or not other else other[0]
     strength=.81 if name in ('imperatriz','matriarca') else .96
     add('arm_'+side,t,(a[0]*strength,-.13*sign,sign*(a[2]*sign if other and sign<0 else a[2])*.66))
  add('torso',t,(pitch,yaw,roll),height)
  add('head',t,(-pitch*.48,-yaw*.59,-roll*.47))
  if name in ('gargula','brasa','matriarca','imperatriz','artesao'):continue
  add('arm_R',t,(arm[0],arm[1],arm[2]+width))
  add('forearm_R',t,(elbow,-.06*abs(elbow),-.045*abs(elbow)))
  if other:
   second,bend=other
   add('arm_L',t,(second[0],second[1],second[2]-width))
   add('forearm_L',t,(bend,.09*abs(bend),.03*abs(bend)))
  else:
   lag=.62 if t<14 else 0
   add('arm_L',t+lag,(arm[0],-arm[1],-arm[2]-width))
   add('forearm_L',t+lag,(elbow,.06*abs(elbow),.045*abs(elbow)))
 return out
