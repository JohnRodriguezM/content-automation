"""Etiquetas de mercado inventadas (genéricas, sin marcas) para que las góndolas se vean de verdad."""
import random, math, numpy as np, bpy
from PIL import Image, ImageDraw
import placa, mat as M
PAL = [((196, 22, 28), (255, 236, 170)), ((236, 120, 8), (255, 250, 235)), ((250, 200, 20), (150, 20, 20)), ((16, 120, 52), (250, 244, 214)), ((12, 62, 150), (255, 255, 255)), ((86, 20, 110), (255, 214, 90)), ((244, 238, 222), (30, 90, 60)), ((10, 132, 146), (255, 255, 255)), ((110, 52, 20), (255, 226, 160)), ((232, 84, 122), (255, 255, 255)), ((250, 246, 236), (190, 24, 30)), ((24, 24, 28), (238, 190, 80))]
PRO = [("CAFÉ", "tostado y molido", "500 g"), ("ARROZ", "grano entero", "1.000 g"), ("LECHE", "entera", "1.000 ml"), ("PANELA", "en bloque", "500 g"), ("AVENA", "en hojuelas", "400 g"), ("GALLETAS", "de sal", "300 g"), ("CHOCOLATE", "de mesa", "250 g"), ("ACEITE", "vegetal", "900 ml"), ("SALSA", "de tomate", "400 g"), ("JABÓN", "en polvo", "1.000 g"), ("PASTA", "espagueti", "250 g"), ("ATÚN", "en agua", "160 g"), ("MIEL", "pura", "300 g"), ("TÉ", "negro", "20 sobres"), ("JUGO", "de mango", "1.000 ml"), ("MAÍZ", "en grano", "340 g")]
def atlas(n=4, T=512, seed=3):
    rn = random.Random(seed); A = Image.new("RGB", (n * T, n * T)); d = ImageDraw.Draw(A)
    for i in range(n * n):
        x, y = (i % n) * T, (i // n) * T; f, t = PAL[i % len(PAL)]; w, s, g = PRO[i % len(PRO)]; d.rectangle([x, y, x + T, y + T], fill=f); k = i % 4; cx, cy = x + T / 2, y + T * 0.68
        if k == 0: d.ellipse([cx - 150, cy - 120, cx + 150, cy + 180], fill=t); [d.ellipse([cx - 70 + q * 26 - 22, cy - 10 + (q % 3) * 28 - 14, cx - 70 + q * 26 + 22, cy - 10 + (q % 3) * 28 + 14], fill=f) for q in range(6)]
        elif k == 1: d.polygon([(x, y + T), (x, y + T * 0.62), (x + T, y + T * 0.48), (x + T, y + T)], fill=t); [d.arc([cx - 40 - q * 34, cy - 30 - q * 22, cx + 40 + q * 34, cy + 40 + q * 22], 180, 360, fill=f, width=12) for q in range(4)]
        elif k == 2: [d.line([(cx, cy + 20), (cx + 170 * math.cos(q * math.pi / 8), cy + 20 - 170 * math.sin(q * math.pi / 8))], fill=t, width=14) for q in range(9)]; d.ellipse([cx - 78, cy - 58, cx + 78, cy + 98], fill=t)
        else: d.rectangle([x + 46, y + T * 0.50, x + T - 46, y + T - 70], fill=t); [d.ellipse([cx - 130 + q * 130 - 48, cy - 10, cx - 130 + q * 130 + 48, cy + 86], fill=f) for q in range(3)]
        h = 118; fo = placa.fuente(h, "anton")
        while d.textlength(w, font=fo) > T - 60: h -= 4; fo = placa.fuente(h, "anton")
        d.text((cx - d.textlength(w, font=fo) / 2, y + 40), w, font=fo, fill=t); fs = placa.fuente(34, "sans"); d.text((cx - d.textlength(s, font=fs) / 2, y + 50 + h * 1.22), s, font=fs, fill=t); fg = placa.fuente(26, "sans"); d.text((x + 22, y + T - 46), g, font=fg, fill=t if k in (0, 2) else f)
    return A
def material(nombre="etiquetas", **k):
    A = atlas(**k); n = A.size[0]; im = bpy.data.images.new(nombre, n, n); a = np.ones((n, n, 4), np.float32); a[..., :3] = np.flipud(np.asarray(A, np.float32) / 255); im.pixels.foreach_set(a.ravel()); im.update(); im.pack()
    m, nd, b, _ = M.nuevo(nombre); nd.pon(b, "Base Color", nd("ShaderNodeTexImage", {"Vector": nd("ShaderNodeTexCoord").outputs["UV"]}, image=im).outputs[0]); nd.pon(b, "Roughness", 0.36); nd.pon(b, "Coat Weight", 0.35); nd.pon(b, "Coat Roughness", 0.14); return m
def uv(i, n=4, corte=1.0):
    """Casilla i del atlas (de arriba a la izquierda). corte < 1: solo la parte de arriba (etiquetas apaisadas)."""
    x, y = i % n, n - 1 - i // n; return (x / n, (y + 1 - corte) / n, (x + 1) / n, (y + 1) / n)
