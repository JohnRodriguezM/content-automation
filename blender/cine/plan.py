"""Reparte lo pedido en trabajos (lo usa cine.yml)."""
import json, os, re, importlib.util, sys
AQ = os.path.dirname(os.path.abspath(__file__)); e = os.environ; P = json.load(open(e.get("CINE_PLAN") or os.path.join(AQ, "plan.json")))  # CINE_PLAN: las tomas de un solo guion (producir-cine.yml)
pedidos = list(P) if e["NOMBRES"].strip() == "todas" else [x.strip() for x in e["NOMBRES"].split(",") if x.strip()]
mal = [x for x in pedidos if x not in P]
if mal: sys.exit(f"no están en plan.json: {mal}")
def dur(x):
    if "dur" in x: return float(x["dur"])
    return float(re.search(r"^DUR\s*=\s*([\d.]+)", open(os.path.join(AQ, "tomas", x["toma"] + ".py")).read(), re.M).group(1))
out = []
for n in pedidos:
    if e["MODO"] == "video":
        T, k = round(dur(P[n]) * 24), int(e["POR"])  # 24 cuadros por segundo, como el cine
        out += [dict(nombre=n, ini=i, fin=min(T, i + k - 1)) for i in range(1, T + 1, k)]
    else: out += [dict(nombre=n, ini=int(f), fin=0) for f in (e["CUADROS"].split(",") if e["CUADROS"] else P[n].get("fotos", [60]))]
print("matriz=" + json.dumps(out)); print("videos=" + json.dumps(pedidos))
