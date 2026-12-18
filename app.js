const cases = {
  gage: {
    kicker: 'CASO 01 · TRAUMATISMO', title: 'Phineas<br>Gage',
    intro: 'El capataz ferroviario que sobrevivió a una barra de hierro que atravesó su cráneo. Su historia abrió preguntas sobre los lóbulos frontales y la conducta.',
    event: 'El 13 de septiembre de 1848, una explosión impulsó una barra de compactación a través de su cabeza mientras trabajaba en una vía ferroviaria. Sobrevivió al accidente.',
    effects: 'Los relatos posteriores describieron cambios en su conducta y adaptación social. No contamos con una evaluación neuropsicológica moderna; los relatos varían en detalle.',
    learning: 'El daño afectó regiones frontales y conexiones de sustancia blanca. La trayectoria se estimó muchos años después usando el cráneo y modelos de neuroimagen.',
    source: 'https://journals.plos.org/plosone/article?id=10.1371/journal.pone.0037454', extraSource: 'https://asklib.hms.harvard.edu/faq/153359', extraLabel: 'NOTA HISTÓRICA · HARVARD',
    sourceLabel: 'LEER RECONSTRUCCIÓN EN PLOS ONE', lesion: 'Regiones frontales izquierdas', caption: 'Lóbulo frontal · trayectoria aproximada',
    view: 'VISTA LATERAL', altView: 'VISTA SUPERIOR'
  },
  hm: {
    kicker: 'CASO 02 · MEMORIA', title: 'Henry<br>Molaison',
    intro: 'Conocido durante décadas como H.M., ayudó a revelar que el lóbulo temporal medial es esencial para formar recuerdos nuevos, aunque otros aprendizajes pueden conservarse.',
    event: 'En 1953, a los 27 años, se sometió a una cirugía en ambos lóbulos temporales mediales para tratar epilepsia grave. La resección afectó estructuras que incluyen partes anteriores del hipocampo y áreas vecinas.',
    effects: 'Después presentó una profunda dificultad para formar nuevos recuerdos declarativos. Conservó recuerdos más antiguos y pudo aprender algunas habilidades motoras sin recordar las sesiones de práctica.',
    learning: 'La lesión bilateral mostró que aprender una habilidad y recordar conscientemente un episodio dependen de sistemas cerebrales distintos. Estudios posteriores precisaron qué tejido permaneció y cuál fue afectado.',
    source: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC3916843/', extraSource: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC497229/', extraLabel: 'REPORTE ORIGINAL · 1957',
    sourceLabel: 'LEER RECONSTRUCCIÓN ANATÓMICA EN PMC', lesion: 'Región temporal medial bilateral', caption: 'Lóbulos temporales mediales · vista esquemática',
    view: 'VISTA MEDIAL', altView: 'VISTA CORONAL'
  }
};

let currentCase = 'gage';
let currentView = 'front';
let yaw = 0;
let pitch = 0.12;
let zoom = 1;
let dragging = false;
let lastPointer = null;
let viewTween = null;
let showRod = true;
let showSkull = true;
const $ = (id) => document.getElementById(id);
const canvas = $('brain-canvas');
const ctx = canvas.getContext('2d');
const TAU = Math.PI * 2;
let paintPending = false;
const hemiMeshes = [-1, 1].map((side) => makeHemisphere(side));
const rodStart = { x: -1.0, y: 1.25, z: -1.65 };
const rodEnd = { x: -0.27, y: 0.22, z: 1.40 };
const rodMesh = makeRod(rodStart, rodEnd);

