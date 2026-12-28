"""Arma public/marca/firma-*.png: "by Vuupy" con el logotipo de la marca (trazado de las 3 publicaciones fijas de @get_vuupy).
El "by" usa las mismas letras del logotipo: la b es su p volteada. Uso (desde la raíz del repo): python3 scripts/firma-logo.py public/marca/vuupy"""
import json, sys, cairosvg
L=json.load(open('public/marca/vuupy/logo.json')); H=L['alto']; sal=sys.argv[1]
subs=['M'+s for s in L['d'].split('M') if s]; Y,P,HO=subs[0],subs[1],subs[5]; BASE=271
def by(x,base,esc,tinta,op): 
    return (f'<g transform="translate({x:.1f} {base:.1f}) scale({esc:.4f}) translate(-630 {-BASE})" fill="{tinta}" fill-opacity="{op}"><g transform="translate(0 369) scale(1 -1)"><path d="{P}{HO}" fill-rule="evenodd"/></g><path d="{Y}"/></g>')
def logo(x,base,esc,tinta,punto): 
    return f'<g transform="translate({x:.1f} {base:.1f}) scale({esc:.4f}) translate(0 {-BASE})"><path d="{L["d"]}" fill="{tinta}" fill-rule="evenodd"/><circle cx="{L["cx"]}" cy="{L["cy"]}" r="{L["r"]}" fill="{punto}"/></g>'
def svg(w,h,c): return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}">{c}</svg>'
AN=300; k=AN/1000; kb=k*0.62; wb=329*kb; gap=20
# 1) pastilla crema con sombra dura, para los fondos de color de los videos de marcas
alto=132; pad=48; W=pad*2+wb+gap+AN-8; m=16; bl=m+alto/2+(BASE-162)*k
pas=(f'<rect x="{m+8}" y="{m+10}" width="{W:.1f}" height="{alto}" rx="{alto/2}" fill="#0A0A0E" fill-opacity=".5"/><rect x="{m}" y="{m}" width="{W:.1f}" height="{alto}" rx="{alto/2}" fill="{L["crema"]}"/>'
     +by(m+pad,bl,kb,L['tinta'],.74)+logo(m+pad+wb+gap,bl,k,L['tinta'],L['naranja']))
w1,h1=round(W+2*m+8),alto+2*m+10; open(f'{sal}/firma-pastilla.svg','w').write(svg(w1,h1,pas))
# 2) blanca con sombra suave, para los de IA (cine) y los documentales de antes
W2=wb+gap+AN; m2=44; h2=round(H*k)+2*m2; w2=round(W2)+2*m2; b2=m2+BASE*k
letras=lambda t,p,o:by(m2,b2,kb,t,o)+logo(m2+wb+gap,b2,k,t,p)
lim=(f'<defs><filter id="s" x="-20%" y="-40%" width="140%" height="180%"><feGaussianBlur stdDeviation="9"/></filter></defs>'+letras('#FFFFFF',L['naranja'],.9))
open(f'{sal}/firma-limpia.svg','w').write(svg(w2,h2,lim))
cairosvg.svg2png(url=f'{sal}/firma-pastilla.svg',write_to=f'{sal}/firma-pastilla.png')
cairosvg.svg2png(url=f'{sal}/firma-limpia.svg',write_to='/tmp/limpia0.png')
# sombra suave con PIL (cairosvg no aplica el desenfoque)
from PIL import Image, ImageFilter
a=Image.open('/tmp/limpia0.png').convert('RGBA'); al=a.getchannel('A'); s=Image.new('L',al.size,0)
for r,f in ((4,1.1),(16,1.9)):
    b=al.filter(ImageFilter.GaussianBlur(r)).point(lambda v,f=f:min(255,int(v*f))); s=Image.composite(Image.new('L',al.size,255),s,b)
o=Image.new('RGBA',a.size,(6,8,12,0)); o.putalpha(s.point(lambda v:int(v*.82))); o.alpha_composite(a); o.save(f'{sal}/firma-limpia.png')
print(w1,h1,w2,h2)
# 3) en tinta, sin pastilla, para el panel amarillo donde cierra el Día con la cara de John
k3=.25; kb3=k3*.62; wb3=329*kb3; W3=wb3+17+250; m3=6; h3=round(H*k3)+2*m3; w3=round(W3)+2*m3; b3=m3+BASE*k3
open(f'{sal}/firma-tinta.svg','w').write(svg(w3,h3,by(m3,b3,kb3,L['tinta'],.78)+logo(m3+wb3+17,b3,k3,L['tinta'],L['naranja'])))
cairosvg.svg2png(url=f'{sal}/firma-tinta.svg',write_to=f'{sal}/firma-tinta.png')
print(w3,h3)
