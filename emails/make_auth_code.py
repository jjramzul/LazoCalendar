# Imágenes del correo de código de verificación (mismo estilo: rojo liso, todo como imagen salvo el código).
# Uso: python3 emails/make_auth_code.py  ->  public/email/{h-code,body-code,note-code}.png
from PIL import Image, ImageDraw, ImageFont
O='public/email/'; FD='node_modules/@fontsource/'
MOC=FD+'mountains-of-christmas/files/mountains-of-christmas-latin-700-normal.woff'
B7=FD+'baloo-2/files/baloo-2-latin-700-normal.woff'
B4=FD+'baloo-2/files/baloo-2-latin-400-normal.woff'
W=1200; RED=(193,18,31); WHITE=(255,255,255); GOLD=(255,217,138)
def save(im,name): im.convert('P',palette=Image.ADAPTIVE,colors=64).save(O+name,optimize=True)
# 1) Titular
f=ImageFont.truetype(MOC,110); im=Image.new('RGB',(W,40+130+40),RED); d=ImageDraw.Draw(im)
d.text((W/2,40),'Tu código de verificación',font=f,fill=WHITE,anchor='ma'); save(im,'h-code.png')
# 2) Texto de arriba del código
im=Image.new('RGB',(W,150),RED); d=ImageDraw.Draw(im)
d.text((W/2,10),'V E R I F I C A   T U   C U E N T A',font=ImageFont.truetype(B7,28),fill=GOLD,anchor='ma')
d.text((W/2,70),'Escríbelo en Lazo para activar tu cuenta:',font=ImageFont.truetype(B4,46),fill=WHITE,anchor='ma'); save(im,'body-code.png')
# 3) Nota de abajo
im=Image.new('RGB',(W,150),RED); d=ImageDraw.Draw(im); f=ImageFont.truetype(B4,38)
d.text((W/2,40),'Caduca en 1 hora. Si no fuiste tú, ignora este correo.',font=f,fill=WHITE,anchor='ma'); save(im,'note-code.png')
print('ok')
