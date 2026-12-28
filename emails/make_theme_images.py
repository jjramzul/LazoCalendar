# Imágenes de los correos para cada estilo de la app -> public/email/<estilo>/ (mismos nombres que las navideñas de public/email).
# Los nombres red/peach/green son los tres fondos del correo, no el color: cada estilo tiene los suyos en src/lib/emailPalettes.json.
# El logo es siempre el mismo. Uso: python3 emails/make_theme_images.py
import json, math, os, random, sys
from PIL import Image, ImageDraw, ImageFilter, ImageFont
O='public/email/'; FD='node_modules/@fontsource/'
MOC=FD+'mountains-of-christmas/files/mountains-of-christmas-latin-700-normal.woff'
B7=FD+'baloo-2/files/baloo-2-latin-700-normal.woff'; B4=FD+'baloo-2/files/baloo-2-latin-400-normal.woff'
LIM='src/app/fonts/limelight-latin-400-normal.woff2'; FRE='src/app/fonts/fredoka-latin-700-normal.woff2'
FONT={'ano-nuevo':(LIM,.74),'san-valentin':(FRE,.82),'cumpleanos':(FRE,.82)}
W=1200; WHITE=(255,255,255); CREAM=(255,241,227); INK=(42,18,20); GOLD=(255,217,138)
hx=lambda s: tuple(int(s[i:i+2],16) for i in (1,3,5))
PAL=json.load(open('src/lib/emailPalettes.json'))

