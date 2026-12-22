# Run in device_bash on the owner's PC:  python3 extract_on_device.py <batch-folder-name> <reference-zip-name>
# Pulls up to 12 pattern images (spread evenly through the bundle) (≤1600 px) out of every Creative Fabrica zip in ~/mnt/Downloads that is
# newer than <reference-zip-name>, into ~/mnt/Downloads/Shellby Designs/<batch>/  as  <base>__<cfProductId>__<n>.jpg
# Re-runnable (skips product IDs already extracted). Then builds contact sheets + seam scores (sheet_*.jpg, index.json).
import zipfile,io,re,os,sys,json
from PIL import Image,ImageDraw
import numpy as np
Image.MAX_IMAGE_PIXELS=None
batch,refzip=sys.argv[1],sys.argv[2]
src=os.path.expanduser('~/mnt/Downloads'); out=os.path.join(src,'Shellby Designs',batch); os.makedirs(out,exist_ok=True)
ref=os.path.getmtime(os.path.join(src,refzip))
done=set(f.split('__')[1] for f in os.listdir(out) if '__' in f)
def nat(s): return [int(t) if t.isdigit() else t.lower() for t in re.split(r'(\d+)',s)]
for z in sorted(f for f in os.listdir(src) if f.endswith('.zip') and os.path.getmtime(os.path.join(src,f))>ref):
    m=re.search(r'-(\d+)\.zip$',z)
    if not m or m.group(1) in done: continue
    try: zf=zipfile.ZipFile(os.path.join(src,z))
    except Exception as e: print('BAD',z,e); continue
    imgs=sorted([i for i in zf.namelist() if re.search(r'\.(jpe?g|png)$',i,re.I) and '__MACOSX' not in i and not re.search(r'repeat_2x2|mockup|preview|cover|thank',i,re.I)],key=nat)
    if len(imgs)>12: imgs=[imgs[round(k*(len(imgs)-1)/11)] for k in range(12)]
    base=re.sub(r'-\d+\.zip$','',z).lower()
    for k,name in enumerate(imgs):
        try:
            im=Image.open(io.BytesIO(zf.read(name))); im.draft('RGB',(1600,1600)); im=im.convert('RGB')
            if im.width>1600: im=im.resize((1600,round(im.height*1600/im.width)),Image.LANCZOS)
            im.save(os.path.join(out,f'{base}__{m.group(1)}__{k+1}.jpg'),quality=90)
        except Exception as e: print('skip',z,name,e)
    print(z,len(imgs),flush=True)
fs=sorted(f for f in os.listdir(out) if f.endswith('.jpg')); rows=[]
for f in fs:
    im=Image.open(os.path.join(out,f)).convert('RGB'); a=np.asarray(im).astype(int)
    rows.append([f,im.size,round(float(np.abs(a[0]-a[-1]).mean()),1),round(float(np.abs(a[10]-a[11]).mean()),1)])
json.dump(rows,open(os.path.join(src,'Shellby Designs',f'{batch}.json'),'w'))
cols,w,h=8,200,240
for p in range(0,len(rows),48):
    part=rows[p:p+48]; s=Image.new('RGB',(cols*w,((len(part)+cols-1)//cols)*h),'white'); d=ImageDraw.Draw(s)
    for i,r in enumerate(part):
        im=Image.open(os.path.join(out,r[0])); im.thumbnail((196,196)); x,y=(i%cols)*w,(i//cols)*h
        s.paste(im,(x+2,y+2)); d.text((x+2,y+200),f'{p+i}:'+r[0][:28],fill='black')
        d.text((x+2,y+213),f'seam {r[2]} vs {r[3]}',fill='red' if r[2]>2.5*r[3]+5 else 'black')
    s.save(os.path.join(src,'Shellby Designs',f'{batch}_sheet{p//48}.jpg'),quality=82)
print('images',len(rows))
