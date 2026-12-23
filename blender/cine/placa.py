"""Dibuja la tarjeta de circuito: pistas con curvas de 45°, serpentinas, vías, serigrafía. Todo con semilla, sin fotos ni marcas."""
import numpy as np, cv2, random, os
from PIL import Image, ImageDraw, ImageFont
AQ = os.path.dirname(os.path.abspath(__file__))
def fuente(tam, cual="anton"):
    r = {"anton": os.path.join(AQ, "..", "fuentes", "Anton-Regular.ttf"), "sans": "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", "mono": "/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf"}[cual]
    return ImageFont.truetype(r if os.path.exists(r) else os.path.join(AQ, "..", "fuentes", "Anton-Regular.ttf"), tam)

def tarjeta(lado_cm=18.0, N=4096, paq=6.0, seed=3):
    """Devuelve dict de mapas N×N: cobre (0..1), alto, dist (cm a lo largo de la pista, para los pulsos), fase, seda, oro (pads y vías), hoyo."""
    rnd = random.Random(seed); px = N / lado_cm; c = N / 2
    Z = lambda: np.zeros((N, N), np.float32)
    cobre, dist, fase, seda, oro, hoyo = Z(), Z(), Z(), Z(), Z(), Z()
    ocup = np.zeros((N, N), np.uint8)
    def P(x, y): return (int(round((c + x * px) * 16)), int(round((c - y * px) * 16)))
    def traza(pts, w, f, vivo=True):
        g = max(1, int(round(w * px))); d = 0.0
        for a, b in zip(pts, pts[1:]):
            L = np.hypot(b[0] - a[0], b[1] - a[1]); n = max(1, int(L / 0.06))
            for i in range(n):
                p, q = [(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n) for k in (i, i + 1)]
                cv2.line(cobre, P(*p), P(*q), 1.0, g, cv2.LINE_AA, 4)
                if vivo: cv2.line(dist, P(*p), P(*q), float(d + L * (i + 0.5) / n), g, cv2.LINE_8, 4); cv2.line(fase, P(*p), P(*q), float(f), g, cv2.LINE_8, 4)
            d += L
        return d
    def via(x, y, r=0.022):
        cv2.circle(oro, P(x, y), int(r * px * 16), 1.0, -1, cv2.LINE_AA, 4); cv2.circle(hoyo, P(x, y), int(r * 0.48 * px * 16), 1.0, -1, cv2.LINE_AA, 4)
    # planos de cobre grandes, apenas visibles bajo la máscara
    for _ in range(26):
        x, y = rnd.uniform(-9, 9), rnd.uniform(-9, 9); w, h = rnd.uniform(0.8, 3.2), rnd.uniform(0.8, 3.2)
        cv2.rectangle(cobre, P(x, y), P(x + w, y - h), 0.45, -1, cv2.LINE_AA, 4)
    # haces que salen del paquete por los cuatro lados
    rot = [lambda u, v: (u, v), lambda u, v: (v, -u), lambda u, v: (-u, -v), lambda u, v: (-v, u)]
    for lado in range(4):
        R = rot[lado]; u = -paq / 2 + 0.25
        while u < paq / 2 - 0.3:
            n = rnd.choice([6, 8, 10, 12]); paso = rnd.choice([0.034, 0.040, 0.046]); w = paso * 0.45
            if u + n * paso > paq / 2 - 0.15: break
            d1 = rnd.uniform(0.35, 1.0); dx = rnd.choice([-1, 1]) * rnd.uniform(0.3, 2.4); d2 = rnd.uniform(0.5, 2.2); dx2 = rnd.choice([-1, 0, 1]) * rnd.uniform(0.3, 1.5); fin = rnd.choice([rnd.uniform(1.5, 3.0), 9]); serp = rnd.random() < 0.30
            for i in range(n):
                x = u + i * paso; s = 1 if dx > 0 else -1; a = d1 + ((n - 1 - i) if s > 0 else i) * paso * 0.414 * 1.0
                pts = [(x, paq / 2 - 0.1), (x, paq / 2 + a), (x + dx, paq / 2 + a + abs(dx))]; y = pts[-1][1]; X = pts[-1][0]
                if serp:  # serpentina para igualar longitudes
                    y0 = y + 0.12
                    pts.append((X, y0))
                y = y + d2
                s2 = 1 if dx2 > 0 else -1; b = y + ((n - 1 - i) if s2 > 0 else i) * paso * 0.414
                pts += [(X, b), (X + dx2, b + abs(dx2)), (X + dx2, min(9.0, b + abs(dx2) + fin))]
                traza([R(*q) for q in pts], w, rnd.random())
                if pts[-1][1] < 8.9: via(*R(*pts[-1]))
            u += n * paso + rnd.uniform(0.08, 0.35)
    # serpentinas sueltas
    for _ in range(26):
        x, y = rnd.uniform(-8, 8), rnd.uniform(-8, 8)
        if max(abs(x), abs(y)) < paq / 2 + 1.0: continue
        a, m, p = rnd.uniform(0.18, 0.45), rnd.randint(5, 14), 0.075; pts = [(x, y)]
        for k in range(m): s = a if k % 2 == 0 else 0; pts += [(x + k * p, y + s), (x + (k + 1) * p, y + s)]
        traza(pts, 0.022, rnd.random())
    for _ in range(1500):
        x, y = rnd.uniform(-9, 9), rnd.uniform(-9, 9)
        if max(abs(x), abs(y)) > paq / 2 + 0.15: via(x, y, rnd.choice([0.016, 0.020, 0.026]))
    # serigrafía
    im = Image.fromarray((seda * 255).astype(np.uint8)); dr = ImageDraw.Draw(im); q = lambda x, y: (c + x * px, c - y * px)
    for _ in range(420):
        x, y = rnd.uniform(-8.8, 8.8), rnd.uniform(-8.8, 8.8)
        if max(abs(x), abs(y)) < paq / 2 + 0.25: continue
        dr.text(q(x, y), rnd.choice("CRLUQDT") + str(rnd.randint(1, 989)), font=fuente(int(0.085 * px), "sans"), fill=210)
    m = paq / 2 + 0.16; dr.rectangle([*q(-m, m), *q(m, -m)], outline=235, width=max(2, int(0.022 * px)))
    dr.polygon([q(-m - 0.05, m + 0.05), q(-m - 0.32, m + 0.05), q(-m - 0.05, m + 0.32)], fill=235)
    for t, x, y, h in (("REV 2.1", 3.5, 4.35, 0.26), ("PCIE x16", -6.9, 5.2, 0.24), ("12V AUX", 5.1, -4.5, 0.24), ("HBM PWR", -5.9, -4.0, 0.2)): dr.text(q(x, y), t, font=fuente(int(h * px), "sans"), fill=230)
    seda = np.asarray(im, np.float32) / 255
    libre = 1 - np.clip(oro, 0, 1); seda = seda * libre
    return dict(cobre=cobre, dist=dist, fase=fase, seda=seda, oro=np.clip(oro, 0, 1), hoyo=np.clip(hoyo, 0, 1))

def grabado(lineas, N=2048, seed=5):
    """Texto grabado con láser en la tapa: lineas = [(texto, alto relativo, y relativa, fuente)]."""
    im = Image.new("L", (N, N), 0); d = ImageDraw.Draw(im)
    for t, h, y, f in lineas:
        fo = fuente(int(h * N), f); w = d.textlength(t, font=fo)
        if w > N * 0.84: fo = fuente(int(h * N * N * 0.84 / w), f); w = d.textlength(t, font=fo)
        d.text((N / 2 - w / 2, y * N), t, font=fo, fill=255)
    rnd = random.Random(seed); s = N // 9; x0, y0 = int(N * 0.80), int(N * 0.80); k = 18
    for i in range(k):
        for j in range(k):
            if rnd.random() < 0.5 or i in (0, k - 1) and j % 2 == 0 or j == 0: d.rectangle([x0 + i * s // k, y0 + j * s // k, x0 + (i + 1) * s // k - 1, y0 + (j + 1) * s // k - 1], fill=255)
    return np.asarray(im, np.float32) / 255
