import os, re
# Régénère la partie 1 de src/styles/theme-vert.css (à recoller entre ses deux bandeaux) après une modification des autres feuilles.
# Usage : python3 tools/gen-theme-vert.py  → écrit tools/theme-vert.generated.css
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'styles')
FILES = ['globals.css','shop.css','ui.css','fiche.css','titles.css','cf.css','landing.css','content-pages.css','scroll-video.css','gps-button.css','pay-online.css','editorial.css']
P = 'html:has(.site-header)'
GREEN, WHITE, MUTED, SURFACE, GOLD = '#0C2014', '#FFFFFF', '#C9D2CC', '#143524', '#C5A15B'

def strip_comments(s): return re.sub(r'/\*.*?\*/', '', s, flags=re.S)

# --- variables (première définition gagne ; tokens d'origine) ---
vars_ = {}
for f in ['tokens.css'] + FILES:
    s = strip_comments(open(os.path.join(ROOT, f), encoding='utf-8').read())
    for m in re.finditer(r'(--[\w-]+)\s*:\s*([^;}{]+)', s):
        vars_.setdefault(m.group(1), m.group(2).strip())

NAMED = {'white': (255,255,255,1), 'black': (0,0,0,1), '#fff': (255,255,255,1)}
def parse_color(tok, depth=0):
    tok = tok.strip()
    if depth > 8: return None
    m = re.match(r'var\(\s*(--[\w-]+)\s*(?:,\s*(.+))?\)$', tok)
    if m:
        v = vars_.get(m.group(1))
        if v is not None:
            r = first_color(v, depth+1)
            if r: return r
        return first_color(m.group(2), depth+1) if m.group(2) else None
    m = re.match(r'#([0-9a-fA-F]{3,8})$', tok)
    if m:
        h = m.group(1)
        if len(h) in (3,4): h = ''.join(c*2 for c in h)
        a = int(h[6:8],16)/255 if len(h)==8 else 1
        return (int(h[0:2],16), int(h[2:4],16), int(h[4:6],16), a)
    m = re.match(r'rgba?\(\s*([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)\s*(?:[/,]\s*([\d.]+%?))?\s*\)$', tok)
    if m:
        a = m.group(4); a = (float(a[:-1])/100 if a and a.endswith('%') else float(a)) if a else 1
        return (float(m.group(1)), float(m.group(2)), float(m.group(3)), a)
    return NAMED.get(tok.lower())

TOKEN_RE = re.compile(r'var\((?:[^()]|\([^()]*\))*\)|#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)|\bwhite\b|\bblack\b')
def first_color(value, depth=0):
    if value is None: return None
    for m in TOKEN_RE.finditer(value):
        c = parse_color(m.group(0), depth)
        if c: return c
    return None

def lum(c):
    def ch(x):
        x = x/255
        return x/12.92 if x <= 0.03928 else ((x+0.055)/1.055)**2.4
    return 0.2126*ch(c[0]) + 0.7152*ch(c[1]) + 0.0722*ch(c[2])

INTERACTIVE = re.compile(r'btn|button|is-on|is-start|is-active|is-selected|selected|aria-pressed|aria-current|:checked|chip|pill|tab\b|toggle|choice|option|size-')
STRUCTURAL = re.compile(r'site-footer|teaser|\.ed\b|hero|overlay|backdrop|scrollvideo|cookie|skip-link|footer|::after|::before')

# --- découpe en règles, avec le contexte @media ---
def rules(s):
    out, i, stack = [], 0, []
    buf = ''
    while i < len(s):
        c = s[i]
        if c == '{':
            head = buf.strip(); buf = ''
            if head.startswith('@media') or head.startswith('@supports') or head.startswith('@layer'):
                stack.append(head); i += 1; continue
            if head.startswith('@'):
                # @keyframes, @font-face : on saute le bloc entier
                d = 1; i += 1
                while i < len(s) and d:
                    d += (s[i] == '{') - (s[i] == '}'); i += 1
                continue
            j = s.index('}', i)
            out.append((tuple(stack), head, s[i+1:j])); i = j + 1; continue
        if c == '}':
            if stack: stack.pop()
            buf = ''; i += 1; continue
        buf += c; i += 1
    return out

