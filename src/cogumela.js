import { parseGLB } from './glb.js';
import { clamp, identity, mat, mul, smooth } from './math.js';

const HEIGHT = 1.7;
const FPS = 24;

async function loadTexture(gl, image, bytes) {
  const url = URL.createObjectURL(new Blob([bytes], { type: image.mimeType }));
  try {
    const source = new Image();
    source.src = url;
    await source.decode();
    const texture = gl.createTexture();
    // Keep unit 0 reserved for the mage. UVs in this GLB already start at the top.
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, source);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const powerOfTwo = (n) => (n & (n - 1)) === 0;
    if (powerOfTwo(source.width) && powerOfTwo(source.height)) {
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    } else {
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    }
    gl.activeTexture(gl.TEXTURE0);
    return texture;
  } finally {
    URL.revokeObjectURL(url);
  }
}

// The auto-rig assigns the staff tip to a toe, the satchel to a thigh and
// part of the cap to the shoulders. Keep these clay pieces rigid by island.
// Weld UV seams for this lookup only, leaving geometry and the GLB intact.
function fixAccessories(p, indices, joints, weights, bones) {
  const parent = new Uint16Array(p.length / 3);
  const weld = new Map();
  function root(i) {
    while (parent[i] !== i) {
      parent[i] = parent[parent[i]];
      i = parent[i];
    }
    return i;
  }
  for (let i = 0; i < parent.length; i++) {
    const key = p.subarray(3 * i, 3 * i + 3).join(',');
    if (!weld.has(key)) weld.set(key, i);
    parent[i] = weld.get(key);
  }
  for (let i = 0; i < indices.length; i += 3) {
    const a = root(indices[i]);
    parent[root(indices[i + 1])] = a;
    parent[root(indices[i + 2])] = a;
  }
  const bounds = new Map();
  for (let i = 0; i < parent.length; i++) {
    const id = root(i);
    if (!bounds.has(id)) bounds.set(id, { minX: Infinity, minY: Infinity, maxY: -Infinity });
    const part = bounds.get(id);
    part.minX = Math.min(part.minX, p[3 * i]);
    part.minY = Math.min(part.minY, p[3 * i + 1]);
    part.maxY = Math.max(part.maxY, p[3 * i + 1]);
  }
  // Measurements in this model's bind space (one unit tall, facing +Z).
  for (let i = 0; i < parent.length; i++) {
    const part = bounds.get(root(i));
    let rigid;
    if (part.minX > 0.17) rigid = bones.LeftHand;
    else if (part.maxY > 0.54) rigid = bones.Head;
    else if (part.minY > 0.16 && part.minY < 0.24) rigid = bones.Spine; // bag and strap
    else if (part.minY < 0.01 && p[3 * i + 1] >= 0.17) rigid = bones.Spine; // robe
    const offset = 4 * i;
    if (rigid !== undefined) {
      joints[offset] = rigid;
      weights[offset] = 1;
      weights.fill(0, offset + 1, offset + 4);
    } else if (part.minY < 0.01 && p[3 * i + 1] > 0.105) {
      // Boots and robe are one island. Fade leg influence into the waist so
      // taking a step does not lift or stretch the whole back of the robe.
      const hem = smooth(0.105, 0.17, p[3 * i + 1]);
      let weakest = offset;
      for (let k = offset + 1; k < offset + 4; k++) {
        if (weights[k] < weights[weakest]) weakest = k;
      }
      for (let k = offset; k < offset + 4; k++) weights[k] *= 1 - hem;
      joints[weakest] = bones.Spine;
      weights[weakest] += hem;
    }
  }
}

