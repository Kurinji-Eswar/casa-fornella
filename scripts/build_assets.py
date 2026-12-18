import math, random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageEnhance, ImageChops, ImageOps
random.seed(7); np.random.seed(7)
R1=Image.open('reference/1.webp').convert('RGB'); R2=Image.open('reference/2.webp').convert('RGB'); R3=Image.open('reference/3.webp').convert('RGB')
OUT='client/public/img/'
def save(im,path,q=86): im.save(OUT+path,'WEBP',quality=q,method=6)
def up(im,s=2): return im.resize((im.width*s,im.height*s),Image.LANCZOS).filter(ImageFilter.UnsharpMask(1.6,60,2))
def circ(im,feather=3):
    m=Image.new('L',im.size,0); ImageDraw.Draw(m).ellipse((2,2,im.width-3,im.height-3),fill=255)
    m=m.filter(ImageFilter.GaussianBlur(feather)); o=im.convert('RGBA'); o.putalpha(m); return o
def key(im,bg,lo=16,hi=46):
    a=np.asarray(im.convert('RGB')).astype(float); d=np.sqrt(((a-np.array(bg))**2).sum(2))
    al=np.clip((d-lo)/(hi-lo),0,1); o=im.convert('RGBA'); o.putalpha(Image.fromarray((al*255).astype('uint8')).filter(ImageFilter.GaussianBlur(.6))); return o
def trim(im):
    bb=im.getchannel('A').point(lambda v:255 if v>20 else 0).getbbox(); return im.crop(bb)

# ---- hero (board + tomatoes + basil), flood-keyed from cream bg
h=R3.crop((1060,200,1880,1050)); 
a=np.asarray(h).astype(float); bg=np.array([253,247,243]); d=np.sqrt(((a-bg)**2).sum(2))
# flood fill from borders to isolate background (protects pale mozzarella)
from collections import deque
mask=d<14; H,W=mask.shape; seen=np.zeros_like(mask); q=deque()
for x in range(W):
    for y in (0,H-1):
        if mask[y,x]: q.append((y,x)); seen[y,x]=1
for y in range(H):
    for x in (0,W-1):
        if mask[y,x] and not seen[y,x]: q.append((y,x)); seen[y,x]=1
while q:
    y,x=q.popleft()
    for dy,dx in ((1,0),(-1,0),(0,1),(0,-1)):
        ny,nx=y+dy,x+dx
        if 0<=ny<H and 0<=nx<W and mask[ny,nx] and not seen[ny,nx]: seen[ny,nx]=1; q.append((ny,nx))
al=np.where(seen,0,255).astype('uint8'); alim=Image.fromarray(al).filter(ImageFilter.MinFilter(7)).filter(ImageFilter.GaussianBlur(1.6))
hero=h.convert('RGBA'); hero.putalpha(alim); hero=trim(hero); hero=up(hero.convert('RGBA'),1) if False else hero
hero=hero.resize((hero.width*2,hero.height*2),Image.LANCZOS); save(hero,'hero-board.webp',88)
print('hero',hero.size)

# ---- menu photos
photos={
 'margherita':circ(up(R2.crop((552,222,868,520)),3),4),
 'diavola':up(R1.crop((845,800,1395,1255)),2),
 'quattro':up(R1.crop((1395,800,1735,1255)),2),
 'frutti':up(R1.crop((930,345,1395,800)),2),
 'garden':up(R1.crop((1395,345,1735,800)),2),
 'veggie':up(R3.crop((486,1057,690,1290)),3),
 'bbq':up(R3.crop((1000,1057,1205,1290)),3),
 'seafood':up(R3.crop((1515,1057,1720,1290)),3),
}
for k,v in photos.items(): save(v,f'pizza/{k}.webp',84)

