// Logs the structure of a GLB without a browser.
// Usage: npm run inspect-glb   (or: node tools/inspect-glb.mjs path/to/file.glb)
//
// Prints: asset credit/license, node hierarchy, every mesh with its material,
// vertex count, UV sets, local + world bounding boxes, and each material's settings.
import { readFileSync } from 'node:fs';

const file = process.argv[2] ?? 'public/models/case.glb';
const buf = readFileSync(file);

// ---- GLB container: 12-byte header, then JSON chunk, then BIN chunk ----
const jsonLen = buf.readUInt32LE(12);
const gltf = JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8'));
const binStart = 20 + jsonLen + 8;
const bin = buf.subarray(binStart);

// ---- tiny 4x4 matrix helpers (column-major, like glTF) ----
const identity = () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
function mul(a, b) {
  const o = new Array(16).fill(0);
  for (let c = 0; c < 4; c++)
    for (let r = 0; r < 4; r++)
      for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
  return o;
}
function compose(node) {
  if (node.matrix) return node.matrix.slice();
  const [tx, ty, tz] = node.translation ?? [0, 0, 0];
  const [x, y, z, w] = node.rotation ?? [0, 0, 0, 1];
  const [sx, sy, sz] = node.scale ?? [1, 1, 1];
  return [
    (1 - 2 * (y * y + z * z)) * sx, 2 * (x * y + z * w) * sx, 2 * (x * z - y * w) * sx, 0,
    2 * (x * y - z * w) * sy, (1 - 2 * (x * x + z * z)) * sy, 2 * (y * z + x * w) * sy, 0,
    2 * (x * z + y * w) * sz, 2 * (y * z - x * w) * sz, (1 - 2 * (x * x + y * y)) * sz, 0,
    tx, ty, tz, 1,
  ];
}
const apply = (m, [x, y, z]) => [
  m[0] * x + m[4] * y + m[8] * z + m[12],
  m[1] * x + m[5] * y + m[9] * z + m[13],
  m[2] * x + m[6] * y + m[10] * z + m[14],
];

function readVec3(accIndex) {
  const acc = gltf.accessors[accIndex];
  const view = gltf.bufferViews[acc.bufferView];
  const stride = view.byteStride ?? 12;
  const base = (view.byteOffset ?? 0) + (acc.byteOffset ?? 0);
  const out = [];
  for (let i = 0; i < acc.count; i++) {
    const o = base + i * stride;
    out.push([bin.readFloatLE(o), bin.readFloatLE(o + 4), bin.readFloatLE(o + 8)]);
  }
  return out;
}
const fmt = (v) => '[' + v.map((n) => n.toFixed(3).padStart(7)).join(',') + ']';

// ---- report ----
const a = gltf.asset ?? {};
console.log('\n== ASSET ==');
console.log(' generator:', a.generator);
if (a.extras) for (const [k, v] of Object.entries(a.extras)) console.log(` ${k}: ${v}`);
console.log(' extensions:', gltf.extensionsUsed ?? 'none', '| animations:', (gltf.animations ?? []).length, '| skins:', (gltf.skins ?? []).length);

console.log('\n== HIERARCHY (world-space bounding boxes) ==');
function walk(index, parentWorld, depth) {
  const node = gltf.nodes[index];
  const world = mul(parentWorld, compose(node));
  const pad = '  '.repeat(depth);
  const origin = apply(world, [0, 0, 0]);
  console.log(`${pad}• ${node.name ?? '(unnamed)'}  [node ${index}]  origin ${fmt(origin)}`);
  if (node.mesh !== undefined) {
    const mesh = gltf.meshes[node.mesh];
    for (const prim of mesh.primitives) {
      const mat = gltf.materials?.[prim.material];
      const pts = readVec3(prim.attributes.POSITION).map((p) => apply(world, p));
      const min = [0, 1, 2].map((i) => Math.min(...pts.map((p) => p[i])));
      const max = [0, 1, 2].map((i) => Math.max(...pts.map((p) => p[i])));
      const uvSets = Object.keys(prim.attributes).filter((k) => k.startsWith('TEXCOORD'));
      console.log(`${pad}    mesh "${mesh.name}"  material "${mat?.name}"  verts ${pts.length}  UVs: ${uvSets.join(', ') || 'NONE'}`);
      console.log(`${pad}    min ${fmt(min)}  max ${fmt(max)}  size ${fmt(max.map((v, i) => v - min[i]))}`);
    }
  }
  for (const c of node.children ?? []) walk(c, world, depth + 1);
}
for (const root of gltf.scenes[gltf.scene ?? 0].nodes) walk(root, identity(), 0);

console.log('\n== MATERIALS ==');
(gltf.materials ?? []).forEach((m, i) => {
  const p = m.pbrMetallicRoughness ?? {};
  const tex = [p.baseColorTexture && 'baseColor', p.metallicRoughnessTexture && 'metalRough', m.normalTexture && 'normal'].filter(Boolean);
  console.log(` [${i}] ${m.name}  color ${JSON.stringify((p.baseColorFactor ?? [1, 1, 1, 1]).map((v) => +v.toFixed(2)))}  metal ${p.metallicFactor ?? 1}  rough ${(p.roughnessFactor ?? 1).toFixed(2)}  alpha ${m.alphaMode ?? 'OPAQUE'}  textures: ${tex.join(', ') || 'none'}`);
});
console.log('');