// In this Mixamo rig, inverse binds are rigid transforms. The joint pivot in
// mesh space is -Rᵀt. Animating about that pivot in bind axes is equivalent to
// posing the local joint then multiplying by its inverse bind matrix.
function createRig(gltf, skin, inverseBinds) {
  const bones = {};
  const nodes = new Map(skin.joints.map((id, i) => [id, i]));
  const chain = [];
  function visit(id, parent) {
    const node = gltf.nodes[id];
    const index = nodes.get(id);
    if (index !== undefined) {
      bones[node.name.split(':').pop()] = index;
      const b = inverseBinds.subarray(index * 16, index * 16 + 16);
      const pivot = [0, 4, 8].map((j) => -(b[j] * b[12] + b[j+1] * b[13] + b[j+2] * b[14]));
      chain.push({ index, parent, pivot });
      parent = index;
    }
    for (const child of node.children || []) visit(child, parent);
  }
  for (const id of gltf.scenes[gltf.scene || 0].nodes) visit(id, null);

  const palette = Array(skin.joints.length);
  function animate(rotations) {
    for (const { index, parent, pivot } of chain) {
      const inherited = parent === null ? identity : palette[parent];
      const angles = rotations[index];
      if (!angles) {
        palette[index] = inherited;
        continue;
      }
      const [x, y, z] = angles;
      const cx = Math.cos(x), sx = Math.sin(x);
      const cy = Math.cos(y), sy = Math.sin(y);
      const cz = Math.cos(z), sz = Math.sin(z);
      const m = [
        cy * cz, cx * sz + sx * sy * cz, sx * sz - cx * sy * cz, 0,
        -cy * sz, cx * cz - sx * sy * sz, sx * cz + cx * sy * sz, 0,
        sy, -sx * cy, cx * cy, 0,
        0, 0, 0, 1,
      ];
      for (let r = 0; r < 3; r++) {
        m[12 + r] = pivot[r] - m[r] * pivot[0] - m[r+4] * pivot[1] - m[r+8] * pivot[2];
      }
      palette[index] = mul(inherited, m);
    }
    return palette;
  }
  return { bones, animate };
}

// Short, opposing strides under the robe. The staff hand lifts for casts;
// the free arm counterbalances the movement of the oversized mushroom cap.
function pose(b, player, time, action, progress) {
  const airborne = clamp(Math.abs(player.vy) * 0.4, 0, 1);
  const walk = player.moving * (1 - airborne);
  const step = Math.sin(player.phase) * walk;
  const lift = Math.cos(player.phase) * walk;
  const breath = Math.sin(time * 2.35);
  const swing = Math.sin(Math.PI * clamp(progress, 0, 1));
  const cast = action ? swing : 0;
  const strike = action === 'melee' ? swing : 0;
  const dash = action === 'dash' ? swing : 0;
  const raise = action === 'ultimate' ? swing : 0;
  const throwArm = action === 'exile' ? swing : 0;
  const rotations = [];
  for (const side of ['Left', 'Right']) {
    const sign = side === 'Left' ? 1 : -1;
    const knee = Math.max(0, lift * sign) * 0.55 + airborne * (0.55 + sign * 0.23);
    const stride = -step * sign * 0.64 - knee * 0.55 - airborne * 0.2;
    rotations[b[side + 'UpLeg']] = [stride, 0, 0];
    rotations[b[side + 'Leg']] = [knee, 0, 0];
    rotations[b[side + 'Foot']] = [-stride - knee, 0, 0];
  }
  rotations[b.Spine] = [0.024 * breath + 0.07 * walk + 0.19 * dash - 0.09 * raise,
    0.11 * step - 0.33 * strike, 0.046 * step];
  rotations[b.Head] = [-0.04 * breath - 0.04 * walk - 0.09 * cast,
    -0.065 * step + 0.05 * Math.sin(time), -0.052 * step + 0.04 * breath];
  rotations[b.RightArm] = [-0.46 * step - 0.5 * throwArm, 0.43 * cast,
    -0.055 * breath - 0.3 * airborne - 0.74 * raise];
  rotations[b.RightForeArm] = [-0.18 * walk, 0.24 * throwArm, -0.1 * cast];
  rotations[b.LeftArm] = [0, 0.24 * step - 0.26 * cast, 0.14 * walk + 0.55 * cast];
  rotations[b.LeftForeArm] = [-0.12 * walk - 0.35 * cast, 0, 0];
  rotations[b.LeftHand] = [0.06 * breath + 0.13 * step + 0.67 * cast + 0.58 * strike - 0.46 * raise,
    0, -0.2 * walk - 0.72 * cast];
  return rotations;
}

