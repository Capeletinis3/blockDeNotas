"""Formatea HTML minificado en líneas legibles sin cambiar lo que se ve.
Sólo inserta saltos de línea e indentación entre elementos de bloque.
El contenido de párrafos, títulos, celdas, items, summary, enlaces y
elementos en línea se conserva intacto en una sola línea.
Uso: python3 -I fmt.py entrada.html salida.html"""
import re, sys

CONTAINERS = {'html', 'head', 'body', 'header', 'nav', 'main', 'section', 'article', 'div', 'ul', 'ol',
              'details', 'table', 'thead', 'tbody', 'tr', 'footer', 'aside'}
LEAVES = {'p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'li', 'summary', 'td', 'th', 'title', 'meta', 'link'}
VOID = {'meta', 'link', 'img', 'br', 'hr', 'input', 'source', 'path', 'circle', 'rect'}
BLOCKISH = CONTAINERS | LEAVES

src = open(sys.argv[1], encoding='utf-8').read()
assert '<!--' not in src and '<script' not in src and '<pre' not in src and '<textarea' not in src
toks = re.findall(r'<[^>]+>|[^<]+', src)
assert ''.join(toks) == src

def name(t):
    m = re.match(r'</?([a-zA-Z][a-zA-Z0-9-]*)', t)
    return m.group(1).lower() if m else None

# Para cada etiqueta de apertura, índice de su cierre (por pila).
close_of, stack = {}, []
for i, t in enumerate(toks):
    n = name(t)
    if not n or t.startswith('<!'):
        continue
    if t.startswith('</'):
        j = stack.pop()
        assert name(toks[j]) == n, (toks[j], t)
        close_of[j] = i
    elif not (n in VOID or t.endswith('/>')):
        stack.append(i)
assert not stack

def has_block_child(i):
    return any(name(t) in BLOCKISH and not t.startswith('</') for t in toks[i + 1:close_of[i]])

out, ind, i, run = [], 0, 0, ''
def flush():
    global run
    if run.strip():
        out.append('  ' * ind + run.strip('\n'))
    run = ''

while i < len(toks):
    t = toks[i]; n = name(t)
    if t.startswith('<!'):
        flush(); out.append(t.strip()); i += 1; continue
    if n in CONTAINERS and not t.startswith('</'):
        flush()
        if has_block_child(i):
            out.append('  ' * ind + t); ind += 1; i += 1; continue
        j = close_of[i]; out.append('  ' * ind + ''.join(toks[i:j + 1])); i = j + 1; continue
    if n in CONTAINERS and t.startswith('</'):
        flush(); ind -= 1; out.append('  ' * ind + t); i += 1; continue
    if n in LEAVES and not t.startswith('</'):
        flush()
        j = close_of.get(i, i)
        out.append('  ' * ind + ''.join(toks[i:j + 1])); i = j + 1; continue
    run += t; i += 1
flush()
res = '\n'.join(out) + '\n'
open(sys.argv[2], 'w', encoding='utf-8').write(res)
print('líneas:', len(out), 'máx. longitud:', max(map(len, out)))
