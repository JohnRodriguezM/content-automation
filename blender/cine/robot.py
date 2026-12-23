"""
El robot del canal, como si existiera: mismas señas que el de la plantilla "ia" (cabeza ancha, visor negro, ojos cian, antena,
panel en el pecho), pero con piezas de verdad: carcasa partida con juntas, tornillos, articulaciones de aluminio, fuelle de goma en el cuello,
manos de tres dedos y pulgar, y los ojos en una matriz de LED detrás del vidrio. Medidas en metros. Mira hacia -Y.
"""
import numpy as np, os, hashlib, inspect
import sdf as S
from sdf import F

CACHE = os.environ.get("CINE_CACHE", os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "cache"))

def sq2(P, h, n, c=(0, 0)):
    """Rectángulo 'squircle' en el plano XZ (para la ventana del visor y el panel del pecho)."""
    p = np.abs(np.stack([P[:, 0] - c[0], P[:, 2] - c[1]], 1)) / np.asarray(h, F)
    v = (p ** n).sum(1) ** (1 / n)
    g = (p ** (n - 1)) / np.maximum(v[:, None], 1e-6) ** (n - 1) / np.asarray(h, F)
    return (v - 1) / np.maximum(np.linalg.norm(g, axis=1), 1e-6)

# ---------------- cabeza (origen en su centro) ----------------
HC = (0.127, 0.100, 0.098)
VIS = (0.107, 0.0755)
def cab(P): return S.superelipse(P, (0, 0, 0), HC, 4.4)
def cab_carcasa(P):
    d = cab(P)
    d = S.resta(d, np.maximum.reduce([sq2(P, (VIS[0], VIS[1]), 5.2), -(d + 0.013), P[:, 1] + 0.02]), 0.004)
    d = S.ranura(d, P[:, 1] - 0.012, 0.0013, 0.004)                                     # junta frente / tapa trasera
    tapa = np.maximum(sq2(np.stack([P[:, 0], P[:, 2], P[:, 1]], 1), (0.052, 0.036), 5, (0, 0.056)), -P[:, 2])
    d = S.ranura(d, tapa, 0.0011, 0.003)                                                # tapa de servicio arriba
    for sx in (-1, 1):                                                                  # hueco de las orejas y tornillos
        d = S.resta(d, S.cilindro(P, (sx * 0.128, 0, 0), (1, 0, 0), 0.0405, 0.007), 0.002)
        for z in (-0.066, 0.066): d = S.resta(d, S.cilindro(P, (sx * 0.1215, 0.047, z), (1, 0, 0), 0.0046, 0.0065), 0.0008)
    d = S.resta(d, S.cilindro(P, (0, 0.012, 0.098), (0, 0, 1), 0.0115, 0.004), 0.001)   # base de la antena
    d = S.resta(d, S.cilindro(P, (0, 0.008, -0.098), (0, 0, 1), 0.050, 0.010), 0.003)   # asiento del cuello
    return d
def cab_visor(P):
    d = cab(P) + 0.0024 - 0.0020 * np.exp(-((P[:, 0] / 0.085) ** 2 + (P[:, 2] / 0.060) ** 2))
    v = sq2(P, (VIS[0] - 0.0026, VIS[1] - 0.0026), 5.2)
    return S.cruza(S.cruza(d, v, 0.0035), np.maximum(-(cab(P) + 0.0095), P[:, 1] + 0.02), 0.001)
def cab_junta(P):  # empaque de goma entre el visor y la carcasa
    d = cab(P) + 0.0042
    v = sq2(P, (VIS[0] + 0.0004, VIS[1] + 0.0004), 5.2); w = sq2(P, (VIS[0] - 0.0030, VIS[1] - 0.0030), 5.2)
    return np.maximum.reduce([d, v, -w, -(cab(P) + 0.012), P[:, 1] + 0.02])