// CPU skinning at stop-motion cadence keeps the shared WebGL1 shader within
// the minimum uniform budget, even with all 65 joints in this asset.
function skinMesh(p, n, joints, weights, palette, positions, normals) {
  let floor = Infinity;
  for (let i = 0, j = 0; i < p.length; i += 3, j += 4) {
    const x = p[i], y = p[i+1], z = p[i+2];
    const nx = n[i], ny = n[i+1], nz = n[i+2];
    let px = 0, py = 0, pz = 0, ax = 0, ay = 0, az = 0;
    for (let k = j; k < j + 4; k++) {
      const w = weights[k];
      if (!w) continue;
      const m = palette[joints[k]];
      px += w * (m[0] * x + m[4] * y + m[8] * z + m[12]);
      py += w * (m[1] * x + m[5] * y + m[9] * z + m[13]);
      pz += w * (m[2] * x + m[6] * y + m[10] * z + m[14]);
      ax += w * (m[0] * nx + m[4] * ny + m[8] * nz);
      ay += w * (m[1] * nx + m[5] * ny + m[9] * nz);
      az += w * (m[2] * nx + m[6] * ny + m[10] * nz);
    }
    positions[i] = px;
    positions[i+1] = py;
    positions[i+2] = pz;
    normals[i] = ax;
    normals[i+1] = ay;
    normals[i+2] = az;
    if (x < 0.187 && y < 0.1) floor = Math.min(floor, py);
  }
  return floor;
}

export async function loadCogumela(renderer) {
  const { gl, U } = renderer;
  const { gltf, readView, readAccessor } = await parseGLB('./assets/cogumello.glb');
  const primitive = gltf.meshes[0].primitives[0];
  const attr = (key) => readAccessor(primitive.attributes[key]).data;
  const p = attr('POSITION'), n = attr('NORMAL');
  const joints = attr('JOINTS_0'), weights = attr('WEIGHTS_0');
  const indices = readAccessor(primitive.indices).data;
  const skin = gltf.skins[0];
  const rig = createRig(gltf, skin, readAccessor(skin.inverseBindMatrices).data);
  fixAccessories(p, indices, joints, weights, rig.bones);
  const image = gltf.images[0];
  const texture = await loadTexture(gl, image, readView(image.bufferView));
  const mesh = renderer.mesh({ p, n, uv: attr('TEXCOORD_0'), c: new Float32Array(p.length).fill(1) }, indices);
  const positions = new Float32Array(p.length);
  const normals = new Float32Array(n.length);
  let prevFrame = -1, prevAction, floor = 0;

  function draw(player, time, action = null, actionProgress = 0) {
    const frame = Math.floor(time * FPS);
    if (frame !== prevFrame || prevAction !== action) {
      const palette = rig.animate(pose(rig.bones, player, frame / FPS, action, actionProgress));
      floor = skinMesh(p, n, joints, weights, palette, positions, normals);
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.p);
      gl.bufferData(gl.ARRAY_BUFFER, positions, gl.DYNAMIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.n);
      gl.bufferData(gl.ARRAY_BUFFER, normals, gl.DYNAMIC_DRAW);
      prevFrame = frame;
      prevAction = action;
    }
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.uniform1i(U.uTex, 1);
    renderer.draw(mesh, mat(player.x, player.y - floor * HEIGHT, player.z, player.rot, HEIGHT), {
      textured: 1,
      tint: [1.0, 0.35, 0.28],
      tintAmt: player.hitFlash > 0 ? 0.65 : 0,
      glow: player.invuln > 0.15 ? 0.25 : 0,
    });
    gl.uniform1i(U.uTex, 0);
    gl.activeTexture(gl.TEXTURE0);
  }

  function drawPortrait(time = 0) {
    draw({ x: 0, y: 0, z: 0, rot: 0, moving: 0, phase: 0, vy: 0 }, time, 'portrait');
  }

  return { draw, drawPortrait, height: HEIGHT };
}
