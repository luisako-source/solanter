// Tu tejado en 3D: foto aérea del IGN, edificios de Overture y una simulación de sol, polvo y limpieza.
// Este módulo se carga solo cuando alguien pide ver su tejado.
import * as T from "../lib/three/three.min.js";

const $ = id => document.getElementById(id), C = window.SOLANTER;
const RAD = Math.PI / 180, R_T = 6378137, PLACA = [1.13, 1.76];
const nf = n => new Intl.NumberFormat("es-ES", { maximumFractionDigits: 0, useGrouping: "always" }).format(n);
const suave = t => t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
const calma = matchMedia("(prefers-reduced-motion:reduce)").matches;
let ren, cam, esc, ctl, sol, cielo, vivo = false, casa, bloques = [], techos, placas, polvo, robot, borde, escala, suelo = [];
let tareas = [], limpias = 0, hora = .6, origen, turno = 0;

/* ---------- Coordenadas: metros alrededor del punto elegido ---------- */
const mx = lon => (lon + 180) / 360, my = lat => (1 - Math.log(Math.tan(lat * RAD) + 1 / Math.cos(lat * RAD)) / Math.PI) / 2;
function situar(lat, lon) { const m = 2 * Math.PI * R_T * Math.cos(lat * RAD); origen = { lat, lon, x: mx(lon), y: my(lat), m }; }
const aM = (lat, lon) => [(mx(lon) - origen.x) * origen.m, (my(lat) - origen.y) * origen.m];

/* ---------- Escena ---------- */
function preparar() {
  const lienzo = $("c3-lienzo");
  ren = new T.WebGLRenderer({ canvas: lienzo, antialias: true, powerPreference: "high-performance" });
  ren.setPixelRatio(Math.min(devicePixelRatio, 2)); ren.shadowMap.enabled = true; 
  ren.outputColorSpace = T.SRGBColorSpace;
  esc = new T.Scene(); cielo = new T.Color("#A9CBE3"); esc.background = cielo; esc.fog = new T.Fog(cielo, 420, 1500);
  cam = new T.PerspectiveCamera(42, 1, 1, 6000);
  ctl = new T.OrbitControls(cam, lienzo); ctl.enableDamping = true; ctl.maxPolarAngle = 1.42; ctl.minDistance = 14; ctl.maxDistance = 900; ctl.autoRotateSpeed = .55;
  ctl.addEventListener("start", () => { ctl.autoRotate = false; });
  esc.add(new T.HemisphereLight("#EAF4FF", "#CDBFA6", 2.15));
  sol = new T.DirectionalLight("#FFF1D6", 2.6); sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); sol.shadow.bias = -.0006; sol.shadow.normalBias = .25;
  esc.add(sol, sol.target);
  new ResizeObserver(medida).observe(lienzo.parentElement);
  let a = null; // un toque sin arrastrar elige otro tejado
  lienzo.addEventListener("pointerdown", e => { a = [e.clientX, e.clientY]; });
  lienzo.addEventListener("pointerup", e => { if (a && Math.hypot(e.clientX - a[0], e.clientY - a[1]) < 7) tocar(e); a = null; });
  lienzo.addEventListener("webglcontextlost", () => decir("El 3D se ha parado. Cierra y vuelve a abrirlo."));
}
function medida() {
  const r = ren.domElement.parentElement, w = r.clientWidth, h = r.clientHeight; if (!w || !h) return;
  ren.setSize(w, h, false); cam.aspect = w / h; cam.fov = w < h ? 56 : 42; cam.updateProjectionMatrix();
}
let antes = 0;
function bucle(t) {
  if (!vivo) return; requestAnimationFrame(bucle);
  const dt = Math.min(.05, (t - antes) / 1000); antes = t;
  tareas = tareas.filter(f => f(dt) !== false);
  ctl.update(); ren.render(esc, cam);
}
// Animación de duración fija; se cancela si se elige otro tejado
function animar(seg, paso) {
  const mio = turno; if (calma) seg = .01;
  return new Promise(ok => { let t = 0; tareas.push(dt => { if (mio !== turno) { ok(false); return false; } t = Math.min(1, t + dt / seg); paso(t); if (t === 1) { ok(true); return false; } }); });
}

