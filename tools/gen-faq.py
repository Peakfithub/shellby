import json, html
FAQ = [
 ("Designing your case", "design", [
  ("How do I design my case?", "Click <a href=\"/design.html\">Design my case</a>, choose your case style and phone model, then upload a photo or pick one of our ready-made designs. Drag to move it, use the slider to zoom, and add a name or text if you like. The preview shows exactly how your case will look before you pay."),
  ("Which phones do you make cases for?", "We make cases for iPhone (from iPhone 11 up to the latest models), Samsung Galaxy and Google Pixel. The exact models depend on the case style, so pick your style first and the phone list will show every model available for it."),
  ("How do I find my exact phone model?", "On iPhone, go to <em>Settings → General → About</em> and look at <em>Model Name</em>. On Samsung or Pixel, go to <em>Settings → About phone</em>. Please double-check before ordering: we can't exchange a case for a different model."),
  ("Can I add my name or text?", "Yes. In the designer, type in <em>Add text</em> and choose a color. It's printed right on the case along with your picture."),
  ("Don't have a photo? Can I use one of your designs?", "Yes! Open the <a href=\"/design.html#library\">Choose a design</a> tab to browse honeycombs, retro patterns, florals, ocean, city and more. Pick one, add your name, and you're done."),
  ("Will the camera cutout cover part of my picture?", "The dark square in the preview shows roughly where the camera opening sits. That area isn't printed, so keep faces and important details away from it. Drag your picture down a little if needed."),
 ]),
 ("Photos & image size", "images", [
  ("What size should my photo be?", "For the sharpest print, use a photo at least <strong>1500 × 3000 pixels</strong>. Anything above about <strong>1000 × 2000 pixels</strong> usually prints well. A normal photo straight from a modern phone camera is plenty."),
  ("What file types can I upload?", "PNG, JPG (JPEG) and WEBP files up to <strong>25 MB</strong>. iPhone photos are converted to JPG automatically when you upload them from your Photos library."),
  ("Why does it say my picture may print blurry?", "The designer checks your photo against the size of the case. If you see \"may print blurry\" or \"slightly soft\", the picture is being stretched. Try the original photo instead of a screenshot or a picture saved from social media or a text message (those are compressed), or zoom out a little. If you order after this warning, a soft print isn't covered as a defect."),
  ("Tips for a great-looking case", "Use a bright, in-focus photo, keep faces away from the camera area, and leave some space around the edges because the sides of the case curve. Bold, simple pictures look best on a phone-sized case."),
  ("Can I use any picture I find online?", "Only if you own it or have permission to print it. Please don't upload logos, brand names, sports teams, or cartoon and movie characters. We may cancel orders that use them. See our <a href=\"/terms.html\">Terms of Use</a>."),
  ("Is my photo private?", "Yes. Your photo is used only to print your order and is stored at a private link. We never share or sell it. See our <a href=\"/privacy.html\">Privacy Policy</a>."),
 ]),
 ("Case styles", "styles", [
  ("What's the difference between the case styles?", "<strong>Slim</strong> cases are thin and glossy. <strong>Flexi</strong> cases are soft and bendy. <strong>Tough</strong> and <strong>Impact-Resistant</strong> cases are thicker for extra drop protection. <strong>Clear</strong> cases show your phone's color around your design, and <strong>Magnetic</strong> cases have a built-in magnet ring for MagSafe chargers and accessories. Prices are shown next to each style."),
  ("Do the cases work with wireless charging?", "Most of our cases work with wireless charging. Magnetic styles also snap onto MagSafe chargers and accessories."),
  ("How does a print look on a clear case?", "Your design is printed on the clear case, so any transparent or white areas let your phone's own color show through. Full-photo designs cover most of the back."),
 ]),
 ("Shipping & delivery", "shipping", [
  ("How much is shipping?", "Shipping within the United States is <strong>free</strong>. It's already included in the price you see."),
  ("Where do you ship?", "Right now we ship to addresses in the United States."),
  ("How long will it take to get my case?", "Each case is printed just for you. Printing usually takes <strong>2–7 business days</strong>, then delivery in the US takes about <strong>2–5 business days</strong>, so most orders arrive within <strong>about 1–2 weeks</strong>. It can take a little longer during holidays and busy seasons."),
  ("Can I get it faster?", "We don't offer rush delivery yet. If you need it by a certain date, please order early and allow about 2 weeks."),
  ("Can I send it as a gift?", "Yes. Enter the gift recipient's name and address as the shipping address at checkout."),
  ("Can I order more than one case?", "Yes, you can order up to 10 of the same design at once. For bigger orders, or several different designs, contact us and we'll help."),
 ]),
 ("Tracking your order", "tracking", [
  ("How do I track my order?", "As soon as your case ships, we email you a tracking number and link. You can also see it any time in your <a href=\"/account.html?tab=tracking\">account → Tracking</a>. Just create a free account with the same email you used at checkout."),
  ("Where's my order number?", "It's in your order confirmation email and starts with <strong>SB-</strong> (for example SB-7K3Q9X). Have it ready when you contact us."),
  ("My tracking hasn't updated. What should I do?", "Tracking can take up to 24 hours to show its first update after the label is created. If it hasn't moved for several days, message us in <a href=\"/account.html?tab=support\">Support chat</a> and we'll check with the carrier."),
  ("I didn't get a confirmation email.", "Check your spam or promotions folder for an email from support@shellby.shop. Still nothing? Contact us with the name and email you used at checkout."),
 ]),
 ("Payment", "payment", [
  ("How do I pay?", "Checkout is handled securely by Stripe, so you can pay with all major credit and debit cards. Depending on your device and browser, Stripe may also offer options like Apple Pay or Google Pay."),
  ("Is checkout secure?", "Yes. Your payment is processed by Stripe on its own secure page. We never see or store your full card number."),
  ("What name will show on my card statement?", "<strong>Pinservs LLC</strong>, the company that operates Shellby."),
 ]),
 ("Returns, changes & help", "help", [
  ("My case arrived damaged or misprinted. What now?", "We're sorry! Send us clear photos within <strong>30 days of delivery</strong> and we'll send a free replacement or a full refund. You don't need to send the case back. See our <a href=\"/returns.html\">Returns &amp; Refunds</a> policy."),
  ("Can I return my case if I change my mind?", "Because every case is custom-made, we can't accept returns or exchanges for a change of mind or a wrong phone model chosen at checkout."),
  ("Can I change or cancel my order?", "No. Orders go straight to print as soon as they're placed, so they can't be canceled or changed once complete. Please double-check your design, case style, phone model and address before you pay. If your case arrives damaged or misprinted, we'll still replace or refund it."),
  ("How do I contact you?", "Message us in <a href=\"/account.html?tab=support\">Support chat</a> (with a free account) or email <a href=\"mailto:support@shellby.shop\">support@shellby.shop</a>. We usually reply within 1 business day."),
 ]),
]
HOME = ["How long will it take to get my case?", "How do I track my order?", "What size should my photo be?", "How much is shipping?", "Which phones do you make cases for?", "My case arrived damaged or misprinted. What now?"]

