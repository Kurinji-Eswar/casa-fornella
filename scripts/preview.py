from PIL import Image, ImageDraw
r1=Image.open('reference/1.webp'); r2=Image.open('reference/2.webp'); r3=Image.open('reference/3.webp')
crops=[('r1 TL',r1.crop((930,345,1395,800))),('r1 TR',r1.crop((1395,345,1735,800))),('r1 BL',r1.crop((845,800,1395,1255))),('r1 BR',r1.crop((1395,800,1735,1255))),
('r3 card1',r3.crop((486,1057,690,1290))),('r3 card2',r3.crop((1000,1057,1205,1290))),('r3 card3',r3.crop((1515,1057,1720,1290))),('r2 pizza',r2.crop((545,215,875,525)))]
W=sum(c.width for _,c in crops)+10*len(crops); H=max(c.height for _,c in crops)
sheet=Image.new('RGB',(W,H),'gray'); x=0
for n,c in crops: sheet.paste(c,(x,0)); x+=c.width+10
sheet.save('scripts/_sheet.png'); print(sheet.size)