/* ---------- Foto aérea ---------- */
function foto(z, lado) {
  const n = 2 ** z, cx = origen.x * n, cy = origen.y * n, x0 = Math.round(cx) - lado / 2, y0 = Math.round(cy) - lado / 2;
  const c = document.createElement("canvas"); c.width = c.height = lado * 256; const g = c.getContext("2d");
  g.fillStyle = "#A79C86"; g.fillRect(0, 0, c.width, c.height);
  const tx = new T.CanvasTexture(c); tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = 8;
  let bien = 0; const todas = [];
  for (let i = 0; i < lado; i++) for (let j = 0; j < lado; j++) todas.push(new Promise(ok => {
    const im = new Image(); im.crossOrigin = "anonymous"; im.onerror = ok; im.onload = () => { bien++; g.drawImage(im, i * 256, j * 256); ok(); };
    im.src = `https://www.ign.es/wmts/pnoa-ma?layer=OI.OrthoimageCoverage&style=default&tilematrixset=GoogleMapsCompatible&Service=WMTS&Request=GetTile&Version=1.0.0&Format=image/jpeg&TileMatrix=${z}&TileCol=${x0 + i}&TileRow=${y0 + j}`;
  }));
  const m = origen.m / n; // metros por tesela
  return { tx, m0: [(x0 - cx) * m, (y0 - cy) * m], t: lado * m, lista: Promise.all(todas).then(() => { tx.needsUpdate = true; return bien; }), g };
}
function ponerSuelo(f, y) {
  const s = new T.Mesh(new T.PlaneGeometry(f.t, f.t), new T.MeshLambertMaterial({ map: f.tx })); s.rotation.x = -Math.PI / 2;
  s.position.set(f.m0[0] + f.t / 2, y, f.m0[1] + f.t / 2); s.receiveShadow = true; esc.add(s); suelo.push(s); return s;
}

/* ---------- Edificios ---------- */
const area = p => { let a = 0; for (let i = 0; i < p.length; i++) { const u = p[i], v = p[(i + 1) % p.length]; a += u[0] * v[1] - v[0] * u[1]; } return a / 2; };
const dentro = (x, y, p) => { let r = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) r = !r; return r; };
const aBorde = (x, y, p) => { let d = 1e9; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [ax, ay] = p[j], bx = p[i][0] - ax, by = p[i][1] - ay, k = Math.max(0, Math.min(1, ((x - ax) * bx + (y - ay) * by) / (bx * bx + by * by || 1))); d = Math.min(d, Math.hypot(x - ax - k * bx, y - ay - k * by)); } return d; };

async function traerEdificios(radio) {
  const dl = radio / 111000, dn = dl / Math.cos(origen.lat * RAD), pide = [];
  for (let x = Math.floor((origen.lon - dn) * 100); x <= Math.floor((origen.lon + dn) * 100); x++)
    for (let y = Math.floor((origen.lat - dl) * 100); y <= Math.floor((origen.lat + dl) * 100); y++)
      pide.push(fetch(`datos/edificios/${x}_${y}.json`).then(r => r.ok ? r.json() : []).catch(() => []).then(l => l.map(b => {
        let lx = x / 100 + b[1] / 1e6, ly = y / 100 + b[2] / 1e6; const p = [aM(ly, lx)];
        for (let i = 3; i < b.length; i += 2) { lx += b[i] / 1e6; ly += b[i + 1] / 1e6; p.push(aM(ly, lx)); }
        if (area(p) < 0) p.reverse(); return { p, h: b[0] / 10, a: Math.abs(area(p)) };
      })));
  const l = (await Promise.all(pide)).flat().filter(b => Math.hypot(...b.p[0]) < radio);
  // Si no hay altura, la de los vecinos; las naves grandes, 7 m; el resto, según tamaño
  const con = l.filter(b => b.h && b.a > 40);
  for (const b of l) if (!b.h) {
    const v = con.filter(c => Math.hypot(c.p[0][0] - b.p[0][0], c.p[0][1] - b.p[0][1]) < 45).map(c => c.h).sort((x, y) => x - y);
    b.h = b.a < 35 ? 2.8 : b.a > 700 ? 7.5 : v.length > 2 ? v[v.length >> 1] : 6;
  }
  return l;
}

