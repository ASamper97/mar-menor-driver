// Misiones: entregas, contrarreloj, persecución, huida, ruta de molinos y taxi. Los lugares salen de OpenStreetMap.
import * as THREE from 'three';
import { G } from './sky.js';
import { makePoliceMesh } from './traffic.js';
import { CARS } from './car.js';

const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export function missionCatalog(data) {
  const place = (name) => data.places.find(p => p.name === name) || data.places.find(p => p.name.includes(name));
  const near = (kind, x, z, re) => {
    let best = null, bd = Infinity;
    for (const p of data.pois) { if (p.kind !== kind) continue; if (re && !re.test(p.name)) continue; const d = Math.hypot(p.x - x, p.z - z); if (d < bd) { bd = d; best = p; } }
    return best;
  };
  const cart = place('Cartagena'), palos = place('Cabo de Palos'), manga = place('La Manga del Mar Menor'), sj = place('San Javier'),
    alc = place('Los Alcázares'), tp = place('Torre-Pacheco'), union = place('La Unión'), spp = place('San Pedro del Pinatar');
  const L = [];
  const asi = near('restaurant', cart.x, cart.z, /asi[aá]tico/i) || near('cafe', cart.x, cart.z);
  const lh = data.lighthouses.find(l => /Curra/.test(l[2])) || data.lighthouses[0];
  L.push({ id: 'asiatico', title: 'Un asiático para el capitán', zone: 'Cartagena', hour: 9.5, weather: 'clear', car: 'calima',
    brief: 'El capitán de un velero del puerto no zarpa sin su asiático: café, leche condensada, coñac, Licor 43 y canela. Recógelo y llévalo al dique antes de que se enfríe.',
    stages: [
      { type: 'goto', label: `Recoge el asiático en ${asi.name}`, x: asi.x, z: asi.z, r: 14 },
      { type: 'goto', label: 'Llévalo al puerto (dique de la Curra)', x: lh[0], z: lh[1], r: 30, timed: true, fragile: 0.5, msg: 'Asiático entregado. ¡El capitán ya puede zarpar!' },
    ], start: { x: cart.x, z: cart.z } });
  const rp = near('restaurant', palos.x, palos.z), ht = near('hotel', manga.x, manga.z) || manga;
  L.push({ id: 'caldero', title: 'Caldero del Mar Menor', zone: 'Cabo de Palos · La Manga', hour: 13.4, weather: 'clear', car: 'caldero',
    brief: 'Un caldero recién hecho, con su alioli, para una mesa de veinte en La Manga. Conduce con cuidado: si golpeas la furgoneta, el arroz se derrama.',
    stages: [
      { type: 'goto', label: `Recoge el caldero en ${rp?.name || 'Cabo de Palos'}`, x: rp?.x ?? palos.x, z: rp?.z ?? palos.z, r: 16 },
      { type: 'goto', label: `Entrégalo en ${ht.name || 'La Manga'}`, x: ht.x, z: ht.z, r: 22, timed: true, fragile: 0.22, msg: 'Caldero entregado sin derramar ni un grano.' },
    ], start: { x: palos.x, z: palos.z } });
  // contrarreloj por la Gran Vía de La Manga
  const gv = data.roads.filter(r => /Gran V[ií]a de La Manga/i.test(r.name));
  const gpts = []; for (const r of gv) for (let i = 0; i < r.p.length; i += 2) gpts.push([r.p[i], r.p[i + 1]]);
  gpts.sort((a, b) => b[1] - a[1]); // de sur a norte
  const cps = [];
  if (gpts.length > 10) for (let k = 0; k < 9; k++) cps.push(gpts[Math.floor(k / 8 * (gpts.length - 1))]);
  if (cps.length) L.push({ id: 'manga', title: 'La Manga de punta a punta', zone: 'La Manga del Mar Menor', hour: 19.6, weather: 'clear', car: 'levante',
    brief: 'Veintiún kilómetros entre dos mares. Sal de Cabo de Palos y llega a Veneziola pasando por todos los puntos de control. El crono no perdona.',
    stages: [{ type: 'checkpoints', label: 'Pasa por los puntos de control', pts: cps.slice(1), r: 18, time: 0 }], start: { x: cps[0][0], z: cps[0][1], toward: cps[1] } });
  // persecución nocturna
  L.push({ id: 'persecucion', title: 'Persecución en Cartagena', zone: 'Cartagena', hour: 23.2, weather: 'clear', car: 'levante',
    brief: 'Un coche se ha llevado la recaudación de un bar de la calle Mayor. Alcánzalo y mantente pegado a él hasta que se rinda.',
    stages: [{ type: 'chase', label: 'Alcanza al coche que huye', need: 5, time: 150 }], start: { x: cart.x + 60, z: cart.z - 120 } });
  // huida por el campo
  L.push({ id: 'huida', title: 'Huida por el Campo de Cartagena', zone: 'Torre-Pacheco', hour: 17.8, weather: 'cloudy', car: 'calblanque',
    brief: 'Llevas en el maletero las alcachofas premiadas de la feria y la Guardia Civil cree que son robadas. Despístalos: aléjate más de 300 m y aguanta 10 segundos.',
    stages: [{ type: 'escape', label: 'Despista a la patrulla', time: 200 }], start: { x: tp.x, z: tp.z } });
  // ruta de los molinos
  const mills = data.windmills.filter(m => m[2]).slice(0, 5).map(m => ({ x: m[0], z: m[1], name: m[2] }));
  if (mills.length >= 3) L.push({ id: 'molinos', title: 'Ruta de los molinos', zone: 'Campo de Cartagena', hour: 8.2, weather: 'clear', car: 'calblanque',
    brief: 'El Campo de Cartagena tuvo cientos de molinos de viento para sacar agua y moler grano. Visita los que siguen en pie, en el orden que quieras.',
    stages: [{ type: 'collect', label: 'Visita los molinos', pts: mills, r: 40 }], start: { x: mills[0].x + 300, z: mills[0].z } });
  // tormenta en Los Alcázares
  const ph = near('pharmacy', alc.x, alc.z);
  if (ph) L.push({ id: 'tormenta', title: 'Gota fría en Los Alcázares', zone: 'Los Alcázares', hour: 18.5, weather: 'rain', car: 'calblanque',
    brief: 'Diluvia. Una vecina necesita su medicación de la farmacia antes de que cierren las calles. El asfalto resbala: frena con tiempo.',
    stages: [
      { type: 'goto', label: `Recoge la medicación en ${ph.name}`, x: ph.x, z: ph.z, r: 14 },
      { type: 'goto', label: 'Llévala a Los Urrutias', x: (place('Los Urrutias') || alc).x, z: (place('Los Urrutias') || alc).z, r: 40, timed: true, msg: 'Medicación entregada. ¡Bien conducido bajo el agua!' },
    ], start: { x: alc.x, z: alc.z } });
  // fase 6: «Encuentra a…»: llegas a la zona en coche, te bajas, buscas a pie a quien encaja con la descripción
  // (hay gente parecida), te acompaña al coche y lo llevas a su destino
  const find = (id, title, zone, hour, car, brief, z0, who, to, toName, decoys) => z0 && to && L.push({ id, title, zone, hour, weather: 'clear', car, brief,
    stages: [
      { type: 'goto', label: `Ve a ${zone}, donde vieron a ${who.name}`, x: z0.x, z: z0.z, r: 45 },
      { type: 'find', foot: true, label: `🔎 ${who.name}: ${who.desc}`, x: z0.x, z: z0.z, r: 70, who, decoys, time: 300 },
      { type: 'escort', foot: true, label: `Vuelve al coche con ${who.name}` },
      { type: 'goto', label: `Lleva a ${who.name} a ${toName}`, x: to.x, z: to.z, r: 30, msg: `${who.name}: «¡Gracias por traerme!»` },
    ], start: { x: z0.x + 220, z: z0.z + 160 } });
  const mangaH = near('hotel', manga.x, manga.z) || manga;
  find('lucia', 'Encuentra a Lucía', 'Cabo de Palos', 11.2, 'brisa',
    'Tu prima Lucía se ha quedado sin batería en Cabo de Palos y no sabe volver al apartamento de La Manga. Tu tía dice que lleva camiseta amarilla, pantalón corto blanco y el pelo largo castaño. Búscala a pie: hay mucha gente por la calle.',
    palos, { name: 'Lucía', found: '¡Por fin! Me he quedado sin batería. Vamos a tu coche.', desc: 'camiseta amarilla, shorts blancos, pelo largo', look: { shirt: '#f2c94c', pants: '#f2efe8', hair: '#6b4a2b', long: true, shorts: true } },
    mangaH, mangaH.name || 'La Manga', [
      { shirt: '#f2c94c', pants: '#2b3f63', hair: '#6b4a2b', long: true, hint: 'Yo llevo pantalón vaquero, ¿eh?' },
      { shirt: '#ffffff', pants: '#f2efe8', hair: '#6b4a2b', long: true, shorts: true, hint: 'Me lo dicen mucho, pero mi camiseta es blanca.' },
      { shirt: '#f2c94c', pants: '#f2efe8', hair: '#1b1512', long: false, shorts: true, hint: '¿Lucía? Ni idea. Yo llevo el pelo corto…' }]);
  find('paco', 'Encuentra al abuelo Paco', 'Los Alcázares', 10.4, 'calima',
    'El abuelo Paco ha salido a por el pan en Los Alcázares y no ha vuelto. Lleva camisa de manga larga azul claro, pantalón beis y pelo blanco. Encuéntralo y llévalo a casa, en San Javier.',
    alc, { name: 'Paco', found: '¡Ay, hijo! Me he liado hablando con unos y otros. Vamos para casa.', desc: 'camisa azul claro, pantalón beis, pelo blanco', look: { shirt: '#8fb6d9', pants: '#c8b99a', hair: '#e6e2dc', old: true, sleeves: true, walk: true } },
    sj, 'San Javier', [
      { shirt: '#8fb6d9', pants: '#1f2b3d', hair: '#e6e2dc', old: true, sleeves: true, hint: 'Yo soy Antonio, hijo. Paco iba con pantalón claro.' },
      { shirt: '#ffffff', pants: '#c8b99a', hair: '#e6e2dc', old: true, sleeves: true, hint: '¿Paco? Lo vi pasar con una camisa azul, más allá.' },
      { shirt: '#8fb6d9', pants: '#c8b99a', hair: '#2b1d14', sleeves: true, hint: 'Que yo todavía no tengo el pelo blanco, ¿eh?' }]);
  find('turista', 'El turista despistado', 'Cartagena', 17.3, 'calima',
    'Un turista de un crucero se ha perdido por el centro de Cartagena y el barco zarpa pronto. Lleva camiseta roja, pantalón corto azul marino y el pelo rubio. Encuéntralo y llévalo al puerto.',
    cart, { name: 'Erik', found: 'Thank you! ¡Gracias! El barco… ¡vamos, vamos!', desc: 'camiseta roja, shorts azul marino, rubio', look: { shirt: '#b23a3a', pants: '#1d2a44', hair: '#d6b27a', shorts: true, walk: true } },
    lh && { x: lh[0], z: lh[1] }, 'el puerto', [
      { shirt: '#b23a3a', pants: '#c8b99a', hair: '#d6b27a', shorts: true, hint: 'Sorry, I\'m not Erik… (no soy Erik).' },
      { shirt: '#d9534f', pants: '#1d2a44', hair: '#1b1512', shorts: true, hint: 'Yo soy de aquí, de Cartagena. ¡Suerte!' },
      { shirt: '#3e7a52', pants: '#1d2a44', hair: '#d6b27a', shorts: true, hint: 'Nope. Erik went that way, I think.' }]);
  L.push({ id: 'taxi', title: 'Taxi de verano', zone: 'Toda la comarca', hour: 21, weather: 'clear', car: 'salitre',
    brief: 'Turistas, abuelas y despedidas de soltero: lleva a cada cliente a su destino. Cuanto más rápido y más suave, más propina.',
    stages: [{ type: 'taxi', label: 'Recoge al cliente' }], start: { x: sj.x, z: sj.z } });
  return L;
}

