"""Forma de los coches: superficie cerrada definida como un campo (negativo dentro) a partir de curvas de perfil,
planta y sección, como en un plano de carrocero. Ejes del juego: x lateral, y arriba, z hacia delante. Metros.
Aquí están las medidas de cada carrocería y las utilidades de malla (cortar por una línea, simplificar, hundir).
Son tipos genéricos del parque español: ninguna copia un modelo concreto."""
import numpy as np
from scipy.interpolate import PchipInterpolator
from scipy.ndimage import gaussian_filter1d

# ------------------------------------------------------------------ curvas y campos
def curva(pts, suav=0.03, paso=0.002):
    """curva suave y = f(t) por los puntos (t, y); fuera del tramo sigue recta"""
    p = np.array(sorted(pts), float); n0, n1 = p[0, 0] - 0.4, p[-1, 0] + 0.4
    t = np.arange(n0, n1, paso); f = PchipInterpolator(p[:, 0], p[:, 1]); y = f(np.clip(t, p[0, 0], p[-1, 0]))
    m0 = (p[1, 1] - p[0, 1]) / (p[1, 0] - p[0, 0]); m1 = (p[-1, 1] - p[-2, 1]) / (p[-1, 0] - p[-2, 0])
    y = y + np.minimum(t - p[0, 0], 0) * m0 + np.maximum(t - p[-1, 0], 0) * m1
    if suav: y = gaussian_filter1d(y, suav / paso, mode='nearest')
    g = np.gradient(y, paso)
    def c(q): return np.interp(q, t, y)
    c.d = lambda q: np.interp(q, t, g)
    return c

def smax(a, b, r):  # intersección con el canto redondeado de radio r
    return np.minimum(np.maximum(a, b), -r) + np.hypot(np.maximum(a + r, 0), np.maximum(b + r, 0))