let ventanas;
function texturaPared() {
  if (ventanas) return ventanas;
  const c = document.createElement("canvas"); c.width = 128; c.height = 128; const g = c.getContext("2d");
  g.fillStyle = "#fff"; g.fillRect(0, 0, 128, 128); g.fillStyle = "rgba(0,0,0,.05)"; g.fillRect(0, 118, 128, 10);
  g.fillStyle = "#C9C5BC"; g.fillRect(36, 28, 56, 64); g.fillStyle = "#5C6B7A"; g.fillRect(41, 33, 46, 54); g.fillStyle = "#8EA0B0"; g.fillRect(41, 33, 22, 54);
  ventanas = new T.CanvasTexture(c); ventanas.colorSpace = T.SRGBColorSpace; ventanas.wrapS = ventanas.wrapT = T.RepeatWrapping; ventanas.anisotropy = 8; return ventanas;
}
function levantar(l, f) {
  const tp = [], tu = [], ti = [], wp = [], wu = [], wc = [], wn = [], wi = [];
  const px = f.g.getImageData(0, 0, f.g.canvas.width, f.g.canvas.height), W = px.width;
  const muestra = (x, z) => { const i = Math.round((x - f.m0[0]) / f.t * W), j = Math.round((z - f.m0[1]) / f.t * W); if (i < 0 || j < 0 || i >= W || j >= W) return [190, 178, 160]; const k = (j * W + i) * 4; return [px.data[k], px.data[k + 1], px.data[k + 2]]; };
  for (const b of l) {
    const n = tp.length / 3;
    for (const [x, z] of b.p) { tp.push(x, b.h, z); tu.push((x - f.m0[0]) / f.t, 1 - (z - f.m0[1]) / f.t); }
    for (const [i, j, k] of T.ShapeUtils.triangulateShape(b.p.map(p => new T.Vector2(p[0], p[1])), [])) ti.push(n + i, n + k, n + j);
    // Fachada: tono claro sacado del propio tejado
    const cx = b.p.reduce((s, p) => s + p[0], 0) / b.p.length, cz = b.p.reduce((s, p) => s + p[1], 0) / b.p.length, m = muestra(cx, cz), col = m.map((v, i) => (v * .28 + [232, 222, 205][i] * .72) / 255);
    const plantas = Math.max(1, Math.round(b.h / 3.1)), lisa = b.a > 700 || b.h < 3.4;
    for (let i = 0; i < b.p.length; i++) {
      const [x0, z0] = b.p[i], [x1, z1] = b.p[(i + 1) % b.p.length], d = Math.hypot(x1 - x0, z1 - z0), q = wp.length / 3; if (d < .2) continue;
      const nx = (z1 - z0) / d, nz = -(x1 - x0) / d, huecos = lisa || d < 2.6 ? 0 : Math.max(1, Math.round(d / 3.4));
      wp.push(x0, 0, z0, x1, 0, z1, x1, b.h, z1, x0, b.h, z0);
      wu.push(...(huecos ? [0, 0, huecos, 0, huecos, plantas, 0, plantas] : [.05, .3, .1, .3, .1, .35, .05, .35]));
      for (let k = 0; k < 4; k++) { wn.push(nx, 0, nz); const s = k < 2 ? .82 : 1; wc.push(...col.map(v => (v * s) ** 2.2)); }
      wi.push(q, q + 2, q + 1, q, q + 3, q + 2);
    }
  }
  const G = (p, u, i, n, c) => { const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(new Float32Array(p), 3)); g.setAttribute("uv", new T.BufferAttribute(new Float32Array(u), 2)); if (c) g.setAttribute("color", new T.BufferAttribute(new Float32Array(c), 3)); g.setIndex(i); if (n) g.setAttribute("normal", new T.BufferAttribute(new Float32Array(n), 3)); else g.computeVertexNormals(); return g; };
  techos = new T.Mesh(G(tp, tu, ti), new T.MeshLambertMaterial({ map: f.tx, side: T.DoubleSide }));
  const w = new T.Mesh(G(wp, wu, wi, wn, wc), new T.MeshLambertMaterial({ map: texturaPared(), vertexColors: true, side: T.DoubleSide }));
  for (const m of [techos, w]) { m.castShadow = m.receiveShadow = true; esc.add(m); suelo.push(m); }
}

