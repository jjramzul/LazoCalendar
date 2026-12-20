# Correo promocional del Wrapped, en el mismo estilo de los demás (rojo liso, todo como imagen).
# Uso: python3 emails/make_wrapped_promo.py  ->  public/email/{h-wrapped,body-wrapped,btn-wrapped}.png
from PIL import Image, ImageDraw, ImageFont
O='public/email/'; FD='node_modules/@fontsource/'
MOC=FD+'mountains-of-christmas/files/mountains-of-christmas-latin-700-normal.woff'
B7=FD+'baloo-2/files/baloo-2-latin-700-normal.woff'
B4=FD+'baloo-2/files/baloo-2-latin-400-normal.woff'
W=1200; RED=(193,18,31); WHITE=(255,255,255)
def wrap(d,t,font,maxw):
    out=[];cur=''
    for w in t.split(' '):
        n=(cur+' '+w).strip()
        if d.textlength(n,font=font)<=maxw: cur=n
        else: out.append(cur);cur=w
    out.append(cur);return out
def save(im,name):
    im.convert('P',palette=Image.ADAPTIVE,colors=64).save(O+name,optimize=True)
# 1) Titular
f=ImageFont.truetype(MOC,120); H=40+142+50
im=Image.new('RGB',(W,H),RED); d=ImageDraw.Draw(im); d.text((W/2,40),'Nuestro año juntos',font=f,fill=WHITE,anchor='ma'); save(im,'h-wrapped.png')
# 2) Cuerpo
im=Image.new('RGB',(W,1000),RED); d=ImageDraw.Draw(im)
f4=ImageFont.truetype(B4,44); f7=ImageFont.truetype(B7,44); f7s=ImageFont.truetype(B7,30); f4s=ImageFont.truetype(B4,36); f7m=ImageFont.truetype(B7,40)
y=20
d.text((W/2,y),'NUEVO · WRAPPED 2026',font=ImageFont.truetype(B7,28),fill=(255,217,138),anchor='ma'); y+=70
for l in wrap(d,'Todo lo que se dijeron este año se queda guardado en un chat. Conviértelo en una historia: cada «te amo», cada risa, cada recuerdo. Y regálasela a esa persona especial para que lo sienta.',f4,1000):
    d.text((W/2,y),l,font=f4,fill=WHITE,anchor='ma'); y+=68
y+=34
d.text((70,y),'S O L O   3   P A S O S',font=f7s,fill=WHITE); y+=70
steps=[('Sube tu chat de WhatsApp','Se lee en tu teléfono. Tu chat nunca se sube a Lazo.'),('Cuéntala a tu manera','Súmale fotos, una canción y una carta escrita por ti.'),('Mira cómo la recibe','Ves la vista previa gratis y se la mandas con un enlace privado.')]
for i,(t,s) in enumerate(steps,1):
    d.ellipse((70,y,146,y+76),fill=WHITE); d.text((108,y+40),str(i),font=f7,fill=RED,anchor='mm')
    d.text((175,y-4),t,font=f7m,fill=WHITE); ys=y+52
    for l in wrap(d,s,f4s,900): d.text((175,ys),l,font=f4s,fill=WHITE); ys+=52
    y=ys+34
y+=10; im=im.crop((0,0,W,y)); save(im,'body-wrapped.png')
# 3) Botón
H=300; im=Image.new('RGB',(W,H),RED); d=ImageDraw.Draw(im); f=ImageFont.truetype(B7,56); label='Crear nuestro Wrapped'
tw=d.textlength(label,font=f); bw=int(tw+170); bh=128; x0=(W-bw)//2; y0=(H-bh)//2
d.rounded_rectangle((x0,y0,x0+bw,y0+bh),radius=bh//2,fill=WHITE); d.text((W/2,y0+bh/2+2),label,font=f,fill=RED,anchor='mm'); save(im,'btn-wrapped.png')
print('ok')
