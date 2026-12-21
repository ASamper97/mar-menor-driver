(async () => {
  // La diagonal larga de la acera de Plaza Bohemia ocultaba los pies de los viajeros.
  const g = __game, { Raycaster, Vector3 } = await import('three');
  const { sidewalkMaterials } = await import('/src/sidewalks.js');
  const [x, z, a] = g.d.territory.bus.find(b => b[4] === 'Plaza Bohemia' && b[3] === 1);
  const nx = Math.sin(a), nz = Math.cos(a), k = g.d.key(...g.d.chunkOf(x, z));
  g.play(); g.spawnAt(x + 38, z); g.sky.timeSpeed = 0; g.sky.setWeather('clear'); g.sky.hour = 15.5;
  g.photoMode(true); g._photoHelp.style.opacity = 0;
  g.camera.position.set(x - 2.2 * nz + 6.2 * nx, g.world.groundAt(x, z) + 1.66, z + 2.2 * nx + 6.2 * nz);
  g.photo.yaw = Math.atan2(x - g.camera.position.x, z - g.camera.position.z);
  g.photo.pitch = -0.055; g.photo.fov = 36; g.updatePhotoCamera(0);
  for (let i = 0; i < 35; i++) {
    g.world.update(g.camera.position, 0, 45);
    if (!g.world.pending && g.world.chunks.has(k)) break;
  }
  await new Promise(resolve => requestAnimationFrame(resolve));
  const sidewalk = g.world.chunks.get(k)?.objs.find(o => o.material === sidewalkMaterials().top);
  if (!sidewalk) throw Error('No se cargó la acera de Plaza Bohemia');
  const gaps = [];
  for (const [u, v] of [[0, 0], [-0.46, 0.85], [0.84, 0.85], [-0.3, 1.3], [-0.1, 1.85]]) {
    const px = x + nz * u + nx * v, pz = z - nx * u + nz * v;
    const h = g.world.groundAt(px, pz);
    const ray = new Raycaster(new Vector3(px, h + 2, pz), new Vector3(0, -1, 0), 0, 3);
    const hit = ray.intersectObject(sidewalk, false)[0];
    if (!hit) throw Error('Falta la superficie de la acera');
    gaps.push(+(hit.point.y - h).toFixed(4));
  }
  if (gaps.some(d => Math.abs(d) > 0.04)) throw Error('Desnivel en la parada ' + JSON.stringify(gaps));
  return { gaps };
})()
