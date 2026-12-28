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
# Discreta (John, 28-dic: "me gusta pero siento que el by Vuupy debe ser mucho mas discreto"): la primera versión era una pastilla crema con el
# logotipo a 300 px; esta va sin fondo, a la mitad del tamaño y translúcida.
from PIL import Image, ImageFilter
AN=156; k=AN/1000; kb=k*0.62; wb=329*kb; gap=10; m=14
W=round(wb+gap+AN)+2*m; h=round(H*k)+2*m; bl=m+BASE*k
def arma(nombre,tinta,punto,op,sombra):
    letras=by(m,bl,kb,tinta,.9)+logo(m+wb+gap,bl,k,tinta,punto)
    open(f'{sal}/{nombre}.svg','w').write(svg(W,h,f'<g opacity="{op}">{letras}</g>'))
    cairosvg.svg2png(bytestring=svg(W,h,letras).encode(),write_to='/tmp/firma0.png')
    a=Image.open('/tmp/firma0.png').convert('RGBA'); al=a.getchannel('A'); o=Image.new('RGBA',a.size,(6,8,12,0))
    if sombra: o.putalpha(al.filter(ImageFilter.GaussianBlur(5)).point(lambda v:min(255,int(v*sombra))))
    o.alpha_composite(a); o.putalpha(o.getchannel('A').point(lambda v:int(v*op))); o.save(f'{sal}/{nombre}.png')
arma('firma-clara','#FFFFFF',L['naranja'],.74,.55)   # fondos de color, escenas de IA y documentales del archivo
arma('firma-tinta',L['tinta'],L['naranja'],.74,0)     # panel amarillo donde cierra el Día con la cara de John
print(W,h)