/* ---------- Placas ---------- */
let matPlaca;
function materialPlaca() {
  if (matPlaca) return matPlaca;
  const c = document.createElement("canvas"); c.width = 192; c.height = 300; const g = c.getContext("2d");
  g.fillStyle = "#C7CED6"; g.fillRect(0, 0, 192, 300); g.fillStyle = "#0A1C38"; g.fillRect(6, 6, 180, 288);
  g.strokeStyle = "#33507A"; g.lineWidth = 1.6; for (let i = 1; i < 6; i++) { g.beginPath(); g.moveTo(6 + i * 30, 6); g.lineTo(6 + i * 30, 294); g.stroke(); } for (let i = 1; i < 12; i++) { g.beginPath(); g.moveTo(6, 6 + i * 24); g.lineTo(186, 6 + i * 24); g.stroke(); }
  g.fillStyle = "#8FA2BB"; g.fillRect(6, 148, 180, 3);
  const tx = new T.CanvasTexture(c); tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = 8;
  matPlaca = new T.MeshStandardMaterial({ map: tx, roughness: .28, metalness: .15 });
  // Cada placa lleva su suciedad, de 0 a 1
  matPlaca.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute float suc; varying float vSuc; varying vec2 vP;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvSuc = suc; vP = (instanceMatrix * vec4(position, 1.)).xz;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vSuc; varying vec2 vP;\nfloat az(vec2 p){return fract(sin(dot(floor(p),vec2(12.9,78.2)))*43758.5);}\nfloat ru(vec2 p){vec2 f=fract(p);f=f*f*(3.-2.*f);return mix(mix(az(p),az(p+vec2(1,0)),f.x),mix(az(p+vec2(0,1)),az(p+vec2(1,1)),f.x),f.y);}")
      .replace("#include <map_fragment>", "#include <map_fragment>\nfloat man = .62 + .38 * ru(vP * 3.) + .25 * (ru(vP * 14.) - .5); float cub = clamp(vSuc * man * 1.05, 0., .93); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.62, .42, .22), cub);")
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 1., vSuc);");
  };
  return matPlaca;
}
// Reparte placas por el tejado, alineadas con su lado más largo
function repartir(b) {
  let largo = 0, ang = 0; b.p.forEach((u, i) => { const v = b.p[(i + 1) % b.p.length], d = Math.hypot(v[0] - u[0], v[1] - u[1]); if (d > largo) { largo = d; ang = Math.atan2(v[1] - u[1], v[0] - u[0]); } });
  const c = Math.cos(ang), s = Math.sin(ang), q = b.p.map(([x, z]) => [x * c + z * s, -x * s + z * c]), xs = q.map(p => p[0]), ys = q.map(p => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)], margen = b.a > 500 ? 1.1 : .45, px = PLACA[0] + .03, py = PLACA[1] + (b.a > 500 ? .55 : .04);
  const nx = Math.floor((x1 - x0 - 2 * margen) / px), ny = Math.floor((y1 - y0 - 2 * margen) / py), sx = x0 + ((x1 - x0) - nx * px) / 2, sy = y0 + ((y1 - y0) - ny * py) / 2, sal = [];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const cx = sx + (i + .5) * px, cy = sy + (j + .5) * py;
    if ([[-1, -1], [1, -1], [1, 1], [-1, 1]].every(([a, d]) => { const x = cx + a * PLACA[0] / 2, y = cy + d * PLACA[1] / 2; return dentro(x, y, q) && aBorde(x, y, q) > margen * .8; })) sal.push({ i, j, u: cx, v: cy });
  }
  return { l: sal, ang, py, a3: ({ u, v }) => [u * c - v * s, u * s + v * c] };
}
function ponerPlacas(n) {
  if (placas) { esc.remove(placas); placas.geometry.dispose(); placas.dispose(); }
  const r = casa.rep, tot = Math.min(n, r.l.length);
  // Se llenan primero las filas del centro, que es donde se suelen poner
  const mu = r.l.reduce((s, p) => s + p.u, 0) / r.l.length, mv = r.l.reduce((s, p) => s + p.v, 0) / r.l.length;
  const e = [...r.l].sort((a, b) => Math.max(Math.abs(a.u - mu) / 1.9, Math.abs(a.v - mv)) - Math.max(Math.abs(b.u - mu) / 1.9, Math.abs(b.v - mv))).slice(0, tot);
  // Orden de limpieza: por bandas, en zigzag
  const filas = [...new Set(e.map(p => p.j))].sort((a, b) => a - b), banda = Math.max(1, Math.ceil(filas.length / 5));
  e.forEach(p => { p.b = Math.floor(filas.indexOf(p.j) / banda); }); e.sort((a, b) => a.b - b.b || (a.b % 2 ? b.u - a.u : a.u - b.u));
  const geo = new T.BoxGeometry(PLACA[0], .045, PLACA[1]); casa.suc = new T.InstancedBufferAttribute(new Float32Array(tot), 1); geo.setAttribute("suc", casa.suc);
  placas = new T.InstancedMesh(geo, materialPlaca(), Math.max(1, tot)); placas.count = tot; placas.castShadow = placas.receiveShadow = true; placas.frustumCulled = false;
  const m = new T.Matrix4(), g = new T.Quaternion().setFromEuler(new T.Euler(0, -r.ang, 0)), uno = new T.Vector3(1, 1, 1);
  casa.sitio = e.map(p => { const [x, z] = r.a3(p); return new T.Vector3(x, casa.h + .22, z); });
  casa.sitio.forEach((p, i) => { m.compose(p, g, uno); placas.setMatrixAt(i, m); });
  casa.e = e; casa.n = tot; casa.banda = banda; casa.ancho = banda * r.py; esc.add(placas); cuentas();
}
const ensuciar = v => { casa.suc.array.fill(v); casa.suc.needsUpdate = true; };