def oreja_aro(P, sx=1):
    r = np.sqrt(P[:, 1] ** 2 + P[:, 2] ** 2); a = np.arctan2(P[:, 2], P[:, 1])
    d = S.cilindro(P, (0.129, 0, 0), (1, 0, 0), 0.0385, 0.0085, 0.0022)
    d = S.resta(d, S.cilindro(P, (0.1385, 0, 0), (1, 0, 0), 0.0305, 0.0055), 0.0012)
    lados = np.abs(((a / (2 * np.pi / 60)) % 1) - 0.5) * (2 * np.pi / 60) * r             # moleteado del borde
    return S.resta(d, np.maximum(0.0007 - lados + 0.0002, np.maximum(-(r - 0.0378), np.abs(P[:, 0] - 0.129) - 0.005)), 0.0005)
def oreja_disco(P):
    r = np.sqrt(P[:, 1] ** 2 + P[:, 2] ** 2); a = np.arctan2(P[:, 2], P[:, 1])
    d = S.cilindro(P, (0.1315, 0, 0), (1, 0, 0), 0.0298, 0.0032, 0.0010)
    d = S.resta(d, S.toro(P, (0.1348, 0, 0), (1, 0, 0), 0.0245, 0.0009), 0.0006)
    # rejilla de agujeros en anillos
    for R, n in ((0.0075, 6), (0.0125, 11), (0.0175, 16)):
        k = np.round(a / (2 * np.pi / n)) * (2 * np.pi / n)
        q = np.sqrt((P[:, 1] - np.cos(k) * R) ** 2 + (P[:, 2] - np.sin(k) * R) ** 2) - 0.00165
        d = S.resta(d, np.maximum(q, -(P[:, 0] - 0.130)), 0.0005)
    return S.resta(d, np.maximum(r - 0.0021, -(P[:, 0] - 0.130)), 0.0005)
def antena_base(P):
    d = S.cilindro(P, (0, 0.012, 0.0985), (0, 0, 1), 0.0098, 0.0050, 0.0012)
    d = S.suma(d, S.cilindro(P, (0, 0.012, 0.1065), (0, 0, 1), 0.0062, 0.0050, 0.001), 0.002)
    return S.une(d, S.cilindro(P, (0, 0.012, 0.128), (0, 0, 1), 0.0021, 0.022, 0.0004))
def antena_bola(P): return S.esfera(P, (0, 0.012, 0.1555), 0.0088)
def _tornillo(P, c, eje, r=0.0040, h=0.0016):
    d = S.cilindro(P, c, eje, r, h, 0.0006)
    p = P - np.asarray(c, F); e = np.asarray(eje, F); z = p @ e
    u = np.cross(e, (0.12, 0.3, 0.9)); u = u / np.linalg.norm(u); v = np.cross(e, u)
    x, y = p @ u.astype(F), p @ v.astype(F)
    hexa = np.maximum.reduce([np.abs(x * np.cos(t) + y * np.sin(t)) for t in (0, np.pi / 3, 2 * np.pi / 3)]) - r * 0.48
    return S.resta(d, np.maximum(hexa, -(z - (h - 0.0018))), 0.0003)
def cab_tornillos(P):
    return S.une(*[_tornillo(P, (sx * 0.1190, 0.047, z), (sx, 0, 0)) for sx in (-1, 1) for z in (-0.066, 0.066)])
# ---------------- cuello (origen en el centro del cuello) ----------------
def cuello_fuelle(P):
    z = P[:, 2]; r = np.sqrt(P[:, 0] ** 2 + P[:, 1] ** 2)
    R = 0.0365 + 0.0038 * np.cos(z / 0.0105 * 2 * np.pi)
    return np.maximum((r - R) * 0.62, np.abs(z) - 0.045)
def cuello_aros(P):
    return S.une(S.cilindro(P, (0, 0, -0.041), (0, 0, 1), 0.0455, 0.0062, 0.0016), S.cilindro(P, (0, 0, 0.041), (0, 0, 1), 0.0445, 0.0062, 0.0016))
# ---------------- torso (origen en su centro) ----------------
def tor(P):
    k = 1 - 0.20 * np.clip((-P[:, 2] - 0.0) / 0.115, 0, 1) ** 1.6
    Q = P.copy(); Q[:, 0] = P[:, 0] / k; Q[:, 1] = P[:, 1] / (k * 0.5 + 0.5)
    return S.superelipse(Q, (0, 0, 0), (0.118, 0.083, 0.115), 3.9) * 0.86
