"""Poster.psd의 스캔 텍스처(img0001, 스크린 블렌드)를 원본 위치 그대로 각 레이어에 입혀 assets/로 내보냅니다.

흰 바탕 위의 스크린 블렌드는 레이어별로 나눠 입혀도 결과가 같습니다:
  1 - (1-T)·a·(1-H)  ==  a·(1 - (1-T)(1-H)) + (1-a)·1
그래서 웹에서 레이어를 따로 움직여도 포스터와 같은 질감이 유지됩니다.

    python -I tools/bake.py <so 폴더> <assets 폴더> <PSD 폴더>

<so 폴더>에는 tools/so.py로 뽑은 Poster_17_img0001_render.png가 있어야 합니다.
필요: pip install psd-tools numpy Pillow
"""
import os
import sys

import numpy as np
from PIL import Image
from psd_tools import PSDImage

Image.MAX_IMAGE_PIXELS = None
SO, OUT, D = sys.argv[1:4]
psd = PSDImage.open(D + '/Poster.psd')

tex = np.asarray(Image.open(SO + '/Poster_17_img0001_render.png').convert('RGBA')).astype(np.float32) / 255
PAD = 700
tex = np.pad(tex, ((PAD, PAD), (PAD, PAD), (0, 0)), mode='reflect')  # 스캔이 짧은 곳은 거울처럼 이어 붙임
TX, TY = -4483 - PAD, -1987 - PAD  # img0001 레이어의 포스터상 위치
th, tw = tex.shape[:2]
tsrc = tex[..., :3] * tex[..., 3:4]  # 투명한 곳은 효과 없음


def tex_region(x0, y0, w, h):
    out = np.zeros((h, w, 3), np.float32)
    sx0, sy0 = x0 - TX, y0 - TY
    ax0, ay0 = max(0, sx0), max(0, sy0)
    ax1, ay1 = min(tw, sx0 + w), min(th, sy0 + h)
    if ax1 > ax0 and ay1 > ay0:
        out[ay0 - sy0:ay1 - sy0, ax0 - sx0:ax1 - sx0] = tsrc[ay0:ay1, ax0:ax1]
    return out


def bake(layer, name, scale):
    im = np.asarray(layer.composite().convert('RGBA')).astype(np.float32) / 255
    x0, y0, _, _ = layer.bbox
    h, w = im.shape[:2]
    rgb = 1 - (1 - im[..., :3]) * (1 - tex_region(x0, y0, w, h))
    img = Image.fromarray((np.dstack([rgb, im[..., 3:4]]) * 255 + .5).clip(0, 255).astype(np.uint8), 'RGBA')
    if scale != 1:
        img = img.resize((round(w * scale), round(h * scale)), Image.LANCZOS)
    img.save(f'{OUT}/{name}.webp', 'WEBP', quality=88, method=6)
    print(name, layer.bbox, img.size, os.path.getsize(f'{OUT}/{name}.webp') // 1024, 'KB')


L = list(psd)  # 아래 → 위 순서
bake(L[5], 'haze', .5)            # Layer 1 (빛 번짐, 웹에서 불투명도 .45)
bake(L[6], 'cone', .5)            # Vector Smart Object copy (원뿔)
bake(L[3], 'title-blur', .6)
bake(L[4], 'title', 1)
bake(L[15], 'gwanseong-blur', 1)
bake(L[16], 'gwanseong', 1)
bake(L[13], 'label-now', 1)
bake(L[14], 'label-time', 1)
bake(L[10], 'arc', 1)
