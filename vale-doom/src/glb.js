import {loadTripoEnemy} from './enemy-tripo-skin.mjs?v=vale-vivo3';
import {enemyV4Profiles} from './enemy-v4-profiles.mjs';
import {sculptedRig} from './boss-clay.js?v=vale-vivo2-fix1';
/**
 * Lightweight binary glTF 2.0 (.glb) & RGB565 texture loader for WebGL1.
 * Supports both single-mesh GLBs (loadGLB) and multi-node articulated rigs
 * with per-limb pivots (loadArticulatedGLB).
 */

export async function parseGLB(url) {
  const res = await fetch(url,{signal:AbortSignal.timeout(22000)});
  if (!res.ok) {
    throw new Error(`Falha ao carregar modelo 3D: ${url} (${res.status})`);
  }
  const buf = await res.arrayBuffer();
  const dv = new DataView(buf);
  if (dv.getUint32(0, true) !== 0x46546c67) {
    throw new Error(`Arquivo GLB inválido: ${url}`);
  }
  const jsonLen = dv.getUint32(12, true);
  const jsonText = new TextDecoder().decode(new Uint8Array(buf, 20, jsonLen));
  const gltf = JSON.parse(jsonText);
  const binOff = 20 + jsonLen + 8;

  function readAccessor(idx) {
    const acc = gltf.accessors[idx];
    const bv = gltf.bufferViews[acc.bufferView];
    const num = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[acc.type];
    const byteOffset = binOff + (bv.byteOffset || 0) + (acc.byteOffset || 0);
    const total = acc.count * num;

    if (acc.componentType === 5126) {
      return { data: new Float32Array(buf, byteOffset, total), num, maxVal: 1 };
    }
    if (acc.componentType === 5125) {
      return { data: new Uint32Array(buf, byteOffset, total), num, maxVal: 4294967295 };
    }
    if (acc.componentType === 5123) {
      return { data: new Uint16Array(buf, byteOffset, total), num, maxVal: 65535 };
    }
    if (acc.componentType === 5121) {
      return { data: new Uint8Array(buf, byteOffset, total), num, maxVal: 255 };
    }
    throw new Error(`Tipo de accessor não suportado (${acc.componentType}) em ${url}`);
  }

  function readView(idx) {
    const view = gltf.bufferViews[idx];
    return new Uint8Array(buf, binOff + (view.byteOffset || 0), view.byteLength);
  }

  function buildPrimitiveMesh(renderer, prim) {
    const attrs = prim.attributes;
    const pos = readAccessor(attrs.POSITION).data;
    const vertCount = pos.length / 3;
    const norm = attrs.NORMAL !== undefined ? readAccessor(attrs.NORMAL).data : new Float32Array(vertCount * 3);
    const uv = attrs.TEXCOORD_0 !== undefined ? readAccessor(attrs.TEXCOORD_0).data : new Float32Array(vertCount * 2);

    let col;
    if (attrs.COLOR_0 !== undefined) {
      const raw = readAccessor(attrs.COLOR_0);
      col = new Float32Array(vertCount * 3);
      const inv = raw.maxVal > 1 ? 1 / raw.maxVal : 1;
      for (let i = 0; i < vertCount; i++) {
        const r = Math.min(1, Math.max(0, raw.data[i * raw.num] * inv));
        const g = Math.min(1, Math.max(0, raw.data[i * raw.num + 1] * inv));
        const b = Math.min(1, Math.max(0, raw.data[i * raw.num + 2] * inv));
        col[i * 3] = Math.pow(r, 1 / 2.2);
        col[i * 3 + 1] = Math.pow(g, 1 / 2.2);
        col[i * 3 + 2] = Math.pow(b, 1 / 2.2);
      }
    } else {
      col = new Float32Array(vertCount * 3).fill(1);
    }

    let indices = null;
    if (prim.indices !== undefined) {
      const idxRaw = readAccessor(prim.indices).data;
      indices = idxRaw instanceof Uint16Array ? idxRaw : new Uint16Array(idxRaw);
    }
    return renderer.mesh({ p: pos, n: norm, c: col, uv }, indices);
  }

  return { gltf, buildPrimitiveMesh, readAccessor, readView };
}

export async function loadGLB(renderer, url, keepCutSource = false) {
  const { gltf, buildPrimitiveMesh } = await parseGLB(url);
  const primitive=gltf.meshes[0].primitives[0];
  if(!keepCutSource)return buildPrimitiveMesh(renderer,primitive);
  return buildPrimitiveMesh({mesh(data,indices){
    const mesh=renderer.mesh(data,indices);
    mesh.cutSource={data,indices};
    return mesh;
  }},primitive);
}

/** Register a mesh kept in CPU memory with its exact original render matrix.
 * Caller keeps drawing the original until registry.active(id) becomes true. */