PAN = (0.062, 0.043); PC = (0, 0.022)
def tor_carcasa(P):
    d = tor(P)
    d = S.resta(d, np.maximum.reduce([sq2(P, PAN, 5.5, PC), -(d + 0.007), P[:, 1]]), 0.002)
    d = S.ranura(d, P[:, 1] - 0.010, 0.0013, 0.004)
    d = S.ranura(d, P[:, 2] + 0.052 + 0.02 * np.abs(P[:, 0]) / 0.1, 0.0013, 0.004)
    for i in range(6):                                                                  # rejillas de ventilación
        z = -0.070 - 0.0062 * i
        ran = np.maximum(S.capsula(P, (-0.024, -0.075, z), (0.024, -0.075, z), 0.0016), -0.2)
        ran = np.sqrt(np.maximum(np.abs(P[:, 0]) - 0.026, 0) ** 2 + (P[:, 2] - z) ** 2) - 0.0014
        d = S.resta(d, np.maximum.reduce([ran, P[:, 1], -(tor(P) + 0.006)]), 0.0006)
    for sx in (-1, 1):
        d = S.resta(d, S.esfera(P, (sx * 0.133, 0, 0.056), 0.043), 0.004)
        for z in (-0.036, 0.086): d = S.resta(d, S.cilindro(P, (sx * 0.083, -0.083 + (0.0035 if z < 0 else 0.0105), z), (0, 1, 0), 0.0043, 0.008), 0.0007)
    d = S.resta(d, S.cilindro(P, (0, 0.004, 0.117), (0, 0, 1), 0.049, 0.010), 0.003)
    return d
def tor_panel(P):
    d = tor(P) + 0.0030
    v = sq2(P, (PAN[0] - 0.0016, PAN[1] - 0.0016), 5.5, PC)
    d = S.cruza(S.cruza(d, v, 0.0022), np.maximum(-(tor(P) + 0.0085), P[:, 1]), 0.0008)
    for x in (-0.020, 0.0): d = S.resta(d, np.maximum(np.sqrt((P[:, 0] - x) ** 2 + (P[:, 2] - 0.040) ** 2) - 0.0062, P[:, 1]), 0.0007)
    for i in range(5):
        for j in range(3): d = S.resta(d, np.maximum(np.sqrt((P[:, 0] - 0.024 - i * 0.0052) ** 2 + (P[:, 2] - 0.035 - j * 0.0052) ** 2) - 0.00135, P[:, 1]), 0.0004)
    puerto = np.maximum(np.maximum(np.abs(P[:, 0] - 0.034) - 0.0135, np.abs(P[:, 2] - 0.0045) - 0.0050), P[:, 1])
    return S.resta(d, puerto, 0.0012)
def tor_fondo(P):
    d = tor(P) + 0.0062
    return np.maximum.reduce([d, sq2(P, (PAN[0] + 0.001, PAN[1] + 0.001), 5.5, PC), -(tor(P) + 0.016), P[:, 1]])
def tor_leds(x):
    def g(P):
        y = -0.0765
        return S.elipsoide(P, (x, y + 0.0005, 0.040), (0.0052, 0.0034, 0.0052))
    return g
def tor_tornillos(P):
    return S.une(*[_tornillo(P, (sx * 0.083, -0.083 + (0.0060 if z < 0 else 0.0130), z), (0, -1, 0)) for sx in (-1, 1) for z in (-0.036, 0.086)])
# ---------------- brazo (cada pieza con origen en su articulación, hacia -Z) ----------------
def hombro_bola(P): return S.esfera(P, (0, 0, 0), 0.036)
def hombro_aro(P):
    d = S.cilindro(P, (0.012, 0, 0), (1, 0, 0), 0.0375, 0.0070, 0.0018)
    return S.resta(d, S.cilindro(P, (0.020, 0, 0), (1, 0, 0), 0.0285, 0.0045), 0.001)
