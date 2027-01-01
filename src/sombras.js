// Sombras del sol en dos alcances: las de cerca, finas, y otras de lejos para que las calles no se queden sin sombra a cien metros.
// La de lejos es una segunda luz negra (no alumbra): solo presta su mapa, que se rehace de tarde en tarde. El paso de una a otra va en el sombreador.
import * as THREE from 'three';

const C = THREE.ShaderChunk, a = '#pragma unroll_loop_start\n\tfor ( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) {';
{
  const t = C.lights_fragment_begin, i = t.indexOf(a), f = t.indexOf('#pragma unroll_loop_end', i), cuerpo = t.slice(i + a.length, f), cierre = cuerpo.lastIndexOf('}');
  const sol = cuerpo.slice(0, cierre).replace(/getShadow\([^;]*?vDirectionalShadowCoord\[ i \] \)/, 'sombraSol()');
  if (i < 0 || !sol.includes('sombraSol')) console.warn('sombras: three ha cambiado, se queda solo la de cerca');
  else {
    C.lights_fragment_begin = t.slice(0, i + a.length) + '\n\t\t#if UNROLLED_LOOP_INDEX == 0' + sol + '\n\t\t#endif\n\t' + cuerpo.slice(cierre) + t.slice(f);
    C.shadowmap_pars_fragment += `
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
  #define SOMBRA( i ) getShadow( directionalShadowMap[ i ], directionalLightShadows[ i ].shadowMapSize, directionalLightShadows[ i ].shadowIntensity, directionalLightShadows[ i ].shadowBias, directionalLightShadows[ i ].shadowRadius, vDirectionalShadowCoord[ i ] )
  float bordeSombra( vec4 c ) { vec2 b = abs( c.xy / c.w - 0.5 ) * 2.0; return max( b.x, b.y ); }
  float sombraSol() {
  #if NUM_DIR_LIGHT_SHADOWS > 1
    float k = smoothstep( 0.8, 0.97, bordeSombra( vDirectionalShadowCoord[ 0 ] ) ), s = 1.0;
    if ( k < 1.0 ) s = SOMBRA( 0 );
    if ( k > 0.0 ) s = mix( s, mix( SOMBRA( 1 ), 1.0, smoothstep( 0.85, 0.99, bordeSombra( vDirectionalShadowCoord[ 1 ] ) ) ), k );
    return s;
  #else
    return SOMBRA( 0 );
  #endif
  }
#endif`;
  }
}

const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), P = new THREE.Vector3(), M = new THREE.Matrix4(), O = new THREE.Vector3(), ARRIBA = new THREE.Vector3(0, 1, 0);
// Centra la luz en `c`, redondeado al píxel de su mapa: así el borde de las sombras no tiembla al avanzar
function centra(luz, c, dir, lejos) {
  const paso = (luz.shadow.camera.right - luz.shadow.camera.left) / luz.shadow.mapSize.x;
  M.lookAt(dir, O, ARRIBA); M.extractBasis(X, Y, Z);
  const u = Math.round(c.dot(X) / paso) * paso, v = Math.round(c.dot(Y) / paso) * paso;
  P.copy(X).multiplyScalar(u).addScaledVector(Y, v).addScaledVector(Z, c.dot(Z));
  luz.target.position.copy(P); luz.position.copy(P).addScaledVector(dir, lejos);
}

export class SombraLejana {
  constructor(scene, sol, { radio, tam }) {
    this.sol = sol; const l = this.luz = new THREE.DirectionalLight(0x000000, 1); l.castShadow = true;
    l.shadow.mapSize.set(tam, tam); const c = l.shadow.camera; c.left = c.bottom = -radio; c.right = c.top = radio; c.near = 1; c.far = 2200; this.radio = radio;
    l.shadow.bias = -0.0005; l.shadow.normalBias = 1.3; l.shadow.autoUpdate = false; scene.add(l, l.target);
    this.c = new THREE.Vector3(1e9, 0, 0); this.d = new THREE.Vector3(); this.dir = new THREE.Vector3(); this.t = 9; this.ver = -1;
  }
  // `ver` cambia cuando llegan o se van trozos de mapa; `arboles(true)` deja que los árboles lejanos proyecten solo en este pase
  update(dt, cam, ver, arboles) {
    const s = this.sol; this.dir.copy(s.position).sub(s.target.position).normalize(); centra(s, cam, this.dir, 400);
    if (this.puesto) { arboles(false); this.puesto = false; }
    this.t += dt; const mov = this.c.distanceTo(cam), giro = this.d.dot(this.dir);
    if (!(mov > this.radio * 0.5 || (this.t > 0.6 && (mov > 30 || giro < 0.99997 || ver !== this.ver)))) return;
    this.t = 0; this.ver = ver; this.c.copy(cam); this.d.copy(this.dir); centra(this.luz, cam, this.dir, 1000);
    arboles(true); this.puesto = true; this.luz.shadow.needsUpdate = true;
  }
}
