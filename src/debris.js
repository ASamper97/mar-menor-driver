// Objetos derribados: señales, papeleras y bancos salen despedidos al chocar con ellos.
// Física sencilla de sólido rígido: gravedad, giro, rebote y rozamiento con el suelo.
import * as THREE from 'three';

export class Debris {
  constructor(scene, world) { this.scene = scene; this.world = world; this.list = []; }

  knock(ref, car) {
    if (!ref.alive) return 0;
    const st = this.world.street;
    st.hide(ref);
    const obj = st.loose(ref); this.scene.add(obj);
    const sp = car.speed, vx = car.vel.x, vz = car.vel.y;
    // sale con algo más que la velocidad del coche, hacia arriba y girando
    const k = 1.1 + Math.random() * 0.3;
    const body = {
      obj, com: obj.userData.com,
      v: new THREE.Vector3(vx * k + (Math.random() - 0.5) * 1.5, Math.min(7, 1.5 + sp * 0.25), vz * k + (Math.random() - 0.5) * 1.5),
      w: new THREE.Vector3((Math.random() - 0.5) * 2, (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 2).multiplyScalar(1 + sp * 0.4),
      t: 0, rest: 0,
    };
    // eje de vuelco perpendicular al empuje
    const push = new THREE.Vector3(vx, 0, vz).normalize();
    body.w.addScaledVector(new THREE.Vector3(push.z, 0, -push.x), sp * 0.5);
    this.list.push(body);
    if (this.list.length > 40) this.remove(this.list[0]);
    // el coche apenas pierde velocidad (la masa del objeto es pequeña frente a la suya)
    const loss = Math.min(0.2, ref.mass / car.m * 2.5);
    car.vel.multiplyScalar(1 - loss);
    return Math.min(0.5, 0.15 + sp / 60);
  }

  remove(b) { this.scene.remove(b.obj); this.list.splice(this.list.indexOf(b), 1); }

  update(dt) {
    const q = new THREE.Quaternion(), ax = new THREE.Vector3();
    for (const b of [...this.list]) {
      b.t += dt;
      if (b.rest > 2.5) { if (b.t > 40) this.remove(b); continue; }
      b.v.y -= 9.81 * dt;
      b.obj.position.addScaledVector(b.v, dt);
      const wl = b.w.length();
      if (wl > 1e-4) { q.setFromAxisAngle(ax.copy(b.w).divideScalar(wl), wl * dt); b.obj.quaternion.premultiply(q); }
      // apoyo en el suelo: el centro de masas no baja de un radio mínimo
      const g = this.world.groundAt(b.obj.position.x, b.obj.position.z);
      const minH = Math.min(b.com, 0.25);
      if (b.obj.position.y < g + minH) {
        b.obj.position.y = g + minH;
        if (b.v.y < 0) b.v.y *= -0.25;
        b.v.x *= 1 - Math.min(1, dt * 4); b.v.z *= 1 - Math.min(1, dt * 4);
        b.w.multiplyScalar(1 - Math.min(1, dt * 3));
        // tumbarse: que el objeto acabe de lado
        if (b.v.lengthSq() < 0.3 && wl < 0.6) b.rest += dt; else b.rest = 0;
      }
    }
  }
}
