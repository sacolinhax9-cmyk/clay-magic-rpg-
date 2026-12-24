// Hand-shaped surfaces in local joint space. Each joint remains one indexed draw.
import {blank,vertex} from './gl.js?v=vale-vivo2-fix1';
import {color,cross,norm,sub,TAU} from './math.js';
const {sin,cos,PI}=Math;
// Exact node translations from the project's articulated GLBs (checked by tests).
const pivots={
  colosso: {"arm_L":[-0.3400000035762787,0.6700000166893005,0],"arm_R":[0.3400000035762787,0.6700000166893005,0],"extra":[0,0.47999998927116394,0],"head":[0,0.7200000286102295,0.05999999865889549],"leg_L":[-0.17000000178813934,0.3700000047683716,0],"leg_R":[0.17000000178813934,0.3700000047683716,0],"torso":[0,0.47999998927116394,0]},
  fornalha: {"arm_L":[-0.4000000059604645,0.7200000286102295,0],"arm_R":[0.4000000059604645,0.7200000286102295,0],"extra":[0,0.5600000023841858,0],"head":[0,0.8999999761581421,0.05000000074505806],"leg_L":[-0.18000000715255737,0.4000000059604645,0],"leg_R":[0.18000000715255737,0.4000000059604645,0],"torso":[0,0.5199999809265137,0]},
  artesao: {"arm_L":[-0.47999998927116394,0.7599999904632568,0.05999999865889549],"arm_R":[0.47999998927116394,0.7599999904632568,0.05999999865889549],"extra":[0,0.9399999976158142,-0.1599999964237213],"head":[0,1,0],"torso":[0,0.5799999833106995,0]},
  matriarca: {"arm_L":[-0.2800000011920929,0.5199999809265137,0.05000000074505806],"arm_R":[0.2800000011920929,0.5199999809265137,0.05000000074505806],"extra":[0,0.6399999856948853,0],"head":[0,0.800000011920929,0],"leg_L":[-0.20000000298023224,0.2199999988079071,0],"leg_R":[0.20000000298023224,0.2199999988079071,0],"torso":[0,0.4399999976158142,0]},
  imperatriz: {"arm_L":[-0.2800000011920929,0.8199999928474426,0],"arm_R":[0.2800000011920929,0.8199999928474426,0],"extra":[0,0.8399999737739563,0],"head":[0,0.9599999785423279,0],"torso":[0,0.5600000023841858,0]},
  escriba: {"arm_L":[-0.30000001192092896,0.7200000286102295,0],"arm_R":[0.30000001192092896,0.7200000286102295,0],"extra":[0,0.7599999904632568,0],"head":[0,0.9200000166893005,0],"torso":[0,0.5400000214576721,0]},
};

export function isSandColossus(e){
  return !e.farmGolem && e.biomeBoss===true && e.meshKey==='golem' && e.zone?.id==='desert' && e.name==='Colosso de Areia';
}