def strip(s):
    import re
    return html.unescape(re.sub(r"<[^>]+>", "", s))

items = []
body = []
nav = []
for title, slug, qs in FAQ:
    nav.append(f'<a href="#{slug}">{title}</a>')
    body.append(f'<section class="faq-group" id="{slug}"><h2>{title}</h2>')
    for q, a in qs:
        body.append(f'<details class="faq-item"><summary>{q}</summary><div class="faq-a"><p>{a}</p></div></details>')
        items.append({"@type": "Question", "name": strip(q), "acceptedAnswer": {"@type": "Answer", "text": strip(a)}})
    body.append('</section>')
ld = json.dumps({"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": items}, ensure_ascii=False)

page = f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>FAQ — Shellby custom phone cases</title>
<meta name="description" content="Answers about designing your Shellby case, photo size, case styles, shipping and delivery times, order tracking, payment and returns.">
<link rel="icon" href="/logo.svg" type="image/svg+xml">
<link href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;600;700&family=Inter:wght@400;500;600&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/styles.css">
<script type="application/ld+json">{ld}</script>
</head>
<body>
<header class="wrap nav">
  <a class="brand" href="/" aria-label="Shellby home"><img src="/logo.svg" alt="" width="40" height="40"><span class="brand-text"><b>shellby</b><span class="tagline">Your Style, Your Design — Let's Print Today!</span></span></a>
  <a class="btn volt" href="/design.html">Design my case →</a>
