(async () => {
  // Dos paradas de Cala Flores en el mismo tramo, una a cada lado. Foto con la puerta abierta.
  const g = __game, tr = g.traffic, frame = () => new Promise(resolve => requestAnimationFrame(resolve));
  const { BUS_DWELL, stopInfo } = await import('/src/busstops.js');
  const stops = [...tr.busStops.values()].flat();
  const b = stops.find(b => b.stop[4] === 'Cala Flores' && b.stop[3] === 1);
  const opposite = stops.find(v => v.e === b.e && v.dir === -b.dir && v.stop[4] === 'Cala Flores');
  if (!opposite) throw Error('No se han localizado las dos paradas de Cala Flores');
  const [x, z, a] = b.stop, nx = Math.sin(a), nz = Math.cos(a);
  g.play(); g.spawnAt(x + 65, z + 25); g.player.place(x + 65, z + 25, 0); g.sky.timeSpeed = 0; g.sky.setWeather('clear'); g.sky.hour = 15.5;
  g.photoMode(true); g._photoHelp.style.opacity = 0;
  const { key, chunkOf } = g.d, k = key(...chunkOf(x, z));
  const look = (lat, front, y, tX, tZ, tY, fov) => {
    const h = g.world.groundAt(x, z);
    g.camera.position.set(x + lat * nz + front * nx, h + y, z - lat * nx + front * nz);
    const dx = (tX - lat) * nz + (tZ - front) * nx, dz = -(tX - lat) * nx + (tZ - front) * nz;
    g.photo.yaw = Math.atan2(dx, dz); g.photo.pitch = Math.atan2(tY - y, Math.hypot(dx, dz)); g.photo.fov = fov;
    g.updatePhotoCamera(0);
  };
  look(-5.4, 1.45, 1.68, 0, 1.95, 1.42, 42);
  for (let i = 0; i < 35; i++) {
    g.world.update(g.camera.position, 0, 45);
    if (!g.world.pending && g.world.chunks.has(k)) break;
  }
  await frame();
  if (!g.world.chunks.get(k)?.stopObs?.length) throw Error('Falta el mobiliario de la parada');
  const people = g.people, max = tr.max, dt = 0.05;
  const step = () => { tr.update(dt, g.player); people.update(dt, g.player, tr); };
  const names = g.d.territory.bus.map(([x, z, a, sh, name]) => stopInfo(x, z, name));
  const lines = name => names.find(s => s.title === name)?.lines.join(',');
  if (lines('Cala Flores') !== '43' || lines('Plaza Bohemia') !== '43,44' || lines('Playa Príncipe') !== '44' ||
      stopInfo(0, 0, 'Plaza Bohemia').lines.length || stopInfo(x, z, 'Sin datos').lines.length) {
    throw Error('Señalización de líneas incorrecta');
  }
  const out = { numbered: names.filter(s => s.lines.length).length, boarded: [] };
  tr.max = 0;
  try {
    tr.clear();
    const lm = stops.find(v => v.stop[4] === 'Plaza Bohemia');
    if (!lm) throw Error('No hay enlace con Plaza Bohemia');
    const green = tr.add(lm.e, lm.dir, lm.s, { kind: 'bus' });
    out.paint = green.color.getHexString();
    if (out.paint !== '65b237') throw Error('Falta el verde de La Manga');
    const prepare = () => {
      tr.clear(); people.list.length = 0;
      people.nextQueue.delete(b);
      people.update(dt, g.player, tr);
      const bus = tr.add(b.e, b.dir, b.s - 30, { kind: 'bus' });
      bus.speed = 8;
      return bus;
    };
    const queue = station => people.list.filter(p => p.station === station);
    const bus = prepare(), waiting = queue(b), other = queue(opposite);
    out.queues = [waiting.length, other.length];
    if (waiting.length !== 2 || other.length !== 1) throw Error('Esperas iniciales ' + JSON.stringify(out));
    const moved = p => Math.hypot(p.x - p.startX, p.z - p.startZ) > 0.01;
    let stopped = false;
    const boarded = new Set();
    for (let i = 0; i < 500; i++) {
      step();
      if (bus.dwell) stopped = true;
      if (!stopped || bus.dwell > BUS_DWELL - 0.8) {
        if (waiting.some(moved)) throw Error('Se acercan antes de abrir');
      }
      if (other.some(p => moved(p) || p.boarded)) throw Error('Cruza alguien de la acera opuesta');
      for (const p of waiting) if (p.boarded && !boarded.has(p)) {
        if (bus.speed || bus.dwell < 0.8 || bus.served !== b || !p.stepUp) throw Error('Subida sin puerta abierta');
        boarded.add(p);
        out.boarded.push(+(BUS_DWELL - bus.dwell).toFixed(2));
      }
      if (stopped && bus.speed > 0) break;
    }
    if (bus.speed <= 0 || boarded.size !== 2 || out.boarded[1] <= out.boarded[0] || queue(b).length ||
        queue(opposite).length !== 1) throw Error('Fallo al salir ' + JSON.stringify(out));
    // Vaciar solo los figurantes de la prueba y volver a generar población durante la espera entre colas.
    people.list.length = 0; people.update(dt, g.player, tr);
    if (queue(b).length) throw Error('La cola reaparece inmediatamente');
    const photoBus = prepare();
    for (let i = 0; i < 260 && !photoBus.dwell; i++) step();
    if (!photoBus.dwell) throw Error('Falta el autobús para la foto');
    for (let i = 0; i < 32; i++) step();
    await frame(); await frame();
    return out;
  } finally { tr.max = max; }
})()