function makeRod(start, end) {
  const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
  const cross = (a, b) => ({ x: a.y*b.z-a.z*b.y, y: a.z*b.x-a.x*b.z, z: a.x*b.y-a.y*b.x });
  const unit = (v) => { const n = Math.hypot(v.x, v.y, v.z); return { x:v.x/n, y:v.y/n, z:v.z/n }; };
  const axis = unit(sub(end, start));
  const u = unit(cross(axis, { x:0, y:1, z:0 })), v = cross(axis, u);
  const vertices = [], faces = [], segments = 24, rings = 32;
  for (let ring = 0; ring <= rings; ring++) {
    const t = ring / rings;
    const p = { x:start.x+(end.x-start.x)*t, y:start.y+(end.y-start.y)*t, z:start.z+(end.z-start.z)*t };
    for (let i = 0; i < segments; i++) {
      const a = i * Math.PI * 2 / segments, r = 0.065;
      vertices.push({ x:p.x+r*(u.x*Math.cos(a)+v.x*Math.sin(a)), y:p.y+r*(u.y*Math.cos(a)+v.y*Math.sin(a)), z:p.z+r*(u.z*Math.cos(a)+v.z*Math.sin(a)), fold:0, lesion:0 });
    }
  }
  for (let ring = 0; ring < rings; ring++) for (let i = 0; i < segments; i++) {
    const a = ring*segments+i, b = ring*segments+(i+1)%segments;
    faces.push([a, b, a+segments], [b, b+segments, a+segments]);
  }
  for (let i = 1; i < segments - 1; i++) {
    faces.push([0, i+1, i], [rings*segments, rings*segments+i, rings*segments+i+1]);
  }
  return { vertices, faces };
}

function schedulePaint() {
  if (paintPending) return;
  paintPending = true;
  requestAnimationFrame(() => { paintPending = false; renderBrain(); });
}

function makeHemisphere(side) {
  const vertices = [];
  const rows = 50;
  const columns = 64;
  for (let row = 0; row <= rows; row++) {
    const theta = Math.PI * row / rows;
    for (let col = 0; col <= columns; col++) {
      const phi = TAU * col / columns;
      const ripple = 0.060 * Math.sin(9 * phi + Math.sin(theta * 5) * 1.2) + 0.034 * Math.sin(13 * theta - phi * 4) + 0.018 * Math.cos(phi * 17 + theta * 7);
      const fold = 1 + Math.sin(theta) * ripple;
      vertices.push({
        x: side * 0.60 + 0.64 * Math.sin(theta) * Math.cos(phi) * fold,
        y: 0.98 * Math.sin(theta) * Math.sin(phi) * fold,
        z: 0.76 * Math.cos(theta) * fold,
        fold: 0.70 * Math.cos(9 * phi + Math.sin(theta * 5) * 1.2) + 0.30 * Math.cos(7 * theta + phi * 3)
      });
    }
  }
  const faces = [];
  for (let row = 0; row < rows; row++) for (let col = 0; col < columns; col++) {
    const a = row * (columns + 1) + col;
    const b = a + columns + 1;
    faces.push([a, b, a + 1], [a + 1, b, b + 1]);
  }
  return { side, vertices, faces };
}

function lesionWeight(point, side) {
  const targets = currentCase === 'gage'
    ? [{ x: -0.72, y: 0.68, z: 0.25, rx: 0.46, ry: 0.42, rz: 0.37, side: -1 }]
    : [{ x: -0.16, y: -0.25, z: -0.52, rx: 0.29, ry: 0.34, rz: 0.29, side: -1 }, { x: 0.16, y: -0.25, z: -0.52, rx: 0.29, ry: 0.34, rz: 0.29, side: 1 }];
  let max = 0;
  for (const t of targets) {
    if (t.side !== side) continue;
    const d = ((point.x - t.x) / t.rx) ** 2 + ((point.y - t.y) / t.ry) ** 2 + ((point.z - t.z) / t.rz) ** 2;
    max = Math.max(max, Math.exp(-d * 0.9));
  }
  return max;
}

function rotatePoint(p) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  const x = p.x * cy - p.y * sy;
  const y = p.x * sy + p.y * cy;
  const z = p.z;
  return { x, y: y * cp - z * sp, z: y * sp + z * cp, fold: p.fold, lesion: p.lesion, worldX: p.x };
}

function mixColor(base, accent, amount) {
  return base.map((v, i) => Math.round(v * (1 - amount) + accent[i] * amount));
}

