// Visualização 3D da caixa + passo a passo de montagem (um item por passo, com frase)
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

const S = 0.1; // mm -> unidades da cena (cm)
const EPS = 1e-6;

// ---------- frases de montagem ----------
function orientation(p) {
  const it = p.item;
  if (it.shape === 'cyl') {
    const axisVertical = Math.abs(p.h - Math.max(...it.dims)) < EPS && Math.abs(p.w - p.l) < EPS;
    return axisVertical ? 'em pé' : 'deitado';
  }
  const d = [...it.dims].sort((a, b) => a - b);
  const thin = d[0] <= 0.35 * d[1];
  if (Math.abs(p.h - d[0]) < EPS) return thin ? 'deitada' : 'deitado';
  if (Math.abs(p.h - d[2]) < EPS) return thin ? 'em pé' : 'em pé';
  return thin ? 'de lado' : 'de lado';
}
function where(p, inner) {
  const L = p.x <= EPS, R = p.x + p.w >= inner[0] - EPS, B = p.y <= EPS, F = p.y + p.l >= inner[1] - EPS;
  const cx = p.x + p.w / 2, cy = p.y + p.l / 2;
  const h = L && R ? '' : L ? 'à esquerda' : R ? 'à direita' : cx < inner[0] / 3 ? 'mais à esquerda' : cx > inner[0] * 2 / 3 ? 'mais à direita' : 'no centro';
  const v = B && F ? '' : B ? 'atrás' : F ? 'na frente' : '';
  if (v && h && !h.startsWith('mais') && h !== 'no centro') return `no canto ${v === 'atrás' ? 'de trás' : 'da frente'} ${h}`;
  return [v === 'atrás' ? 'encostada atrás' : v, h].filter(Boolean).join(', ') || 'ocupando toda a área';
}
export function stepSentence(p, all, inner) {
  let base = 'no fundo da caixa';
  if (p.z > EPS) {
    const under = all.filter(q => q !== p && Math.abs(q.z + q.h - p.z) < EPS &&
      Math.min(p.x + p.w, q.x + q.w) - Math.max(p.x, q.x) > 0 &&
      Math.min(p.y + p.l, q.y + q.l) - Math.max(p.y, q.y) > 0);
    const names = [...new Set(under.map(q => q.item.name))];
    base = names.length ? 'sobre ' + names.slice(0, 2).join(' e ') + (names.length > 2 ? '…' : '') : 'em cima da camada anterior';
  }
  return `${orientation(p)}, ${base}, ${where(p, inner)}`;
}

