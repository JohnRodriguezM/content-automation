"""
Modelado por campos de distancia (SDF): piezas con filetes suaves como de molde de inyección, sin abrir una interfaz 3D.
Se define la forma como una función f(P)->distancia (P: N×3, en metros) y `malla` la convierte en triángulos evaluando solo los
bloques por donde pasa la superficie. Las normales salen del propio campo, así los reflejos quedan limpios.
"""
import numpy as np
from skimage.measure import marching_cubes

F = np.float32
# ---------- primitivas ----------
def caja(P, c, h, r):
    q = np.abs(P - np.asarray(c, F)) - (np.asarray(h, F) - r)
    return np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(axis=1), 0) - r
def esfera(P, c, r):
    return np.linalg.norm(P - np.asarray(c, F), axis=1) - r
def elipsoide(P, c, r):
    r = np.asarray(r, F); p = P - np.asarray(c, F)
    k0 = np.linalg.norm(p / r, axis=1); k1 = np.linalg.norm(p / (r * r), axis=1)
    return k0 * (k0 - 1) / np.maximum(k1, 1e-9)
def capsula(P, a, b, r, r2=None):
    a = np.asarray(a, F); b = np.asarray(b, F); pa = P - a; ba = b - a
    h = np.clip(pa @ ba / (ba @ ba), 0, 1)
    rr = r if r2 is None else r + (r2 - r) * h
    return np.linalg.norm(pa - h[:, None] * ba, axis=1) - rr
def cilindro(P, c, eje, r, h, fil=0.0):
    """h = media altura; fil = radio del filete del borde."""
    p = P - np.asarray(c, F); e = np.asarray(eje, F); e = e / np.linalg.norm(e)
    z = p @ e; d = np.sqrt(np.maximum((p * p).sum(1) - z * z, 0))
    qx = d - (r - fil); qy = np.abs(z) - (h - fil)
    return np.minimum(np.maximum(qx, qy), 0) + np.sqrt(np.maximum(qx, 0) ** 2 + np.maximum(qy, 0) ** 2) - fil
def toro(P, c, eje, R, r):
    p = P - np.asarray(c, F); e = np.asarray(eje, F); e = e / np.linalg.norm(e)
    z = p @ e; d = np.sqrt(np.maximum((p * p).sum(1) - z * z, 0))
    return np.sqrt((d - R) ** 2 + z ** 2) - r
def superelipse(P, c, h, n):
    """Caja 'squircle' (exponente n): la curva continua de los productos de consumo, sin cambio brusco de reflejo."""
    p = np.abs(P - np.asarray(c, F)) / np.asarray(h, F)
    v = (p ** n).sum(1) ** (1.0 / n)
    g = (p ** (n - 1)) / np.maximum(v[:, None], 1e-6) ** (n - 1) / np.asarray(h, F)
    return (v - 1) / np.maximum(np.linalg.norm(g, axis=1), 1e-6)
# ---------- operaciones ----------
def une(*d): return np.minimum.reduce(d)
def corta(a, *b):
    for x in b: a = np.maximum(a, -x)
    return a
def inter(*d): return np.maximum.reduce(d)
def suma(a, b, k):
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * k * 0.25
def resta(a, b, k):
    h = np.maximum(k - np.abs(a + b), 0) / k
    return np.maximum(a, -b) + h * h * k * 0.25
def cruza(a, b, k):
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.maximum(a, b) + h * h * k * 0.25
def cascara(d, e): return np.abs(d + e / 2) - e / 2
def ranura(d, plano, ancho, hondo, k=0.0006):
    """Junta entre dos piezas: un canal de `ancho` y `hondo` donde `plano`=0 cruza la superficie `d`."""
    return resta(d, np.maximum(np.abs(plano) - ancho / 2, -(d + hondo)), k)

def malla(f, lo, hi, paso, bloque=24):
    """(vértices, caras, normales) de f=0 en la caja lo..hi con voxel `paso`."""
    lo = np.asarray(lo, np.float64); hi = np.asarray(hi, np.float64)
    n = np.maximum(np.ceil((hi - lo) / paso).astype(int), 1)
    nb = -(-n // bloque)
    g = np.stack(np.meshgrid(*[np.arange(k) for k in nb], indexing="ij"), -1).reshape(-1, 3)
    cen = lo + (g * bloque + bloque / 2) * paso
    d = f(cen.astype(F))
    cerca = g[np.abs(d) < bloque * paso * 0.5 * np.sqrt(3) * 1.6 + 2 * paso]
    k = np.arange(bloque + 1)
    K = np.stack(np.meshgrid(k, k, k, indexing="ij"), -1).reshape(-1, 3)
    V, C, base = [], [], 0
    for b in cerca:
        P = (lo + (b * bloque + K) * paso).astype(F)
        v = f(P).reshape(bloque + 1, bloque + 1, bloque + 1)
        if v.min() > 0 or v.max() < 0: continue
        try: vv, cc, _, _ = marching_cubes(v, 0.0)
        except (ValueError, RuntimeError): continue
        V.append(lo + (b * bloque + vv) * paso); C.append(cc + base); base += len(vv)
    V = np.concatenate(V); C = np.concatenate(C)
    # suelda las costuras de los bloques
    q = np.round(V / (paso * 1e-3)).astype(np.int64)
    _, idx, inv = np.unique(q, axis=0, return_index=True, return_inverse=True)
    V = V[idx]; C = inv.reshape(-1)[C]
    C = C[(C[:, 0] != C[:, 1]) & (C[:, 1] != C[:, 2]) & (C[:, 0] != C[:, 2])]
    e = paso * 0.35
    N = np.stack([f((V + np.eye(3)[i] * e).astype(F)) - f((V - np.eye(3)[i] * e).astype(F)) for i in range(3)], 1)
    N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
    # marching_cubes orienta las caras hacia el gradiente descendente: deja todas hacia afuera
    a, b_, c = V[C[:, 0]], V[C[:, 1]], V[C[:, 2]]
    fl = (np.cross(b_ - a, c - a) * N[C[:, 0]]).sum(1) < 0
    C[fl] = C[fl][:, ::-1]
    return V.astype(F), C.astype(np.int32), N.astype(F)
