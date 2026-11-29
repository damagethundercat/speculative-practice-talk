"""PSD의 스마트 오브젝트를 뽑아냅니다.

각 스마트 오브젝트마다 (1) 원본 임베드 파일(pdf/psb 등)과 (2) PSD에 보이는 그대로의 렌더 PNG를 저장합니다.

    python -I tools/so.py <출력폴더> Poster.psd P2.psd P3.psd P4.psd

필요: pip install psd-tools
"""
import os
import re
import sys

from psd_tools import PSDImage

out = sys.argv[1]
os.makedirs(out, exist_ok=True)
for p in sys.argv[2:]:
    psd = PSDImage.open(p)
    base = os.path.basename(p)[:-4]
    for i, l in enumerate(psd):
        if l.kind != 'smartobject':
            continue
        so = l.smart_object
        name = re.sub(r'[^\w°가-힣]+', '_', l.name)
        fn = f"{out}/{base}_{i:02d}_{name}"
        try:
            open(fn + '.' + so.filetype, 'wb').write(so.data)
        except Exception as e:
            print('data err', e)
        try:
            l.composite().save(fn + '_render.png')
        except Exception as e:
            print('render err', l.name, e)
        print(base, i, l.name, so.filetype, len(so.data), l.bbox,
              str(l.blend_mode).split('.')[-1], l.opacity)
