# Imágenes del recordatorio de Wrapped sin terminar (rojo liso, todo como imagen).
# Uso: python3 emails/make_wrapped_reminder.py -> public/email/{h-wrapremind,body-wrapremind,btn-wrapremind,note-wrapremind}.png
from PIL import Image, ImageDraw, ImageFont
O='public/email/'; FD='node_modules/@fontsource/'
MOC=FD+'mountains-of-christmas/files/mountains-of-christmas-latin-700-normal.woff'
B7=FD+'baloo-2/files/baloo-2-latin-700-normal.woff'
B4=FD+'baloo-2/files/baloo-2-latin-400-normal.woff'
W=1200; RED=(193,18,31); WHITE=(255,255,255); GOLD=(255,217,138)
def save(im,name): im.convert('P',palette=Image.ADAPTIVE,colors=64).save(O+name,optimize=True)
f=ImageFont.truetype(MOC,100); im=Image.new('RGB',(W,40+120+40),RED); d=ImageDraw.Draw(im)
d.text((W/2,40),'Tu Wrapped sigue esperando',font=f,fill=WHITE,anchor='ma'); save(im,'h-wrapremind.png')
im=Image.new('RGB',(W,290),RED); d=ImageDraw.Draw(im)
d.text((W/2,10),'T U   H I S T O R I A   Y A   C A S I   E S T Á',font=ImageFont.truetype(B7,28),fill=GOLD,anchor='ma')
fb=ImageFont.truetype(B4,46)
for i,t in enumerate(['Ya la tenías armada. Termínala y entrégasela','a esa persona como un Wrapped de ustedes,','listo para abrir historia por historia.']):
    d.text((W/2,70+i*62),t,font=fb,fill=WHITE,anchor='ma')
save(im,'body-wrapremind.png')
im=Image.new('RGB',(W,190),RED); d=ImageDraw.Draw(im)
d.rounded_rectangle((250,40,950,150),radius=55,fill=WHITE)
d.text((W/2,95),'Terminar mi Wrapped',font=ImageFont.truetype(B7,52),fill=RED,anchor='mm'); save(im,'btn-wrapremind.png')
im=Image.new('RGB',(W,130),RED); d=ImageDraw.Draw(im)
d.text((W/2,40),'Pago único, sin suscripción. Tu borrador está guardado.',font=ImageFont.truetype(B4,38),fill=WHITE,anchor='ma'); save(im,'note-wrapremind.png')
print('ok')
