"""Optional authoring step. Regular builds use the checked-in media directly."""
import argparse
import gzip
from io import BytesIO
from pathlib import Path

MEDIA = Path('media')


def save(name, data):
    output = MEDIA / name
    if not output.exists() or output.read_bytes() != data:
        output.write_bytes(data)
    print(f'{len(data)/1024:7.0f} KiB  {output}')


def binary(path):
    save(path.name + '.gz', gzip.compress(path.read_bytes(), compresslevel=9, mtime=0))


def micro_tile(image, size):
    # Keep the original texel pitch. Cross-fade opposite edges of the
    # stochastic material maps to form a smaller, seamless repeat.
    from PIL import Image
    if image.width == size:
        return image
    if size == 512:  # twill repeats every 64 texels
        return image.crop((0, 0, size, size))
    margin = 64
    mask = Image.linear_gradient('L').resize((size + margin, margin))
    tile = image.crop((0, 0, size + margin, size + margin))
    for _ in range(2):
        tile.paste(tile.crop((0, 0, tile.width, margin)), (0, size), mask.crop((0, 0, tile.width, margin)))
        tile = tile.crop((0, margin, tile.width, size+margin)).transpose(Image.Transpose.TRANSPOSE)
    return tile


def texture(path):
    from PIL import Image
    name = path.stem
    im = Image.open(path)
    # Clear authoring metadata without changing the pixel layout.
    im.load()
    im.info.clear()
    out = BytesIO()
    if name in ('paint_4k', 'twill_2k', 'rubber_2k'):
        size = 512 if name == 'twill_2k' else 1024
        im = micro_tile(im, size)
        im.save(out, 'JPEG', quality=94, subsampling=0, optimize=True)
        save(name + '.jpg', out.getvalue())
        return
    if '_nor_gl_' in name or '_arm_' in name:
        # Independent RGB channels. Never subsample normals or packed maps.
        im.save(out, 'JPEG', quality=78, subsampling=0, optimize=True)
        suffix = '.jpg'
    elif name == 'brush_2k':
        # The lathe pattern has just six horizontal frequencies. Preserve
        # all 2048 vertical rows (the fine machining grooves).
        im.resize((256, im.height), Image.Resampling.LANCZOS).save(
            out, 'JPEG', quality=96, subsampling=0, optimize=True)
        suffix = '.jpg'
    elif name == 'kloofendal_sky_4k':
        im.save(out, 'JPEG', quality='keep', optimize=True)
        suffix = '.jpg'
    else:
        im.save(out, 'WEBP', quality=83 if path.suffix=='.png' else 80, method=5)
        suffix = '.webp'
    save(name + suffix, out.getvalue())


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--models-only', action='store_true')
    args = parser.parse_args()
    MEDIA.mkdir(exist_ok=True)
    binary(Path('vq07.glb'))
    binary(Path('assets/rivals.glb'))
    if not args.models_only:
        binary(Path('assets/zwartkops_start_afternoon_2k.hdr'))
        for asset in sorted(Path('assets').iterdir()):
            if asset.suffix in ('.png', '.jpg'):
                texture(asset)
