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
CATS={'Unicorns':'Unicornios','Rainbows':'Arcoíris','Owls':'Búhos','Sharks':'Tiburones','Folk Art':'Arte popular','Autumn':'Otoño','Dragonflies':'Libélulas','Peacock Feathers':'Plumas de pavo real','Cow Print':'Estampado de vaca','Chinoiserie':'Chinoiserie','Baseball':'Béisbol','Day of the Dead':'Día de Muertos','Animal Print':'Animal print','Art Deco':'Art déco','Bees & Honey':'Abejas y miel','Blossom & Koi':'Flores y koi','Boating':'Navegación','Bunnies':'Conejitos','Butterflies':'Mariposas','Camo':'Camuflaje','Camping':'Campamento','Cats':'Gatos','Celestial':'Celestial','Cherries':'Cerezas','Coquette':'Coquette','Cottagecore':'Cottagecore','Cowboy':'Vaquero','Cozy Cafe':'Café acogedor','Cute Animals':'Animalitos','Desert & Cactus':'Desierto y cactus','Dinosaurs':'Dinosaurios','Disco & Y2K':'Disco y Y2K','Dogs':'Perros','Easter':'Pascua','Evil Eye':'Ojo turco','Fishing':'Pesca','Florals':'Flores','Foodie':'Comida','Fourth of July':'4 de julio','Gingham':'Cuadritos','Golf':'Golf','Halloween':'Halloween','Holiday':'Navidad','Japanese Waves':'Olas japonesas','Lavender & Wisteria':'Lavanda y glicinia','Lemons':'Limones','Lunar New Year':'Año Nuevo Lunar','Mandala':'Mandala','Marble':'Mármol','Mardi Gras':'Mardi Gras','Mermaid':'Sirenas','Mid-Century':'Mid-century','Modern':'Moderno','Ocean & Beach':'Mar y playa','Paisley':'Cachemira','Penguins':'Pingüinos','Polka Dots':'Lunares','Retro':'Retro','Roses':'Rosas','Safari':'Safari','Space':'Espacio','St. Patrick\'s':'San Patricio','Strawberry':'Fresas','Summer':'Verano','Sweet':'Dulces','Tie-Dye':'Tie-dye','Tile':'Azulejos','Tropical':'Tropical','Valentine\'s':'San Valentín','Vintage Botanical':'Botánico vintage','Western':'Western','Wildflowers':'Flores silvestres','Abstract':'Abstracto','City':'Ciudad','Minimal':'Minimalista','Ocean':'Mar','Outdoors':'Aire libre','Shellby Hive':'Colmena Shellby','Words':'Frases'}
EXTRA2={'Hi there!':'¡Hola!','Orders placed with':'Los pedidos hechos con','show up here automatically.':'aparecen aquí automáticamente.','Placed':'Pedido el'}
# Newsletter, order-source notes and privacy additions (2026-12-25)
NEWS={'Last updated: December 25, 2026':'Última actualización: 25 de diciembre de 2026',
'Newsletter (if you sign up):':'Boletín (si te suscribes):',
"your email address, when and where on the site you signed up, and whether you've unsubscribed.":'tu correo electrónico, cuándo y dónde te suscribiste en el sitio, y si cancelaste la suscripción.',
'How you found us:':'Cómo nos encontraste:',
"when you arrive from an ad, one of our emails or another website, your browser remembers it (such as the ad's click code, the campaign name or the referring site) and sends it with your order, so we can see which ads and channels lead to sales. It stays in our own records and isn't shared with advertisers.":'cuando llegas desde un anuncio, uno de nuestros correos u otro sitio web, tu navegador lo recuerda (por ejemplo, el código de clic del anuncio, el nombre de la campaña o el sitio de origen) y lo envía con tu pedido, para que veamos qué anuncios y canales generan ventas. Se queda en nuestros propios registros y no se comparte con anunciantes.',
'To send our newsletter with new designs and deals, only if you sign up. Every newsletter has an unsubscribe link.':'Para enviarte nuestro boletín con nuevos diseños y ofertas, solo si te suscribes. Cada boletín tiene un enlace para cancelar la suscripción.',
'To learn which ads and channels bring in orders, so we spend our advertising budget wisely.':'Para saber qué anuncios y canales traen pedidos, y así invertir bien nuestro presupuesto de publicidad.',
': to deliver our emails to you (your email address and the message) and, if you subscribe, to keep our newsletter list.':': para enviarte nuestros correos (tu correo electrónico y el mensaje) y, si te suscribes, para mantener nuestra lista del boletín.',
"Your browser also keeps a few small notes in its local storage (not cookies): your language choice, how you first arrived at the site, and whether you've closed or used the newsletter popup. They stay on your device, and you can clear them in your browser settings.":'Tu navegador también guarda unas pequeñas notas en su almacenamiento local (no son cookies): tu idioma, cómo llegaste al sitio por primera vez y si cerraste o usaste la ventana del boletín. Se quedan en tu dispositivo y puedes borrarlas en la configuración de tu navegador.',
'New designs every week':'Nuevos diseños cada semana',
'Join the Shellby newsletter for new cases, seasonal picks and deals. Get 10% off your first case.':'Suscríbete al boletín de Shellby para recibir nuevas fundas, selecciones de temporada y ofertas. Obtén 10% de descuento en tu primera funda.',
"You're on the list. Thanks!":'Ya estás en la lista. ¡Gracias!',
'Your email address':'Tu correo electrónico','Email address':'Correo electrónico','Leave this empty':'Deja esto vacío',
'Get 10% off':'Obtén 10% de descuento',
'Please enter a valid email address.':'Escribe un correo electrónico válido.',
"You're already on the list. Thanks!":'Ya estabas en la lista. ¡Gracias!',
"You're in! Check your inbox for your 10% code.":'¡Listo! Revisa tu correo para ver tu código del 10%.',
'10% off your first case':'10% de descuento en tu primera funda',
'Join our newsletter for new designs every week and members-only deals.':'Suscríbete a nuestro boletín para recibir nuevos diseños cada semana y ofertas exclusivas.',
'Newsletter signup':'Suscripción al boletín',
'Too many tries. Please wait a few minutes.':'Demasiados intentos. Espera unos minutos.',
"You're unsubscribed":'Cancelaste tu suscripción','Link not found':'Enlace no encontrado','Browse cases':'Ver fundas',
'This unsubscribe link is not valid. If you keep getting our emails, write to support@shellby.shop.':'Este enlace para cancelar la suscripción no es válido. Si sigues recibiendo nuestros correos, escribe a support@shellby.shop.'}
for d in (EXTRA,CATS,EXTRA2,NEWS):
    for k,v in d.items(): t.setdefault(k,v)