function addRodFaces(faces, light) {
  const points = rodMesh.vertices.map(rotatePoint);
  for (const [ia, ib, ic] of rodMesh.faces) {
    const a = points[ia], b = points[ib], c = points[ic];
    const nx = (b.y-a.y)*(c.z-a.z)-(b.z-a.z)*(c.y-a.y);
    const ny = (b.z-a.z)*(c.x-a.x)-(b.x-a.x)*(c.z-a.z);
    const nz = (b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
    const n = Math.hypot(nx, ny, nz) || 1;
    const shine = Math.abs((nx*light.x+ny*light.y+nz*light.z)/n);
    const color = [100, 113, 132].map(v => Math.round(v*(0.65+0.43*shine)));
    faces.push({ a, b, c, depth:(a.y+b.y+c.y)/3, color });
  }
}

function drawSkullGuide(project) {
  const paths = [];
  const sample = (fn, count = 48) => Array.from({length:count+1}, (_, i) => fn(i/count));
  paths.push(sample(t => ({x:1.27*Math.cos(t*TAU), y:1.04*Math.sin(t*TAU), z:-0.15})));
  paths.push(sample(t => ({x:0, y:1.04*Math.cos(t*Math.PI), z:-0.15+1.00*Math.sin(t*Math.PI)})));
  for (const s of [-1, 1]) {
    paths.push(sample(t => { const a=t*TAU; return {x:s*0.50+0.32*Math.cos(a), y:1.06-0.12*Math.cos(a)**2, z:-0.39+0.24*Math.sin(a)}; }));
    paths.push([{x:s*0.82,y:0.94,z:-0.43},{x:s*0.95,y:0.77,z:-0.67},{x:s*0.76,y:0.55,z:-1.06}]);
  }
  paths.push([{x:0,y:1.13,z:-0.44},{x:-0.19,y:1.15,z:-0.77},{x:0.19,y:1.15,z:-0.77},{x:0,y:1.13,z:-0.44}]);
  paths.push(sample(t => ({x:0.77*Math.cos(t*Math.PI), y:0.40+0.77*Math.sin(t*Math.PI), z:-1.27+0.18*Math.abs(Math.cos(t*Math.PI))})));
  paths.push(sample(t => ({x:0.70*Math.cos(t*Math.PI), y:0.44+0.72*Math.sin(t*Math.PI), z:-0.92})));
  for (let i=1; i<11; i++) {
    const a=i*Math.PI/12, x=0.70*Math.cos(a), y=0.44+0.72*Math.sin(a);
    paths.push([{x,y,z:-0.92},{x,y,z:-1.09}]);
  }
  ctx.save(); ctx.strokeStyle='rgba(161,126,72,0.62)'; ctx.lineWidth=1.35; ctx.lineJoin='round'; ctx.lineCap='round';
  for (const path of paths) {
    ctx.beginPath();
    path.forEach((p,i) => { const [x,y]=project(rotatePoint(p)); if (i) ctx.lineTo(x,y); else ctx.moveTo(x,y); });
    ctx.stroke();
  }
  ctx.restore();
}

function drawInternalPath(project) {
  const at = t => ({x:rodStart.x+(rodEnd.x-rodStart.x)*t, y:rodStart.y+(rodEnd.y-rodStart.y)*t, z:rodStart.z+(rodEnd.z-rodStart.z)*t});
  const a=project(rotatePoint(at(0.32))), b=project(rotatePoint(at(0.78)));
  ctx.save(); ctx.strokeStyle='rgba(54,66,85,0.78)'; ctx.lineWidth=2.2; ctx.setLineDash([4,4]);
  ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke(); ctx.restore();
}

function renderBrain() {
  const bounds = canvas.getBoundingClientRect();
  if (!bounds.width || !bounds.height) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  if (canvas.width !== Math.round(bounds.width * dpr) || canvas.height !== Math.round(bounds.height * dpr)) {
    canvas.width = Math.round(bounds.width * dpr);
    canvas.height = Math.round(bounds.height * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const w = bounds.width, h = bounds.height;
  ctx.clearRect(0, 0, w, h);
  const guided = currentCase === 'gage' && (showRod || showSkull);
  const focal = (guided ? Math.min(w * 0.30, h * 0.27) : Math.min(w * 0.46, h * 0.54)) * zoom;
  const centerX = w * 0.5, centerY = h * 0.52;
  const projectedMeshes = hemiMeshes.map((mesh) => mesh.vertices.map((v) => {
    const point = { ...v, lesion: lesionWeight(v, mesh.side) };
    return rotatePoint(point);
  }));
  const light = { x: -0.35, y: 0.55, z: 0.76 };
  const faces = [];
  hemiMeshes.forEach((mesh, meshIndex) => {
    const points = projectedMeshes[meshIndex];
    for (const indices of mesh.faces) {
      const a = points[indices[0]], b = points[indices[1]], c = points[indices[2]];
      if (currentCase === 'hm' && currentView === 'medial' && mesh.side * ((a.worldX + b.worldX + c.worldX) / 3) > 0.50) continue;
      const depth = (a.y + b.y + c.y) / 3;
      const nz = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
      const nx = (b.y - a.y) * (c.z - a.z) - (b.z - a.z) * (c.y - a.y);
      const ny = (b.z - a.z) * (c.x - a.x) - (b.x - a.x) * (c.z - a.z);
      const length = Math.hypot(nx, ny, nz) || 1;
      let shade = 0.86 + 0.12 * Math.max(0, (nx * light.x + ny * light.y + nz * light.z) / length);
      const fold = (a.fold + b.fold + c.fold) / 3;
      shade *= 0.77 + 0.23 * (fold + 1) / 2;
      const lesion = Math.max(a.lesion, b.lesion, c.lesion);
      const base = [198, 207, 221].map((v) => Math.round(v * shade));
      const color = mixColor(base, [232, 73, 77], Math.max(0, Math.min(0.96, (lesion - 0.25) * 1.55)));
      faces.push({ a, b, c, depth, color });
    }
  });
  if (currentCase === 'gage' && showRod) addRodFaces(faces, light);
  faces.sort((f1, f2) => f1.depth - f2.depth);
  const project = (p) => {
    const perspective = 4.2 / (4.2 - p.y * 0.32);
    return [centerX + p.x * focal * perspective, centerY - p.z * focal * perspective];
  };
  for (const f of faces) {
    const [ax, ay] = project(f.a), [bx, by] = project(f.b), [cx, cy] = project(f.c);
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.lineTo(cx, cy); ctx.closePath();
    ctx.fillStyle = `rgb(${f.color[0]} ${f.color[1]} ${f.color[2]})`; ctx.fill();
      ctx.strokeStyle = 'rgba(108,123,147,0.025)'; ctx.lineWidth = 0.35; ctx.stroke();
  }
  if (currentCase === 'gage' && showSkull) drawSkullGuide(project);
  if (currentCase === 'gage' && showRod) drawInternalPath(project);
  $('canvas-label').textContent = currentView === 'side' ? 'VISTA LATERAL' : currentView === 'top' ? 'VISTA SUPERIOR' : currentView === 'medial' ? 'VISTA MEDIAL · CORTE ESQUEMÁTICO' : currentView === 'free' ? 'ROTACIÓN LIBRE' : 'VISTA FRONTAL';
}

function setView(view, instant = false) {
  currentView = view;
  const targets = { front: [0, 0.12], side: [-1.35, 0.08], top: [0.05, -1.22], medial: [0, 0.82] };
  const from = [yaw, pitch], to = targets[view] || targets.front;
  if (viewTween) cancelAnimationFrame(viewTween);
  if (instant) { yaw = to[0]; pitch = to[1]; }
  else {
    const started = performance.now();
    const animate = (now) => {
      const t = Math.min(1, (now - started) / 280), ease = 1 - (1 - t) ** 3;
      yaw = from[0] + (to[0] - from[0]) * ease; pitch = from[1] + (to[1] - from[1]) * ease;
      schedulePaint();
      if (t < 1) viewTween = requestAnimationFrame(animate);
    };
    viewTween = requestAnimationFrame(animate);
  }
  document.querySelectorAll('.view-presets button').forEach((button) => button.classList.toggle('selected', button.dataset.view === view));
  schedulePaint();
}

function renderCase() {
  const data = cases[currentCase];
  $('case-panel').setAttribute('aria-labelledby', `tab-${currentCase}`);
  $('case-kicker').textContent = data.kicker;
  $('case-title').innerHTML = data.title;
  $('case-intro').textContent = data.intro;
  $('case-event').textContent = data.event;
  $('case-effects').textContent = data.effects;
  $('case-learning').textContent = data.learning;
  $('case-source').href = data.source;
  $('case-source').innerHTML = `${data.sourceLabel} <span>↗</span>`;
  $('case-source-extra').href = data.extraSource;
  $('case-source-extra').innerHTML = `${data.extraLabel} <span>↗</span>`;
  $('legend-lesion').textContent = data.lesion;
  $('gage-portrait').hidden = currentCase !== 'gage';
  $('hm-portrait').hidden = currentCase !== 'hm';
  $('hm-atlas').hidden = currentCase !== 'hm';
  $('gage-options').hidden = currentCase !== 'gage';
  updateGuides();
  document.querySelectorAll('.case-tab').forEach((tab) => {
    const active = tab.dataset.case === currentCase;
    tab.classList.toggle('active', active);
    tab.setAttribute('aria-selected', String(active));
  });
  setView(currentCase === 'gage' ? 'side' : 'medial', true);
}

function updateGuides() {
  $('brain-stage').classList.toggle('expanded', currentCase === 'gage' && (showRod || showSkull));
  $('rod-legend').hidden = currentCase !== 'gage' || !showRod;
  schedulePaint();
}

$('show-rod').addEventListener('change', (event) => { showRod = event.target.checked; updateGuides(); });
$('show-skull').addEventListener('change', (event) => { showSkull = event.target.checked; updateGuides(); });

document.querySelectorAll('.case-tab').forEach((tab) => tab.addEventListener('click', () => {
  currentCase = tab.dataset.case;
  zoom = 1;
  renderCase();
}));
document.querySelectorAll('.view-presets button').forEach((button) => button.addEventListener('click', () => setView(button.dataset.view)));
  $('reset-view').addEventListener('click', () => { zoom = 1; setView(currentCase === 'gage' ? 'side' : 'medial'); });
$('zoom-in').addEventListener('click', () => { zoom = Math.min(1.65, zoom + 0.12); schedulePaint(); });
$('zoom-out').addEventListener('click', () => { zoom = Math.max(0.70, zoom - 0.12); schedulePaint(); });
canvas.addEventListener('pointerdown', (event) => { dragging = true; lastPointer = [event.clientX, event.clientY]; canvas.setPointerCapture(event.pointerId); canvas.classList.add('dragging'); });
canvas.addEventListener('pointermove', (event) => {
  if (!dragging || !lastPointer) return;
  currentView = 'free';
  document.querySelectorAll('.view-presets button').forEach((button) => button.classList.remove('selected'));
  yaw += (event.clientX - lastPointer[0]) * 0.009;
  pitch = Math.max(-1.40, Math.min(1.40, pitch + (event.clientY - lastPointer[1]) * 0.008));
  lastPointer = [event.clientX, event.clientY];
  schedulePaint();
});
function stopDrag() { dragging = false; lastPointer = null; canvas.classList.remove('dragging'); }
canvas.addEventListener('pointerup', stopDrag);
canvas.addEventListener('pointercancel', stopDrag);
canvas.addEventListener('wheel', (event) => { event.preventDefault(); zoom = Math.max(0.70, Math.min(1.65, zoom - Math.sign(event.deltaY) * 0.07)); schedulePaint(); }, { passive: false });

renderCase();
schedulePaint();
new ResizeObserver(schedulePaint).observe(canvas);
