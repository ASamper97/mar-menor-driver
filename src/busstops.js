// Las posiciones de territory.json están en la acera, orientadas hacia la calzada.
// El origen del autobús es su centro. Se detiene con la puerta delantera frente a la parada.
export const BUS_DOOR = 4.95;
export const BUS_DWELL = 9;

// Coordenadas locales del mundo. Solo los nombres cotejados con las listas de paradas de
// las líneas 43 y 44 llevan números. La otra acera puede tener un nombre distinto en OSM.
export function busArea(x, z) {
  if (x >= 9000 && x <= 12550 && z >= -8250 && z <= 7100) return 'La Manga';
  if (x >= 12600 && x <= 14600 && z >= 7400 && z <= 9000) return 'Cabo de Palos';
  if (x >= 10000 && x <= 10700 && z >= 7900 && z <= 8500) return 'Playa Honda';
  if (x >= 10800 && x <= 11500 && z >= 7900 && z <= 8500) return 'Playa Paraíso';
  return '';
}

const localLines = {
  'Cabo de Palos': { 'Cala Flores': [43], 'Los Geranios': [43, 44], 'Cabo de Palos': [43, 44] },
  'Playa Honda': { 'Playa Honda': [43] },
  'Playa Paraíso': { 'Playa Paraíso': [43] },
  'La Manga': {
    'La Gola': [43, 44], 'Plaza Cavanna': [43, 44], 'Plaza Bohemia': [43, 44], Zoco: [43, 44],
    Pedruchillo: [43, 44], 'Playa Príncipe': [44], 'Puerto Tomás Maestre': [44],
    'Puente del Estacio': [44], Veneziola: [44],
  },
};

export function stopInfo(x, z, name) {
  const area = busArea(x, z);
  const street = (name || '').split(/ - | \(/)[0];
  const lines = localLines[area]?.[street] || [];
  const geographic = /^(Calle |Plaza |Paseo |Avenida |Playa |Cala |Puente |Cabo de Palos$|La Manga del Mar Menor$|Oficina de Turismo$|La Isleta$|Isla del Ciervo$)/i;
  const title = lines.length || geographic.test(street) ? street : area || 'Parada de autobús';
  return { area, lines, title };
}

function bindStop(graph, stop) {
  const [x, z, a] = stop, nx = Math.sin(a), nz = Math.cos(a);
  // tools/territory.py sitúa cada parada a 2,2 m del borde, con la normal hacia el eje.
  // Se busca el carril del lado correcto incluso con calles paralelas o cruces cerca.
  let best = null, error = 2;
  for (const e of graph.edgesNear(x, z, 1)) {
    const road = e.road;
    if (road.ring || road.tunnel || /^(motorway|track|service)/.test(road.kind)) continue;
    const r = road.width / 2 + 2.2, px = x + nx * r, pz = z + nz * r;
    for (let k = 0; k < e.pts.length - 2; k += 2) {
      const ax = e.pts[k], az = e.pts[k + 1], dx = e.pts[k + 2] - ax, dz = e.pts[k + 3] - az;
      const len = e.cum[k / 2 + 1] - e.cum[k / 2];
      if (!len) continue;
      const dot = (nx * dz - nz * dx) / len, dir = Math.sign(dot);
      if (Math.abs(dot) < 0.94 || (dir < 0 && e.oneway)) continue;
      const s = ((px - ax) * dx + (pz - az) * dz) / len;
      if (s < -0.1 || s > len + 0.1) continue;
      const dist = Math.abs((px - ax) * dz - (pz - az) * dx) / len;
      const along = e.cum[k / 2] + s, door = dir > 0 ? along : e.len - along;
      if (dist >= error || door < BUS_DOOR + 0.5 || e.len - door < 2) continue;
      best = { e, dir, s: door - BUS_DOOR, stop };
      error = dist;
    }
  }
  return best;
}

export function indexBusStops(graph, stops) {
  const byEdge = new Map();
  for (const stop of stops) {
    const b = bindStop(graph, stop);
    if (!b) continue;
    if (!byEdge.has(b.e)) byEdge.set(b.e, []);
    byEdge.get(b.e).push(b);
  }
  for (const list of byEdge.values()) list.sort((a, b) => a.s - b.s);
  return byEdge;
}

// El autobús ya conoce su próximo giro. Anticipar también las paradas al principio de la calle
// siguiente, sin frenar si la marquesina está enfrente o queda en otra salida del cruce.
function ahead(byEdge, edge, dir, s, last) {
  const list = byEdge.get(edge);
  if (list) for (const b of list) {
    if (b.dir === dir && b !== last && b.s >= s - 0.2) return b;
  }
}

export function busSpeed(bus, byEdge, dt, target) {
  if (bus.dwell > 0) {
    bus.dwell = Math.max(0, bus.dwell - dt);
    return 0;
  }
  const b = ahead(byEdge, bus.e, bus.dir, bus.s, bus.served);
  let dist;
  if (b) {
    dist = b.s - bus.s;
    if (dist <= 0.2) {
      if (bus.speed === 0) {
        bus.served = b;
        bus.dwell = BUS_DWELL;
      }
      return 0;
    }
  } else {
    const remaining = bus.e.len - bus.s;
    if (remaining > 60 || !bus.next) return target;
    const next = ahead(byEdge, bus.next.e, bus.next.dir, 0, null);
    if (!next) return target;
    dist = remaining + next.s;
  }
  // Frenada progresiva (2 m/s²) y aproximación lenta en el último metro.
  return Math.min(target, Math.sqrt(4 * Math.max(0, dist)), Math.max(0, dist * 1.8));
}