def smin(a, b, r): return -smax(-a, -b, r)
def paso(a, b, v): v = np.clip((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v)
def campana(v, c, w): return np.exp(-((v - c) / w) ** 2)

def rpoly(pts, n=7):
    """polígono con esquinas redondeadas: (a, b, radio)"""
    P = [np.array(p[:2], float) for p in pts]; out = []
    for i, q in enumerate(pts):
        r = q[2] if len(q) > 2 else 0.0; a, c, b = P[i - 1], P[i], P[(i + 1) % len(P)]
        if r <= 0: out.append(c); continue
        u, v = a - c, b - c; lu, lv = np.linalg.norm(u), np.linalg.norm(v); u /= lu; v /= lv
        ang = np.arccos(np.clip(u @ v, -1, 1)); d = min(r / np.tan(ang / 2), lu * 0.48, lv * 0.48)
        for t in np.linspace(0, 1, n): out.append((1 - t) ** 2 * (c + u * d) + 2 * t * (1 - t) * c + t * t * (c + v * d))
    return np.array(out)

def dseg(a, b, L, cerrada=False):
    """distancia a una polilínea y, si es cerrada, con signo (negativo dentro)"""
    a, b = np.asarray(a, np.float32), np.asarray(b, np.float32); sh = a.shape; a, b = a.ravel(), b.ravel()
    L = np.asarray(L, np.float32); Q = np.roll(L, -1, 0) if cerrada else L[1:]; R = L if cerrada else L[:-1]
    d = np.full(a.shape, 1e9, np.float32); dentro = np.zeros(a.shape, bool)
    for (x0, y0), (x1, y1) in zip(R, Q):
        dx, dy = x1 - x0, y1 - y0; l2 = dx * dx + dy * dy
        if l2 < 1e-12: continue
        t = np.clip(((a - x0) * dx + (b - y0) * dy) / l2, 0, 1); d = np.minimum(d, (a - x0 - dx * t) ** 2 + (b - y0 - dy * t) ** 2)
        if cerrada and dy != 0: dentro ^= ((y0 > b) != (y1 > b)) & (a < dx * (b - y0) / dy + x0)
    d = np.sqrt(d); return (np.where(dentro, -d, d) if cerrada else d).reshape(sh)

class Forma:
    """Carrocería: bajo (cintura abajo) ∪ habitáculo. Ver los parámetros en ESTILOS."""
    def __init__(s, p):
        s.p = p; s.__dict__.update({k: v for k, v in p.items() if not isinstance(v, list)})
        for k in ('plan', 'top', 'morro', 'zaga', 'pliegue', 'gb', 'parab', 'luneta', 'techo', 'bajo', 'cint'): setattr(s, k, curva(p[k], p.get('s_' + k, 0.03)))
    def lados(s, x, y, z):
        """componentes del campo: costado, tapa, morro, zaga y bajos"""
        g = s; h = g.plan(z); Rs = g.Ra
        for zc in g.ejes:  # aletas: la chapa se abomba alrededor de la rueda
            d = np.hypot(z - zc, y - g.R - 0.01); h = h + g.aleta * (1 - paso(Rs + 0.015, Rs + 0.19, d)) * paso(0.2, 0.45, y)
        mete = 0.075 * np.clip((0.46 - y) / 0.3, 0, 1.4) ** 1.7 + g.concavo * campana(y, 0.43, 0.085) * paso(g.ejes[1] + Rs + 0.05, g.ejes[1] + Rs + 0.3, z) * paso(g.ejes[0] - Rs - 0.05, g.ejes[0] - Rs - 0.3, z)
        barriga = 0.02 * ((y - 0.6) / 0.3) ** 2 * (y > 0.6)
        a = x - (h - mete - barriga); yp = g.pliegue(z); t = np.radians(g.inclina)
        b = (x - h + 0.004) * np.cos(t) + (y - yp) * np.sin(t); fs = smax(a, b, 0.012)
        ft = (y - g.top(z) + g.kcapo * x * x) / np.sqrt(1 + g.top.d(z) ** 2)
        ff = (z - g.morro(y) + g.kf * x * x + g.kf4 * x ** 4) / np.sqrt(1 + g.morro.d(y) ** 2 + (2 * g.kf * x) ** 2)
        fr = (g.zaga(y) + g.kr * x * x + g.kr4 * x ** 4 - z) / np.sqrt(1 + g.zaga.d(y) ** 2 + (2 * g.kr * x) ** 2)
        return fs, ft, ff, fr, g.bajo(z) - y
    def ancho_h(s, y, z): u = np.maximum(y - s.cint(z), -0.1); return s.gb(z) - s.tumba * u - s.tumba2 * np.maximum(u, 0) ** 2
    def habit(s, x, y, z):
        g = s; gs = (x - g.ancho_h(y, z)) * np.cos(np.arctan(g.tumba))
        gf = (z - g.parab(y) + g.kw * x * x) / np.sqrt(1 + g.parab.d(y) ** 2)
        gr = (g.luneta(y) + g.kl * x * x - z) / np.sqrt(1 + g.luneta.d(y) ** 2)
        return gs, gf, gr, y - g.techo(z) + g.kt * x * x
    def cuerpo(s, x, y, z):
        fs, ft, ff, fr, fb = s.lados(x, y, z); r = s.r_hombro * (1 - paso(s.ejes[0] - 0.4, s.ejes[0], z)) + s.r_capo * paso(s.ejes[0] - 0.4, s.ejes[0], z)
        c = smax(smax(fs, ff, s.rc_f), fr, s.rc_t); return smax(smax(c, ft, r), fb, 0.03)
    def cabina(s, x, y, z):
        gs, gf, gr, gt = s.habit(x, y, z); c = smax(smax(gs, gf, s.r_a), gr, s.r_c); c = np.maximum(smax(c, gt, s.r_techo), s.cint(z) - 0.16 - y)
        if s.p.get('aleron'):  # alerón del portón
            za, ya, l, e = s.aleron; q = smax(smax(np.abs(y - (s.techo(z) - s.kt * x * x) + e) - e, (za - z - 0.02 + 0.05 * x * x), 0.014), z - za - l, 0.02); c = smin(c, smax(q, x - s.ancho_h(ya, z) + 0.03, 0.03), 0.02)
        return c
    def F(s, P): x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; return smin(s.cuerpo(x, y, z), s.cabina(x, y, z), s.r_union)
    def grad(s, P, h=0.0015):
        g = np.stack([s.F(P + np.eye(3)[i] * h) - s.F(P - np.eye(3)[i] * h) for i in range(3)], 1) / (2 * h); return g
    def normal(s, P):
        n = s.grad(P); n[P[:, 0] < 1e-4, 0] = 0; return n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-9)
    def pegar(s, P, it=3):
        for _ in range(it):
            g = s.grad(P); P = P - (s.F(P) / (np.sum(g * g, 1) + 1e-9))[:, None] * g
        return P