</header>

<main class="wrap legal faq-page">
  <span class="pill">Help center</span>
  <h1>Frequently asked questions</h1>
  <p class="updated">Everything about designing, shipping and tracking your Shellby case.</p>

  <label class="faq-search"><span class="sr-only">Search the FAQ</span>
    <input type="search" id="faqSearch" placeholder="Search: tracking, photo size, delivery…" autocomplete="off">
  </label>
  <nav class="faq-nav" aria-label="FAQ topics">{"".join(nav)}</nav>
  <p class="hint" id="faqEmpty" hidden>No answers match that. Try another word, or <a href="/account.html?tab=support">ask us in Support chat</a>.</p>

  {"".join(body)}

  <div class="summary-box faq-contact">
    <h2>Still have a question?</h2>
    <p>We're happy to help. Message us in <a href="/account.html?tab=support">Support chat</a> or email <a href="mailto:support@shellby.shop">support@shellby.shop</a>. We usually reply within 1 business day.</p>
  </div>
</main>

<footer class="footer">
  <div class="wrap" style="padding-bottom:32px">
    <p class="pay-note"><a href="/faq.html">FAQ</a> · <a href="/terms.html">Terms of Use</a> · <a href="/privacy.html">Privacy Policy</a> · <a href="/returns.html">Returns &amp; Refunds</a> · All payments are securely processed by Stripe through <strong>Pinservs LLC</strong>.</p>
  </div>
</footer>
<script>
(function () {{
  var input = document.getElementById('faqSearch');
  var items = [].slice.call(document.querySelectorAll('.faq-item'));
  var groups = [].slice.call(document.querySelectorAll('.faq-group'));
  input.addEventListener('input', function () {{
    var q = input.value.trim().toLowerCase(), shown = 0;
    items.forEach(function (it) {{
      var hit = !q || it.textContent.toLowerCase().indexOf(q) > -1;
      it.hidden = !hit; if (hit) shown++;
      if (q && hit) it.open = true;
      if (!q) it.open = false;
    }});
    groups.forEach(function (g) {{ g.hidden = !g.querySelector('.faq-item:not([hidden])'); }});
    document.getElementById('faqEmpty').hidden = shown > 0;
  }});
  // open the question linked from the home page (#q-...)
  if (location.hash.indexOf('#q-') === 0) {{
    var el = document.getElementById(location.hash.slice(1));
    if (el) {{ el.open = true; el.scrollIntoView(); }}
  }}
}})();
</script>
</body>
</html>
'''
# give each question an id for deep links
import re
def slugq(q): return 'q-' + re.sub(r'[^a-z0-9]+', '-', q.lower()).strip('-')[:48]
for title, slug, qs in FAQ:
    for q, a in qs:
        page = page.replace(f'<details class="faq-item"><summary>{q}</summary>', f'<details class="faq-item" id="{slugq(q)}"><summary>{q}</summary>', 1)
open('/home/claude/shellby-repo/public/faq.html', 'w').write(page)

# home page section
lookup = {q: a for _, _, qs in FAQ for q, a in qs}
home = ['  <section class="wrap section" id="faq">',
        '    <p class="eyebrow">Good to know</p>',
        '    <h2 class="h2">Questions, answered</h2>',
        '    <div class="faq-home">']
for q in HOME:
    home.append(f'      <details class="faq-item"><summary>{q}</summary><div class="faq-a"><p>{lookup[q]}</p></div></details>')
home += ['    </div>',
         '    <div class="cta-row" style="margin-top:24px"><a class="btn" href="/faq.html">See all FAQs →</a><a class="btn ghost" href="/account.html?tab=tracking">Track my order</a></div>',
         '  </section>', '']
open('/home/claude/faqgen/home_section.html', 'w').write("\n".join(home))
print(sum(len(q) for _,_,q in FAQ), "questions")
