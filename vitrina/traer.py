"""Vitrina: arma la carpeta de trabajo de esta parte. Lee drive:clientes/_vitrina/<TANDA>.json ({clave: ficha}) y trae las fotos que
pide cada ficha (rutas dentro de drive:clientes/, casi siempre _prospectos/fotos/<cuenta>/<archivo>.jpg), el avatar y la voz si ya se había hecho."""
import json, os, shutil, subprocess, sys
out = sys.argv[1]; T, N, K = os.environ["TANDA"], int(os.environ["PARTES"]), int(os.environ["PARTE"])
rc = lambda *a: subprocess.run(["rclone", *a], capture_output=True, text=True)
fichas = json.loads(subprocess.run(["rclone", "cat", f"drive:clientes/_vitrina/{T}.json"], capture_output=True, text=True, check=True).stdout)
cuales = {x.strip() for x in os.environ.get("CUALES", "").split(",") if x.strip()}; mias = [c for i, c in enumerate(sorted(c for c in fichas if not cuales or c in cuales)) if i % N == K]; falta = 0
for c in mias:
    d = f"{out}/{c}"; os.makedirs(d, exist_ok=True); f = fichas[c]; pide = [x["archivo"] for x in f["fotos"]] + [f["marca"]["avatar"]]; lista = f"{d}/.lista"; open(lista, "w").write("\n".join(pide))
    rc("copy", "drive:clientes", d + "/.f", "--files-from", lista, "--no-traverse", "--transfers", "8"); rc("copy", f"drive:clientes/_vitrina/{T}/{c}/voz", d + "/voz")
    for i, x in enumerate(f["fotos"]):
        a = f"{d}/.f/{x['archivo']}"
        if os.path.exists(a): shutil.copy(a, f"{d}/foto-{i}.jpg"); x["archivo"] = f"foto-{i}.jpg"  # se copia: la misma foto puede ir dos veces con otro recorte
        else: falta += 1
    a = f"{d}/.f/{f['marca']['avatar']}"
    if os.path.exists(a): os.replace(a, f"{d}/avatar.jpg")
    f["marca"]["avatar"] = "avatar.jpg"; json.dump(f, open(f"{d}/spec.json", "w"), ensure_ascii=False)
print(f"Fichas de esta parte: {len(mias)}. Fotos que faltaron: {falta}")