export function registerCutGLB(registry,mesh,m){
  if(!registry||!mesh?.cutSource)return undefined;
  const {data,indices}=mesh.cutSource;
  const {p,n}=data,pos=new Float32Array(p.length),normal=new Float32Array(n.length);
  const axes=[0,4,8].map(j=>{
    const s=m[j]*m[j]+m[j+1]*m[j+1]+m[j+2]*m[j+2]||1;
    return [m[j]/s,m[j+1]/s,m[j+2]/s];
  });
  let ymin=Infinity,ymax=-Infinity,r=0;
  for(let i=0;i<p.length;i+=3){
    for(let j=0;j<3;j++){
      pos[i+j]=m[12+j]+m[j]*p[i]+m[4+j]*p[i+1]+m[8+j]*p[i+2];
      normal[i+j]=axes[0][j]*n[i]+axes[1][j]*n[i+1]+axes[2][j]*n[i+2];
    }
    const len=Math.hypot(normal[i],normal[i+1],normal[i+2])||1;
    for(let j=0;j<3;j++)normal[i+j]/=len;
    ymin=Math.min(ymin,pos[i+1]);ymax=Math.max(ymax,pos[i+1]);
    r=Math.max(r,Math.hypot(pos[i]-m[12],pos[i+2]-m[14]));
  }
  return registry.add(m[12],ymin,m[14],r,ymax-ymin,()=>({data:{...data,p:pos,n:normal},indices}),true);
}

/**
 * Load a multi-node articulated clay figurine GLB.
 * Returns { parts: { torso, head, arm_L, arm_R, leg_L, leg_R, extra } }
 * where each part has { name, mesh, pivot: [x, y, z] }.
 */
export function loadImageTexture(gl, url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    let settled=false;
    const finish=(error, texture)=>{
      if(settled)return;
      settled=true;
      clearTimeout(timeout);
      img.onload=img.onerror=null;
      if(error)reject(error);
      else resolve(texture);
    };
    const timeout=setTimeout(()=>{
      finish(new Error('Tempo excedido ao carregar textura: '+url));
      img.removeAttribute('src');
    },20000);
    img.onload = () => {
      if(settled)return;
      let tex=null;
      try {
        if(gl.isContextLost?.()) throw new Error('WebGL indisponível ao carregar textura');
        tex=gl.createTexture();
        if(!tex)throw new Error('Memória WebGL indisponível ao criar textura');
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        finish(null,tex);
      } catch(error){
        if(tex)gl.deleteTexture(tex);
        finish(error);
      }
    };
    img.onerror = () => finish(new Error('Falha ao carregar textura: '+url));
    img.src = url;
  });
}

export async function loadArticulatedGLB(renderer, url, textureUrl = null) {
  const [{ gltf, buildPrimitiveMesh }, texture] = await Promise.all([
    parseGLB(url),
    textureUrl ? loadImageTexture(renderer.gl, textureUrl) : Promise.resolve(null),
  ]);
  const parts = {};
  const list = [];

  for (const node of gltf.nodes || []) {
    if (node.mesh === undefined) continue;
    const rawName = (node.name || 'part').split('.')[0];
    const prim = gltf.meshes[node.mesh].primitives[0];
    const mesh = buildPrimitiveMesh(renderer, prim);
    const pivot = node.translation ? [...node.translation] : [0, 0, 0];
    const entry = { name: rawName, mesh, pivot };
    parts[rawName] = entry;
    list.push(entry);
  }
  return { parts, list, texture };
}

export async function loadRGB565Texture(gl, url, width = 512, height = 512) {
  const res = await fetch(url,{signal:AbortSignal.timeout(22000)});
  if (!res.ok) {
    throw new Error(`Falha ao carregar textura: ${url} (${res.status})`);
  }
  const buf = await res.arrayBuffer();
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 2);
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.RGB,
    width,
    height,
    0,
    gl.RGB,
    gl.UNSIGNED_SHORT_5_6_5,
    new Uint16Array(buf)
  );
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return tex;
}

export const BIOME_ENEMY_GLBS = [
  'ourico',
  'matriarca',
  'xama',
  'escriba',
  'porcelana',
  'gargula',
  'imperatriz',
  'fundido',
  'brasa',
  'fornalha',
  'sombra',
  'artesao',
];

