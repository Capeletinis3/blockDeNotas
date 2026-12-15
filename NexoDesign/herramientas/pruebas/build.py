"""Transforma el index.html original de NexoDesign en la versión endurecida.
Uso: python3 -I build.py <index_original> <public_html>
Sólo cambia la forma de cargar recursos; el contenido visible queda igual."""
import re, sys

src, out = sys.argv[1], sys.argv[2]
html = open(src, encoding='utf-8').read()
n_checks = []

def sub(pattern, repl, s, count=1, flags=0, literal=True):
    if literal:
        k = s.count(pattern)
        assert k == count, (pattern[:80], k)
        n_checks.append(pattern[:40])
        return s.replace(pattern, repl)
    new, k = re.subn(pattern, repl, s, flags=flags)
    assert k == count, (pattern[:80], k)
    return new

# ---------- CSS ----------
m = re.search(r'<style>\n(.*?)</style>\n', html, re.S)
css = m.group(1)
css = sub(r'url\(data:image/jpeg;base64,[A-Za-z0-9+/=]+\)', 'url(../img/fondo-seccion.jpg)', css, literal=False)
assert 'data:' not in css

ranges = {
 'cyrillic-ext': 'U+0460-052F, U+1C80-1C8A, U+20B4, U+2DE0-2DFF, U+A640-A69F, U+FE2E-FE2F',
 'cyrillic': 'U+0301, U+0400-045F, U+0490-0491, U+04B0-04B1, U+2116',
 'vietnamese': 'U+0102-0103, U+0110-0111, U+0128-0129, U+0168-0169, U+01A0-01A1, U+01AF-01B0, U+0300-0301, U+0303-0304, U+0308-0309, U+0323, U+0329, U+1EA0-1EF9, U+20AB',
 'latin-ext': 'U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF',
 'latin': 'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD',
}
fonts = ['/* Montserrat (SIL Open Font License 1.1, ver ../fonts/OFL.txt), alojada localmente.\n'
         '   Mismos archivos variables y subconjuntos que servía Google Fonts (v31). */']
for name, rng in ranges.items():
    fonts.append("@font-face{font-family:'Montserrat';font-style:normal;font-weight:400 800;font-display:swap;"
                 f"src:url(../fonts/montserrat-{name}.woff2) format('woff2');unicode-range:{rng}}}")

utilities = """
/* Utilidades que reemplazan los antiguos atributos style="" en línea
   (necesario para una CSP sin 'unsafe-inline'). Mismos valores que el original. */
.u-mt20{margin-top:20px}
.u-w80{width:80%}
.u-w60{width:60%}
.u-lead-lg{font-size:24px;line-height:1.5}
.u-mw820{max-width:820px}
.u-jc-center{justify-content:center}
.u-contact-note{margin:28px 0 0;color:#C9D3F5;font-size:15px}
.u-contact-note-tx{color:#9DB6FF;border-color:#9DB6FF}
"""
open(f'{out}/assets/css/styles.css', 'w', encoding='utf-8').write('\n'.join(fonts) + '\n' + css + utilities)

# ---------- HTML ----------
head_new = '<link rel="stylesheet" href="assets/css/styles.css">\n'
html = html.replace(m.group(0), head_new)
html = sub('<link rel="preconnect" href="https://fonts.googleapis.com">\n', '', html)
html = sub('<link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@400;500;600;700;800&display=swap" rel="stylesheet">\n', '', html)
html = sub(r'<link rel="icon" href="data:image/jpeg;base64,[A-Za-z0-9+/=]+">',
           '<link rel="icon" type="image/jpeg" href="assets/img/logo.jpg">', html, literal=False)
html = sub(r'<img src="data:image/jpeg;base64,[A-Za-z0-9+/=]+"', '<img src="assets/img/logo.jpg"', html, literal=False)
assert 'data:' not in html

# Política de referer como respaldo si el servidor no envía la cabecera.
html = sub('<meta name="theme-color" content="#0B1230">\n',
           '<meta name="theme-color" content="#0B1230">\n<meta name="referrer" content="strict-origin-when-cross-origin">\n', html)

# Atributos style="" -> clases
html = sub('<p class="lead" style="margin-top:20px">Sitios', '<p class="lead u-mt20">Sitios', html)
html = sub('<div class="ln" style="width:80%"></div><div class="ln" style="width:60%"></div>',
           '<div class="ln u-w80"></div><div class="ln u-w60"></div>', html)
html = sub('<p class="lead" style="font-size:24px;line-height:1.5">', '<p class="lead u-lead-lg">', html)
html = sub('<p class="lead" style="margin-top:20px">Combinamos', '<p class="lead u-mt20">Combinamos', html)
html = sub('<div class="w" style="max-width:820px">', '<div class="w u-mw820">', html)
html = sub('<div class="ct" style="justify-content:center">', '<div class="ct u-jc-center">', html)
html = sub('<p style="margin:28px 0 0;color:#C9D3F5;font-size:15px"><span style="color:#9DB6FF;border-color:#9DB6FF">',
           '<p class="u-contact-note"><span class="u-contact-note-tx">', html)
assert 'style=' not in html

# Videos: rutas nuevas, HEVC original (sin metadatos) + respaldo H.264 universal.
def video(name, poster, level):
    return (f'<video controls playsinline preload="metadata" poster="assets/img/{poster}">'
            f'<source src="assets/video/{name}-demostracion-hevc.mp4" type=\'video/mp4; codecs="hvc1.1.6.L{level}.90"\'>'
            f'<source src="assets/video/{name}-demostracion-h264.mp4" type="video/mp4">')
html = sub('<video controls playsinline preload="metadata" poster="sneakpick-portada.jpg"><source src="Sneakpick-demostracion.mp4" type="video/mp4">',
           video('sneakpick', 'sneakpick-portada.jpg', 150), html)
html = sub('<video controls playsinline preload="metadata" poster="sinarplast-portada.png"><source src="sinarplast-demostracion.mp4" type="video/mp4">',
           video('sinarplast', 'sinarplast-portada.jpg', 120), html)

# Enlaces externos: destino canónico y rel defensivo.
html = sub('href="https://instagram.com/nexodesign10"', 'href="https://www.instagram.com/nexodesign10/" rel="noopener noreferrer"', html)
html = sub(r'href="(https://wa\.me/5491138937663[^"]*)"', r'href="\1" rel="noopener noreferrer"', html, count=4, literal=False)

# Script en línea -> archivo externo
ms = re.search(r'<script>\n(.*?)</script>\n', html, re.S)
html = html.replace(ms.group(0), '<script src="assets/js/main.js"></script>\n')
assert '<script>' not in html and not re.findall(r'\son[a-z]+=', html)
assert html.rstrip().endswith('</body>\n</html>')
html = html.rstrip() + '\n'

open(f'{out}/index.html', 'w', encoding='utf-8').write(html)
print('ok', len(html), 'bytes html;', len(n_checks), 'reemplazos literales verificados')
print('script original:\n' + ms.group(1))