// ---------- viewer ----------
export class Viewer {
  constructor(stage, { onStep } = {}) {
    this.stage = stage; this.onStep = onStep || (() => {});
    this.meshes = []; this.anim = null; this.playT = null;
    const renderer = this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    stage.prepend(renderer.domElement);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(35, 1, 0.1, 1000);
    this.controls = new OrbitControls(this.camera, renderer.domElement);
    this.controls.enableDamping = true;
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0xb0b4bc, 1.6));
    const sun = new THREE.DirectionalLight(0xffffff, 1.4); sun.position.set(30, 60, 40); this.scene.add(sun);
    this.resize = () => { const b = stage.getBoundingClientRect(); if (!b.width) return; renderer.setSize(b.width, b.height, false); this.camera.aspect = b.width / Math.max(b.height, 1); this.camera.updateProjectionMatrix(); };
    this.ro = new ResizeObserver(this.resize); this.ro.observe(stage); this.resize();
    renderer.setAnimationLoop(() => {
      const a = this.anim;
      if (a) { const k = Math.min(1, (performance.now() - a.t0) / 260); a.m.position.y = a.m.userData.home.y + 8 * (1 - k) * (1 - k); if (k >= 1) this.anim = null; }
      this.controls.update(); renderer.render(this.scene, this.camera);
    });
  }

  build(res, colorOf) {
    if (this.group) { this.scene.remove(this.group); this.group.traverse(o => { o.geometry && o.geometry.dispose(); o.material && o.material.dispose(); }); }
    const group = this.group = new THREE.Group(); this.meshes = [];
    const [X, Y, Z] = res.inner.map(v => v * S);
    const boxGeo = new THREE.BoxGeometry(X, Z, Y);
    const walls = new THREE.Mesh(boxGeo, new THREE.MeshBasicMaterial({ color: 0xc8a26b, transparent: true, opacity: .10, side: THREE.BackSide, depthWrite: false }));
    walls.position.set(X / 2, Z / 2, Y / 2); group.add(walls);
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(boxGeo), new THREE.LineBasicMaterial({ color: 0x8a6a3d }));
    edges.position.copy(walls.position); group.add(edges);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(X, Y), new THREE.MeshStandardMaterial({ color: 0xd9bf94, roughness: 1 }));
    floor.rotation.x = -Math.PI / 2; floor.position.set(X / 2, 0.01, Y / 2); group.add(floor);

    this.order = res.placed.slice().sort((a, b) => (a.z - b.z) || (a.y - b.y) || (a.x - b.x));
    this.inner = res.inner;
    for (const p of this.order) {
      let g;
      if (p.item.shape === 'cyl') {
        const s3 = [p.w, p.h, p.l];
        const ax = s3[0] !== s3[1] && s3[0] !== s3[2] ? 0 : s3[2] !== s3[0] && s3[2] !== s3[1] ? 2 : 1;
        const len = s3[ax], rad = Math.min(...s3.filter((_, i) => i !== ax)) / 2;
        g = new THREE.CylinderGeometry(rad * S - .02, rad * S - .02, len * S - .04, 28);
        if (ax === 0) g.rotateZ(Math.PI / 2); else if (ax === 2) g.rotateX(Math.PI / 2);
      } else g = new THREE.BoxGeometry(p.w * S - .04, p.h * S - .04, p.l * S - .04);
      const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: colorOf(p.item.sku), roughness: .55, metalness: .05 }));
      m.add(new THREE.LineSegments(new THREE.EdgesGeometry(g), new THREE.LineBasicMaterial({ color: 0x111827, transparent: true, opacity: .35 })));
      m.userData = { home: new THREE.Vector3((p.x + p.w / 2) * S, (p.z + p.h / 2) * S, (p.y + p.l / 2) * S), p };
      m.position.copy(m.userData.home); group.add(m); this.meshes.push(m);
    }
    group.position.set(-X / 2, 0, -Y / 2);
    this.scene.add(group);
    // vista de frente, um pouco de cima e da direita: +x = direita, +y (fundo->frente) = frente
    const r = Math.max(X, Y, Z);
    this.camera.position.set(r * 0.55, r * 1.25, r * 1.85); this.controls.target.set(0, Z * 0.35, 0); this.controls.update();
    this.show(this.meshes.length, false);
  }

  get total() { return this.meshes.length; }
  sentence(n) {
    if (!n) return 'Caixa vazia';
    const p = this.meshes[n - 1].userData.p;
    return stepSentence(p, this.order, this.inner);
  }
  show(n, drop) {
    this.step = n;
    this.meshes.forEach((m, i) => {
      m.visible = i < n; m.position.copy(m.userData.home);
      m.material.emissive && m.material.emissive.setHex(i === n - 1 && n < this.meshes.length ? 0x333333 : 0x000000);
    });
    if (drop && n > 0) { const m = this.meshes[n - 1]; m.position.y += 8; this.anim = { m, t0: performance.now() }; }
    this.onStep(n, n ? this.meshes[n - 1].userData.p : null);
  }
  play(onEnd) {
    if (this.playT) return this.pause();
    if (this.step >= this.total) this.show(0, false);
    const dt = Math.max(500, Math.min(1400, 12000 / Math.max(1, this.total)));
    this.playT = setInterval(() => { const v = this.step + 1; this.show(v, true); if (v >= this.total) { this.pause(); onEnd && onEnd(); } }, dt);
    return true;
  }
  pause() { clearInterval(this.playT); this.playT = null; return false; }
  dispose() {
    this.pause();
    this.renderer.setAnimationLoop(null); this.ro.disconnect();
    this.renderer.dispose(); this.renderer.forceContextLoss(); this.renderer.domElement.remove();
  }
}
