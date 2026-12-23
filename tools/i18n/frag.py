import json,re
from bs4 import BeautifulSoup, Comment
pages=['index','cases','design','faq','shipping','returns','terms','privacy','account','success']
frags=[]
def add(t):
    t=' '.join(t.split())
    if t and re.search('[A-Za-z]{2}',t) and t not in frags: frags.append(t)
for p in pages:
    s=BeautifulSoup(open(f'public/{p}.html').read(),'html.parser')
    if s.title: add(s.title.get_text())
    for t in s(['script','style','svg','title']): t.decompose()
    for el in s.find_all(string=True):
        if isinstance(el,Comment): continue
        add(str(el))
    for el in s.find_all(True):
        for a in ('placeholder','aria-label','title','alt'):
            if el.get(a): add(el.get(a))
        if el.name=='meta' and (el.get('name')=='description' or el.get('property') in ('og:title','og:description')): add(el.get('content',''))
json.dump(frags,open('tools/i18n/frags.json','w'),ensure_ascii=False)
print(len(frags))