# ---- toppings sprites
def sprite(src,box,shape='ellipse',size=220,pad=0):
    c=src.crop(box); c=c.resize((size,int(size*c.height/c.width)),Image.LANCZOS); m=Image.new('L',c.size,0)
    ImageDraw.Draw(m).ellipse((pad,pad,c.width-pad-1,c.height-pad-1),fill=255); m=m.filter(ImageFilter.GaussianBlur(2))
    o=c.convert('RGBA'); o.putalpha(m); return o
T={}
T['pepperoni']=sprite(R1,(930,835,1052,957),size=170,pad=3)
T['olive']=sprite(R1,(1405,391,1472,457),size=120,pad=2)
T['tomato']=sprite(R1,(1422,456,1530,564),size=160,pad=2)
T['onion']=sprite(R1,(1395,555,1475,640),size=140,pad=1)
T['mushroom']=sprite(R1,(1395,600,1500,700),size=150,pad=6)
cut=lambda box,bg=(243,236,225):trim(key(R2.crop(box),bg))
T['basil']=cut((120,0,170,92)); T['parsley']=cut((12,0,92,68)); T['chilli']=cut((92,128,246,188)); T['pepper']=cut((250,168,292,212),(243,236,225))
for k,v in T.items():
    s=200/max(v.size); 
    if k in('basil','parsley','chilli','pepper'): v=v.resize((int(v.width*s*2),int(v.height*s*2)),Image.LANCZOS) if s<1 else v.resize((int(v.width*3),int(v.height*3)),Image.LANCZOS).filter(ImageFilter.UnsharpMask(1.4,50,2))
    save(v,f'toppings/{k}.webp',90); print(k,v.size)

# ---- layers (1000px)
S=1000; C=S//2
# crust via polar unwrap of hero pizza (center 1465,560 in R3)
cx,cy=1465,560
def polar_strip(r0,r1,wd=2400):
    out=Image.new('RGB',(wd,r1-r0)); px=R3.load(); o=out.load()
    for u in range(wd):
        t=2*math.pi*u/wd
        for v in range(r1-r0):
            r=r1-1-v; x=cx+r*math.cos(t); y=cy+r*math.sin(t); o[u,v]=px[min(max(int(x),0),R3.width-1),min(max(int(y),0),R3.height-1)]
    return out
strip=polar_strip(238,296)   # crust band
def ring(strip,Ro,Ri,size=S):
    """re-wrap strip to annulus"""
    arr=np.asarray(strip.resize((2400,int(Ro-Ri)),Image.LANCZOS)); h=arr.shape[0]
    ys,xs=np.mgrid[0:size,0:size]; dx=xs-C; dy=ys-C; r=np.sqrt(dx*dx+dy*dy); t=(np.arctan2(dy,dx)%(2*math.pi))/(2*math.pi)
    inr=(r<=Ro)&(r>=Ri-12); v=np.clip(((Ro-r)/(Ro-Ri))*(h-1),0,h-1).astype(int); u=np.clip((t*2399).astype(int),0,2399)
    img=np.zeros((size,size,4),dtype='uint8'); img[...,:3]=arr[v,u]
    edge=np.clip((Ro-r)/3,0,1)*np.clip((r-(Ri-12))/10,0,1)
    img[...,3]=(inr*edge*255).astype('uint8'); return Image.fromarray(img,'RGBA')
