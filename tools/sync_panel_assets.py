"""临时工具：编辑器失焦时不自动重新导入，手动同步 library 缓存与 meta。
定位完成后删除。仅处理 4 个面板图（尺寸已与节点对齐，无需 trim）。
"""
import json
import os
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
IMG_DIR = os.path.join(ROOT, 'assets/resources/images')
LIB_DIR = os.path.join(ROOT, 'library')

PANELS = ['panel_score', 'panel_status', 'panel_result', 'badge_trump']


def find_sub(uuid, importer):
    d = os.path.join(LIB_DIR, uuid[0:2], uuid)
    if importer == 'sprite-frame':
        d += '@f9941'
    p = d + '.json'
    if os.path.exists(p):
        return p, json.load(open(p, encoding='utf-8'))
    return None, None


def sync(name):
    meta_path = os.path.join(IMG_DIR, name + '.png.meta')
    meta = json.load(open(meta_path, encoding='utf-8'))
    uuid = meta['uuid']
    w, h = Image.open(os.path.join(IMG_DIR, name + '.png')).size

    # 1) 找 sprite-frame subMeta，重算为无 trim 的全尺寸
    for sid, sm in meta['subMetas'].items():
        if sm.get('importer') != 'sprite-frame':
            continue
        u = sm['userData']
        u['trimX'] = 0
        u['trimY'] = 0
        u['offsetX'] = 0
        u['offsetY'] = 0
        u['width'] = w
        u['height'] = h
        u['rawWidth'] = w
        u['rawHeight'] = h
        u['trimType'] = 'none'
        u['vertices'] = {
            'rawPosition': [-w/2, -h/2, 0, w/2, -h/2, 0, -w/2, h/2, 0, w/2, h/2, 0],
            'indexes': [0, 1, 2, 2, 1, 3],
            'uv': [0, h, w, h, 0, 0, w, 0],
            'nuv': [0, 0, 1, 0, 0, 1, 1, 1],
            'minPos': [-w/2, -h/2, 0],
            'maxPos': [w/2, h/2, 0],
        }

    json.dump(meta, open(meta_path, 'w', encoding='utf-8'), ensure_ascii=False, indent=2)

    # 2) 覆盖 library 里的原图缓存
    src = os.path.join(IMG_DIR, name + '.png')
    dst = os.path.join(LIB_DIR, uuid[0:2], uuid + '.png')
    if os.path.exists(dst):
        Image.open(src).save(dst)

    # 3) 同步 library 里的 sprite-frame 导入 JSON
    p, data = find_sub(uuid, 'sprite-frame')
    if data and 'content' in data:
        c = data['content']
        c['rect'] = {'x': 0, 'y': 0, 'width': w, 'height': h}
        c['offset'] = {'x': 0, 'y': 0}
        c['originalSize'] = {'width': w, 'height': h}
        c['vertices'] = {
            'rawPosition': [-w/2, -h/2, 0, w/2, -h/2, 0, -w/2, h/2, 0, w/2, h/2, 0],
            'indexes': [0, 1, 2, 2, 1, 3],
            'uv': [0, h, w, h, 0, 0, w, 0],
            'nuv': [0, 0, 1, 0, 0, 1, 1, 1],
            'minPos': [-w/2, -h/2, 0],
            'maxPos': [w/2, h/2, 0],
        }
        json.dump(data, open(p, 'w', encoding='utf-8'), ensure_ascii=False, indent=2)

    print(f'{name}: {w}x{h} synced')


for n in PANELS:
    sync(n)
