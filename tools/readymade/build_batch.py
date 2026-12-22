# Run in the cloud workspace:  python3 build_batch.py picks.json <staged-images-dir> <repo-dir> <print-out-dir>
# picks.json = [[filename, "Design Name", "Category"], ...]  (filenames as produced by extract_on_device.py)
# Writes 1200-px private print tiles to <print-out-dir> (NEVER commit these), 480x960 public previews to
# <repo>/public/readymade/, and prepends entries to <repo>/config/readymade.json (newest first).
import json,re,sys,os
from PIL import Image
picks,D,repo,outp=json.load(open(sys.argv[1])),sys.argv[2],sys.argv[3],sys.argv[4]
os.makedirs(outp,exist_ok=True)
cfgp=os.path.join(repo,'config','readymade.json'); cfg=json.load(open(cfgp)); have={d['id'] for d in cfg['designs']}
new=[]
for fn,name,cat in picks:
    base,pid,n=fn[:-4].split('__')
    rid=re.sub(r'[^a-z0-9]+','-',name.lower()).strip('-'); k=2
    while rid in have: rid=re.sub(r'-\d+$','',rid)+f'-{k}'; k+=1
    have.add(rid)
    im=Image.open(os.path.join(D,fn)).convert('RGB')
    im.resize((1200,round(im.height*1200/im.width)),Image.LANCZOS).save(os.path.join(outp,rid+'.jpg'),quality=90)
    t=im.resize((480,round(im.height*480/im.width)),Image.LANCZOS); pv=Image.new('RGB',(480,960)); y=0
    while y<960: pv.paste(t,(0,y)); y+=t.height
    pv.save(os.path.join(repo,'public','readymade',rid+'.jpg'),quality=80)
    new.append({'id':rid,'name':name,'category':cat,'preview':f'/readymade/{rid}.jpg','source':{'site':'Creative Fabrica','license':'All Access subscription, Full POD','product_id':pid,'zip_base':base,'image_no':int(n)}})
cfg['designs']=new+cfg['designs']; json.dump(cfg,open(cfgp,'w'),indent=1)
print(len(new),'added; total',len(cfg['designs']))