def noise(size,sc,seed):
    rs=np.random.RandomState(seed); n=rs.rand(size//sc+2,size//sc+2)*255
    return np.asarray(Image.fromarray(n.astype('uint8')).resize((size,size),Image.BICUBIC)).astype(float)/255
def tint(im,rgb,amt):
    t=Image.new('RGBA',im.size,rgb+(255,)); m=im.copy(); b=Image.blend(im.convert('RGB'),t.convert('RGB'),amt); o=b.convert('RGBA'); o.putalpha(im.getchannel('A')); return o
bases={ # id: (outer radius, inner radius, tint, amt, dough colour)
 'classic':(480,410,(0,0,0),0,(226,186,128)),
 'wholewheat':(480,405,(110,70,35),.35,(176,128,80)),
 'glutenfree':(470,418,(245,215,150),.28,(235,205,150)),
 'sourdough':(484,398,(150,100,55),.18,(214,170,110)),
 'thin':(470,440,(210,150,70),.22,(222,178,118)),
}
for k,(Ro,Ri,tc,amt,dc) in bases.items():
    cr=ring(strip,Ro,Ri); 
    if amt: cr=tint(cr,tc,amt)
    disc=Image.new('RGBA',(S,S),(0,0,0,0)); n=noise(S,6,3)*.5+noise(S,23,4)*.5
    arr=np.zeros((S,S,4),dtype='uint8'); ys,xs=np.mgrid[0:S,0:S]; r=np.sqrt((xs-C)**2+(ys-C)**2)
    for i in range(3): arr[...,i]=np.clip(dc[i]*(.88+.24*n),0,255)
    arr[...,3]=(np.clip((Ri+8-r)/6,0,1)*255).astype('uint8'); disc=Image.fromarray(arr,'RGBA')
    full=Image.alpha_composite(disc,cr)
    # drop shadow baked in for contact with page
    save(full,f'layers/base-{k}.webp',88)
# sauce & cheese
cheese_tex=R1.crop((1160,880,1330,1010)).resize((512,392),Image.LANCZOS)
def tile(tex,size):
    t=tex.copy(); big=Image.new('RGB',(size,size)); w,h=t.size
    for y in range(0,size,h):
        for x in range(0,size,w):
            tt=t
            if (x//w)%2: tt=ImageOps.mirror(tt)
            if (y//h)%2: tt=ImageOps.flip(tt)
            big.paste(tt,(x,y))
    return big.filter(ImageFilter.GaussianBlur(1.2))
lum_tex=np.asarray(tile(cheese_tex,S).convert('L')).astype(float)/255
def disc_alpha(rad,blobby=0,seed=0):
    ys,xs=np.mgrid[0:S,0:S]; r=np.sqrt((xs-C)**2+(ys-C)**2)
    if blobby: r=r+(noise(S,40,seed)-.5)*blobby+(noise(S,12,seed+1)-.5)*blobby*.4
    return np.clip((rad-r)/5,0,1)
sauces={'marinara':((200,52,30),.0),'garlic':((240,228,200),.0),'arrabbiata':((178,28,18),.0),'pesto':((92,128,48),.0),'oil':((226,190,110),.0)}
for k,(rgb,_) in sauces.items():
    a=np.zeros((S,S,4),dtype='uint8'); shade=.72+.5*(lum_tex-.5)+.12*(noise(S,18,9)-.5)
    for i in range(3): a[...,i]=np.clip(rgb[i]*shade,0,255)
    base=disc_alpha(425,22,2)*(.95 if k!='oil' else .55); a[...,3]=(base*255).astype('uint8'); save(Image.fromarray(a,'RGBA'),f'layers/sauce-{k}.webp',88)
cheeses={'mozzarella':(246,210,140),'buffalo':(252,226,168),'cheddar':(240,160,55),'smoked':(226,176,98),'vegan':(240,214,160)}
ct=np.asarray(tile(cheese_tex,S)).astype(float)
for k,rgb in cheeses.items():
    a=np.zeros((S,S,4),dtype='uint8'); pat=(ct/ct.mean(axis=(0,1)))*.7+.3; col=np.array(rgb)[None,None,:]
    a[...,:3]=np.clip(col*(.9+.12*pat)*(.96+.06*noise(S,9,21)[...,None]),0,255)
    blot=(noise(S,50,11)*.6+noise(S,17,12)*.4); holes=np.clip((blot-.22)/.10,0,1)  # melted patches
    brown=np.clip((noise(S,30,31)-.62)*4,0,1)[...,None]*np.array([-40,-55,-60])[None,None,:]; a[...,:3]=np.clip(a[...,:3]+brown,0,255); al=disc_alpha(418,26,5)*(.8+.2*holes); a[...,3]=(al*255).astype('uint8')
    save(Image.fromarray(a,'RGBA'),f'layers/cheese-{k}.webp',88)
print('done')