def brazo_sup(P):
    d = S.suma(S.capsula(P, (0, 0, -0.022), (0, 0, -0.098), 0.0275, 0.0240), S.esfera(P, (0, 0, -0.012), 0.029), 0.018)
    d = S.ranura(d, P[:, 2] + 0.060, 0.0012, 0.003)
    d = S.resta(d, S.cilindro(P, (0, 0, -0.1215), (1, 0, 0), 0.0262, 0.0135), 0.002)
    return S.resta(d, np.maximum(-(P[:, 2] + 0.128), -1.0), 0.002) if False else np.maximum(d, -(P[:, 2] + 0.121))
def codo(P):
    d = S.cilindro(P, (0, 0, 0), (1, 0, 0), 0.0235, 0.0265, 0.0020)
    for sx in (-1, 1):
        d = S.resta(d, S.toro(P, (sx * 0.0268, 0, 0), (1, 0, 0), 0.0165, 0.0011), 0.0006)
        d = S.resta(d, S.cilindro(P, (sx * 0.0275, 0, 0), (1, 0, 0), 0.0070, 0.0035), 0.0008)
        for k in range(6):
            a = k * np.pi / 3; d = S.resta(d, S.cilindro(P, (sx * 0.0275, np.cos(a) * 0.0117, np.sin(a) * 0.0117), (1, 0, 0), 0.0018, 0.0030), 0.0004)
    return d
def antebrazo(P):
    d = S.capsula(P, (0, 0, -0.020), (0, 0, -0.096), 0.0250, 0.0200)
    d = S.suma(d, S.caja(P, (0, 0, -0.012), (0.0125, 0.0185, 0.0200), 0.008), 0.012)
    d = S.ranura(d, P[:, 2] + 0.040, 0.0012, 0.003)
    d = S.ranura(d, np.maximum(P[:, 1] - 0.002, P[:, 2] + 0.040), 0.0010, 0.0025)
    d = S.resta(d, S.cilindro(P, (0, 0, 0), (1, 0, 0), 0.0250, 0.0060), 0.001) if False else d
    return np.maximum(d, -(P[:, 2] + 0.1035))
def muneca(P):
    d = S.cilindro(P, (0, 0, -0.1075), (0, 0, 1), 0.0172, 0.0050, 0.0012)
    return S.une(d, S.cilindro(P, (0, 0, -0.1160), (0, 0, 1), 0.0120, 0.0060, 0.001))
# mano: origen en la muñeca, dedos hacia -Z, palma mirando a -Y
def palma(P):
    d = S.superelipse(P, (0, 0, -0.030), (0.0285, 0.0142, 0.0270), 3.4)
    d = S.suma(d, S.cilindro(P, (0, 0, -0.004), (0, 0, 1), 0.0150, 0.0065, 0.002), 0.006)
    d = S.ranura(d, P[:, 1] - 0.001, 0.0009, 0.002)
    return d
def falange(L, r0, r1):
    def g(P):
        d = S.capsula(P, (0, 0, -0.0045), (0, 0, -L + 0.0045), r0, r1)
        d = S.suma(d, S.cilindro(P, (0, 0, 0), (1, 0, 0), r0 * 0.98, r0 * 0.80, 0.0010), 0.0015)
        return S.resta(d, S.cilindro(P, (0, 0, -L), (1, 0, 0), r1 * 1.12, 0.05), 0.0006)
    return g
def nudillo(r):
    def g(P):
        d = S.cilindro(P, (0, 0, 0), (1, 0, 0), r * 0.80, r * 1.12, 0.0008)
        for sx in (-1, 1): d = S.resta(d, S.cilindro(P, (sx * r * 1.12, 0, 0), (1, 0, 0), r * 0.36, 0.0012), 0.0003)
        return d
    return g
def yema(L, r):
    def g(P):
        d = S.capsula(P, (0, 0, -0.004), (0, -0.0010, -L), r, r * 0.86)
        es = (P[:, 2] + 0.006) / 0.0022
        return S.resta(d, np.maximum(0.00045 - np.abs(((es) % 1) - 0.5) * 0.0022, np.maximum(P[:, 1] + r * 0.35, -(P[:, 2] + L + 0.002))), 0.0004)
    return g
