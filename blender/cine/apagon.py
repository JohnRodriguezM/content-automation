"""robot-apagon: la toma final robot-retrato, pero se va la luz del taller y solo quedan prendidos los ojos (y los bombillitos) del robot.
   python3 apagon.py entrada.mp4 salida.mp4 segundo_del_apagon"""
import cv2, numpy as np, sys, subprocess as sp
ent, sal, t0 = sys.argv[1], sys.argv[2], float(sys.argv[3]); c = cv2.VideoCapture(ent); FPS = 24
W, H = int(c.get(3)), int(c.get(4)); n = int(c.get(7)); rng = np.random.default_rng(3)
CURVA = [1, 0.22, 0.85, 0.10, 0.05, 0.62, 0.06, 0.04, 0.34, 0.03, 0.02, 0.012, 0.006, 0.0]  # tubos que parpadean y se mueren
q = sp.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-", "-c:v", "libx264", "-preset", "medium", "-crf", "9", "-pix_fmt", "yuv420p", "-movflags", "+faststart", sal], stdin=sp.PIPE)
borra = lambda im, s: cv2.resize(cv2.GaussianBlur(cv2.resize(im, (W // 8, H // 8), interpolation=cv2.INTER_AREA), (0, 0), s / 8), (W, H), interpolation=cv2.INTER_CUBIC)
prev = None
for k in range(n):
    ok, f = c.read()
    if not ok: break
    i = k - round(t0 * FPS); luz = 1.0 if i < 0 else CURVA[min(i, len(CURVA) - 1)]
    if luz < 1:
        g = f.astype(np.float32) / 255; lin = g ** 2.2; V = g.max(2); hsv = cv2.cvtColor(f, cv2.COLOR_BGR2HSV); hh, ss = hsv[..., 0].astype(np.int32) * 2, hsv[..., 1] / 255
        # los ojos: dos manchas claras, ovaladas, rodeadas de negro (el visor)
        m = np.zeros((H, W), np.uint8); a, b = int(H * 0.22), int(H * 0.52); m[a:b] = (V[a:b] > 0.62).astype(np.uint8); m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8)); N, L, st, ce = cv2.connectedComponentsWithStats(m); cand = []
        for j in range(1, N):
            x, y, w, h, ar = st[j]
            if not (2500 < ar < 40000 and 0.9 < h / w < 2.4 and ar / (w * h) > 0.62): continue
            p = int(w * 0.35); y0, y1, x0, x1 = max(0, y - p), min(H, y + h + p), max(0, x - p), min(W, x + w + p); z = V[y0:y1, x0:x1]; fu = L[y0:y1, x0:x1] != j; oscuro = float(np.mean(z[fu] < 0.45)); cand.append((oscuro, j))
        cand = [j for o, j in sorted(cand, reverse=True)[:2] if o > 0.5]
        oj = np.isin(L, cand).astype(np.uint8) if cand else (prev if prev is not None else np.zeros((H, W), np.uint8)); prev = oj
        s = cv2.GaussianBlur(cv2.dilate(oj, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (49, 49))).astype(np.float32), (0, 0), 13)[..., None]
        ojos = lin * np.clip(s, 0, 1)
        # bombillitos del pecho y la antena
        y1 = int(H * 0.52); led = np.zeros((H, W), np.uint8); led[y1:] = (((hh[y1:] < 14) | (hh[y1:] > 344) | ((hh[y1:] > 85) & (hh[y1:] < 165))) & (ss[y1:] > 0.42) & (V[y1:] > 0.62)).astype(np.uint8); N2, L2, s2, _ = cv2.connectedComponentsWithStats(led)
        led = np.isin(L2, [j for j in range(1, N2) if 120 < s2[j][4] < 3500 and 0.5 < s2[j][3] / s2[j][2] < 2]).astype(np.uint8)
        yt = int(H * 0.30); an = np.zeros((H, W), np.uint8); an[:yt] = ((hh[:yt] > 18) & (hh[:yt] < 58) & (ss[:yt] > 0.10) & (V[:yt] > 0.90)).astype(np.uint8); N3, L3, s3, c3 = cv2.connectedComponentsWithStats(an)
        an = np.isin(L3, [j for j in range(1, N3) if 200 < s3[j][4] < 9000 and 0.6 < s3[j][3] / s3[j][2] < 1.7 and 0.3 * W < c3[j][0] < 0.8 * W][:1]).astype(np.uint8)
        chi = lin * cv2.GaussianBlur(cv2.dilate(cv2.bitwise_or(led, an), np.ones((15, 15), np.uint8)).astype(np.float32), (0, 0), 6)[..., None]
        lum = ojos.mean(2); halo = borra(lum, 60) * 3.0 + borra(lum, 170) * 5.0; hl = borra(chi, 70) * 2.2
        base = lin * np.array([0.020, 0.013, 0.009], np.float32) + (np.minimum(lin, 0.35) + 0.012) * (halo[..., None] * np.array([1.0, 0.86, 0.34], np.float32) * 0.85 + hl)  # lo poquito que alumbran los ojos
        aire = halo[..., None] * np.array([0.020, 0.017, 0.007], np.float32)  # un poco de bruma alrededor
        osc = base + ojos * 1.12 + chi + aire; out = luz * lin + (1 - luz) * osc if luz > 0.02 else osc
        f = np.clip(np.clip(out, 0, 1) ** (1 / 2.2) * 255 + rng.normal(0, 1.1, (H, W, 1)).astype(np.float32), 0, 255).astype(np.uint8)
    q.stdin.write(f.tobytes())
q.stdin.close(); q.wait()
