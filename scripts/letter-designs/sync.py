# 가정통신문 틀 목록(letter-designs.js)을 다시 만든다.
#   python3 scripts/letter-designs/sync.py <캔버스폴더> letter-designs.js
# <캔버스폴더>: 원장님 캔버스 「서신어린이집 예시 디자인」의 project/ 파일들(canvas.json + *.dc.html)을 받아 둔 곳.
# 캔버스에 새 페이지·새 안이 더해지면 그 파일들만 다시 받아 이 스크립트를 돌리면 된다.
#   - 안 번호와 이름은 캔버스 보드 제목("62안 ...")에서, 묶음 이름은 캔버스 페이지 이름에서 가져온다.
#   - A4(794×1123) 페이지는 캔버스 순서대로 앞에, 나머지 페이지는 최근 것부터 뒤에, 부모교육자료(부모 1~)는 맨 뒤.
import json, os, re, sys, subprocess, tempfile
here = os.path.dirname(os.path.abspath(__file__))
src, out = sys.argv[1], sys.argv[2]
canvas = json.load(open(os.path.join(src, 'canvas.json'), encoding='utf-8'))
pages = [p['id'] for p in canvas['pages']]
pname = {p['id']: p['name'] for p in canvas['pages']}
items = []
for name, b in canvas['boards'].items():
    m = re.match(r'(\d+)안\s*(.*)', b.get('title', ''))
    path = os.path.join(src, name)
    if not m or not os.path.exists(path): continue
    h = open(path, encoding='utf-8').read()
    body = re.search(r'</helmet>\s*(.*?)\s*</x-dc>', h, re.S).group(1).strip()
    st = re.match(r'<div style="([^"]*)"', body).group(1)
    w = int(re.search(r'(?<![-\w])width:\s*(\d+)px', st).group(1)); hh = int(re.search(r'(?<![-\w])height:\s*(\d+)px', st).group(1))
    no = int(m.group(1))
    it = dict(id=name.replace('.dc.html', ''), no=no, label=f'{no}안', name=m.group(2), page=b['page'], w=w, h=hh, html=body)
    if it['id'] == 'ParentEdu': it['both'] = True   # 14안은 부모교육자료 칸에도 보인다
    items.append(it)
a4 = [p for p in pages if any(i['page'] == p and i['w'] == 794 for i in items)]
rest = [p for p in reversed(pages) if p not in a4]
order = a4 + rest
groups = []
for p in order:
    nos = [i['no'] for i in items if i['page'] == p]
    if not nos: continue
    groups.append(dict(key=p, title=f"{pname[p]} · {min(nos)}~{max(nos)}안"))
items.sort(key=lambda i: (order.index(i['page']), i['no']))
with tempfile.TemporaryDirectory() as t:
    subprocess.run([sys.executable, '-I', os.path.join(here, 'parent_edu.py'), os.path.join(t, 'edu.json')], check=True)
    edu = json.load(open(os.path.join(t, 'edu.json'), encoding='utf-8'))
groups.append(dict(key='edu', title=f'부모교육자료 · 가정통신문 2쪽 (부모 1~{len(edu)})'))
for e in edu: e['page'] = 'edu'; e['edu'] = True; e.pop('group', None)
for i in items: i.pop('group', None)
allitems = items + edu
for i in allitems:   # 위험한 것이 섞이지 않았는지 (서버 safeHtml과 같은 기준의 큰 줄기)
    assert '<script' not in i['html'].lower() and not re.search(r'\son[a-z]+\s*=', i['html'], re.I), i['id']
js = '// 가정통신문 틀 목록. scripts/letter-designs/sync.py 가 만든다 (손으로 고치지 않기).\n'
js += '// 원장님 캔버스의 안(1~' + str(max(i['no'] for i in items)) + '안) + 부모교육자료(부모 1~' + str(len(edu)) + '). 놀이터 화면의 「새 틀 올리기」로 더한 틀은 서버에 따로 있다.\n'
js += 'window.LETTER_GROUPS = ' + json.dumps(groups, ensure_ascii=False) + ';\n'
js += 'window.LETTER_DESIGNS = [\n' + ',\n'.join(json.dumps(i, ensure_ascii=False) for i in allitems) + '\n];\n'
open(out, 'w', encoding='utf-8').write(js)
print(len(items), 'canvas +', len(edu), 'edu;', [g['title'] for g in groups])
