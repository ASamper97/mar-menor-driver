(async () => {
  // Dos paradas de Cala Flores en el mismo tramo, una a cada lado. Foto con la puerta abierta.
  const g = __game, tr = g.traffic, frame = () => new Promise(resolve => requestAnimationFrame(resolve));
  const { BUS_DOOR, BUS_DWELL, busSpeed } = await import('/src/busstops.js');
  const stops = [...tr.busStops.values()].flat();
  const b = stops.find(b => b.stop[4] === 'Cala Flores' && b.stop[3] === 1);
  const opposite = stops.find(v => v.e === b.e && v.dir === -b.dir && v.stop[4] === 'Cala Flores');
  if (!opposite) throw Error('No se han localizado las dos paradas de Cala Flores');
  const [x, z, a] = b.stop, nx = Math.sin(a), nz = Math.cos(a);
  g.play(); g.spawnAt(x + 110, z + 105); g.sky.timeSpeed = 0; g.sky.setWeather('clear'); g.sky.hour = 15.5;
  g.photoMode(true); g._photoHelp.style.opacity = 0;
  const { key, chunkOf } = g.d, k = key(...chunkOf(x, z));
  const look = (lat, front, y, tX, tZ, tY, fov) => {
    const h = g.world.groundAt(x, z);
    g.camera.position.set(x + lat * nz + front * nx, h + y, z - lat * nx + front * nz);
    const dx = (tX - lat) * nz + (tZ - front) * nx, dz = -(tX - lat) * nx + (tZ - front) * nz;
    g.photo.yaw = Math.atan2(dx, dz); g.photo.pitch = Math.atan2(tY - y, Math.hypot(dx, dz)); g.photo.fov = fov;
    g.updatePhotoCamera(0);
  };
  look(-7.6, 0.45, 1.85, 1, 3.5, 1.55, 37);
  for (let i = 0; i < 35; i++) {
    g.world.update(g.camera.position, 0, 45);
    if (!g.world.pending && g.world.chunks.has(k)) break;
  }
  await frame();
  if (!g.world.chunks.get(k)?.stopObs?.length) throw Error('Falta el mobiliario de la parada');
  const max = tr.max, dt = 0.05, step = () => tr.update(dt, g.player);
  const out = { total: g.d.territory.bus.length, matched: stops.length, runs: [] };
  tr.clear(); tr.spawnAround(13700, 8110);
  const first = tr.cars.find(c => c.kind === 'bus' && tr.busStops.get(c.e)?.some(b => b.dir === c.dir && b.s > c.s));
  if (!first) throw Error('En Cabo de Palos no se generó el autobús de aproximación');
  out.spawnDistance = Math.round(Math.hypot(first.pos.x - 13700, first.pos.z - 8110));
  tr.clear();
  const W = g.walker, saved = W.pos.clone();
  W.pos.set(x + 0.8 * nx - 0.6 * nz, 0, z + 0.8 * nz + 0.6 * nx);
  for (let i = 0; i < 30; i++) {
    W.pos.x -= nx * 0.05; W.pos.z -= nz * 0.05;
    W.collide(g.world.chunks.get(k).stopObs);
  }
  out.bench = +((W.pos.x - x) * nx + (W.pos.z - z) * nz).toFixed(2);
  W.pos.copy(saved);
  if (out.bench < 0.15) throw Error('El peatón atravesó el banco');
  tr.max = 0;  // en esta prueba solo circulan el autobús y el turismo que le sigue
  try {
    for (const binding of [opposite, b]) {
      const { e, dir, s } = binding;
      tr.clear();
      const bus = tr.add(e, dir, s - 32, { kind: 'bus' });
      const car = tr.add(e, dir, s - 46, { kind: 'hatch' });
      bus.speed = car.speed = 8;
      let minGap = Infinity, at = null, start, end, opening = 0;
      for (let i = 0; i < 500; i++) {
        step();
        minGap = Math.min(minGap, bus.pos.distanceTo(car.pos) - (bus.spec.L + car.spec.L) / 2);
        if (bus.dwell > 0) {
          if (bus.served !== binding || bus.speed > 0.01) throw Error('Frenada o sentido incorrecto');
          if (at === null) { at = bus.s; start = i; }
          if (Math.abs(bus.s - at) > 0.01) throw Error('El autobús se mueve en la parada');
          const mat = tr.fleet.doors.instanceMatrix.array;
          opening = Math.max(opening, Math.hypot(mat[12] - mat[28], mat[14] - mat[30]) - 0.59);
        } else if (at !== null && bus.speed > 0) { end = i; break; }
      }
      const wait = (end - start) * dt;
      if (at === null || Math.abs(at - s) > 0.25 || !Number.isFinite(wait) || Math.abs(wait - BUS_DWELL) > 0.15 ||
        minGap < 0.5 || opening < 0.75) throw Error(JSON.stringify({ dir, at, s, wait, minGap, opening, position: bus.s, speed: bus.speed, wreck: bus.wreck }));
      for (let i = 0; i < 25; i++) step();
      if (bus.dwell || bus.s < at + 1) throw Error('No reanuda la marcha');
      const m = tr.fleet.doors.instanceMatrix.array;
      if (Math.hypot(m[12] - m[28], m[14] - m[30]) > 0.61) throw Error('Arranca con las puertas abiertas');
      out.runs.push({ dir, error: +(s - at).toFixed(2), wait, gap: +minGap.toFixed(2), opening: +opening.toFixed(2) });
    }
    const test = { e: b.e, dir: -b.dir, s: b.e.len - b.s - 2 * BUS_DOOR, speed: 0 };
    if (busSpeed(test, new Map([[b.e, [b]]]), dt, 10) !== 10 || test.dwell) throw Error('Sirve la acera opuesta');
    tr.clear();
    const bus = tr.add(b.e, b.dir, b.s - 30, { kind: 'bus' });
    bus.color.set('#e5e9e6');
    for (let i = 0; i < 260 && !bus.dwell; i++) step();
    if (!bus.dwell) throw Error('Falta la parada para la foto');
    for (let i = 0; i < 24; i++) step();
    await frame(); await frame();
    return out;
  } finally { tr.max = max; }
})()