# ------------------------------------------------------------------ malla
class Malla:
    def __init__(s, V, T, mat=None, vis=None): s.V, s.T = V, T; n = len(T); s.mat = np.zeros(n, int) if mat is None else mat; s.vis = np.zeros(n, int) if vis is None else vis

def base(f, h=0.011):
    from skimage.measure import marching_cubes
    L, W, H = f.L, f.W, f.H; X = np.arange(-h * 1.5, W / 2 + 0.06, h); Y = np.arange(0.08, H + 0.06, h); Z = np.arange(-L / 2 - 0.05, L / 2 + 0.05, h)
    vol = np.empty((len(X), len(Y), len(Z)), np.float32); yy, zz = np.meshgrid(Y, Z, indexing='ij')
    for i, x in enumerate(X): vol[i] = f.F(np.stack([np.full(yy.size, x), yy.ravel(), zz.ravel()], 1)).reshape(yy.shape)
    # medio coche: la simetría la da |x|, así que se corta en x = 0
    V, T, _, _ = marching_cubes(vol, 0.0, spacing=(h, h, h)); V += [X[0], Y[0], Z[0]]
    n = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); g = f.grad(V[T].mean(1)); 
    if np.mean(np.sum(n * g, 1)) < 0: T = T[:, ::-1]
    M = Malla(V, T); d = cortar(M, V[:, 0].copy()); M.T, M.mat, M.vis = M.T[~d], M.mat[~d], M.vis[~d]; limpiar(M)
    x0 = M.V[:, 0] < 1e-6; M.V = f.pegar(M.V, 4); M.V[x0, 0] = 0; return M

def limpiar(M):
    u, i = np.unique(M.T, return_inverse=True); M.V = M.V[u]; M.T = i.reshape(-1, 3); return u

