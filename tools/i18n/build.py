import json,sys
sys.path.insert(0,'tools/i18n')
from es_a import ES
from es_b import ES_B, EXTRA
frags=json.load(open('tools/i18n/frags.json'))
t={}
for d in (ES,ES_B):
    for i,v in d.items():
        k=frags[i]
        t[k]=v
missing=[ (i,f) for i,f in enumerate(frags) if f not in t]
CATS={'Folk Art':'Arte popular','Autumn':'Otoño','Dragonflies':'Libélulas','Peacock Feathers':'Plumas de pavo real','Cow Print':'Estampado de vaca','Chinoiserie':'Chinoiserie','Baseball':'Béisbol','Day of the Dead':'Día de Muertos','Animal Print':'Animal print','Art Deco':'Art déco','Bees & Honey':'Abejas y miel','Blossom & Koi':'Flores y koi','Boating':'Navegación','Bunnies':'Conejitos','Butterflies':'Mariposas','Camo':'Camuflaje','Camping':'Campamento','Cats':'Gatos','Celestial':'Celestial','Cherries':'Cerezas','Coquette':'Coquette','Cottagecore':'Cottagecore','Cowboy':'Vaquero','Cozy Cafe':'Café acogedor','Cute Animals':'Animalitos','Desert & Cactus':'Desierto y cactus','Dinosaurs':'Dinosaurios','Disco & Y2K':'Disco y Y2K','Dogs':'Perros','Easter':'Pascua','Evil Eye':'Ojo turco','Fishing':'Pesca','Florals':'Flores','Foodie':'Comida','Fourth of July':'4 de julio','Gingham':'Cuadritos','Golf':'Golf','Halloween':'Halloween','Holiday':'Navidad','Japanese Waves':'Olas japonesas','Lavender & Wisteria':'Lavanda y glicinia','Lemons':'Limones','Lunar New Year':'Año Nuevo Lunar','Mandala':'Mandala','Marble':'Mármol','Mardi Gras':'Mardi Gras','Mermaid':'Sirenas','Mid-Century':'Mid-century','Modern':'Moderno','Ocean & Beach':'Mar y playa','Paisley':'Cachemira','Penguins':'Pingüinos','Polka Dots':'Lunares','Retro':'Retro','Roses':'Rosas','Safari':'Safari','Space':'Espacio','St. Patrick\'s':'San Patricio','Strawberry':'Fresas','Summer':'Verano','Sweet':'Dulces','Tie-Dye':'Tie-dye','Tile':'Azulejos','Tropical':'Tropical','Valentine\'s':'San Valentín','Vintage Botanical':'Botánico vintage','Western':'Western','Wildflowers':'Flores silvestres','Abstract':'Abstracto','City':'Ciudad','Minimal':'Minimalista','Ocean':'Mar','Outdoors':'Aire libre','Shellby Hive':'Colmena Shellby','Words':'Frases'}
EXTRA2={'Hi there!':'¡Hola!','Orders placed with':'Los pedidos hechos con','show up here automatically.':'aparecen aquí automáticamente.','Placed':'Pedido el'}
for d in (EXTRA,CATS,EXTRA2):
    for k,v in d.items(): t.setdefault(k,v)
P=[
 [r'^from (\$[\d.,]+)$','desde $1'],
 [r'^Use design: (.+)$','Usar diseño: $1'],
 [r'^Loading “(.+)”…$','Cargando “$1”…'],
 [r'^Selected: (.+?)\. Your name is already on it\. Pick a different name design, or choose "Add Your Name" to type any name\.$','Seleccionado: $1. Tu nombre ya está en el diseño. Elige otro diseño con nombre, o elige "Agrega tu nombre" para escribir cualquier nombre.'],
 [r'^Selected: (.+?)\. Type your name below\. We picked a matching style and color, and you can change them\.$','Seleccionado: $1. Escribe tu nombre abajo. Elegimos un estilo y un color que combinan, y puedes cambiarlos.'],
 [r'^Selected: (.+?)\. Add your name or text below to make it yours\.$','Seleccionado: $1. Agrega tu nombre o un texto abajo para hacerlo tuyo.'],
 [r'^Hi (.+)!$','¡Hola, $1!'],
 [r'^Order (SB-[A-Z0-9]+)$','Pedido $1'],
 [r'^Placed (.+)$','Pedido el $1'],
 [r'^Delivered (.+)$','Entregado el $1'],
 [r'^Shipped (.+)$','Enviado el $1'],
 [r'^Your design for order (.+)$','Tu diseño del pedido $1'],
 [r'^(\d+) designs?$','$1 diseños'],
 [r'^(\d+) of (\d+): (.+)$','$1 de $2: $3'],
 [r'^Shop all (\d+) ready-made cases →$','Ver las $1 fundas listas →'],
 [r'^Design a case with (.+)$','Diseña una funda con $1'],
 [r'^(.+) Phone Case$','Funda de celular $1'],
 [r'^More (.+) cases$','Más fundas de $1'],
 [r'^(.+) phone case$','Funda $1'],
 [r'^(.+) case$','Funda $1'],
 [r'^Other case styles (\$[\d.]+–\$[\d.]+)\. You pick the style and phone model next\.$','Otros estilos de funda $1. En el siguiente paso eliges el estilo y el modelo de celular.'],
]
import os
os.makedirs('public/i18n',exist_ok=True)
js='window.SHELLBY_ES='+json.dumps({'t':t,'p':P},ensure_ascii=False,separators=(',',':'))+';\n'
open('public/i18n/es.js','w').write('// Spanish text for shellby.shop (English text -> Spanish). Built from tools/i18n; see public/i18n.js.\n'+js)
print('entries',len(t),'bytes',len(js.encode()),'untranslated frags:',[f for i,f in missing])