def run(t):
    p={k:hx(v) for k,v in PAL[t].items()}; out=O+t+'/'; os.makedirs(out,exist_ok=True)
    face,k=FONT.get(t,(MOC,1))
    TH={'red':dict(bg=p['red'],logo='logo-white.png',fg=WHITE,link=WHITE,pill=WHITE,pilltx=p['red']),
        'peach':dict(bg=p['peach'],logo='logo.png',fg=INK,link=p['red'],pill=p['red'],pilltx=WHITE),
        'green':dict(bg=p['green'],logo='logo-cream.png',fg=WHITE,link=CREAM,pill=CREAM,pilltx=p['green'])}
    def save(im,name): im.convert('P',palette=Image.ADAPTIVE,colors=128).save(out+name,optimize=True)
    def load(n,h,rot=0):
        a=Image.open(f'public/3d/{t}/{n}.png').convert('RGBA'); a=a.resize((max(1,int(a.width*h/a.height)),h),Image.LANCZOS)
        return a.rotate(rot,expand=True,resample=Image.BICUBIC) if rot else a
    def put(im,a,cx,cy):
        x,y=int(cx-a.width/2),int(cy-a.height/2)
        blk=Image.new('RGBA',a.size,(0,0,0,255)); blk.putalpha(a.split()[3].point(lambda v:int(v*.28)))
        sh=Image.new('RGBA',im.size,(0,0,0,0)); sh.paste(blk,(x+6,y+12),blk)
        im.alpha_composite(sh.filter(ImageFilter.GaussianBlur(10))); im.alpha_composite(a,(x,y))
    # Encabezados: logo, enlace y figuras del estilo
    ROWS={'red':(360,[('tree',235,-6,120,170),('star',130,12,330,110),('gift_cream',165,-6,520,235),('ball',150,8,700,120),('cane',215,10,880,215),('star',95,-12,1010,90),('gift_green',165,6,1090,255),('ball',95,-8,345,285),('star',75,8,715,295)]),
          'peach':(300,[('gift_red',150,-6,110,160),('ball',130,8,300,120),('cane',185,-8,470,165),('star',120,10,650,120),('tree',215,4,850,155),('gift_cream',135,6,1070,170)]),
          'green':(400,[('gift_red',150,-8,110,120),('tree',180,6,300,130),('star',115,10,480,110),('gift_cream',150,-5,660,125),('cane',185,12,850,130),('ball',135,-8,1060,115),('ball',105,8,205,310),('gift_green',130,5,390,305),('star',95,-8,570,300),('tree',140,-4,760,310),('gift_red',105,-6,950,310),('star',85,10,1110,295)])}
    for slot,(hh,items) in ROWS.items():
        c=TH[slot]; im=Image.new('RGBA',(W,150+hh),c['bg']+(255,)); d=ImageDraw.Draw(im,'RGBA'); random.seed(7)
        dot=p['red'] if slot=='peach' else GOLD
        for _ in range(70):
            x,y,r=random.randint(0,W),random.randint(150,150+hh),random.choice([1,2,2,3]); d.ellipse((x-r,y-r,x+r,y+r),fill=dot+(random.randint(60,140),))
        for n,h,r,x,y in items: put(im,load(n,h,r),x,150+y)
        d=ImageDraw.Draw(im)
        logo=Image.open(O+c['logo']).convert('RGBA'); logo=logo.resize((176,int(logo.height*176/logo.width)),Image.LANCZOS); im.alpha_composite(logo,(44,(150-logo.height)//2+6))
        f=ImageFont.truetype(B7,30); d.text((W-48,81),'tulazo.me',font=f,fill=c['link'],anchor='rm'); tw=d.textlength('tulazo.me',font=f); d.line((W-48-tw,105,W-48,105),fill=c['link'],width=2)
        im.convert('RGB').save(out+f'top-{slot}.jpg',quality=90,optimize=True)
    def headline(name,text,slot,emoji=None,size=120):
        c=TH[slot]; f=ImageFont.truetype(face,int(size*k)); d=ImageDraw.Draw(Image.new('RGB',(W,10))); ls=[];cur=''
        for w in text.split(' '):
            n=(cur+' '+w).strip()
            if d.textlength(n,font=f)<=W-140: cur=n
            else: ls.append(cur);cur=w
        ls.append(cur); lh=int(size*1.18); top=40+(190 if emoji else 0); im=Image.new('RGB',(W,top+lh*len(ls)+50),c['bg']); d=ImageDraw.Draw(im)
        if emoji:
            e=Image.open(f'emails/emoji/{emoji}.png').convert('RGBA').resize((120,120),Image.LANCZOS); d.ellipse(((W-170)//2,30,(W+170)//2,200),fill=CREAM); im.paste(e,((W-120)//2,55),e)
        for i,l in enumerate(ls): d.text((W/2,top+i*lh+lh/2),l,font=f,fill=c['fg'],anchor='mm')
        save(im,name)
    def button(name,label,slot,outline=False,H=300):
        c=TH[slot]; im=Image.new('RGB',(W,H),c['bg']); d=ImageDraw.Draw(im); f=ImageFont.truetype(B7,56); bw=int(d.textlength(label,font=f)+170); x0=(W-bw)//2; y0=(H-128)//2; box=(x0,y0,x0+bw,y0+128)
        if outline: d.rounded_rectangle(box,radius=64,outline=c['fg'],width=6)
        else: d.rounded_rectangle(box,radius=64,fill=c['pill'])
        d.text((W/2,H/2+2),label,font=f,fill=c['fg'] if outline else c['pilltx'],anchor='mm'); save(im,name)
    for e,x in {'heart':'Me encantó','smile':'Me hizo reír','spark':'Qué lindo','drop':'Me emocionó','msg':'Te escribió un mensaje','reply':'Respondió a tu reto'}.items(): headline(f'h-{e}.png',x,'red',e)
    headline('h-receipt.png','¡Gracias por tu compra!','peach')
    headline('h-reminder.png','Tu calendario está esperando a alguien','green'); headline('h-reminder-regalo.png','Tu regalo está esperando a alguien','green')
    for a in [('btn-calendar.png','Ver mi calendario','red'),('btn-regalo.png','Ver mi regalo','red'),('btn-create.png','Crear mi calendario','peach'),('btn-share.png','Compartir mi calendario','green'),('btn-share-regalo.png','Compartir mi regalo','green'),('btn-share-regalo-peach.png','Compartir mi regalo','peach'),('btn-another.png','Crear otro calendario','red',True,200),('btn-photo.png','Ver su foto','red',True,200),('btn-video.png','Ver su video','red',True,200)]: button(*a)
    # Recordatorio de Wrapped sin terminar
    headline('h-wrapremind.png','Tu Wrapped sigue esperando','red',size=100)
    im=Image.new('RGB',(W,290),p['red']); d=ImageDraw.Draw(im); d.text((W/2,10),'T U   H I S T O R I A   Y A   C A S I   E S T Á',font=ImageFont.truetype(B7,28),fill=GOLD,anchor='ma')
    for i,x in enumerate(['Ya la tenías armada. Termínala y entrégasela','a esa persona como un Wrapped de ustedes,','listo para abrir historia por historia.']): d.text((W/2,70+i*62),x,font=ImageFont.truetype(B4,46),fill=WHITE,anchor='ma')
    save(im,'body-wrapremind.png'); button('btn-wrapremind.png','Terminar mi Wrapped','red',H=190)
    im=Image.new('RGB',(W,130),p['red']); ImageDraw.Draw(im).text((W/2,40),'Pago único, sin suscripción. Tu borrador está guardado.',font=ImageFont.truetype(B4,38),fill=WHITE,anchor='ma'); save(im,'note-wrapremind.png')
    # Correos de acceso (código, enlace, contraseña) y promoción del Wrapped
    def text(name,kicker,line,H=150):
        im=Image.new('RGB',(W,H),p['red']); d=ImageDraw.Draw(im)
        if kicker: d.text((W/2,10),kicker,font=ImageFont.truetype(B7,28),fill=GOLD,anchor='ma'); d.text((W/2,70),line,font=ImageFont.truetype(B4,46),fill=WHITE,anchor='ma')
        else: d.text((W/2,40),line,font=ImageFont.truetype(B4,38),fill=WHITE,anchor='ma')
        save(im,name)
    headline('h-code.png','Tu código de verificación','red',size=110); text('body-code.png','V E R I F I C A   T U   C U E N T A','Escríbelo en Lazo para activar tu cuenta:'); text('note-code.png','','Caduca en 1 hora. Si no fuiste tú, ignora este correo.')
    headline('h-magic.png','Entra a Lazo','red',size=110); text('body-magic.png','A C C E S O   R Á P I D O','Toca el botón para entrar a tu cuenta:'); button('btn-magic.png','Entrar a Lazo','red')
    headline('h-reset.png','Cambia tu contraseña','red',size=110); text('body-reset.png','R E C U P E R A   T U   C U E N T A','Toca el botón para elegir una nueva:'); button('btn-reset.png','Crear nueva contraseña','red')
    text('note-link.png','','El enlace caduca en 1 hora. Si no fuiste tú, ignora este correo.')
    headline('h-wrapped.png','Nuestro año juntos','red'); button('btn-wrapped.png','Crear nuestro Wrapped','red')
    im=Image.new('RGB',(W,942),p['red']); d=ImageDraw.Draw(im); F=ImageFont.truetype
    d.text((W/2,20),'NUEVO · WRAPPED 2026',font=F(B7,28),fill=GOLD,anchor='ma')
    for i,l in enumerate(['Todo lo que se dijeron este año se queda guardado','en un chat. Conviértelo en una historia: cada «te','amo», cada risa, cada recuerdo. Y regálasela a esa','persona especial para que lo sienta.']): d.text((W/2,90+i*68),l,font=F(B4,44),fill=WHITE,anchor='ma')
    d.text((70,396),'S O L O   3   P A S O S',font=F(B7,30),fill=WHITE); y=466
    for i,(a,b) in enumerate([('Sube tu chat de WhatsApp',['Se lee en tu teléfono. Tu chat nunca se sube a Lazo.']),('Cuéntala a tu manera',['Súmale fotos, una canción y una carta escrita por ti.']),('Mira cómo la recibe',['Ves la vista previa gratis y se la mandas con un enlace','privado.'])],1):
        d.ellipse((70,y,146,y+76),fill=WHITE); d.text((108,y+40),str(i),font=F(B7,44),fill=p['red'],anchor='mm'); d.text((175,y-4),a,font=F(B7,40),fill=WHITE)
        for j,l in enumerate(b): d.text((175,y+52+j*52),l,font=F(B4,36),fill=WHITE)
        y+=86+52*len(b)
    save(im,'body-wrapped.png')
    Image.new('RGB',(40,40),p['red']).save(out+'bg-red.png',optimize=True)
    load('gift_cream',260).save(out+'s-gift-cream.png',optimize=True)
    print(t,'ok')
for t in (sys.argv[1:] or [x for x in PAL if x!='navidad']): run(t)