def cortar(M, s, sel=None):
    """parte los triángulos `sel` por la línea s = 0 (s por vértice); devuelve la máscara de los que quedan dentro (s < 0)"""
    s = np.where(np.abs(s) < 1e-5, 0.0, s); T = M.T; E = np.stack([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]], 1); Es = np.sort(E, 2).reshape(-1, 2)
    ue, inv = np.unique(Es, axis=0, return_inverse=True); inv = inv.reshape(-1, 3); cruza = s[ue[:, 0]] * s[ue[:, 1]] < 0
    if sel is not None: usa = np.zeros(len(ue), bool); usa[inv[sel].ravel()] = True; cruza &= usa
    k = np.nonzero(cruza)[0]; a, b = ue[k, 0], ue[k, 1]; t = (s[a] / (s[a] - s[b]))[:, None]; nv = M.V[a] * (1 - t) + M.V[b] * t
    idx = np.full(len(ue), -1); idx[k] = len(M.V) + np.arange(len(k)); M.V = np.vstack([M.V, nv]); s = np.concatenate([s, np.zeros(len(k))]); m = idx[inv]; c = (m >= 0).sum(1)
    out, org = [T[c == 0]], [np.nonzero(c == 0)[0]]
    def rot(t3, e3, r): return np.take_along_axis(t3, (np.arange(3)[None] + r[:, None]) % 3, 1), np.take_along_axis(e3, (np.arange(3)[None] + r[:, None]) % 3, 1)
    i1 = np.nonzero(c == 1)[0]
    if len(i1): t, e = rot(T[i1], m[i1], np.argmax(m[i1] >= 0, 1)); out += [np.stack([t[:, 0], e[:, 0], t[:, 2]], 1), np.stack([e[:, 0], t[:, 1], t[:, 2]], 1)]; org += [i1, i1]
    i2 = np.nonzero(c == 2)[0]
    if len(i2): t, e = rot(T[i2], m[i2], (np.argmax(m[i2] < 0, 1) + 1) % 3); out += [np.stack([e[:, 0], t[:, 1], e[:, 1]], 1), np.stack([t[:, 0], e[:, 0], e[:, 1]], 1), np.stack([t[:, 0], e[:, 1], t[:, 2]], 1)]; org += [i2] * 3
    i3 = np.nonzero(c == 3)[0]
    if len(i3): t, e = T[i3], m[i3]; out += [np.stack([t[:, 0], e[:, 0], e[:, 2]], 1), np.stack([e[:, 0], t[:, 1], e[:, 1]], 1), np.stack([e[:, 2], e[:, 1], t[:, 2]], 1), e]; org += [i3] * 4
    M.T = np.vstack(out); o = np.concatenate(org); M.mat, M.vis = M.mat[o], M.vis[o]
    if sel is not None: sel = sel[o]
    q = s[M.T]; dentro = q[np.arange(len(q)), np.argmax(np.abs(q), 1)] < 0
    return dentro if sel is None else dentro & sel

def simplificar(M, N, objetivo, w=0.25, err=0.02, bloqueo=None):
    """reduce la malla conservando los bordes entre materiales y vistas; devuelve (V, N, T, mat, vis)"""
    import ctypes as ct_; from meshoptimizer import simplifier; q = simplifier.lib.meshopt_simplifyWithAttributes  # el envoltorio de Python declara mal los argumentos
    pu, pf, z = ct_.POINTER(ct_.c_uint), ct_.POINTER(ct_.c_float), ct_.c_size_t; q.argtypes = [pu, pu, z, pf, z, z, pf, z, pf, z, ct_.POINTER(ct_.c_ubyte), z, ct_.c_float, ct_.c_uint, pf]; q.restype = z; mo = simplifier
    clave = M.mat.astype(np.int64) * 64 + M.vis; k = clave[:, None].repeat(3, 1).ravel() * (len(M.V) + 1) + M.T.ravel()
    u, inv = np.unique(k, return_inverse=True); vi = (u % (len(M.V) + 1)).astype(int); T = inv.reshape(-1, 3).astype(np.uint32)
    V = M.V[vi].astype(np.float32); A = N[vi].astype(np.float32); dst = np.zeros(T.size, np.uint32); e = np.zeros(1, np.float32)
    n = mo.simplify_with_attributes(dst, np.ascontiguousarray(T.ravel()), np.ascontiguousarray(V), np.ascontiguousarray(A), np.full(3, w, np.float32), vertex_lock=np.zeros(len(V), np.uint8), target_index_count=objetivo * 3, target_error=err, result_error=e)
    T = dst[:n].reshape(-1, 3).astype(int); ck = u // (len(M.V) + 1); ct = ck[T[:, 0]]
    ar = np.linalg.norm(np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]), axis=1); ok = ar > 1e-9; T, ct = T[ok], ct[ok]
    uu, ii = np.unique(T, return_inverse=True); return V[uu].astype(float), A[uu].astype(float), ii.reshape(-1, 3), (ct // 64).astype(int), (ct % 64).astype(int)

def bordes(V, T):
    """aristas orientadas que solo toca un triángulo (por posición)"""
    q, inv = np.unique(np.round(V * 2e4).astype(np.int64), axis=0, return_inverse=True); inv = inv.ravel(); t = inv[T]
    E = np.vstack([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]); O = np.vstack([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]])
    k = E.min(1) * (len(q) + 1) + E.max(1); u, c = np.unique(k, return_counts=True); return O[np.isin(k, u[c == 1])]