/* ---------- Robot ---------- */
function crearRobot(ancho) {
  if (robot) esc.remove(robot); robot = new T.Group();
  const caja = (w, h, d, c, x, y, z) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshStandardMaterial({ color: c, roughness: .5 })); m.position.set(x, y, z); m.castShadow = true; robot.add(m); };
  const k = Math.min(1.8, Math.max(1, ancho / 4));
  caja(.62 * k, .26 * k, ancho, "#0B2545", 0, .3, 0); caja(.5 * k, .06, ancho * .96, "#F4F7FA", 0, .3 + .16 * k, 0); caja(.3 * k, .1, .3 * k, "#F5A300", 0, .36 + .2 * k, 0);
  const c = document.createElement("canvas"); c.width = 64; c.height = 32; const g = c.getContext("2d"); g.fillStyle = "#F5A300"; g.fillRect(0, 0, 64, 32); g.fillStyle = "#fff"; for (let i = 0; i < 64; i += 16) g.fillRect(i, 0, 7, 32);
  const tx = new T.CanvasTexture(c); tx.colorSpace = T.SRGBColorSpace; tx.wrapS = tx.wrapT = T.RepeatWrapping; tx.repeat.set(2, 1);
  for (const s of [-1, 1]) { const m = new T.Mesh(new T.CylinderGeometry(.2 * k, .2 * k, ancho, 20), new T.MeshStandardMaterial({ map: tx, roughness: .9 })); m.rotation.x = Math.PI / 2; m.position.set(s * .46 * k, .22 * k, 0); m.castShadow = true; robot.add(m); (robot.cep ??= []).push(m); }
  robot.rotation.y = -casa.rep.ang; robot.visible = false; esc.add(robot);
}