def prefix(sel):
    parts = []
    for p in [x.strip() for x in sel.split(',') if x.strip()]:
        if p.startswith(':root'): return None
        if p.startswith('html'): parts.append(P + p[4:]); continue
        parts.append(f'{P} {p}')
    return ',\n'.join(parts)

emitted, skipped = [], []
for f in FILES:
    if f == 'editorial.css': continue  # géré à la main (deux variantes de variables)
    s = strip_comments(open(os.path.join(ROOT, f), encoding='utf-8').read())
    for media, sel, body in rules(s):
        if '.admin' in sel: continue
        decls = [d.strip() for d in body.split(';') if ':' in d]
        props = {}
        for d in decls:
            k, v = d.split(':', 1); props.setdefault(k.strip().lower(), []).append(v.strip())
        bg_vals = props.get('background', []) + props.get('background-color', [])
        bg = None
        for v in bg_vals:
            if 'gradient' in v or 'color-mix' in v or 'url(' in v:
                skipped.append(f'{f}: {sel} {{ background: {v} }}'); continue
            col = first_color(v)
            if col and col[3] >= 0.5: bg = col
        inter = bool(INTERACTIVE.search(sel))
        new = []
        mode = 'text'
        if bg is not None:
            L = lum(bg)
            if L > 0.55:
                if inter: mode = 'keep-light'
                else: new.append(f'background: {SURFACE}')
            elif L < 0.05 and inter and not STRUCTURAL.search(sel):
                new.append(f'background: {GOLD}'); mode = 'gold'
        for k in ('color', '-webkit-text-fill-color'):
            for v in props.get(k, []):
                if 'color-mix' in v: skipped.append(f'{f}: {sel} {{ {k}: {v} }}'); continue
                col = first_color(v)
                if not col: continue
                L = lum(col)
                if mode == 'keep-light':
                    if L < 0.25: new.append(f'{k}: {GREEN}')
                elif mode == 'gold':
                    new.append(f'{k}: {GREEN}')
                elif L < 0.05: new.append(f'{k}: {WHITE}')
                elif L < 0.25: new.append(f'{k}: {MUTED}')
        if mode == 'gold' and not props.get('color'): new.append(f'color: {GREEN}')
        if mode != 'keep-light':
            for k in ('border','border-color','border-top','border-bottom','border-left','border-right','border-top-color','border-bottom-color','outline-color','fill','stroke','text-decoration-color'):
                for v in props.get(k, []):
                    if 'color-mix' in v: continue
                    changed = v; hit = False
                    for m in TOKEN_RE.finditer(v):
                        col = parse_color(m.group(0))
                        if col and lum(col) < 0.25:
                            repl = WHITE if col[3] >= 0.99 else f'rgb(255 255 255 / {max(0.18, round(col[3]*0.9, 2))})'
                            changed = changed.replace(m.group(0), repl); hit = True
                    if hit: new.append(f'{k}: {changed}')
        if new:
            ps = prefix(sel)
            if ps is None: continue
            block = f'{ps} {{ ' + '; '.join(dict.fromkeys(new)) + '; }'
            for mq in reversed(media): block = f'{mq} {{\n{block}\n}}'
            emitted.append((f, block))

out = []
cur = None
for f, b in emitted:
    if f != cur: out.append(f'\n/* --- d’après {f} --- */'); cur = f
    out.append(b)
open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'theme-vert.generated.css'),'w',encoding='utf-8').write('\n'.join(out) + '\n')
print('règles émises :', len(emitted))
print('\n'.join(skipped))
