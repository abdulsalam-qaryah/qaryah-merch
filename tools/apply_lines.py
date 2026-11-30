#!/usr/bin/env python3
"""Apply a line (region) change file from data/changes/ to data/seed and write a Supabase SQL patch.

Usage: python3 tools/apply_lines.py data/changes/2026-11-30_lines.json supabase/8_lines_2026_11_30.sql

Rules:
- A branch id is <chainKey>-<code> (same as data/seed).
- "add" to a line: a new branch is created in that region; an existing branch is moved to that region.
  Existing branches keep their name, merchUid, visitDays and history; only the region/rep (and the
  district when the branch moves region) change.
- "remove" from a line: if the same branch is added to another line in the same file it is just moved;
  otherwise it is set inactive (موقوف), so history stays and it disappears from every picker.
The SQL is idempotent: new docs are inserted, existing docs are merged with `data || patch`.
Prints the patch list as JSON for loading into the Claude Artifact database too.
"""
import json, os, sys

KEY = {'بنده': 'panda', 'العثيم': 'othaim', 'الدانوب': 'danube', 'التميمي': 'tamimi'}
SEED = 'data/seed'
REG_AR = {'east': 'الشرق', 'north': 'الشمال', 'south': 'الجنوب', 'west': 'الغرب', 'central': 'الوسط'}

def bid(chain, code): return f"{KEY[chain]}-{code}"

def main(src, out_sql):
    ch = json.load(open(src, encoding='utf-8'))
    added = {}
    for reg in ('east', 'north', 'south', 'west', 'central'):
        for chain, code, area in ch.get(reg, {}).get('add', []):
            added[bid(chain, code)] = (reg, chain, code, area, ch[reg]['repName'])
    patches = []  # (id, patch, is_new)
    for i, (reg, chain, code, area, rep) in added.items():
        f = os.path.join(SEED, i + '.json')
        if os.path.exists(f):
            d = json.load(open(f, encoding='utf-8'))
            p = {}
            if d.get('regionId') != reg:
                p = {'regionId': reg, 'repName': rep, 'area': area, 'name': area,
                     'sourceRef': f"{ch['source']} · كان في خط {REG_AR.get(d.get('regionId'), d.get('regionId'))} ({d.get('name')})"}
            if d.get('active') is False: p['active'] = True
            if p: patches.append((i, p, False))
        else:
            patches.append((i, {'name': area, 'chain': chain, 'type': 'ماركت', 'code': code, 'city': 'الرياض',
                                'area': area, 'regionId': reg, 'repName': rep, 'merchUid': '', 'visitDays': [],
                                'mapUrl': '', 'contact': '', 'active': True, 'source': ch['source'],
                                'sourceRef': ch['title']}, True))
    for reg in ('east', 'north', 'south', 'west', 'central'):
        for chain, code in ch.get(reg, {}).get('remove', []):
            i = bid(chain, code)
            if i in added: continue
            if not os.path.exists(os.path.join(SEED, i + '.json')):
                print('skip remove, not found:', i, file=sys.stderr); continue
            patches.append((i, {'active': False, 'sourceRef': f"{ch['source']} · حُذف من خط {REG_AR[reg]}"}, False))
    # seed
    for i, p, new in patches:
        f = os.path.join(SEED, i + '.json')
        d = {} if new else json.load(open(f, encoding='utf-8'))
        d.update(p)
        json.dump(d, open(f, 'w', encoding='utf-8'), ensure_ascii=False)
    # sql
    q = lambda o: '$j$' + json.dumps(o, ensure_ascii=False) + '$j$::jsonb'
    lines = [f"-- {ch['title']}", '-- آمن لإعادة التشغيل. الفرع الجديد ينضاف، والموجود يتعدل فقط في الحقول المذكورة (يبقى المنسق والأيام والسجل).', 'begin;']
    for i, p, new in patches:
        lines.append(f"insert into public.docs (collection, id, data) values ('branches','{i}',{q(p)})\n"
                     f"  on conflict (collection, id) do update set data = public.docs.data || excluded.data, updated_at = now();")
    lines += ['commit;', '',
              "-- تحقق: select id, data->>'chain' chain, data->>'code' code, data->>'name' name, data->>'regionId' region, data->>'active' active from public.docs",
              "--   where collection='branches' and id in (" + ', '.join(f"'{i}'" for i, _, _ in patches) + ") order by region, id;"]
    open(out_sql, 'w', encoding='utf-8').write('\n'.join(lines) + '\n')
    print(json.dumps([{'id': i, 'patch': p, 'new': n} for i, p, n in patches], ensure_ascii=False, indent=1))

if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