/* ---------- Sol ---------- */
function ponerSol() {
  const hoy = new Date(), d = (hoy - new Date(hoy.getFullYear(), 0, 0)) / 864e5, dec = -23.44 * RAD * Math.cos(2 * Math.PI * (d + 10) / 365), la = origen.lat * RAD;
  const H0 = Math.acos(-Math.tan(la) * Math.tan(dec)), H = (hora * 2 - 1) * H0 * .97, alt = Math.asin(Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(H));
  const e = -Math.cos(dec) * Math.sin(H), n = Math.sin(dec) * Math.cos(la) - Math.cos(dec) * Math.sin(la) * Math.cos(H), R = casa?.r ?? 60;
  sol.position.set(casa.cx + e * 400, Math.max(.03, Math.sin(alt)) * 400, casa.cz - n * 400); sol.target.position.set(casa.cx, 0, casa.cz);
  const s = sol.shadow.camera, k = Math.max(90, R * 2.2); s.left = s.bottom = -k; s.right = s.top = k; s.near = 10; s.far = 900; s.updateProjectionMatrix();
  const bajo = Math.max(0, 1 - Math.sin(alt) / .35); sol.color.set("#FFF4DE").lerp(new T.Color("#FF9A4A"), bajo * .8); sol.intensity = 4.2 - bajo * 1.6;
  // Hora de reloj aproximada: mediodía solar en la longitud del sitio
  const b = 2 * Math.PI * (d - 81) / 364, ec = 9.87 * Math.sin(2 * b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b), t = 12 * 60 - origen.lon * 4 - ec - hoy.getTimezoneOffset() + H / RAD * 4;
  $("c3-reloj").textContent = `${Math.floor(t / 60)}:${String(Math.floor(t % 60 / 5) * 5).padStart(2, "0")}`;
}

/* ---------- Calima y limpieza ---------- */
const AZUL = new T.Color("#A9CBE3"), PARDO = new T.Color("#D2A875");
let ocupado = false;
const botones = v => { ocupado = v; for (const b of ["c3-calima", "c3-limpiar", "c3-mas", "c3-menos"]) $(b).disabled = v; };
async function calima() {
  if (ocupado) return; botones(true); decir("Llega la calima.");
  if (!polvo) {
    const n = 2600, p = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) p[i] = Math.random() - .5;
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(p, 3)); const d = document.createElement("canvas"); d.width = d.height = 32; const q = d.getContext("2d"), r = q.createRadialGradient(16, 16, 0, 16, 16, 16); r.addColorStop(0, "#fff"); r.addColorStop(1, "rgba(255,255,255,0)"); q.fillStyle = r; q.fillRect(0, 0, 32, 32);
    polvo = new T.Points(g, new T.PointsMaterial({ color: "#C08A4C", map: new T.CanvasTexture(d), size: .5, transparent: true, opacity: 0, depthWrite: false })); polvo.frustumCulled = false; esc.add(polvo);
  }
  const k = casa.r * 3.2, a = casa.suc.array.slice(), p = polvo.geometry.attributes.position; polvo.scale.set(k, k * .5, k); polvo.position.set(casa.cx, casa.h + k * .2, casa.cz); polvo.visible = true;
  const int0 = sol.intensity;
  const bien = await animar(5.5, t => {
    const c = Math.sin(Math.PI * Math.min(1, t * 1.02)) ** .7; cielo.copy(AZUL).lerp(PARDO, c); esc.fog.color.copy(cielo); esc.fog.near = 420 - 370 * c; esc.fog.far = 1500 - 1100 * c; sol.intensity = int0 * (1 - .55 * c);
    polvo.material.opacity = .75 * c; for (let i = 0; i < p.count; i++) { p.array[i * 3] = (p.array[i * 3] + .5 + .006) % 1 - .5; p.array[i * 3 + 1] = (p.array[i * 3 + 1] + 1.5 - .003 - (i % 7) * .0006) % 1 - .5; } p.needsUpdate = true;
    for (let i = 0; i < casa.n; i++) casa.suc.array[i] = a[i] + (1 - a[i]) * suave(t); casa.suc.needsUpdate = true;
  });
  polvo.visible = false; if (!bien) return; limpias = 0; cuentas(); botones(false); return true;
}
async function limpiar() {
  if (ocupado || !casa.n) return; botones(true); decir("El robot limpia las placas."); crearRobot(casa.ancho); robot.visible = true;
  // Tramos: una pasada por banda
  const bandas = [...new Set(casa.e.map(p => p.b))], paso = bandas.map(b => { const q = casa.e.map((p, i) => ({ ...p, k: i })).filter(p => p.b === b), us = q.map(p => p.u), vs = q.map(p => p.v), s = b % 2 ? -1 : 1, u0 = Math.min(...us) - 1.4, u1 = Math.max(...us) + 1.4; return { q, s, a: s > 0 ? u0 : u1, z: s > 0 ? u1 : u0, v: (Math.min(...vs) + Math.max(...vs)) / 2 }; });
  const largo = paso.reduce((s, b) => s + Math.abs(b.z - b.a), 0), seg = Math.min(11, Math.max(5, largo / 7)); let hechas = 0;
  const bien = await animar(seg, t => {
    let d = t * largo, i = 0; while (i < paso.length - 1 && d > Math.abs(paso[i].z - paso[i].a)) { d -= Math.abs(paso[i].z - paso[i].a); for (const p of paso[i].q) casa.suc.array[p.k] = 0; i++; }
    const b = paso[i], u = b.a + b.s * Math.min(d, Math.abs(b.z - b.a)), [x, z] = casa.rep.a3({ u, v: b.v }); robot.position.set(x, casa.h + .24, z); robot.cep.forEach(c => c.rotateY(.35));
    for (const p of b.q) if ((u - p.u) * b.s > 0) casa.suc.array[p.k] = 0; casa.suc.needsUpdate = true;
    hechas = 0; for (let k = 0; k < casa.n; k++) if (casa.suc.array[k] < .01) hechas++; limpias = hechas / casa.n; barra();
  });
  if (!bien) return; ensuciar(0); limpias = 1; robot.visible = false; cuentas(); botones(false); return true;
}

