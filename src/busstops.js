// Las posiciones de territory.json están en la acera, orientadas hacia la calzada.
// El origen del autobús es su centro. Se detiene con la puerta delantera frente a la parada.
export const BUS_DOOR = 4.95;
export const BUS_DWELL = 9;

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