export class MissionRunner {
  constructor(game) { this.g = game; this.m = null; this.marker = makeMarker(); game.scene.add(this.marker); this.marker.visible = false; this.best = loadBest(); }
  start(m) {
    const g = this.g;
    this.stop(true);
    this.m = m; this.si = -1; this.t = 0; this.money = 0; this.fares = 0;
    g.sky.hour = m.hour; g.sky.setWeather(m.weather);
    const spec = CARS.find(c => c.id === m.car); if (spec) g.setCar(spec);
    const st = m.start; const nr = g.graph.nearest(st.x, st.z, 3, e => e.road.kind !== 'track');
    let x = st.x, z = st.z, h = 0;
    if (nr) { const p = g.graph.pointAt(nr.e, nr.s); x = p.x; z = p.z; h = Math.atan2(p.tx, p.tz); if (st.toward) { const d = Math.atan2(st.toward[0] - x, st.toward[1] - z); if (Math.cos(d - h) < 0) h += Math.PI; } }
    g.player.place(x, z, h); g.resetCamera();
    g.traffic.clear(); g.people.list.length = 0;
    this.next();
    g.hud.banner(m.title, m.brief, 6);
  }
  stop(silent) {
    if (!this.m) return;
    for (const c of this.extra || []) if (this.g.traffic.cars.includes(c)) this.g.traffic.remove(c);
    this.dropNpcs();
    this.extra = []; this.m = null; this.marker.visible = false; this.g.setRoute(null); this.g.hud.objective(null);
    if (!silent) this.g.hud.toast('Misión abandonada');
  }
  next() {
    const g = this.g, m = this.m;
    this.si++;
    if (this.si >= m.stages.length) return this.finish(true);
    const s = this.st = { ...m.stages[this.si] };
    s.t0 = this.t; s.dmg0 = g.player.damage; this.extra = this.extra || [];
    if (s.type === 'goto') {
      const route = g.graph.route(g.player.pos.x, g.player.pos.z, s.x, s.z);
      let len = 0; if (route) for (let i = 2; i < route.length; i += 2) len += Math.hypot(route[i] - route[i - 2], route[i + 1] - route[i - 1]);
      else len = Math.hypot(s.x - g.player.pos.x, s.z - g.player.pos.z) * 1.4;
      if (s.timed) s.limit = Math.round(len / 12 + 25);
      this.target(s.x, s.z);
    } else if (s.type === 'checkpoints') {
      s.i = 0; let len = 0, px = g.player.pos.x, pz = g.player.pos.z;
      for (const p of s.pts) { len += Math.hypot(p[0] - px, p[1] - pz); px = p[0]; pz = p[1]; }
      s.limit = Math.round(len / 21 + 20);
      this.target(s.pts[0][0], s.pts[0][1]);
    } else if (s.type === 'collect') {
      s.left = [...s.pts]; s.limit = 0; this.pickNearest(s);
    } else if (s.type === 'chase') {
      const f = g.player.forward; const nr = g.graph.nearest(g.player.pos.x + f.x * 70, g.player.pos.z + f.y * 70, 2, e => e.road.kind !== 'track' && e.len > 30);
      const spec = CARS[2];
      const c = g.traffic.add(nr.e, nr.e.oneway ? 1 : 1, nr.s, { spec, color: '#141414', flee: true }); c.keep = true; c.target = 30;
      this.extra.push(c); s.car = c; s.close = 0; s.limit = s.time;
    } else if (s.type === 'escape') {
      s.cops = [];
      for (let k = 0; k < 2; k++) {
        const f = g.player.forward; const nr = g.graph.nearest(g.player.pos.x - f.x * (60 + k * 30), g.player.pos.z - f.y * (60 + k * 30), 2, e => e.road.kind !== 'track');
        if (!nr) continue;
        const pm = makePoliceMesh();
        const c = g.traffic.add(nr.e, 1, nr.s, { spec: pm.spec, mesh: pm.mesh, chase: true, police: true }); c.keep = true;
        s.cops.push(c); this.extra.push(c);
      }
      s.free = 0; s.caught = 0; s.limit = s.time;
    } else if (s.type === 'taxi') {
      this.newFare(s);
    } else if (s.type === 'find') {
      // la persona buscada y otras parecidas, repartidas por las calles de la zona
      const r = () => Math.random(), P = g.people, at = (k) => { const a = r() * 6.28, d = s.r * (0.25 + 0.7 * r()); return [s.x + Math.cos(a) * d, s.z + Math.sin(a) * d]; };
      this.npcs = [];
      s.npc = P.addNpc(...at(0), s.who.look); s.npc.who = s.who; this.npcs.push(s.npc);
      for (const dl of m.stages[this.si].decoys || []) { const p = P.addNpc(...at(1), { ...dl, old: dl.old, walk: r() < 0.5 }); p.hint = dl.hint; this.npcs.push(p); }
      s.limit = s.time; this.target(s.x, s.z); this.marker.scale.set(s.r / 5, 1, s.r / 5); this.marker.children[1].visible = false;
      g.setRoute(null);
    } else if (s.type === 'escort') {
      const p = this.st.npc = this.prevNpc; if (p) { p.mode = 'follow'; p.fx = p.x; p.fz = p.z; }
      this.marker.scale.setScalar(1); this.marker.children[1].visible = true;
      this.target(g.player.pos.x, g.player.pos.z); g.setRoute(null);
    }
    g.hud.objective(s.label);
    g.audio.chime();
  }
  dropNpcs() {
    for (const p of this.npcs || []) this.g.people.remove(p);
    this.npcs = []; this.marker.scale.setScalar(1); this.marker.children[1].visible = true;
  }
  pickNearest(s) {
    const P = this.g.player.pos; s.left.sort((a, b) => Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(b.x - P.x, b.z - P.z));
    const t = s.left[0]; this.target(t.x, t.z); s.label = `Visita ${t.name} (${s.pts.length - s.left.length + 1}/${s.pts.length})`; this.g.hud.objective(s.label);
  }
  newFare(s) {
    const g = this.g, P = g.player.pos, d = g.d;
    const cands = d.pois.filter(p => ['hotel', 'restaurant', 'bar', 'cafe', 'attraction', 'museum', 'ice_cream'].includes(p.kind));
    const near = cands.filter(p => { const k = Math.hypot(p.x - P.x, p.z - P.z); return k > 150 && k < 1500; });
    const a = near[Math.floor(Math.random() * near.length)] || cands[0];
    const far = cands.filter(p => { const k = Math.hypot(p.x - a.x, p.z - a.z); return k > 1500 && k < 6000; });
    const b = far[Math.floor(Math.random() * far.length)] || cands[1];
    s.from = a; s.to = b; s.phase = 0; s.label = `Recoge al cliente en ${a.name}`; this.target(a.x, a.z);
    g.hud.objective(s.label);
  }
  target(x, z) {
    const g = this.g;
    this.tx = x; this.tz = z;
    this.marker.position.set(x, g.world.groundAt(x, z), z); this.marker.visible = true;
    g.setRoute(g.graph.route(g.player.pos.x, g.player.pos.z, x, z), x, z);
    this.lastRoute = this.t;
  }
  finish(ok, why) {
    const g = this.g, m = this.m, t = this.t;
    let txt = ok ? `¡Misión completada en ${fmt(t)}!` : `Misión fallida${why ? ': ' + why : ''}`;
    if (ok && m.stages.some(s => s.type === 'checkpoints')) {
      const b = this.best[m.id];
      if (!b || t < b) { this.best[m.id] = t; saveBest(this.best); txt += ' Nuevo récord.'; } else txt += ` Récord: ${fmt(b)}.`;
    }
    for (const c of this.extra || []) if (g.traffic.cars.includes(c)) { c.keep = false; c.flee = false; c.chase = false; c.wreck = c.wreck || 0; }
    this.dropNpcs();
    this.extra = []; this.m = null; this.marker.visible = false; g.setRoute(null);
    g.hud.objective(null); g.hud.banner(ok ? 'Misión completada' : 'Misión fallida', txt, 5);
    if (ok) g.audio.chime();
  }
  update(dt) {
    const g = this.g; if (!this.m) return;
    this.t += dt;
    const s = this.st, P = s.foot ? g.focus.pos : g.player.pos;
    const dist = this.tx !== undefined ? Math.hypot(this.tx - P.x, this.tz - P.z) : 0;
    this.marker.rotation.y += dt; this.marker.children[1].material.opacity = 0.35 + Math.sin(G.uTime.value * 3) * 0.1;
    let timeLeft = null;
    if (s.limit) { timeLeft = s.limit - (this.t - s.t0); if (timeLeft <= 0) return this.finish(false, 'se acabó el tiempo'); }
    if (!s.foot && this.t - this.lastRoute > 3 && this.marker.visible && g.routeOff()) this.target(this.tx, this.tz);
    if (s.fragile !== undefined && g.player.damage - s.dmg0 > s.fragile) return this.finish(false, s.type === 'goto' && this.m.id === 'caldero' ? 'el caldero se ha derramado' : 'la carga se ha estropeado');
    if (s.type === 'goto') {
      if (dist < s.r && g.player.speed < 6) { if (s.msg) g.hud.toast(s.msg); this.next(); return; }
    } else if (s.type === 'checkpoints') {
      if (dist < s.r) { s.i++; g.audio.chime(); if (s.i >= s.pts.length) return this.finish(true); this.target(s.pts[s.i][0], s.pts[s.i][1]); g.hud.objective(`${s.label} (${s.i}/${s.pts.length})`); }
    } else if (s.type === 'collect') {
      if (dist < s.r) { g.hud.toast(`${s.left[0].name}`); s.left.shift(); g.audio.chime(); if (!s.left.length) return this.finish(true); this.pickNearest(s); }
    } else if (s.type === 'chase') {
      const c = s.car; const d = Math.hypot(c.pos.x - P.x, c.pos.z - P.z);
      this.marker.position.set(c.pos.x, g.world.groundAt(c.pos.x, c.pos.z), c.pos.z); this.marker.visible = true; this.tx = c.pos.x; this.tz = c.pos.z;
      if (d < 12) s.close += dt; else s.close = Math.max(0, s.close - dt * 0.3);
      if ((c.lastHit || 0) > 0.15) { s.close += 1.2; c.lastHit = 0; }
      g.hud.objective(`${s.label} · presión ${Math.min(100, Math.round(s.close / s.need * 100))} %`);
      if (s.close >= s.need) { c.flee = false; c.wreck = 30; return this.finish(true); }
      if (d > 600) return this.finish(false, 'se ha escapado');
      if (this.t - (s.lr || 0) > 2) { s.lr = this.t; g.setRoute(g.graph.route(P.x, P.z, c.pos.x, c.pos.z), c.pos.x, c.pos.z); }
    } else if (s.type === 'escape') {
      let dmin = Infinity; for (const c of s.cops) dmin = Math.min(dmin, Math.hypot(c.pos.x - P.x, c.pos.z - P.z));
      if (dmin > 300) s.free += dt; else s.free = Math.max(0, s.free - dt * 2);
      if (dmin < 9 && g.player.speed < 2.5) s.caught += dt; else s.caught = Math.max(0, s.caught - dt);
      g.hud.objective(`${s.label} · distancia ${Math.round(dmin)} m${s.free > 0 ? ` · ${Math.ceil(10 - s.free)} s` : ''}`);
      g.sirenLevel = Math.max(0, 1 - dmin / 400);
      if (s.free >= 10) { g.sirenLevel = 0; return this.finish(true); }
      if (s.caught > 3) { g.sirenLevel = 0; return this.finish(false, 'te han alcanzado'); }
      this.marker.visible = false;
    } else if (s.type === 'find') {
      // hablar con alguien: acercarse a menos de 2,2 m andando (a pie)
      const W = g.walker;
      if (W.on) for (const p of this.npcs) {
        if (Math.hypot(p.x - W.pos.x, p.z - W.pos.z) > 2.2) continue;
        if (p === s.npc) { g.hud.toast(`${s.who.name}: «${s.who.found}»`, 3.5, true); g.audio.chime(); this.prevNpc = p; this.npcs = this.npcs.filter(q => q !== p); this.next(); return; }
        if (!p.asked || this.t - p.asked > 8) { p.asked = this.t; g.hud.toast(`«${p.hint}»`, 2.8, true); p.mode = 'idle'; p.h = Math.atan2(W.pos.x - p.x, W.pos.z - p.z); }
      }
      g.hud.objective(W.on ? s.label : `${s.label} · bájate con E`);
    } else if (s.type === 'escort') {
      const p = s.npc, car = g.player, W = g.walker;
      if (!p) return this.next();
      const tx = W.on ? W.pos.x : car.pos.x - car.forward.y * 1.6, tz = W.on ? W.pos.z : car.pos.z + car.forward.x * 1.6;
      p.fx = tx; p.fz = tz;
      this.tx = car.pos.x; this.tz = car.pos.z; this.marker.position.set(car.pos.x, g.world.groundAt(car.pos.x, car.pos.z), car.pos.z); this.marker.visible = W.on;
      const dc = Math.hypot(p.x - car.pos.x, p.z - car.pos.z);
      g.hud.objective(W.on ? s.label : dc < 12 ? `Espera a que ${p.who.name} suba` : `${p.who.name} viene hacia el coche`);
      if (!W.on && dc < 3.2 && car.speed < 1) { g.people.remove(p); g.hud.toast(`${p.who.name} se sube al coche`, 2, true); this.next(); return; }
      if (dc > 400) return this.finish(false, `has dejado atrás a ${p.who.name}`);
    } else if (s.type === 'taxi') {
      if (dist < 16 && g.player.speed < 4) {
        if (s.phase === 0) { s.phase = 1; s.ft = this.t; s.dmg0 = g.player.damage; s.label = `Lleva al cliente a ${s.to.name}`; this.target(s.to.x, s.to.z); g.hud.objective(s.label); g.audio.chime(); }
        else {
          const secs = this.t - s.ft, d0 = Math.hypot(s.to.x - s.from.x, s.to.z - s.from.z);
          const pay = Math.max(4, Math.round(3 + d0 / 1000 * 1.6 + Math.max(0, d0 / 14 - secs) * 0.08 - (g.player.damage - s.dmg0) * 30));
          this.money += pay; this.fares++; g.hud.toast(`+${pay} € · llevas ${this.money} € en ${this.fares} carreras`); g.audio.chime();
          this.newFare(s);
        }
      }
    }
    g.hud.mission({ time: this.t, left: timeLeft, dist: this.marker.visible ? dist : null, money: s.type === 'taxi' ? this.money : null });
  }
}

function makeMarker() {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(5, 0.35, 8, 48).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd23f, fog: false }));
  ring.position.y = 0.6;
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.2, 120, 32, 1, true), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  beam.position.y = 60;
  g.add(ring, beam);
  return g;
}
function loadBest() { try { return JSON.parse(localStorage.getItem('mmd-best') || '{}'); } catch { return {}; } }
function saveBest(b) { try { localStorage.setItem('mmd-best', JSON.stringify(b)); } catch { } }