# Final-sale / no-cancellation wording (2026-12-25)
FINAL={'All sales are final.':'Todas las ventas son finales.',
"Your order goes straight to print once it's placed, so it can't be canceled or changed. Please check your design, case style and phone model before you pay.":'Tu pedido pasa directo a impresión en cuanto lo haces, así que no se puede cancelar ni cambiar. Revisa tu diseño, el estilo de funda y el modelo de celular antes de pagar.',
"Your order is already in production, so it can't be canceled or changed.":'Tu pedido ya está en producción, así que no se puede cancelar ni cambiar.',
"Every case is printed just for you, and your order goes straight to print as soon as it's placed. That means":'Cada funda se imprime solo para ti, y tu pedido pasa directo a impresión en cuanto lo haces. Por eso,',
"orders can't be canceled or changed once they're complete":'los pedidos no se pueden cancelar ni cambiar una vez completados',
", so please check your design, case style, phone model and shipping address before you pay. If your case arrives damaged, misprinted or defective, we'll still replace it or refund you as described above.":'; revisa tu diseño, el estilo de funda, el modelo de celular y la dirección de envío antes de pagar. Si tu funda llega dañada, mal impresa o con algún defecto, igual la reemplazamos o te reembolsamos como se explica arriba.',
"Each case is made to order and goes straight to print once your order is placed, so orders can't be canceled or changed after checkout.":'Cada funda se hace bajo pedido y pasa directo a impresión en cuanto haces tu pedido, así que los pedidos no se pueden cancelar ni cambiar después del pago.',
"No. Orders go straight to print as soon as they're placed, so they can't be canceled or changed once complete. Please double-check your design, case style, phone model and address before you pay. If your case arrives damaged or misprinted, we'll still replace or refund it.":'No. Los pedidos pasan directo a impresión en cuanto se hacen, así que no se pueden cancelar ni cambiar una vez completados. Revisa bien tu diseño, el estilo de funda, el modelo de celular y la dirección antes de pagar. Si tu funda llega dañada o mal impresa, igual la reemplazamos o te reembolsamos.'}
for k,v in FINAL.items(): t[k]=v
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
 [r'^We won.t send newsletters to (.+) anymore\. Order and shipping emails still arrive as usual\.$','Ya no enviaremos boletines a $1. Los correos de pedidos y envíos seguirán llegando como siempre.'],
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
