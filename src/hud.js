// Interfaz en juego: velocímetro, minimapa, mapa grande, objetivos, avisos.
import { CHUNK, DRIVABLE } from './data.js';

const $ = (id) => document.getElementById(id);
const ROADC = { motorway: '#f2b84b', trunk: '#f2c45b', primary: '#f7d77a', secondary: '#fbfbf6', tertiary: '#fbfbf6' };

export class HUD {
  constructor(game) {
    this.g = game;
    this.mini = $('minimap'); this.mctx = this.mini.getContext('2d');
    this.tiles = new Map();
    this.toastT = 0; this.bannerT = 0;
    this.speedEl = $('spd'); this.gearEl = $('gear'); this.zoneEl = $('zone'); this.clockEl = $('clock');
    this.objEl = $('objective'); this.misEl = $('mstats');
    this.bigOpen = false;
    this.lastZone = '';
  }
  // ---------------------------------------------------------------- minimapa por teselas
  tile(i, j) {
    const k = j * 10000 + i;
    let t = this.tiles.get(k);
    if (t) { t.used = performance.now(); return t.c; }
    const d = this.g.d, T = d.terrain, R = 160, c = document.createElement('canvas'); c.width = c.height = R;
    const x = c.getContext('2d'), x0 = d.X0 + i * CHUNK, z0 = d.Z0 + j * CHUNK, s = R / CHUNK;
    const img = x.createImageData(R, R);
    for (let py = 0; py < R; py++) for (let px = 0; px < R; px++) {
      const sd = T.sdAt(x0 + (px + 0.5) / s, z0 + (py + 0.5) / s), o = (py * R + px) * 4;
      if (sd > 0) { img.data[o] = 34; img.data[o + 1] = 40; img.data[o + 2] = 38; } else { img.data[o] = 23; img.data[o + 1] = 58; img.data[o + 2] = 78; }
      img.data[o + 3] = 255;
    }
    x.putImageData(img, 0, 0);
    x.setTransform(s, 0, 0, s, -x0 * s, -z0 * s);
    if (i >= 0 && j >= 0 && i < d.nx && j < d.nz) {
      const k2 = d.key(i, j);
      x.fillStyle = '#3e4a40';
      for (const a of d.areasBy[k2]) if (/park|forest|golf|pitch/.test(a.cls)) { x.beginPath(); poly(x, a.p); x.fill(); }
      x.fillStyle = '#4b4f55';
      for (const b of d.buildingsBy[k2]) { x.beginPath(); poly(x, b.p); x.fill(); }
      x.lineJoin = x.lineCap = 'round';
      for (const r of d.roadsBy[k2]) {
        if (!DRIVABLE.has(r.kind) || r.kind === 'track') continue;
        x.beginPath(); line(x, r.p); x.lineWidth = Math.max(r.width * 0.9, 5); x.strokeStyle = ROADC[r.kind.replace('_link', '')] || '#c9cbc6'; x.stroke();
      }
    }
    this.tiles.set(k, { c, used: performance.now() });
    if (this.tiles.size > 90) { let old = null, ou = Infinity; for (const [kk, v] of this.tiles) if (v.used < ou) { ou = v.used; old = kk; } this.tiles.delete(old); }
    return c;
  }
  drawMini() {
    const g = this.g, p = g.focus || g.player, ctx = this.mctx, W = this.mini.width, d = g.d;
    const scale = 1.0 / (1 + p.speed / 45) * (W / 320); // px por metro
    ctx.save();
    ctx.fillStyle = '#16212a'; ctx.fillRect(0, 0, W, W);
    ctx.translate(W / 2, W * 0.62);
    ctx.rotate(Math.PI + p.heading);
    ctx.scale(scale, scale);
    ctx.translate(-p.pos.x, -p.pos.z);
    const rad = W / scale;
    const i0 = Math.floor((p.pos.x - rad - d.X0) / CHUNK), i1 = Math.floor((p.pos.x + rad - d.X0) / CHUNK);
    const j0 = Math.floor((p.pos.z - rad - d.Z0) / CHUNK), j1 = Math.floor((p.pos.z + rad - d.Z0) / CHUNK);
    let made = 0;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const k = j * 10000 + i;
      if (!this.tiles.has(k) && made++ > 1) continue;
      ctx.drawImage(this.tile(i, j), d.X0 + i * CHUNK, d.Z0 + j * CHUNK, CHUNK + 0.5, CHUNK + 0.5);
    }
    // ruta
    if (g.route) {
      ctx.beginPath(); line(ctx, g.route); ctx.lineWidth = 7 / scale; ctx.strokeStyle = '#2fd3ff'; ctx.lineJoin = 'round'; ctx.stroke();
    }
    // coches con interés
    for (const c of g.traffic.cars) {
      if (!c.police && !c.flee) continue;
      ctx.fillStyle = c.police ? (Math.sin(performance.now() / 120) > 0 ? '#ff3b3b' : '#3b6bff') : '#ff9f1c';
      ctx.beginPath(); ctx.arc(c.pos.x, c.pos.z, 7 / scale, 0, 7); ctx.fill();
    }
    if (g.missions.marker.visible) { const m = g.missions.marker.position; ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.arc(m.x, m.z, 9 / scale, 0, 7); ctx.fill(); }
    ctx.restore();
    // flecha del objetivo fuera del mapa
    if (g.missions.marker.visible) {
      const m = g.missions.marker.position; const dx = m.x - p.pos.x, dz = m.z - p.pos.z;
      const dd = Math.hypot(dx, dz), c = Math.cos(Math.PI + p.heading), sn = Math.sin(Math.PI + p.heading);
      const vx = dx * c - dz * sn, vy = dx * sn + dz * c;
      if (dd * scale > W * 0.42) { ctx.save(); ctx.translate(W / 2, W * 0.62); ctx.rotate(Math.atan2(vx, -vy)); ctx.translate(0, -W * 0.44); ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(8, 6); ctx.lineTo(-8, 6); ctx.fill(); ctx.restore(); }
    }
    // jugador
    ctx.save(); ctx.translate(W / 2, W * 0.62); ctx.fillStyle = '#fff'; ctx.strokeStyle = '#0b1620'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(8, 9); ctx.lineTo(0, 4); ctx.lineTo(-8, 9); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
    // norte
    ctx.save(); ctx.translate(W / 2, W * 0.62); ctx.rotate(Math.PI + p.heading); ctx.translate(0, -W * 0.52); ctx.rotate(-(Math.PI + p.heading));
    ctx.fillStyle = '#e9eef2'; ctx.font = `bold ${Math.round(W / 16)}px Archivo, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('N', 0, 0); ctx.restore();
  }
  // ---------------------------------------------------------------- mapa grande
  buildOverview() {
    if (this.ov) return this.ov;
    const d = this.g.d, T = d.terrain, S = 25, w = Math.ceil((d.X1 - d.X0) / S), h = Math.ceil((d.Z1 - d.Z0) / S);
    const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
    const img = x.createImageData(w, h);
    for (let py = 0; py < h; py++) for (let px = 0; px < w; px++) {
      const X = d.X0 + px * S, Z = d.Z0 + py * S, sd = T.sdAt(X, Z), o = (py * w + px) * 4;
      if (sd > 0) { const e = Math.min(1, T.elevAt(X, Z) / 300); img.data[o] = 214 - e * 60; img.data[o + 1] = 204 - e * 50; img.data[o + 2] = 178 - e * 40; }
      else { const l = T.lagoonAt(X, Z); img.data[o] = l ? 92 : 60; img.data[o + 1] = l ? 170 : 128; img.data[o + 2] = l ? 176 : 170; }
      img.data[o + 3] = 255;
    }
    x.putImageData(img, 0, 0);
    x.setTransform(1 / S, 0, 0, 1 / S, -d.X0 / S, -d.Z0 / S);
    x.fillStyle = 'rgba(120,96,80,0.55)';
    for (const b of d.buildings) { if (b.proc) continue; x.beginPath(); poly(x, b.p); x.fill(); }
    x.lineJoin = x.lineCap = 'round';
    for (const r of d.roads) {
      const big = /motorway|trunk|primary|secondary/.test(r.kind); if (!big && r.kind !== 'tertiary') continue;
      x.beginPath(); line(x, r.p); x.lineWidth = big ? 60 : 30; x.strokeStyle = /motorway|trunk/.test(r.kind) ? '#e08a2c' : '#fff'; x.stroke();
    }
    this.ov = { c, S, w, h };
    return this.ov;
  }
  openMap(open) {
    this.bigOpen = open; $('bigmap').hidden = !open;
    if (open) this.drawBig();
  }
  drawBig() {
    const ov = this.buildOverview(), cv = $('bigcanvas'), box = cv.parentElement.getBoundingClientRect();
    cv.width = box.width * devicePixelRatio; cv.height = box.height * devicePixelRatio;
    const x = cv.getContext('2d'), k = Math.min(cv.width / ov.w, cv.height / ov.h);
    this.bigK = k; this.bigOff = [(cv.width - ov.w * k) / 2, (cv.height - ov.h * k) / 2];
    x.fillStyle = '#3c80aa'; x.fillRect(0, 0, cv.width, cv.height);
    x.drawImage(ov.c, this.bigOff[0], this.bigOff[1], ov.w * k, ov.h * k);
    const d = this.g.d, P = (X, Z) => [this.bigOff[0] + (X - d.X0) / ov.S * k, this.bigOff[1] + (Z - d.Z0) / ov.S * k];
    x.font = `600 ${Math.round(13 * devicePixelRatio)}px Archivo, sans-serif`; x.textAlign = 'center';
    for (const p of d.places) {
      if (!['city', 'town', 'village', 'suburb'].includes(p.kind)) continue;
      const [a, b] = P(p.x, p.z); const big = p.kind === 'city' || p.kind === 'town';
      x.font = `${big ? 700 : 500} ${Math.round((big ? 15 : 11) * devicePixelRatio)}px Archivo, sans-serif`;
      x.lineWidth = 3 * devicePixelRatio; x.strokeStyle = 'rgba(255,255,255,0.85)'; x.strokeText(p.name, a, b); x.fillStyle = '#1b2a33'; x.fillText(p.name, a, b);
    }
    if (this.g.route) { x.beginPath(); const r = this.g.route; for (let i = 0; i < r.length; i += 2) { const [a, b] = P(r[i], r[i + 1]); i ? x.lineTo(a, b) : x.moveTo(a, b); } x.lineWidth = 3 * devicePixelRatio; x.strokeStyle = '#0b8fd1'; x.stroke(); }
    const FP = (this.g.focus || this.g.player).pos; const [a, b] = P(FP.x, FP.z);
    x.fillStyle = '#e2322b'; x.beginPath(); x.arc(a, b, 7 * devicePixelRatio, 0, 7); x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 2 * devicePixelRatio; x.stroke();
    if (this.waypoint) { const [c2, d2] = P(this.waypoint[0], this.waypoint[1]); x.fillStyle = '#ffd23f'; x.beginPath(); x.arc(c2, d2, 6 * devicePixelRatio, 0, 7); x.fill(); }
  }
  bigToWorld(ev) {
    const cv = $('bigcanvas'), r = cv.getBoundingClientRect(), ov = this.ov, d = this.g.d;
    const px = (ev.clientX - r.left) * devicePixelRatio, py = (ev.clientY - r.top) * devicePixelRatio;
    return [d.X0 + (px - this.bigOff[0]) / this.bigK * ov.S, d.Z0 + (py - this.bigOff[1]) / this.bigK * ov.S];
  }
  // ---------------------------------------------------------------- textos
  update(dt) {
    const g = this.g, onFoot = !!g.walker?.on, p = onFoot ? g.walker : g.player;
    this.speedEl.textContent = Math.round(p.kmh);
    this.gearEl.textContent = onFoot ? '🚶' : p.gear === -1 ? 'R' : p.speed < 0.5 && p.throttle < 0.05 ? 'N' : p.gear;
    if (onFoot) { $('rpmbar').style.width = '0%'; $('dmgbar').style.width = `${Math.round(100 - p.health)}%`; }
    if (onFoot !== this._wasFoot) { this._wasFoot = onFoot; const l = document.querySelector('.speedo .lbl'); if (l) l.textContent = onFoot ? 'Golpes' : 'Daños'; }
    if (!onFoot) { $('rpmbar').style.width = `${Math.min(100, p.rpm / 72)}%`; $('dmgbar').style.width = `${Math.round(p.damage * 100)}%`; }
    const h = g.sky.hour; this.clockEl.textContent = `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor(h % 1 * 60)).padStart(2, '0')}`;
    this.zt = (this.zt || 0) - dt;
    if (this.zt <= 0) {
      this.zt = 0.7;
      let best = null, bd = Infinity;
      for (const pl of g.d.places) {
        const w = pl.kind === 'city' ? 0.35 : pl.kind === 'town' ? 0.5 : pl.kind === 'village' || pl.kind === 'suburb' ? 0.8 : 1.2;
        const dd = Math.hypot(pl.x - p.pos.x, pl.z - p.pos.z) * w; if (dd < bd) { bd = dd; best = pl; }
      }
      const road = g.roadName();
      const zone = best ? best.name : '';
      this.zoneEl.innerHTML = '';
      const a = document.createElement('b'); a.textContent = zone; this.zoneEl.append(a);
      if (road) { const s = document.createElement('span'); s.textContent = road; this.zoneEl.append(s); }
      if (zone !== this.lastZone && this.lastZone) this.toast(zone, 2.2, true);
      this.lastZone = zone;
    }
    if (this.toastT > 0) { this.toastT -= dt; if (this.toastT <= 0) $('toast').classList.remove('on'); }
    if (this.bannerT > 0) { this.bannerT -= dt; if (this.bannerT <= 0) $('banner').classList.remove('on'); }
    this.mt = (this.mt || 0) - dt;
    if (this.mt <= 0) { this.mt = 1 / 20; this.drawMini(); }
  }
  toast(t, s = 3, quiet) { const e = $('toast'); e.textContent = t; e.classList.toggle('quiet', !!quiet); e.classList.add('on'); this.toastT = s; }
  banner(title, text, s = 5) { $('btitle').textContent = title; $('btext').textContent = text; $('banner').classList.add('on'); this.bannerT = s; }
  objective(t) { const e = this.objEl; if (!t) { e.hidden = true; this.misEl.hidden = true; return; } e.hidden = false; this.misEl.hidden = false; e.textContent = t; }
  mission({ time, left, dist, money }) {
    const parts = [];
    if (left !== null) parts.push(`<b class="${left < 15 ? 'warn' : ''}">${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}</b> restante`);
    else parts.push(`<b>${Math.floor(time / 60)}:${String(Math.floor(time % 60)).padStart(2, '0')}</b>`);
    if (dist !== null) parts.push(`${dist > 1000 ? (dist / 1000).toFixed(1) + ' km' : Math.round(dist) + ' m'}`);
    if (money !== null) parts.push(`${money} €`);
    this.misEl.innerHTML = parts.join(' · ');
  }
}
function poly(x, p) { x.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) x.lineTo(p[i], p[i + 1]); x.closePath(); }
function line(x, p) { x.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) x.lineTo(p[i], p[i + 1]); }
