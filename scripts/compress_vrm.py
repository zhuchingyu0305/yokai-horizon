#!/usr/bin/env python3
"""Shrink a VRM (glTF binary) by re-encoding its textures as WebP.

  python3 scripts/compress_vrm.py character/akari.vrm public/assets/characters/akari.webp.vrm

Colour textures become lossy WebP (quality 90, alpha kept), normal maps lossless WebP, and the
VRM meta thumbnail (never shown in the game) a 128 px PNG. Textures then use the glTF extension
EXT_texture_webp, which three's GLTFLoader reads natively. Geometry, bones, expressions, spring
bones and MToon settings are copied unchanged. The source file is left as it is.
"""
import io, json, struct, sys
from PIL import Image

QUALITY = 90


def read_glb(path):
    data = open(path, 'rb').read()
    magic, version, _ = struct.unpack('<4sII', data[:12])
    assert magic == b'glTF' and version == 2, 'not a glTF 2 binary'
    offset, gltf, binary = 12, None, b''
    while offset < len(data):
        length, kind = struct.unpack('<I4s', data[offset:offset + 8])
        chunk = data[offset + 8:offset + 8 + length]
        if kind == b'JSON': gltf = json.loads(chunk)
        elif kind == b'BIN\x00': binary = chunk
        offset += 8 + length
    return gltf, binary


def write_glb(path, gltf, binary):
    text = json.dumps(gltf, separators=(',', ':')).encode()
    text += b' ' * (-len(text) % 4)
    binary += b'\x00' * (-len(binary) % 4)
    total = 12 + 8 + len(text) + 8 + len(binary)
    with open(path, 'wb') as out:
        out.write(struct.pack('<4sII', b'glTF', 2, total))
        out.write(struct.pack('<I4s', len(text), b'JSON')); out.write(text)
        out.write(struct.pack('<I4s', len(binary), b'BIN\x00')); out.write(binary)


def texture_roles(gltf):
    """Image index -> set of material slots (normalTexture, baseColorTexture, ...) that use it."""
    roles = {}
    def walk(node, key=''):
        if isinstance(node, dict):
            if key.endswith('Texture') and isinstance(node.get('index'), int):
                roles.setdefault(gltf['textures'][node['index']]['source'], set()).add(key)
            for k, v in node.items(): walk(v, k)
        elif isinstance(node, list):
            for v in node: walk(v, key)
    walk(gltf.get('materials', []))
    return roles


def main(source, target):
    gltf, binary = read_glb(source)
    views, roles = gltf['bufferViews'], texture_roles(gltf)
    thumbnail = gltf.get('extensions', {}).get('VRMC_vrm', {}).get('meta', {}).get('thumbnailImage')
    blobs = {}
    for index, image in enumerate(gltf['images']):
        view = views[image['bufferView']]
        start = view.get('byteOffset', 0)
        raw = binary[start:start + view['byteLength']]
        picture = Image.open(io.BytesIO(raw))
        out = io.BytesIO()
        if index == thumbnail:
            picture.thumbnail((128, 128)); picture.save(out, 'PNG', optimize=True); mime = 'image/png'
        elif picture.size[0] <= 8:
            blobs[index] = (raw, image['mimeType']); continue  # 8 px placeholder swatches
        else:
            lossless = 'normalTexture' in roles.get(index, ())
            if picture.mode not in ('RGB', 'RGBA'): picture = picture.convert('RGBA')
            picture.save(out, 'WEBP', lossless=lossless, quality=100 if lossless else QUALITY, method=6, exact=True)
            mime = 'image/webp'
        blob = out.getvalue()
        blobs[index] = (blob, mime) if len(blob) < len(raw) else (raw, image['mimeType'])

    # Rebuild the binary chunk: every non-image view copied as is, image views replaced.
    image_views = {image['bufferView']: index for index, image in enumerate(gltf['images'])}
    packed = bytearray()
    for number, view in enumerate(views):
        if number in image_views: chunk = blobs[image_views[number]][0]
        else:
            start = view.get('byteOffset', 0); chunk = binary[start:start + view['byteLength']]
        packed += b'\x00' * (-len(packed) % 4)
        view['byteOffset'] = len(packed); view['byteLength'] = len(chunk); view['buffer'] = 0
        packed += chunk
    gltf['buffers'] = [{'byteLength': len(packed)}]

    webp = set()
    for index, image in enumerate(gltf['images']):
        image['mimeType'] = blobs[index][1]
        if blobs[index][1] == 'image/webp': webp.add(index)
    for texture in gltf['textures']:
        if texture['source'] in webp:
            texture.setdefault('extensions', {})['EXT_texture_webp'] = {'source': texture.pop('source')}
    if webp:
        for key in ('extensionsUsed', 'extensionsRequired'):
            gltf.setdefault(key, [])
            if 'EXT_texture_webp' not in gltf[key]: gltf[key].append('EXT_texture_webp')
    write_glb(target, gltf, bytes(packed))
    before, after = len(open(source, 'rb').read()), len(open(target, 'rb').read())
    print(f'{source}: {before/1e6:.1f} MB -> {target}: {after/1e6:.1f} MB ({len(webp)} WebP textures)')


if __name__ == '__main__':
    if len(sys.argv) != 3: sys.exit(__doc__)
    main(sys.argv[1], sys.argv[2])