# ---------------- piernas (origen en la cadera) ----------------
def cadera(P): return S.une(S.esfera(P, (0, 0, 0), 0.034), S.cilindro(P, (0, 0, -0.022), (0, 0, 1), 0.030, 0.010, 0.002))
def pierna(P):
    d = S.capsula(P, (0, 0, -0.045), (0, 0, -0.105), 0.036, 0.033)
    d = S.ranura(d, P[:, 2] + 0.078, 0.0013, 0.003)
    return np.maximum(d, -(P[:, 2] + 0.128))
def tobillo(P):
    z = P[:, 2] + 0.137; r = np.sqrt(P[:, 0] ** 2 + P[:, 1] ** 2)
    return np.maximum((r - (0.026 + 0.003 * np.cos(z / 0.008 * 2 * np.pi))) * 0.6, np.abs(z) - 0.012)
def pie(P):
    d = S.superelipse(P, (0, -0.014, -0.166), (0.044, 0.066, 0.026), 3.2)
    d = np.maximum(d, -(P[:, 2] + 0.186)); d = S.cruza(d, -(P[:, 2] + 0.184), 0.003)
    return S.ranura(d, P[:, 2] + 0.173, 0.0014, 0.003)

B = 0.012
PIEZAS = {  # nombre: (función, caja mín, caja máx, voxel fino, material)
    "cab_carcasa": (cab_carcasa, (-.14, -.112, -.11), (.14, .112, .11), .00055, "carcasa"),
    "cab_visor": (cab_visor, (-.115, -.112, -.085), (.115, -.02, .085), .0007, "visor"),
    "cab_junta": (cab_junta, (-.115, -.112, -.085), (.115, -.02, .085), .0007, "goma"),
    "oreja_aro": (oreja_aro, (.115, -.042, -.042), (.142, .042, .042), .0004, "aluminio_x"),
    "oreja_disco": (oreja_disco, (.124, -.034, -.034), (.139, .034, .034), .0004, "blanco"),
    "antena_base": (antena_base, (-.014, -.002, .09), (.014, .026, .154), .0004, "aluminio"),
    "antena_bola": (antena_bola, (-.012, .0, .143), (.012, .024, .168), .0005, "luz_antena"),
    "cab_tornillos": (cab_tornillos, (-.128, .04, -.074), (.128, .054, .074), .00028, "acero"),
    "cuello_fuelle": (cuello_fuelle, (-.045, -.045, -.05), (.045, .045, .05), .0007, "goma"),
    "cuello_aros": (cuello_aros, (-.05, -.05, -.05), (.05, .05, .05), .0006, "aluminio_z"),
    "tor_carcasa": (tor_carcasa, (-.13, -.095, -.125), (.13, .095, .125), .00055, "carcasa"),
    "tor_panel": (tor_panel, (-.068, -.095, -.026), (.068, -.03, .072), .0004, "blanco"),
    "tor_fondo": (tor_fondo, (-.068, -.095, -.026), (.068, -.03, .072), .0008, "goma"),
    "tor_led1": (tor_leds(-0.020), (-.027, -.085, .032), (-.013, -.07, .048), .0004, "led_rojo"),
    "tor_led2": (tor_leds(0.0), (-.007, -.085, .032), (.007, -.07, .048), .0004, "led_verde"),
    "tor_tornillos": (tor_tornillos, (-.09, -.095, -.043), (.09, -.06, .093), .00028, "acero"),
    "hombro_bola": (hombro_bola, (-.04, -.04, -.04), (.04, .04, .04), .0008, "goma"),
    "hombro_aro": (hombro_aro, (.0, -.042, -.042), (.024, .042, .042), .0005, "aluminio_x"),
    "brazo_sup": (brazo_sup, (-.036, -.036, -.13), (.036, .036, .024), .0006, "blanco"),
    "codo": (codo, (-.034, -.028, -.028), (.034, .028, .028), .0004, "aluminio_x"),
    "antebrazo": (antebrazo, (-.032, -.032, -.112), (.032, .032, .016), .0006, "carcasa"),
    "muneca": (muneca, (-.022, -.022, -.126), (.022, .022, -.098), .0005, "aluminio_z"),
    "palma": (palma, (-.034, -.02, -.062), (.034, .02, .006), .0005, "blanco"),
    "falange_a": (falange(.031, .0082, .0074), (-.012, -.012, -.036), (.012, .012, .012), .0004, "blanco"),
    "falange_b": (falange(.025, .0074, .0068), (-.011, -.011, -.030), (.011, .011, .011), .0004, "blanco"),
    "yema": (yema(.017, .0068), (-.01, -.011, -.027), (.01, .01, .006), .00035, "goma_gris"),
    "nudillo_a": (nudillo(.0082), (-.012, -.01, -.01), (.012, .01, .01), .00035, "aluminio_x"),
    "nudillo_b": (nudillo(.0074), (-.011, -.009, -.009), (.011, .009, .009), .00035, "aluminio_x"),
    "cadera": (cadera, (-.04, -.04, -.04), (.04, .04, .04), .001, "goma"),
    "pierna": (pierna, (-.042, -.042, -.14), (.042, .042, .0), .0008, "blanco"),
    "tobillo": (tobillo, (-.034, -.034, -.152), (.034, .034, -.122), .0007, "goma"),
    "pie": (pie, (-.05, -.09, -.195), (.05, .06, -.13), .0008, "carcasa"),
}

