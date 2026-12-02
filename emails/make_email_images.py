# Bloques rojos de los correos como IMAGEN (el modo oscuro de Gmail/iOS no toca imágenes). Uso: python3 emails/make_email_images.py
from PIL import Image, ImageDraw, ImageFont
O='public/email/'; FD='node_modules/@fontsource/'
RED=(193,18,31); WHITE=(255,255,255)
MOC=FD+'mountains-of-christmas/files/mountains-of-christmas-latin-700-normal.woff'
BAL=FD+'baloo-2/files/baloo-2-latin-700-normal.woff'
W=1200
def wrap(d,t,font,maxw):
    out=[];cur=''
    for w in t.split(' '):
        n=(cur+' '+w).strip()
        if d.textlength(n,font=font)<=maxw: cur=n
        else: out.append(cur);cur=w
    out.append(cur);return out
def headline(name,text,size=120):
    f=ImageFont.truetype(MOC,size); d=ImageDraw.Draw(Image.new('RGB',(W,10)))
    lines=wrap(d,text,f,W-140); lh=int(size*1.18); H=40+lh*len(lines)+70
    im=Image.new('RGB',(W,H),RED); d=ImageDraw.Draw(im)
    for i,l in enumerate(lines):
        d.text((W/2,40+i*lh),l,font=f,fill=WHITE,anchor='ma')
    im.save(O+name,optimize=True)
for k,t in {'heart':'Me encantó','smile':'Me hizo reír','spark':'Qué lindo','drop':'Me emocionó','msg':'Te escribió un mensaje','reply':'Respondió a tu reto','receipt':'¡Gracias por tu compra!','reminder':'Tu calendario está esperando a alguien'}.items():
    headline(f'h-{k}.png',t)
def button(name,label):
    H=300; im=Image.new('RGB',(W,H),RED); d=ImageDraw.Draw(im)
    f=ImageFont.truetype(BAL,56); tw=d.textlength(label,font=f); bw=int(tw+170); bh=128
    x0=(W-bw)//2; y0=(H-bh)//2
    d.rounded_rectangle((x0,y0,x0+bw,y0+bh),radius=bh//2,fill=WHITE)
    d.text((W/2,y0+bh/2+2),label,font=f,fill=RED,anchor='mm')
    im.save(O+name,optimize=True)
button('btn-calendar.png','Ver mi calendario'); button('btn-create.png','Crear mi calendario'); button('btn-share.png','Compartir mi calendario')
# Cabecera: logo + enlace + guirnalda (hero-red.jpg viene de make_assets.py)
hero=Image.open(O+'hero-red.jpg').convert('RGB'); HH=150
im=Image.new('RGB',(W,HH+hero.height),RED); d=ImageDraw.Draw(im)
logo=Image.open(O+'logo-white.png').convert('RGBA'); lw=176; logo=logo.resize((lw,int(logo.height*lw/logo.width)),Image.LANCZOS)
im.paste(logo,(44,(HH-logo.height)//2+6),logo)
f=ImageFont.truetype(BAL,30); d.text((W-48,HH//2+6),'tulazo.me',font=f,fill=WHITE,anchor='rm')
tw=d.textlength('tulazo.me',font=f); d.line((W-48-tw,HH//2+30,W-48,HH//2+30),fill=WHITE,width=2)
im.paste(hero,(0,HH)); im.save(O+'top-red.jpg',quality=95,optimize=True,subsampling=0)
print('ok', im.getpixel((5,5)), im.getpixel((600,HH-3)))
# Fondos lisos (para celdas con texto sobre rojo) y números de los pasos
Image.new('RGB',(16,16),RED).save(O+'bg-red.png')
Image.new('RGB',(16,16),(158,13,25)).save(O+'bg-red-dark.png')
for n in (1,2,3):
    im=Image.new('RGBA',(144,144),(0,0,0,0)); d=ImageDraw.Draw(im)
    d.ellipse((4,4,140,140),fill=WHITE); d.text((72,76),str(n),font=ImageFont.truetype(BAL,84),fill=RED,anchor='mm')
    im.save(O+f'n-{n}.png')
