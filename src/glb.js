/**
 * Lightweight binary glTF 2.0 (.glb) & RGB565 texture loader for WebGL1.
 * Supports POSITION, NORMAL, TEXCOORD_0, COLOR_0 (with linear->sRGB conversion),
 * and Uint16/Uint32 triangle indices.
 */

export async function loadGLB(renderer, url) {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Falha ao carregar modelo 3D: ${url} (${res.status})`);
  }
  const buf = await res.arrayBuffer();
  const dv = new DataView(buf);
  const magic = dv.getUint32(0, true);
  if (magic !== 0x46546c67) {
    throw new Error(`Arquivo GLB inválido: ${url}`);
  }
  const jsonLen = dv.getUint32(12, true);
  const jsonText = new TextDecoder().decode(new Uint8Array(buf, 20, jsonLen));
  const gltf = JSON.parse(jsonText);
  const binOff = 20 + jsonLen + 8;

  function readAccessor(idx) {
    const acc = gltf.accessors[idx];
    const bv = gltf.bufferViews[acc.bufferView];
    const num = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[acc.type];
    const byteOffset = binOff + (bv.byteOffset || 0) + (acc.byteOffset || 0);
    const total = acc.count * num;

    if (acc.componentType === 5126) {
      return { data: new Float32Array(buf, byteOffset, total), num, normalized: false, maxVal: 1 };
    }
    if (acc.componentType === 5125) {
      return { data: new Uint32Array(buf, byteOffset, total), num, normalized: !!acc.normalized, maxVal: 4294967295 };
    }
    if (acc.componentType === 5123) {
      return { data: new Uint16Array(buf, byteOffset, total), num, normalized: !!acc.normalized, maxVal: 65535 };
    }
    if (acc.componentType === 5121) {
      return { data: new Uint8Array(buf, byteOffset, total), num, normalized: !!acc.normalized, maxVal: 255 };
    }
    throw new Error(`Tipo de accessor não suportado (${acc.componentType}) em ${url}`);
  }

  const prim = gltf.meshes[0].primitives[0];
  const attrs = prim.attributes;

  const pos = readAccessor(attrs.POSITION).data;
  const vertCount = pos.length / 3;

  const norm =
    attrs.NORMAL !== undefined
      ? readAccessor(attrs.NORMAL).data
      : new Float32Array(vertCount * 3);

  const uv =
    attrs.TEXCOORD_0 !== undefined
      ? readAccessor(attrs.TEXCOORD_0).data
      : new Float32Array(vertCount * 2);

  let col;
  if (attrs.COLOR_0 !== undefined) {
    const raw = readAccessor(attrs.COLOR_0);
    col = new Float32Array(vertCount * 3);
    const inv = raw.maxVal > 1 ? 1 / raw.maxVal : 1;
    // glTF COLOR_0 is linear RGB; convert to sRGB to match our direct WebGL1 clay shader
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

export async function loadRGB565Texture(gl, url, width = 512, height = 512) {
  const res = await fetch(url);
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

export async function loadAllAssets(renderer, onStage) {
  onStage?.('Carregando modelos de argila esculpidos no Blender…');
  const [
    mage,
    mageTex,
    errante,
    magoRachado,
    golem,
    anciao,
    mesa,
    fragmento,
  ] = await Promise.all([
    loadGLB(renderer, './assets/mage.glb'),
    loadRGB565Texture(renderer.gl, './assets/mage_rgb565.bin', 512, 512),
    loadGLB(renderer, './assets/moldado_errante.glb'),
    loadGLB(renderer, './assets/mago_rachado.glb'),
    loadGLB(renderer, './assets/golem_terracota.glb'),
    loadGLB(renderer, './assets/anciao_moldado.glb'),
    loadGLB(renderer, './assets/mesa_escultura.glb'),
    loadGLB(renderer, './assets/fragmento_arcano.glb'),
  ]);

  return {
    mage,
    mageTex,
    errante,
    magoRachado,
    golem,
    anciao,
    mesa,
    fragmento,
  };
}