/* ---------- Números ---------- */
const barra = () => { $("c3-barra").style.width = 100 * limpias + "%"; };
function cuentas() {
  const n = casa.n, tipo = casa.a > 350 ? "nave" : "vivienda", iva = 1 + (C.iva[tipo] || 0) / 100, [a, b] = C.precios[tipo].map(p => Math.max(C.minimo[tipo] || 0, p * n) * iva), kwh = n * C.kwpPorPlaca * C.kwhPorKwp * .1;
  casa.tipo = tipo; $("c3-n").textContent = nf(n); barra();
  $("c3-pierde").textContent = `${nf(kwh * C.precioLuz[tipo])} € al año`; $("c3-cuesta").textContent = (Math.round(a) === Math.round(b) ? `${nf(a)} €` : `${nf(a)} a ${nf(b)} €`) + (C.iva[tipo] ? "" : " + IVA");
}
const decir = t => { const e = $("c3-estado"); e.textContent = t; clearTimeout(decir.r); if (t.startsWith("¿")) decir.r = setTimeout(() => { e.textContent = ""; }, 6000); };

/* ---------- Elegir tejado ---------- */
function elegir(b, volar) {
  turno++; tareas = []; botones(false); casa = b; const xs = b.p.map(p => p[0]), zs = b.p.map(p => p[1]);
  b.cx = (Math.min(...xs) + Math.max(...xs)) / 2; b.cz = (Math.min(...zs) + Math.max(...zs)) / 2; b.r = Math.max(9, Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs)) / 2);
  b.rep ??= repartir(b); if (robot) robot.visible = false; if (polvo) polvo.visible = false; cielo.copy(AZUL); esc.fog.color.copy(AZUL); esc.fog.near = 420; esc.fog.far = 1500;
  if (borde) { esc.remove(borde); borde.geometry.dispose(); }
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(new Float32Array(b.p.flatMap(([x, z]) => [x, b.h + .12, z])), 3)); borde = new T.LineLoop(g, new T.LineBasicMaterial({ color: "#F5A300" })); esc.add(borde);
  ponerPlacas(b.a > 350 ? b.rep.l.length * .7 | 0 : 12); ensuciar(0); limpias = 1; barra(); ponerSol(); funcion(volar);
}
async function funcion(volar) {
  const c = casa, meta = new T.Vector3(c.cx, c.h, c.cz), d = Math.max(24, c.r * (cam.aspect < 1 ? 3 : 2.1)), fin = new T.Vector3(c.cx + d * .5, c.h + d * .62, c.cz + d * .66), ini = volar ? new T.Vector3(c.cx, 1150, c.cz + 40) : cam.position.clone(), t0 = volar ? meta.clone() : ctl.target.clone();
  ctl.autoRotate = false; ctl.enabled = false; $("casa3d").classList.add("volando");
  const ok = await animar(volar ? 5 : 1.6, t => { const k = suave(t); cam.position.lerpVectors(ini, fin, k); if (volar) { const h = ini.y * (fin.y / ini.y) ** k; cam.position.y = h; const f = Math.min(1, (ini.y - h) / (ini.y - fin.y)) ** 5; cam.position.x = ini.x + (fin.x - ini.x) * f; cam.position.z = ini.z + (fin.z - ini.z) * f; } ctl.target.lerpVectors(t0, meta, k); });
  ctl.enabled = true; if (!ok) return;  ctl.autoRotate = !calma;
  if (!c.n) return $("casa3d").classList.remove("volando"), decir("En este tejado no caben placas. Toca otro.");
  if (await calima() && await limpiar()) $("casa3d").classList.remove("volando"), decir("¿No es el tuyo? Toca tu tejado.");
}
function tocar(e) {
  if (!techos) return; const r = ren.domElement.getBoundingClientRect(), y = new T.Raycaster(); y.setFromCamera(new T.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), cam);
  const h = y.intersectObject(techos)[0]; if (!h) return; const b = bloques.find(b => dentro(h.point.x, h.point.z, b.p)); if (b && b !== casa && b.a > 25) elegir(b, false);
}