export async function loadAllAssets(renderer, onStage, {streamBiomes=false,externalMage=false}={}) {
  onStage?.('Carregando modelos esculpidos de massinha e peles Cycles…');
  const secondary = [
    ['magoRachado','mago_rachado'],
    ['magoTreino','mago_treino'],
    ['golem','golem_terracota'],
  ];
  const loadSecondary = key => loadArticulatedGLB(renderer, `./assets/${key}.glb`, `./assets/${key}.png`);
  const corePromise = Promise.all([
    externalMage ? null : loadGLB(renderer, './assets/mage.glb'),
    externalMage ? null : loadRGB565Texture(renderer.gl, './assets/mage_rgb565.bin', 512, 512),
    loadArticulatedGLB(renderer, './assets/moldado_errante.glb', './assets/moldado_errante.png'),
    ...secondary.map(([,file])=>streamBiomes ? null : loadSecondary(file)),
    streamBiomes ? null : loadGLB(renderer, './assets/anciao_moldado.glb'),
    loadGLB(renderer, './assets/fragmento_arcano.glb'),
  ]);

  // Prepare descriptors, not GPU buffers. Skip the superseded GLB and PNG downloads.
  const clayBosses = Object.fromEntries(BIOME_ENEMY_GLBS.map(key=>[key,sculptedRig(renderer,key)]).filter(([,rig])=>rig));
  const remainingBiomes = BIOME_ENEMY_GLBS.filter(key=>!clayBosses[key]);
  const loadBiomes = () => Promise.all(
    remainingBiomes.map((key) =>
      loadArticulatedGLB(renderer, `./assets/biome_${key}.glb?v=039`, `./assets/biome_${key}.png?v=039`)
        .then((rig) => [key, rig])
        .catch((err) => {
          console.warn(`Falha ao carregar skin esculpida biome_${key}:`, err);
          return [key, null];
        })
    )
  );

  const [
    [mage, mageTex, errante, magoRachado, magoTreino, golem, anciao, fragmento],
    biomeEntries,
  ] = await Promise.all([corePromise, streamBiomes ? [] : loadBiomes()]);

  const assets = {
    mage,
    mageTex,
    ...clayBosses,
    colosso:sculptedRig(renderer,'colosso'),
    errante,
    magoRachado,
    magoTreino,
    golem,
    anciao,
    fragmento,
  };
  for (const [key, rig] of biomeEntries) {
    if (rig) assets[key] = rig;
  }
  // Stream real replacement meshes off the main frame, with one decoder/GPU upload
  // at a time. Keep the previous visual as a failure fallback, not a gameplay change.
  const pending=new Map(), retry=new Map(), jobs=[];
  let active=0;
  assets.tripoStatus=Object.create(null);
  const pump=()=>{
    // Two fetches may overlap. CPU decode/GL upload still serialize on JS's
    // single thread. Avoid the old queue blocking an entire new biome behind
    // one slow network packet, while bounding memory and upload pressure.
    while(active<2&&jobs.length){
      const {key,cfg,resolve}=jobs.shift();active++;
      assets.tripoStatus[key]='loading';
      loadTripoEnemy(renderer,null,{...cfg,packKey:key}).then(rig=>{
        assets[key]=rig;assets.tripoStatus[key]='ready';resolve(rig);
      }).catch(error=>{
        retry.set(key,Date.now()+15000);assets.tripoStatus[key]='fallback';
        console.warn('Modelo novo indisponível:',key,error);resolve(null);
      }).finally(()=>{active--;pending.delete(key);pump();});
    }
  };
  assets.ensureTripo=key=>{
    const cfg=enemyV4Profiles[key];
    if(!cfg)return Promise.resolve(null);
    if(assets[key]?.tripoSkin){assets.tripoStatus[key]='ready';return Promise.resolve(assets[key]);}
    if(pending.has(key))return pending.get(key);
    if(Date.now()<(retry.get(key)||0))return Promise.resolve(null);
    let resolve;const work=new Promise(r=>{resolve=r;});
    pending.set(key,work);assets.tripoStatus[key]='queued';jobs.push({key,cfg,resolve});pump();
    return work;
  };
  assets.prewarmTripo=keys=>{
    for(const key of [...new Set(keys)].slice(0,3))assets.ensureTripo(key);
  };
  if(streamBiomes){
    // The Errante rig serves as the existing temporary silhouette until the
    // selected rig finishes streaming. A missing cosmetic never blocks input.
    assets.streamSecondary=()=>Promise.all(secondary.map(async ([key,file])=>{
      try{const old=await loadSecondary(file);if(!assets[key]?.tripoSkin)assets[key]=old;}
      catch(error){console.warn('Modelo secundário indisponível:',key,error);}
    }));
    assets.streamBiomes=async()=>{
      await Promise.all(remainingBiomes.map(async key=>{
        try{const old=await loadArticulatedGLB(renderer, `./assets/biome_${key}.glb?v=039`, `./assets/biome_${key}.png?v=039`);if(!assets[key]?.tripoSkin)assets[key]=old;}
        catch(error){console.warn('Skin do bioma indisponível:',key,error);}
      }));
    };
  }
  return assets;
}
