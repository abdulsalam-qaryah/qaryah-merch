# Builds tools/demo/demo.html: the real UI (claude-artifact/app.html) on top of an offline mock backend
# (tools/demo/mock-runtime.js) seeded with data/seed branches and generated demo activity.
# Usage: python3 tools/demo/build_demo.py && python3 -m http.server 8000   then open
#        http://localhost:8000/tools/demo/demo.html?as=admin&lang=en   (as = admin | ali | mahmoud | rubel | abdullah | saeed | yousef)
import glob, json, os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(ROOT, 'tools'))
src = open(os.path.join(ROOT, 'claude-artifact/app.html'), encoding='utf-8').read()
seed = {'branches': {}, 'regions': {}}
for f in sorted(glob.glob(os.path.join(ROOT, 'data/seed/*.json'))):
    k = os.path.basename(f)[:-5]
    d = json.load(open(f, encoding='utf-8'))
    if k.startswith('r-'): seed['regions'][k[2:]] = d
    else: seed['branches'][k] = d
open(os.path.join(ROOT, 'tools/demo/demo-seed.js'), 'w', encoding='utf-8').write('window.DEMO_SEED=' + json.dumps(seed, ensure_ascii=False) + ';\n')
i = src.index('<div id="app"></div>')
head, body = src[:i], src[i:]
cdn = '<script src="https://cdn.jsdelivr.net/npm/htm@3.1.1/preact/standalone.umd.js"></script>'
body = body.replace(cdn, cdn + '\n<script src="demo-seed.js"></script>\n<script src="mock-runtime.js"></script>')
doc = ('<!doctype html>\n<html lang="ar" dir="rtl">\n<head>\n<meta charset="utf-8">\n'
       '<meta name="viewport" content="width=device-width,initial-scale=1">\n<title>Qaryah Merch (offline demo)</title>\n'
       '<style>:root{color-scheme:light}body{margin:0;font-size:14px}img{max-width:100%}[hidden]{display:none!important}</style>\n'
       + head + '</head>\n<body>\n' + body + '\n</body>\n</html>\n')
open(os.path.join(ROOT, 'tools/demo/demo.html'), 'w', encoding='utf-8').write(doc)
print('tools/demo/demo.html', len(doc))