/* ---------- Entrada ---------- */
export async function abrir(lat, lon, exacto) {
  if (!ren) preparar(); turno++; tareas = []; casa = null; techos = null;
  for (const s of suelo) { esc.remove(s); s.geometry.dispose(); if (s.material.map !== ventanas) s.material.map?.dispose(); s.material.dispose(); } suelo = [];
  if (placas) esc.remove(placas); if (borde) esc.remove(borde); if (robot) robot.visible = false;
  situar(lat, lon); medida(); decir("Descargando la foto aérea y los edificios…"); $("c3-panel").hidden = true;
  const cerca = foto(19, innerWidth < 700 ? 8 : 10), lejos = foto(17, 8), [bien, , l] = await Promise.all([cerca.lista, lejos.lista, traerEdificios(260)]);
  if (!$("casa3d").open) return; if (!bien) return decir("La foto aérea no responde ahora. Prueba en un rato.");
  ponerSuelo(lejos, -.6); ponerSuelo(cerca, 0); bloques = l; if (!l.length) return decir("No tenemos edificios en esa zona. Prueba con otra dirección.");
  levantar(l, cerca);
  // El punto de la dirección suele caer en la fachada: el edificio que lo contiene o el más cercano
  const b = l.find(b => b.a > 30 && dentro(0, 0, b.p)) ?? l.filter(b => b.a > 30).sort((a, c) => aBorde(0, 0, a.p) - aBorde(0, 0, c.p))[0]; if (!b) return decir("No encontramos el edificio. Prueba con otra dirección.");
  $("c3-panel").hidden = false; decir(exacto ? "Volando hasta tu tejado…" : "Volando hasta tu calle. Después toca tu tejado."); if (!vivo) { vivo = true; antes = performance.now(); requestAnimationFrame(bucle); } elegir(b, true);
}
$("casa3d").addEventListener("close", () => { vivo = false; turno++; tareas = []; });
$("c3-hora").addEventListener("input", e => { hora = +e.target.value / 100; if (casa) ponerSol(); });
$("c3-calima").addEventListener("click", calima); $("c3-limpiar").addEventListener("click", limpiar);
const cambiar = s => { if (ocupado || !casa) return; const p = casa.n < 30 ? 1 : casa.n < 200 ? 10 : 50, d = casa.suc.array[0] || 0; if (s > 0 && casa.n >= casa.rep.l.length) return decir("En este tejado no caben más.");
  ponerPlacas(Math.max(1, casa.n + s * p)); ensuciar(d); };
$("c3-mas").addEventListener("click", () => cambiar(1)); $("c3-menos").addEventListener("click", () => cambiar(-1));
$("c3-pedir").addEventListener("click", () => { const t = document.querySelector(`#t-${casa.tipo}`); t.checked = true; t.dispatchEvent(new Event("change")); $("num").value = casa.n; $("num").dispatchEvent(new Event("input")); $("casa3d").close(); location.hash = "contacto"; });