def geometria(nombre, calidad=1.0):
    """Malla de una pieza, con caché en disco. calidad 1 = fina (primer plano); 2 = la mitad de detalle (fondo)."""
    f, lo, hi, paso, _ = PIEZAS[nombre]
    clave = hashlib.md5((open(__file__).read() + nombre + str(calidad)).encode()).hexdigest()[:10]
    ruta = os.path.join(CACHE, f"{nombre}-{clave}.npz")
    if os.path.exists(ruta):
        z = np.load(ruta); return z["V"], z["C"], z["N"], z["A"]
    paso = paso * calidad
    V, C, N = S.malla(f, lo, hi, paso)
    if len(C) > 4000:  # quita triángulos de las zonas planas y vuelve a sacar la normal del campo
        import fast_simplification as fs
        V, C = fs.simplify(V, C, target_reduction=0.78, agg=3)
        e = paso * 0.5
        N = np.stack([f((V + np.eye(3)[i] * e).astype(F)) - f((V - np.eye(3)[i] * e).astype(F)) for i in range(3)], 1)
        N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
        fl = (np.cross(V[C[:, 1]] - V[C[:, 0]], V[C[:, 2]] - V[C[:, 0]]) * N[C[:, 0]]).sum(1) < 0
        C[fl] = C[fl][:, ::-1]
    # hendiduras (donde se junta el polvo) y aristas (donde se gasta la pintura), sacadas del mismo campo
    hen = np.ones(len(V), F); ari = np.zeros(len(V), F)
    for h in (0.0012, 0.003, 0.007): hen *= np.clip(f((V + N * h).astype(F)) / h, 0, 1)
    for h in (0.0012, 0.0025): ari = np.maximum(ari, np.clip(1 + f((V - N * h).astype(F)) / h, 0, 1))
    A = np.stack([1 - hen, ari], 1).astype(F)
    os.makedirs(CACHE, exist_ok=True)
    np.savez_compressed(ruta, V=V.astype(F), C=C.astype(np.int32), N=N.astype(F), A=A)
    return V, C, N, A

if __name__ == "__main__":
    import sys, time
    cal = float(sys.argv[1]) if len(sys.argv) > 1 else 1.0
    from multiprocessing import Pool
    def g(n):
        t = time.time(); V, C, N, A = geometria(n, cal); return n, len(C), round(time.time() - t, 1)
    with Pool(2) as p:
        for r in p.imap_unordered(g, PIEZAS): print(*r, flush=True)
