import * as T from './vendor/three.module.min.js';

function seededRandom(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function canvasTexture(canvas) {
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}

// A continuous, periodic grain field keeps long fascia and adjacent panels consistent.
function woodTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 768;
  const ctx = canvas.getContext('2d');
  const pixels = ctx.createImageData(canvas.width, canvas.height);
  const random = seededRandom(8251);
  const phases = Array.from({ length: 8 }, () => random() * 6.283);
  for (let y = 0; y < canvas.height; y++) {
    const v = y / canvas.height * Math.PI * 2;
    for (let x = 0; x < canvas.width; x++) {
      const u = x / canvas.width * Math.PI * 2;
      const bend = .06 * Math.sin(v + 1.7 * Math.sin(u)) + .027 * Math.sin(v * 2 + u + phases[0]);
      const grain = u + bend + .016 * Math.sin(v * 3 + 2 * u);
      const lines = Math.cos(34 * grain + 2 * Math.sin(7 * grain + phases[1]));
      const pores = Math.pow(Math.max(0, Math.sin(107 * grain + .7 * Math.sin(v + u * 8))), 5);
      const shade = 226 + 6 * Math.sin(5 * grain + phases[2]) + 7 * Math.sin(9 * grain + phases[3])
        + 6 * lines - 10 * pores + 5 * (random() - .5);
      const offset = 4 * (y * canvas.width + x);
      pixels.data[offset] = shade + 4;
      pixels.data[offset + 1] = shade;
      pixels.data[offset + 2] = shade - 4;
      pixels.data[offset + 3] = 255;
    }
  }
  ctx.putImageData(pixels, 0, 0);
  return canvasTexture(canvas);
}

function stoneTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const pixels = ctx.createImageData(256, 256);
  const random = seededRandom(491);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const shade = 212 + 29 * random() + (random() > .986 ? 15 : 0);
    pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = shade;
    pixels.data[i + 3] = 255;
  }
  ctx.putImageData(pixels, 0, 0);
  return canvasTexture(canvas);
}

export function glowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 160;
  canvas.height = 80;
  const ctx = canvas.getContext('2d');
  const pixels = ctx.createImageData(160, 80);
  for (let y = 0; y < 80; y++) {
    for (let x = 0; x < 160; x++) {
      const i = (y * 160 + x) * 4;
      const edge = Math.min(1,(x / 160) * 8, ((159 - x) / 160) * 8);
      pixels.data.set([255, 182, 100, 145 * Math.pow(1 - y / 80, 2) * edge], i);
    }
  }
  ctx.putImageData(pixels, 0, 0);
  return canvasTexture(canvas);
}

export function studioReflection() {
  const c=document.createElement('canvas');
  c.width=256;c.height=128;
  const ctx=c.getContext('2d');
  const sky=ctx.createLinearGradient(0,0,0,128);
  sky.addColorStop(0,'#d3d5d8');sky.addColorStop(.44,'#737c80');
  sky.addColorStop(.62,'#333538');sky.addColorStop(1,'#17181d');
  ctx.fillStyle=sky;ctx.fillRect(0,0,256,128);
  ctx.fillStyle='#fff5df';ctx.fillRect(25,27,32,49);
  ctx.fillStyle='#dee8ed';ctx.fillRect(146,31,16,32);
  ctx.fillStyle='#a1a7ae';ctx.fillRect(190,29,28,25);
  const map=canvasTexture(c);
  map.mapping=T.EquirectangularReflectionMapping;
  return map;
}

export class Surfaces {
  constructor() {
    this.cache = new Map();
    this.textures = new Map();
    this.records = new Map();
  }

  setRecords(records) {
    this.records = new Map(records.map(record => [record.id, record]));
  }

  texture(grain) {
    if (!this.textures.has(grain)) this.textures.set(grain, grain === 'wood' ? woodTexture() : stoneTexture());
    return this.textures.get(grain);
  }

  flat(color, roughness = .64, metalness = 0) {
    const key = [color,roughness,metalness].join('|');
    if (!this.cache.has(key)) this.cache.set(key, new T.MeshStandardMaterial({ color, roughness, metalness }));
    return this.cache.get(key);
  }

  board(id, role) {
    const record = this.records.get(id);
    const color = record?.color || (/^#[\da-f]{6}$/i.test(id || '') ? id : '#bd926b');
    if (role === 'glass') {
      const key = 'glass-' + color;
      if (!this.cache.has(key)) this.cache.set(key, new T.MeshStandardMaterial({
        color: '#99c3ca', roughness: .2, metalness: .15, opacity: .32, transparent: true, depthWrite: false
      }));
      return this.cache.get(key);
    }
    const surface = record?.grain ? 'wood' : (role === 'worktop' || /stone|marble|worktop/i.test(id || '')) ? 'stone' : '';
    if (!surface) return this.flat(color);
    const key = color + surface;
    if (!this.cache.has(key)) {
      this.cache.set(key, new T.MeshStandardMaterial({
        color, map: this.texture(surface), roughness: surface === 'wood' ? .67 : .45, metalness: .025
      }));
    }
    return this.cache.get(key);
  }
}

export const unitBox = new T.BoxGeometry(1, 1, 1);
const unitCylinder = new T.CylinderGeometry(1, 1, 1, 16);
export const v3 = (x, y, z) => new T.Vector3(x, y, z);

export function box(parent, material, x, y, z, sx, sy, sz) {
  if (!(sx > 0 && sy > 0 && sz > 0)) return null;
  const mesh = new T.Mesh(unitBox, material);
  mesh.scale.set(sx, sy, sz);
  mesh.position.set(x + sx / 2, y + sy / 2, z + sz / 2);
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

export function rod(parent, material, from, to, radius) {
  const direction = to.clone().sub(from);
  if (direction.lengthSq() === 0 || radius <= 0) return;
  const mesh = new T.Mesh(unitCylinder, material);
  mesh.position.copy(from).lerp(to, .5);
  mesh.scale.set(radius, direction.length(), radius);
  mesh.quaternion.setFromUnitVectors(v3(0, 1, 0), direction.normalize());
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

export function freeTree(root) {
  root.traverse(child => {
    if (child.userData.ownGeometry) child.geometry?.dispose();
    if (child.userData.ownMaterial) child.material?.dispose();
  });
  root.removeFromParent();
}

