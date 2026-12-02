// Product cards in 3D (2 Dec 2026). img2threejs method: each shape is built in code,
// the real product photo is the print. Each card turns slowly while on screen and
// spins one full turn on hover or tap. Reduced motion or no WebGL keeps the photo.
//
// Markup: <div class="prod-3d" data-shape="bag|pouch|bottle|coil" data-tex="img/x.jpg"
//              data-crop="u0,v0,u1,v1"> <img …> </div>
// data-crop is the part of the photo the product fills, as fractions (v measured from the bottom).
import * as THREE from 'three';

const log = (label) => (window.__motion = window.__motion || []).push([label, Math.round(performance.now())]);

function cropped(tex, crop) {
  const [u0, v0, u1, v1] = crop;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.repeat.set(u1 - u0, v1 - v0);
  tex.offset.set(u0, v0);
  return tex;
}

// A filled sack or pouch: flat seams at the edges, belly in the middle, slightly pinched ends.
function sack(tex, { W, H, D, seams }) {
  const face = () => {
    const g = new THREE.PlaneGeometry(W, H, 40, 52);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const nx = p.getX(i) / (W / 2), ny = p.getY(i) / (H / 2);
      const belly = Math.pow(Math.max(0, 1 - nx * nx), 0.55) * Math.pow(Math.max(0, 1 - Math.pow(ny, 6)), 0.7);
      p.setX(i, p.getX(i) * (1 - 0.05 * Math.pow(Math.abs(ny), 8)));
      p.setZ(i, D * belly);
    }
    g.computeVertexNormals();
    return g;
  };
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.75, side: THREE.DoubleSide });
  const group = new THREE.Group();
  group.add(new THREE.Mesh(face(), mat));
  const back = new THREE.Mesh(face(), mat); back.rotation.y = Math.PI; group.add(back);
  if (seams) {
    const seamMat = new THREE.MeshStandardMaterial({ color: 0xf3f3ef, roughness: 0.9 });
    for (const y of [H / 2, -H / 2]) {
      const s = new THREE.Mesh(new THREE.BoxGeometry(W * 0.96, 0.035, 0.03), seamMat);
      s.position.y = y; group.add(s);
    }
  }
  return group;
}

// A round plastic bottle: the label photo wraps the front half, plain white behind,
// a domed shoulder and a ribbed green cap.
function bottle(tex) {
  const R = 0.42, Hb = 0.95;
  const white = new THREE.MeshStandardMaterial({ color: 0xf4f5f2, roughness: 0.45 });
  const label = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45 });
  const group = new THREE.Group();
  const front = new THREE.Mesh(new THREE.CylinderGeometry(R, R, Hb, 48, 1, true, -Math.PI / 2, Math.PI), label);
  const back = new THREE.Mesh(new THREE.CylinderGeometry(R, R, Hb, 48, 1, true, Math.PI / 2, Math.PI), white);
  front.position.y = back.position.y = -0.18;
  group.add(front, back);
  const pts = [];
  for (let i = 0; i <= 12; i++) { const t = i / 12; pts.push(new THREE.Vector2(R - (R - 0.2) * Math.sin(t * Math.PI / 2) ** 2, 0.29 + t * 0.2)); }
  group.add(new THREE.Mesh(new THREE.LatheGeometry(pts, 48), white));
  const base = new THREE.Mesh(new THREE.CircleGeometry(R, 48), white); base.rotation.x = Math.PI / 2; base.position.y = -0.655; group.add(base);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.22, 32), new THREE.MeshStandardMaterial({ color: 0x1f8a3a, roughness: 0.5 }));
  cap.position.y = 0.6; group.add(cap);
  group.scale.setScalar(1.15);
  return group;
}

// A coil of black drip pipe: stacked rings, with green ties holding it.
function coil() {
  const pipe = new THREE.MeshStandardMaterial({ color: 0x1b1d1b, roughness: 0.55 });
  const stripe = new THREE.MeshStandardMaterial({ color: 0x2f9a4a, roughness: 0.6 });
  const group = new THREE.Group();
  for (let row = 0; row < 4; row++) for (let ring = 0; ring < 3; ring++) {
    const t = new THREE.Mesh(new THREE.TorusGeometry(0.58 + ring * 0.075, 0.036, 12, 72), pipe);
    t.rotation.x = Math.PI / 2; t.position.y = (row - 1.5) * 0.075; group.add(t);
  }
  for (let k = 0; k < 4; k++) {
    const a = k * Math.PI / 2 + 0.4;
    const tie = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.34, 0.03), stripe);
    tie.position.set(Math.cos(a) * 0.66, 0, Math.sin(a) * 0.66); tie.rotation.y = -a + Math.PI / 2;
    group.add(tie);
  }
  group.scale.setScalar(1.05);
  return group;
}

async function mount(box) {
  const canvas = document.createElement('canvas');
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true }); } catch (e) { return; }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 20);
  camera.position.set(0, 0.05, 3.6);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xd8dccb, 1.6));
  const key = new THREE.DirectionalLight(0xffffff, 1.4); key.position.set(1.5, 2, 3); scene.add(key);

  const shape = box.dataset.shape;
  const crop = (box.dataset.crop || '0,0,1,1').split(',').map(Number);
  const tex = shape === 'coil' ? null : cropped(await new THREE.TextureLoader().loadAsync(box.dataset.tex), crop);
  const model =
    shape === 'pouch' ? sack(tex, { W: 1.05, H: 1.45, D: 0.05, seams: false }) :
    shape === 'bottle' ? bottle(tex) :
    shape === 'coil' ? coil() :
    sack(tex, { W: 1.05, H: 1.45, D: 0.16, seams: true });
  const spinner = new THREE.Group();
  spinner.add(model);
  // the coil turns about its own axis, seen from above so its opening shows; the rest stand upright
  spinner.rotation.x = shape === 'coil' ? 0.75 : -0.06;
  scene.add(spinner);

  const fit = () => {
    const r = box.getBoundingClientRect();
    renderer.setSize(r.width, r.height, false);
    camera.aspect = r.width / r.height; camera.updateProjectionMatrix();
  };
  box.appendChild(canvas); fit(); box.classList.add('is-3d');
  new ResizeObserver(fit).observe(box);

  // idle: a slow turn; hover or tap: one extra full turn, eased out over 1.1 s
  const idle = 0.5;
  let spinAt = -1;
  const spin = () => { if (spinAt < 0) { spinAt = performance.now(); log('spin-start ' + shape); } };
  box.addEventListener('pointerenter', spin);
  box.addEventListener('touchstart', spin, { passive: true });

  let visible = false, last = performance.now(), base = Math.random() * Math.PI * 2;
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible) { last = performance.now(); requestAnimationFrame(tick); }
  }).observe(box);
  function tick(now) {
    if (!visible) return;
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    base += idle * dt;
    let extra = 0;
    if (spinAt >= 0) {
      const t = Math.min(1, (now - spinAt) / 1100);
      extra = Math.PI * 2 * (1 - Math.pow(1 - t, 3));
      if (t >= 1) { base += Math.PI * 2; spinAt = -1; extra = 0; log('spin-end ' + shape); }
    }
    spinner.rotation.y = base + extra;
    renderer.render(scene, camera);
    requestAnimationFrame(tick);
  }
}

if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
  // build each model only when its card comes near the screen
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) { io.unobserve(e.target); mount(e.target).catch(() => {}); } });
  }, { rootMargin: '200px' });
  document.querySelectorAll('.prod-3d').forEach((b) => io.observe(b));
}