// Build only on first visibility. Keep the original contract, including the shell joint.
export function sculptedRig(renderer,key){
  if(!Object.hasOwn(pivots,key))return null;
  let list;
  function make(){
    const out=[];
    for(const [name,pivot] of Object.entries(pivots[key])){
      const b=blank(),indices=[];
      // A periodic loft. Surface tangents follow the actual rolled lip and folds.
      function surface(n,m,point,paint){
        const first=b.p.length/3;
        const grid=Array.from({length:m+1},(_,i)=>Array.from({length:n},(_,j)=>point(i/m,j*TAU/n,i)));
        for(let i=0;i<=m;i++)for(let j=0;j<n;j++){
          const k=(j+1)%n, pos=grid[i][j];
          const across=sub(grid[i][k],grid[i][(j+n-1)%n]);
          const along=sub(grid[Math.min(i+1,m)][j],grid[Math.max(i-1,0)][j]);
          const rgb=typeof paint==='function'?paint(i/m,j*TAU/n,i):paint;
          vertex(b,pos,norm(cross(along,across)),typeof rgb==='string'?color(rgb):rgb);
          if(i<m){
            const a=first+i*n+j,d=first+i*n+k;
            indices.push(a,a+n,d,d,a+n,d+n);
          }
        }
      }
      // Rings: height, radius X, radius Z, horizontal drift, depth drift.
      function lathe(profile,paint,n=20,fold=0,lobes=5,ripple=0){
        surface(n,profile.length-1,(t,a,i)=>{
          const [y,w,h=w,x=0,z=0]=profile[i];
          const r=1+fold*cos(a*lobes+t*.8)+.016*sin(3*a+t*4);
          return [x+w*r*cos(a),y+ripple*sin(3*a+.6)*w,z+h*r*sin(a)];
        },paint);
      }
      function bead(x,y,z,w,h,d,c,n=10,m=7,tilt=0){
        surface(n,m,(t,a)=>{
          const v=(t-.5)*(PI-.006),u=w*cos(v)*cos(a),q=h*sin(v);
          return [x+u*cos(tilt)-q*sin(tilt),y+u*sin(tilt)+q*cos(tilt),z+d*cos(v)*sin(a)];
        },c);
      }
      // Circular brush along a spine with a parallel-transported frame.
      function coil(path,c,n=8){
        let u;
        const frames=path.map((p,i)=>{
          const tangent=norm(sub(path[Math.min(i+1,path.length-1)],path[Math.max(0,i-1)]));
          if(!u)u=Math.abs(tangent[2])<.9?[0,0,1]:[0,1,0];
          const v=norm(cross(u,tangent));u=norm(cross(tangent,v));
          return [u,v];
        });
        surface(n,path.length-1,(_,a,i)=>{
          const p=path[i],[u,v]=frames[i];
          return u.map((x,k)=>p[k]+p[3]*(cos(a)*x+sin(a)*v[k]));
        },c);
      }
      function loop(x,y,z,rx,ry,r,c){
        coil(Array.from({length:37},(_,i)=>[x+rx*cos(i*TAU/36),y+ry*sin(i*TAU/36),z,r]),c);
      }
      const side=name.endsWith('_L')?-1:1;
      const arm=name.startsWith('arm'),leg=name.startsWith('leg');
      const each=fn=>{fn(-1);fn(1)};
      const gold='edab42',cream='ffebbc',ink='261933';
      const eyes=(y,z,x,c,tilt=.2)=>each(s=>{
        bead(s*x,y,z,.045,.065,.023,ink,12,8,s*tilt);
        bead(s*x,y,z+.019,.023,.042,.013,c,10,7,s*tilt);
        bead(s*x-.006,y+.017,z+.032,.009,.012,.005,'ffffff',7,4);
      });
      if(key==='matriarca'){
        const bark='614034',leaf='196552',lime='95db62',mint='63f6ce';
        if(name==='head'){
          // Two-tone milkcap with a waved undercut, radial gills and ivory warts.
          lathe([[-.085,.002],[-.07,.21],[-.049,.42],[-.036,.56],[-.01,.618],[.025,.63],[.056,.612],[.083,.565],[.15,.49],[.229,.41],[.288,.32],[.329,.235],[.344,.151],[.33,.075],[.32,.002]],
            (t,a,i)=>i<4?'e79b65':i<6?'ffcf86':i<8?'ae264d':i<11?'d43653':'ef5944',44,.041,7,.105);
          for(let j=0;j<24;j++){
            const a=TAU*j/24;
            coil([.18,.31,.46,.566].map((r,i)=>[r*cos(a),-.076+.065*r+.105*r*sin(3*a+.6),r*sin(a),[.005,.014,.012,.003][i]]),cream,5);
          }
          for(let j=0;j<14;j++){
            const a=j*2.4,r=j%2?.434:.285,w=.045+.031*sin(j*31)**2;
            bead(r*cos(a),(j%2?.192:.295)+.105*r*sin(3*a+.6),r*sin(a),w,w*.72,w,'ffe0a0');
          }
          bead(0,-.157,0,.218,.16,.189,'faac69',22,12);
          bead(0,-.164,.145,.207,.12,.124,'402337',20,10);
          eyes(-.161,.256,.081,mint,-.18);
          each(s=>bead(s*.155,-.211,.228,.041,.018,.017,'eb6761'));
        }else if(name==='torso'){
          lathe([[-.395,.01],[-.34,.218],[-.23,.235],[-.088,.209],[.06,.244],[.125,.306],[.197,.176],[.26,.01]],leaf,28,.13,7);
          for(let j=0;j<11;j++){
            const a=TAU*j/11;
            bead(.226*cos(a),.067+.021*sin(j*4),.222*sin(a),.084,.078,.076,j%2?'408647':'70ae44',10,7,.48*cos(a));
          }
          bead(0,.018,.237,.105,.127,.062,bark);
          bead(0,.025,.29,.068,.084,.04,mint);
        }else if(leg){
          bead(0,-.07,0,.15,.155,.165,bark);
          for(let j=0;j<5;j++){
            const a=j*1.22;
            coil([[0,.097,0,.074],[.08*cos(a),-.034,.084*sin(a),.083],[.166*cos(a),-.147,.163*sin(a),.065],[.249*cos(a),-.178,.294*sin(a),.038],[.316*cos(a+.23),-.206,.364*sin(a+.23),.003]],j%2?'855234':'56363b');
          }
        }else if(arm){
          const s=side;
          for(let j=0;j<3;j++)coil(Array.from({length:17},(_,i)=>{
            const t=i/16,a=t*7+j*TAU/3;
            return [s*(.32*t+.073*sin(t*5)+.066*cos(a)),-.409*t+.057*sin(a),.094*t+.068*sin(a)+.18*t**4,.053-.032*t**4];
          }),[leaf,'5b9637','347e47'][j]);
          bead(s*.25,-.382,.257,.114,.118,.102,leaf);
          for(let j=-1;j<=1;j++)coil([[s*.24+j*.061,-.375,.271,.04],[s*.245+j*.085,-.434,.35,.038],[s*.25+j*.078,-.409,.422,.024],[s*.26+j*.05,-.364,.442,.002]],lime);
          bead(s*.122,-.128,.075,.103,.048,.05,'eb554f',12,6,s*.5);
        }else{
          for(let j=0;j<7;j++){
            const a=j*TAU/7;
            bead(.66*cos(a),-.11+.048*sin(3*a),.66*sin(a),.024,.041,.024,mint,8,5);
          }
        }
      }
      if(key==='imperatriz'){
        const blue='254392',snow='e0f5fe',ice='80d3ec',dark='232157';
        function petal(x,y,z,w,h,lean,c){
          lathe([[y,.001,.001,x,z],[y+h*.14,w*.72,w*.52,x+lean*.14,z],
            [y+h*.38,w,w*.69,x+lean*.38,z],[y+h*.57,w*.93,w*.57,x+lean*.57,z],
            [y+h*.88,w*.38,w*.21,x+lean*.88,z],[y+h,.002,.002,x+lean,z]],c,10,.067,4);
        }
        if(name==='torso'){
          // Nested, fluted bell skirt and cobalt glaze between the petals.
          lathe([[-.491,.01],[-.469,.33],[-.446,.411],[-.418,.418],[-.37,.386],[-.27,.298],[-.15,.211],[-.05,.144],[.06,.138],[.167,.258],[.235,.303],[.27,.245],[.298,.01]],
            (t,a,i)=>i===3||i===8?gold:i<4?blue:i<8?snow:i<11?blue:ice,48,.078,12,.072);
          for(let j=0;j<12;j++){
            const a=j*TAU/12;
            petal(.382*cos(a),-.427+.03*sin(3*a+.6),.38*sin(a),.061,.139,-.041*cos(a),j%2?blue:ice);
          }
          each(s=>{
            petal(s*.08,.085,-.15,.128,.415,.323*s,snow);
            petal(s*.147,.07,-.16,.105,.311,.412*s,ice);
            bead(s*.112,.188,.142,.08,.169,.075,snow,12,8,-.99*s);
          });
          bead(0,.142,.21,.076,.098,.036,gold);
          bead(0,.14,.24,.051,.075,.029,'1c72b5');
        }else if(name==='head'){
          bead(0,-.017,0,.178,.197,.157,snow,22,14);
          bead(0,-.022,.087,.148,.136,.104,dark,20,11);
          eyes(-.034,.179,.064,'99faff',-.42);
          each(s=>{
            bead(.141*s,-.061,.101,.055,.153,.054,ice,12,9,.25*s);
            bead(.165*s,-.183,.122,.029,.062,.027,gold);
          });
          lathe([[.044,.14],[.068,.2],[.085,.214],[.105,.193],[.118,.135]],(t,a,i)=>i===2?gold:blue,28,.065,6);
          for(let j=0;j<8;j++){
            const a=j*TAU/8,x=.157*cos(a),z=.147*sin(a),h=j%2?.232:.326;
            petal(x,.068,z,.068,h,x*.52,j%2?ice:snow);
            bead(x*1.51,.07+h,z,.021,.027,.021,gold,8,6);
          }
          petal(0,.025,.202,.059,.166,0,gold);
          bead(0,.088,.235,.032,.05,.021,blue);
        }else if(arm){
          const s=side;
          bead(.074*s,-.117,0,.092,.21,.094,blue,14,9,.48*s);
          bead(.045*s,.012,0,.136,.115,.126,snow,14,9);
          lathe([[-.418,.02,.02,.245*s],[-.393,.119,.116,.237*s],[-.369,.144,.14,.23*s],[-.331,.135,.132,.219*s],[-.29,.101,.093,.205*s],[-.21,.074,.07,.161*s],[-.166,.052,.057,.122*s]],
            (t,a,i)=>i===2?gold:i<2?blue:snow,20,.09,6);
          bead(.25*s,-.448,0,.062,.086,.059,blue);
          petal(.21*s,-.296,-.027,.069,.44,.24*s,ice);
        }else{
          for(let j=0;j<5;j++){
            const a=TAU*j/5;
            petal(.62*cos(a),-.18,.62*sin(a),.041,.19,0,'5884d4');
          }
        }
      }
      if(key==='escriba'){
        const purple='61378b',robe='332049',amber='dc8434',violet='cd78fa';
        if(name==='head'){
          // Swept, hooked hood over a single inset eye.
          lathe([[-.212,.005],[-.166,.154],[-.081,.216],[.029,.239],[.142,.204,.183,-.018,-.03],
            [.232,.136,.134,-.077,-.049],[.289,.083,.091,-.17,-.067],[.319,.051,.055,-.25,-.08],[.306,.003,.003,-.357,-.075]],purple,30,.057,5);
          bead(0,-.019,.127,.189,.18,.117,ink,20,12);
          loop(0,-.022,.209,.182,.164,.019,amber);
          bead(0,-.016,.243,.112,.078,.035,cream,20,10);
          bead(0,-.015,.275,.056,.071,.018,amber);
          bead(0,-.014,.291,.019,.056,.01,ink);
          bead(-.021,.012,.303,.014,.014,.009,'ffffff');
          loop(0,.02,-.163,.368,.366,.022,gold);
          for(let i=0;i<9;i++){
            const a=i*TAU/9;
            bead(.364*cos(a),.02+.364*sin(a),-.161,.036,.063,.034,i%3?amber:violet,9,6,a-PI/2);
          }
        }else if(name==='torso'){
          lathe([[-.43,.004],[-.403,.152],[-.356,.204],[-.26,.187],[-.15,.161],[-.05,.176],[.091,.22],[.153,.298],[.205,.341],[.248,.28],[.279,.176],[.31,.007]],
            (t,a,i)=>[2,6,9].includes(i)?amber:i===8?purple:robe,30,.088,7,.047);
          // Two rolled manuscript stoles curl back in opposite directions.
          each(s=>{
            const path=Array.from({length:17},(_,i)=>{
              const t=i/16;
              return [s*(.115+.087*t+.063*sin(5*t)+.16*t**4),.205-.672*t+.11*t**7,.215+.061*sin(6*t)+.117*t**6];
            });
            for(let j=-1;j<=1;j++)coil(path.map(([x,y,z])=>[x+.041*j,y,z,j?.015:.042]),j?amber:'f4cf8e',7);
            for(let i=2;i<13;i+=2)bead(...path[i].slice(0,2),path[i][2]+.04,.032,.01,.009,robe,8,5,s*.25);
          });
          bead(0,.118,.254,.082,.101,.043,amber);
          bead(0,.123,.29,.054,.072,.034,violet);
        }else if(arm){
          const s=side;
          bead(.1*s,-.089,0,.121,.204,.111,purple,16,9,.62*s);
          bead(.2*s,-.209,0,.152,.115,.13,amber,16,9,.62*s);
          bead(.253*s,-.26,.031,.113,.112,.111,ink);
          if(s>0){
            // An oversized split quill, with a bronze nib.
            coil([[.253,-.51,.094,.002],[.255,-.362,.096,.038],[.27,.267,.091,.026],[.384,.584,.084,.004]],gold);
            for(let j=0;j<6;j++)each(k=>bead(.307+.017*j+.056*k,.143+.065*j,.091,.046,.123-.007*j,.048,j%2?'9b52c4':violet,10,6,-k*.53));
          }else{
            bead(-.269,-.145,.165,.112,.114,.099,'8a41c2',16,10);
            loop(-.269,-.145,.17,.147,.147,.012,gold);
          }
        }else{
          for(let i=0;i<4;i++){
            const a=TAU*i/4;
            bead(.62*cos(a),-.23,.62*sin(a),.045,.082,.031,'a956df',8,5,a);
          }
        }
      }
      if(key==='colosso'){
        // Carved sandstone ram. Broken sediment bands wrap around the horns and gauntlets.
        const red='a94728',sand='eb9950',rust='713134',turq='27b4a8',teal='123646';
        function mesa(x,y,z,w,h,d,phase){
          const rings=[[-1,.44],[-.91,.8],[-.69,.97],[-.5,1],[-.32,.91],[-.27,.946],[-.13,.98],[.22,.94],[.38,.886],[.49,.985],[.68,.952],[.9,.73],[1,.39]];
          const tint=[rust,red,sand,'e87a3d',rust,red,sand,'da6833','a43d24',sand,'ffbf69','ec9859',sand];
          surface(22,rings.length+1,(t,a,i)=>{
            const [level,r]=i===0?[-1,.003]:i===rings.length+1?[1,.003]:rings[i-1];
            const width=r*(1+.048*sin(3*a+phase)+.041*cos(5*a+2*t));
            return [x+width*w*cos(a)+.047*w*sin(5*t),y+h*(level+.064*r*sin(3*a+phase+t*3)),z+d*width*sin(a)];
          },(t,a,i)=>tint[i-1]??red);
        }
        if(name==='head'){
          mesa(0,.096,.033,.207,.192,.167,.25);
          bead(0,.048,.148,.183,.111,.089,teal,18,10);
          eyes(.042,.225,.075,'8dffea',-.4);
          bead(0,-.053,.202,.088,.059,.054,sand);
          bead(0,.167,.207,.042,.061,.024,turq);
          each(s=>{
            const spiral=Array.from({length:32},(_,i)=>{
              const u=i/31,a=-2.59+u*5.47,r=.213-.123*u;
              return [s*(.333+cos(a)*r),.136+sin(a)*r,.01+u*.086,.089*(1-u**2)+.002];
            });
            coil(spiral,(t,a,i)=>i%6===1?red:i%6===2?cream:sand,12);
            bead(s*.082,.12,.195,.121,.032,.048,red,14,6,.29*s);
          });
        }else if(name==='torso'){
          mesa(0,.031,-.026,.345,.263,.238,1.2);
          bead(0,.005,.202,.149,.17,.091,teal,16,10);
          loop(0,.003,.281,.091,.112,.016,turq);
          bead(0,.007,.29,.045,.07,.022,cream);
        }else if(arm){
          const s=side;
          mesa(s*.056,-.018,-.036,.191,.162,.183,s);
          bead(.114*s,-.216,0,.09,.173,.104,rust,12,8,.33*s);
          mesa(s*.146,-.344,.058,.169,.187,.19,3+s);
          bead(.145*s,-.334,.244,.071,.077,.021,teal);
          bead(.145*s,-.334,.263,.048,.054,.016,turq);
          for(let i=-1;i<=1;i++)bead(s*.148+.084*i,-.485,.134,.053,.088,.084,red);
        }else if(leg){
          mesa(.017*side,-.153,.009,.146,.193,.132,side);
          mesa(.023*side,-.283,.068,.172,.089,.219,2+side);
        }else{
          each(s=>{
            bead(.195*s,.033,.174,.083,.187,.065,rust,13,8,-.46*s);
            bead(.176*s,.061,.208,.064,.167,.058,sand,13,8,-.46*s);
            bead(.157*s,.054,.264,.027,.081,.014,turq,10,6,-.46*s);
          });
          bead(0,-.09,.25,.116,.046,.054,red);
        }
      }
      if(key==='fornalha'){
        const black='2a1e30',iron='473448',rim='81505a',ember='ff4c17',heat='ffb332';
        if(name==='torso'){
          // A kiln with a recessed firebox, a curled lip and a separately retracting grate.
          lathe([[-.26,.002],[-.24,.25],[-.186,.321],[-.17,.309],[-.142,.34],[-.05,.401],[.085,.404],[.194,.352],[.25,.33],[.281,.379],[.315,.383],[.345,.254],[.34,.002]],
            (t,a,i)=>[3,8].includes(i)?ember:[1,5,10].includes(i)?rim:iron,36,.048,9);
          bead(0,.016,.352,.253,.236,.101,black,26,14);
          bead(0,.018,.408,.193,.189,.056,ember,18,12);
          bead(0,-.014,.45,.155,.158,.031,heat,18,11);
          loop(0,.016,.436,.21,.203,.022,'a44636');
          each(s=>{
            // Tapered asymmetrical exhausts, hollow rims facing up.
            const h=s<0?.716:.602;
            lathe([[.105,.111,.111,.236*s,-.166],[.22,.139,.139,.284*s,-.186],
             [h-.108,.103,.103,.316*s,-.192],[h-.081,.107,.107,.326*s,-.201],
             [h-.069,.126,.126,.337*s,-.205],[h-.014,.127,.127,.346*s,-.212],
             [h,.088,.088,.347*s,-.212],[h-.044,.078,.077,.346*s,-.212],[h-.078,.001,.001,.338*s,-.21]],
             (t,a,i)=>[2,7].includes(i)?ember:i===5?'db6142':i===8?heat:black,16,.057,7);
          });
        }else if(name==='head'){
          lathe([[-.137,.005],[-.092,.184],[-.028,.231],[.067,.21],[.121,.161],[.171,.104],[.202,.005]],
            (t,a,i)=>i===2?rim:black,24,.057,7);
          each(s=>{
            bead(s*.086,.01,.203,.079,.045,.054,'ffdf71',12,7,.28*s);
            bead(s*.091,.078,.196,.113,.039,.06,iron,14,7,.31*s);
            bead(s*.047,-.062,.219,.013,.037,.01,ember,7,5);
          });
          for(let i=-1;i<=1;i++)coil([[i*.06,.126,0,.059],[i*.076,.194,.014,.054],[i*.072-.017,.252-.022*Math.abs(i),.021,.032],[i*.079+.028,.368-.084*Math.abs(i),.013,.002]],(t,a,j)=>j>1?heat:ember,9);
        }else if(arm){
          const s=side;
          bead(.031*s,0,0,.175,.168,.176,black,14,9);
          bead(.112*s,-.185,.02,.108,.198,.124,ember,14,10,s*.4);
          const w=s>0?.218:.186;
          lathe([[-.565,.002,.002,.147*s,.06],[-.53,w*.78,w*.79,.15*s,.064],
            [-.493,w,w,.157*s,.062],[-.45,w,w,.157*s,.061],[-.418,w*.91,w*.91,.152*s,.053],
            [-.379,w*.96,w*.96,.143*s,.05],[-.26,w*.92,w*.92,.125*s,.035],
            [-.232,w*.8,w*.8,.117*s,.025],[-.207,.071,.074,.104*s,.016]],
            (t,a,i)=>i===4?heat:i===7?ember:i===2||i===6?rim:black,18,.087,6);
          // Inlaid hot seal on the striking surface, visible when the arms lift.
          bead(.147*s,-.56,.06,.117,.019,.113,ember,14,6);
          bead(.147*s,-.579,.06,.068,.014,.065,heat,12,6);
          for(let j=-1;j<=1;j++)bead(.145*s+j*.083,-.384,.064+w*.92,.021,.089,.026,ember,8,6,s*.09);
        }else if(leg){
          bead(0,-.129,0,.153,.21,.15,black);
          bead(.022*side,-.276,.034,.172,.072,.172,ember);
          bead(.024*side,-.315,.068,.202,.099,.218,iron,16,8);
        }else{
          for(let j=-2;j<=2;j++){
            const h=.187-.018*j*j,x=j*.074;
            coil([[x,-.021-h,.431,.024],[x,-.021,.488,.016],[x,h-.021,.437,.024]],black,9);
          }
          each(s=>bead(0,.166*s-.02,.43,.19,.048,.04,rim));
        }
      }
      if(key==='artesao'){
        const stone='bea1a4',bone='ffe0b2',night='2a193e',dusk='553371',voidBlue='34dad6';
        if(name==='torso'){
          // Open spiral robe drawn up from a spinning potter's wheel.
          lathe([[-.514,.001],[-.481,.216],[-.429,.32],[-.396,.306],[-.377,.18],[-.3,.098],
            [-.208,.136],[-.032,.227],[.046,.24],[.161,.219],[.235,.321],[.312,.183],[.359,.003]],
            (t,a,i)=>i===3||i===9?gold:i===2?dusk:night,36,.046,8);
          for(let j=0;j<5;j++)coil(Array.from({length:20},(_,i)=>{
            const t=i/19,a=j*TAU/5+3.4*t,r=.115+.143*t+.035*sin(PI*t);
            return [r*cos(a),-.321+.59*t,r*sin(a),.015+.055*sin(PI*t)];
          }),j%2?dusk:'8358a6',9);
          bead(0,.125,.237,.164,.176,.067,night,18,12);
          loop(0,.125,.298,.119,.131,.017,gold);
          bead(0,.125,.302,.081,.1,.038,voidBlue);
          bead(0,.125,.34,.031,.067,.015,night);
          each(s=>{
            bead(.211*s,.275,.02,.217,.066,.155,stone,14,9,s*.54);
            bead(.246*s,.311,.022,.207,.037,.125,bone,14,8,s*.54);
          });
        }else if(name==='head'){
          // Split clay mask, open halo of pinched clay and a hanging teardrop.
          bead(0,0,0,.183,.207,.175,night,22,14);
          each(s=>{
            bead(.121*s,.008,.102,.086,.198,.083,s>0?stone:bone,15,10,-s*.32);
            bead(.085*s,-.012,.181,.061,.023,.024,night,10,6,.31*s);
            bead(.085*s,-.012,.205,.034,.012,.009,voidBlue,9,6,.31*s);
            coil(Array.from({length:25},(_,i)=>{
              const t=i/24,a=-1.39+2.59*t,r=.376-.069*cos(PI*t);
              return [s*r*cos(a),.029+r*sin(a),-.18,.022+.046*sin(PI*t)-.019*t];
            }), (t,a,i)=>i===5||i===18?gold:i<12?dusk:bone,10);
          });
          bead(0,.064,.177,.023,.077,.032,gold);
          bead(0,.307,-.1,.057,.096,.051,voidBlue,12,8);
        }else if(arm){
          const s=side;
          // Four curled fingers, thumb, oval palm and inlaid spiral.
          bead(.122*s,-.022,.019,.177,.188,.099,stone,20,13,.18*s);
          bead(.122*s,-.024,.073,.151,.154,.068,bone,18,10);
          for(let i=0;i<4;i++){
            const x=(.012+i*.076)*s,h=[.286,.356,.34,.268][i],out=(i-1.5)*s*.04;
            coil([[x,.062,0,.049],[x+out*.47,.159,.012,.05],[x+out,h*.79,.038,.046],[x+out,h-.012,.089,.042],[x+out*.85,h,.121,.026],[x+out*.84,h-.012,.142,.003]],
              (t,a,j)=>j===2?gold:j<2?stone:bone,10);
          }
          coil([[.026*s,-.08,.016,.063],[-.062*s,-.038,.041,.064],[-.097*s,.041,.112,.051],[-.092*s,.06,.168,.031],[-.08*s,.06,.181,.003]],bone,11);
          bead(.122*s,-.024,.126,.113,.11,.036,night,16,9);
          coil(Array.from({length:28},(_,j)=>{
            const r=.006+j*.003,a=j*.37;
            return [(.122+r*cos(a))*s,-.024+r*sin(a),.164,.012];
          }),voidBlue,6);
          bead(.121*s,-.198,0,.143,.043,.105,gold,14,6);
          bead(.121*s,-.249,0,.117,.052,.089,dusk,12,6);
        }else{
          for(let j=0;j<7;j++){
            const a=j*TAU/7;
            bead(.489*cos(a),.048*sin(3*a),.489*sin(a),.025,.062,.025,j%2?voidBlue:'a075d1',9,6,.23);
          }
        }
      }
      out.push({name,pivot,mesh:renderer.mesh(b,indices)});
    }
    return out;
  }
  return {texture:null,sculptedClay:true,get list(){return list??=make();},
    get parts(){return Object.fromEntries(this.list.map(p=>[p.name,p]));}};
}
