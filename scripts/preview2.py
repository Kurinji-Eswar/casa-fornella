from PIL import Image
r1=Image.open('reference/1.webp'); r2=Image.open('reference/2.webp')
c=[r1.crop((845,800,1395,1255)), r1.crop((1395,345,1735,800)), r2.crop((0,0,420,230)), r2.crop((620,790,1200,900))]
W=sum(i.width for i in c)+30; H=max(i.height for i in c)
s=Image.new('RGB',(W,H),'gray'); x=0
for i in c: s.paste(i,(x,0)); x+=i.width+10
s.save('scripts/_sheet2.png'); print(s.size)
