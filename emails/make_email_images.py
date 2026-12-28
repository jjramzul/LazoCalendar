# Bloques de color de los correos como IMAGEN (el modo oscuro de Gmail/iOS no toca imágenes).
# Uso: python3 emails/make_assets.py && python3 emails/make_email_images.py
from PIL import Image, ImageDraw, ImageFont
O='public/email/'; FD='node_modules/@fontsource/'
MOC=FD+'mountains-of-christmas/files/mountains-of-christmas-latin-700-normal.woff'
BAL=FD+'baloo-2/files/baloo-2-latin-700-normal.woff'
W=1200
RED=(193,18,31); PEACH=(255,227,207); GREEN=(15,107,63); WHITE=(255,255,255); CREAM=(255,241,227); INK=(42,18,20)
TH={
 'red':  dict(bg=RED,   hero='hero-red.jpg',   logo='logo-white.png', fg=WHITE, link=WHITE, pill=WHITE, pilltx=RED),
 'peach':dict(bg=PEACH, hero='hero-peach.jpg', logo='logo.png',       fg=INK,   link=RED,   pill=RED,   pilltx=WHITE),
 'green':dict(bg=GREEN, hero='hero-green.jpg', logo='logo-cream.png', fg=WHITE, link=CREAM, pill=CREAM, pilltx=GREEN),
}
def wrap(d,t,font,maxw):
    out=[];cur=''
    for w in t.split(' '):
        n=(cur+' '+w).strip()
        if d.textlength(n,font=font)<=maxw: cur=n
        else: out.append(cur);cur=w
    out.append(cur);return out
def headline(name,text,th,size=120,emoji=None):
    c=TH[th]; f=ImageFont.truetype(MOC,size); d=ImageDraw.Draw(Image.new('RGB',(W,10)))
    lines=wrap(d,text,f,W-140); lh=int(size*1.18); top=40+(190 if emoji else 0); H=top+lh*len(lines)+50
    im=Image.new('RGB',(W,H),c['bg']); d=ImageDraw.Draw(im)
    if emoji:
        e=Image.open('emails/emoji/'+emoji+'.png').convert('RGBA').resize((120,120),Image.LANCZOS); d.ellipse(((W-170)//2,30,(W+170)//2,200),fill=CREAM); im.paste(e,((W-120)//2,55),e)
    for i,l in enumerate(lines): d.text((W/2,top+i*lh),l,font=f,fill=c['fg'],anchor='ma')
    im.save(O+name,optimize=True)
for k,t in {'heart':'Me encantó','smile':'Me hizo reír','spark':'Qué lindo','drop':'Me emocionó','msg':'Te escribió un mensaje','reply':'Respondió a tu reto'}.items(): headline(f'h-{k}.png',t,'red',emoji=k)
headline('h-receipt.png','¡Gracias por tu compra!','peach')
headline('h-reminder.png','Tu calendario está esperando a alguien','green')
def button(name,label,th,outline=False,H=300):
    c=TH[th]; im=Image.new('RGB',(W,H),c['bg']); d=ImageDraw.Draw(im)
    f=ImageFont.truetype(BAL,56); tw=d.textlength(label,font=f); bw=int(tw+170); bh=128; x0=(W-bw)//2; y0=(H-bh)//2
    if outline: d.rounded_rectangle((x0,y0,x0+bw,y0+bh),radius=bh//2,outline=c['fg'],width=6); col=c['fg']
    else: d.rounded_rectangle((x0,y0,x0+bw,y0+bh),radius=bh//2,fill=c['pill']); col=c['pilltx']
    d.text((W/2,y0+bh/2+2),label,font=f,fill=col,anchor='mm'); im.save(O+name,optimize=True)
button('btn-calendar.png','Ver mi calendario','red'); button('btn-create.png','Crear mi calendario','peach'); button('btn-share.png','Compartir mi calendario','green')
button('btn-another.png','Crear otro calendario','red',True,H=200); button('btn-photo.png','Ver su foto','red',True,H=200); button('btn-video.png','Ver su video','red',True,H=200)
# Regalo único: mismos bloques sin la palabra «calendario».
headline('h-reminder-regalo.png','Tu regalo está esperando a alguien','green')
button('btn-regalo.png','Ver mi regalo','red'); button('btn-share-regalo.png','Compartir mi regalo','green'); button('btn-share-regalo-peach.png','Compartir mi regalo','peach')
def top(th):
    c=TH[th]; hero=Image.open(O+c['hero']).convert('RGB'); HH=150
    im=Image.new('RGB',(W,HH+hero.height),c['bg']); d=ImageDraw.Draw(im)
    logo=Image.open(O+c['logo']).convert('RGBA'); lw=176; logo=logo.resize((lw,int(logo.height*lw/logo.width)),Image.LANCZOS)
    im.paste(logo,(44,(HH-logo.height)//2+6),logo)
    f=ImageFont.truetype(BAL,30); d.text((W-48,HH//2+6),'tulazo.me',font=f,fill=c['link'],anchor='rm')
    tw=d.textlength('tulazo.me',font=f); d.line((W-48-tw,HH//2+30,W-48,HH//2+30),fill=c['link'],width=2)
    im.paste(hero,(0,HH)); im.save(O+f'top-{th}.jpg',quality=95,optimize=True,subsampling=0)
for th in TH: top(th)
print('ok')
