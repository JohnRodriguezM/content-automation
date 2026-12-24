"""
Una cuadra de noche: las persianas suben una tras otra y cada tienda prende su aviso. Para "abre tiendas sin parar" (p.accion "abre") o "cerró N tiendas" ("cierra": bajan y se apagan).
p.ini = segundo de la primera (0.15), p.paso = cada cuánto sigue otra (0.38), p.letrero = texto genérico del aviso ("ABIERTO"), p.neon [r,g,b].
"""
import bpy, math, random, os
from mathutils import Vector
import mat as M, base, sets, piezas as Z, gondola
from duelo import asfalto
from persiana import ladrillo
from toma import Toma, suave, mix, pulso, lim
DUR = 4.0; N, W, H, Z0, PX = 7, 2.45, 2.35, 0.12, 3.25
LENTE = dict(resplandor=0.55, umbral=0.9, tam=0.65, dispersion=0.012, niebla=((0.018, 0.022, 0.032), 4.0, 26.0, 0.85))
def arma(p):
    T = Toma(); rn = random.Random(5); abre = p.get("accion", "abre") == "abre"; t0, ps, ta = float(p.get("ini", 0.15)), float(p.get("paso", 0.38)), float(p.get("tarda", 0.85)); cn = tuple(p.get("neon", (1.0, 0.42, 0.06)))
    sets.plano("calle", (8, -5.2, 0), (60, 9.0), asfalto(0.32)); la = ladrillo(); sets.caja("anden", (10, -0.95, 0.05), (44, 1.9, 0.10), sets.concreto("anden", (0.075, 0.075, 0.08), 0.42), 0.01); L = N * PX; x0 = -PX / 2
    sets.caja("alto", (x0 + 22, 0.15, Z0 + H + 2.35), (44, 0.3, 4.5), la, 0); ng = sets.acero_pintado("marco_t", (0.016, 0.017, 0.019), 0.36); al = M.aluminio("al_t", "Z", (0.5, 0.5, 0.52), 0.3, 0.2); ca = M.simple("interior", (0.42, 0.36, 0.28), 0.7); lo = sets.concreto("loza_t", (0.20, 0.18, 0.15), 0.10); P = gondola.productos()
    for k in range(N + 1): sets.caja("muro", (x0 + k * PX, 0.15, Z0 + H / 2), (PX - W, 0.3, H + 0.2), la, 0)
    sets.caja("fin", (x0 + L + 12, 0.15, 1.3), (22, 0.3, 2.8), la, 0)
    lam = Z.Junta(dict(m=sets.acero_pintado("lama", (0.23, 0.24, 0.25), 0.40))); NL = 26; hl = H / NL
    for i in range(NL):
        z = i * hl; V = [(0.011 * math.sin(math.pi * k / 5), hl * k / 5) for k in range(6)]
        for (y0, z0), (y1, z1) in zip(V, V[1:]): lam.caja((0, -(y0 + y1) / 2, z + (z0 + z1) / 2), (W - 0.12, 0.003, hl / 5 + 0.0012), "m", 0, 1, (math.atan2(-(y1 - y0), z1 - z0) * -1.0, 0, 0))
    lam.caja((0, -0.004, -0.018), (W - 0.10, 0.030, 0.05), "m", 0.004); mp = lam.malla("persiana_t"); ma = Z.Junta(dict(n=ng, a=al)); [ma.caja((s * (W / 2 - 0.03), 0.02, Z0 + H / 2), (0.08, 0.14, H), "n", 0.006) for s in (-1, 1)]; ma.caja((0, -0.03, Z0 + H + 0.02), (W + 0.10, 0.36, 0.26), "n", 0.008); ma.caja((0, 0.02, Z0 - 0.01), (W, 0.20, 0.03), "a", 0.003); mm = ma.malla("marco_t")
    # aviso: caja y tubo de neón con las letras
    fo = bpy.data.fonts.load(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "fuentes", "Anton-Regular.ttf")); cu = bpy.data.curves.new("neon", "FONT"); cu.body = str(p.get("letrero", "ABIERTO" if abre else "TIENDA")).upper(); cu.font = fo; cu.size = 0.50; cu.align_x = "CENTER"; cu.fill_mode = "NONE"; cu.bevel_depth = 0.0125; cu.bevel_resolution = 3; cu.space_character = 1.12; pr = bpy.data.objects.new("mide", cu); sets.enlaza(pr); bpy.context.view_layer.update(); kx = min(1.0, 1.95 / pr.dimensions.x); bpy.data.objects.remove(pr)
    locs = []
    for q in range(N):
        X = x0 + (q + 0.5) * PX; Z.copia("marco", mm, (X, 0, 0)); sets.caja("fondo_t", (X, 2.6, 1.5), (PX, 0.05, 3.2), ca, 0); [sets.caja("lado_t", (X + s * PX / 2, 1.45, 1.5), (0.05, 2.4, 3.0), ca, 0) for s in (-1, 1)]; sets.caja("piso_t", (X, 1.4, Z0 - 0.02), (PX, 2.6, 0.04), lo, 0); sets.caja("cielo_t", (X, 1.4, Z0 + H + 0.35), (PX, 2.6, 0.04), ca, 0)
        for f in range(4):
            z = Z0 + 0.25 + f * 0.44; sets.caja("tb", (X, 2.30, z), (PX - 0.5, 0.36, 0.025), ng, 0.003); x = X - PX / 2 + 0.35
            while x < X + PX / 2 - 0.45:
                me, w, prf, h = P[rn.randrange(16)]; c = rn.randint(2, 5)
                for i in range(c): Z.copia("p", me, (x + w / 2 + i * (w + 0.004), 2.20, z + 0.013), (0, 0, rn.uniform(-.05, .05)))
                x += c * (w + 0.004) + 0.02
        for f in range(4):  # la pared que se alcanza a ver desde la calle
            z = Z0 + 0.25 + f * 0.44; sets.caja("tbl", (X + PX / 2 - 0.22, 1.30, z), (0.34, 1.9, 0.025), ng, 0.003); y = 0.42
            while y < 2.05:
                me, w, prf, h = P[rn.randrange(16)]; c = rn.randint(2, 5)
                for i in range(c):
                    if y + i * (w + 0.004) < 2.2: Z.copia("p", me, (X + PX / 2 - 0.30, y + w / 2 + i * (w + 0.004), z + 0.013), (0, 0, -math.pi / 2 + rn.uniform(-.05, .05)))
                y += c * (w + 0.004) + 0.02
        li = M.luz(f"dentro{q}", (X, 1.2, 2.40), (X, 0.6, 0), 95, (1.9, 1.2), M.temp(3100)); em = M.emisor(f"panel{q}", M.temp(3300), 6.0); sets.caja(f"panel{q}", (X, 1.3, Z0 + H + 0.30), (1.7, 0.30, 0.03), em, 0.004); eme = em.node_tree.nodes["Emission"].inputs["Strength"]
        per = Z.copia("persiana", mp, (X, 0.02, Z0)); mn = M.emisor(f"neon{q}", cn, 9.0); c2 = cu.copy(); c2.materials.clear(); c2.materials.append(mn); ne = bpy.data.objects.new("neon", c2); sets.enlaza(ne); ne.rotation_euler = (math.pi / 2, 0, 0); ne.scale = (kx,) * 3; ne.location = (X, -0.155, Z0 + H + 0.40); nn = mn.node_tree.nodes["Emission"].inputs["Strength"]; sets.caja("base_n", (X, -0.03, Z0 + H + 0.60), (2.25, 0.05, 0.66), sets.acero_pintado("base_n", (0.008, 0.008, 0.009), 0.35), 0.01)
        ln = M.luz(f"neon_l{q}", (X, -0.8, Z0 + H + 0.5), (X, -0.6, 0), 20, (1.9, 0.35), cn); T.mov.append(per); T.props += [(li.data, "energy"), (eme, "default_value"), (nn, "default_value"), (ln.data, "energy")]; locs.append((per, li, eme, nn, ln, t0 + q * ps))
    for x, c in ((2.0, (1.0, 0.62, 0.30)), (11.5, (1.0, 0.62, 0.30))): M.luz("poste", (x, -5.6, 5.0), (x, 0, 1.8), 420, (0.5, 0.5), c)
    M.luz("frio", (-4.5, -5.6, 4.6), (3.5, 0, 1.4), 420, (0.9, 0.9), (0.35, 0.56, 1.0)); fa = M.emisor("faro", (1.0, 0.88, 0.66), 26.0); ro = M.emisor("stop", (1.0, 0.05, 0.03), 14.0); [sets.cil("faro", (24 + k * 3, -4.2 + 0.5 * (k % 2), 0.72), 0.10, 0.05, fa if k % 3 else ro, "X", 20) for k in range(8)]
    cam = base.camara((-1, -3, 1), (8, 0, 1.6), 30, 1.6); mv = T.camara(cam, [(0, (-3.0, -5.9, 0.60), (3.2, 0, 2.05), (1.6, 0, 1.7), 30), (1, (-1.5, -5.5, 0.78), (4.6, 0, 2.00), (3.4, 0, 1.7), 30)], DUR, curva=lambda k: lim(k), temblor=0.006)
    def anima(t):
        mv(t)
        for q, (per, li, eme, nn, ln, ti) in enumerate(locs):
            k = lim((t - ti) / ta); k = k * k * (3 - 2 * k); s = k if abre else 1 - k; g = s + 0.006 * math.sin(t * 26 + q) * (0 < k < 1); per.location.z = Z0 + 0.03 + g * (H - 0.10); w = t - ti - ta * 0.55
            if abre: lu = suave((t - ti + 0.05) / 0.25); ne_ = 0.0 if w < 0 else (0.0 if (int(t * 21 + q) * 7919) % 5 > 2 and w < 0.28 else 1.0)
            else: lu = 1.0 if k < 0.9 else 0.0; ne_ = 1.0 if w < 0 else (1.0 if (int(t * 21 + q) * 7919) % 5 > 3 and w < 0.4 else 0.0)
            li.data.energy = 95 * lu; eme.default_value = 6 * lu + 0.01; nn.default_value = 9 * ne_ + 0.03; ln.data.energy = 20 * ne_
    T.anima = anima; return T
