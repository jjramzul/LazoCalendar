# Genera los assets de los correos de Lazo (public/email). Uso: python3 emails/make_assets.py
from PIL import Image, ImageDraw, ImageFilter
import math, random
D='public/3d/'; O='public/email/'
RED=(193,18,31); PEACH=(255,227,207); GREEN=(15,107,63); CREAM=(255,241,227); STR=(184,138,114)
def load(n,h,rot=0):
    a=Image.open(D+n).convert('RGBA'); r=h/a.height
    a=a.resize((max(1,int(a.width*r)),h),Image.LANCZOS)
    return a.rotate(rot,expand=True,resample=Image.BICUBIC) if rot else a
def put(im,a,cx,top,shadow=True):
    if shadow:
        blk=Image.new('RGBA',a.size,(0,0,0,255)); blk.putalpha(a.split()[3].point(lambda v:int(v*.28)))
        sh=Image.new('RGBA',im.size,(0,0,0,0)); sh.paste(blk,(int(cx-a.width/2)+6,int(top)+12),blk)
        im.alpha_composite(sh.filter(ImageFilter.GaussianBlur(10)))
    im.alpha_composite(a,(int(cx-a.width/2),int(top)))
def dots(im,n,seed,col=(255,255,255),amax=150,rmax=3):
    random.seed(seed); d=ImageDraw.Draw(im,'RGBA')
    for _ in range(n):
        x,y=random.randint(0,im.width),random.randint(0,im.height); r=random.choice([1,2,2,rmax])
        d.ellipse((x-r,y-r,x+r,y+r),fill=col+(random.randint(60,amax),))
def hang(im,cx,length,item):
    d=ImageDraw.Draw(im); d.line((cx,0,cx,length),fill=STR+(255,),width=3)
    put(im,item,cx,length-4)

# 1) Rojo: guirnalda de luces con adornos colgando
W,H=1200,360
im=Image.new('RGBA',(W,H),RED+(255,))
g=Image.new('RGBA',(W,H),(0,0,0,0)); gd=ImageDraw.Draw(g)
pts=[(x,26+34*math.sin(math.pi*((x%600)/600))) for x in range(-10,W+11,4)]
gd.line(pts,fill=(60,10,6,255),width=4)
for i,x in enumerate(range(20,W,52)):
    y=26+34*math.sin(math.pi*((x%600)/600)); c=[(255,217,138),(255,241,227),(255,200,90)][i%3]
    gd.ellipse((x-22,y-6,x+22,y+38),fill=c+(70,)); 
im.alpha_composite(g.filter(ImageFilter.GaussianBlur(9)))
d=ImageDraw.Draw(im)
d.line(pts,fill=(70,12,8,255),width=4)
for i,x in enumerate(range(20,W,52)):
    y=26+34*math.sin(math.pi*((x%600)/600)); c=[(255,217,138),(255,241,227),(255,200,90)][i%3]
    d.ellipse((x-7,y,x+7,y+20),fill=c+(255,))
items=[(150,190,'ball.png',120),(420,230,'star.png',100),(720,200,'ball.png',110),(990,240,'star.png',110),(1110,170,'ball.png',90)]
for x,l,n,h in items:
    y=26+34*math.sin(math.pi*((x%600)/600)); a=load(n,h)
    ImageDraw.Draw(im).line((x,y,x,l),fill=(70,12,8,255),width=2); put(im,a,x,l-4)
dots(im,60,3,col=(255,217,138),amax=130)
im.convert('RGB').save(O+'hero-red.jpg',quality=90,optimize=True)

# 2) Durazno: adornos colgando
W,H=1200,300
im=Image.new('RGBA',(W,H),PEACH+(255,))
for x,l,n,h in [(110,150,'ball.png',110),(310,210,'star.png',96),(520,120,'gift_cream.png',120),(700,190,'ball.png',100),(900,230,'star.png',100),(1090,140,'ball.png',116)]:
    hang(im,x,l,load(n,h))
dots(im,40,5,col=(207,53,32),amax=90)
im.convert('RGB').save(O+'hero-peach.jpg',quality=90,optimize=True)

# 3) Verde: cuadrícula de iconos 3D como las referencias
W,H=1200,400
im=Image.new('RGBA',(W,H),GREEN+(255,))
dots(im,80,9,amax=170)
row=[('gift_red.png',150,-8),('tree.png',170,6),('star.png',120,10),('gift_cream.png',150,-5),('cane.png',185,12),('ball.png',130,-10)]
xs=[110,300,470,650,840,1060]
for (n,h,r),x in zip(row,xs): put(im,load(n,h,r),x,40+(15 if n in('star.png','ball.png') else 0))
row2=[('ball.png',100,8),('gift_green.png',130,5),('gift_red.png',100,-6),('star.png',100,-8),('tree.png',130,-4),('gift_cream.png',110,8)]
xs2=[210,380,560,740,950,1130]
for (n,h,r),x in zip(row2,xs2): put(im,load(n,h,r),x,235)
im.convert('RGB').save(O+'hero-green.jpg',quality=90,optimize=True)

# 4) Franja verde de cierre
W,H=1200,120
im=Image.new('RGBA',(W,H),GREEN+(255,)); dots(im,60,11,amax=190)
for i,x in enumerate(range(60,W,120)):
    put(im,load('tree.png' if i%2==0 else 'star.png',78 if i%2==0 else 56),x,18 if i%2==0 else 30,shadow=False)
im.convert('RGB').save(O+'strip-green.jpg',quality=90,optimize=True)

# 5) Logo blanco (pastilla blanca, texto rojo) para fondo rojo
logo=Image.open(O+'logo.png').convert('RGBA'); px=logo.load()
for y in range(logo.height):
    for x in range(logo.width):
        r,g,b,a=px[x,y]
        if a>0:
            t=max(0,min(1,(g-28)/(241-28)))
            px[x,y]=(int(255*(1-t)+193*t),int(255*(1-t)+18*t),int(255*(1-t)+31*t),a)
logo.save(O+'logo-white.png')
for n,h in [('gift_red.png',260),('gift_cream.png',260),('tree.png',240),('star.png',200)]:
    a=load(n,h); a.save(O+'s-'+n.replace('_','-'),optimize=True)
print('ok')
