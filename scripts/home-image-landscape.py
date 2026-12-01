"""The front-page picture for a landscape app (Road to Nordkapp): the game screen from an approved store
screenshot (without the headline), in a landscape phone frame, as WebP with transparent corners.
Usage (needs Pillow): python3 scripts/home-image-landscape.py <store screenshot.png> <out.webp>
Road to Nordkapp: road-to-nordkapp/butikkbilder/1.1/App Store/iPhone 6,9 tommer/en/01 - Finnmark.png → apps/road-to-nordkapp/home.webp
"""
import sys
from PIL import Image, ImageDraw

SRC, OUT = sys.argv[1], sys.argv[2]
WIDTH, BEZEL, RADIUS = 960, 22, 40  # screen width in the picture, frame thickness, screen corner radius (px)
FRAME = (17, 19, 22, 255)  # the phone's black frame (part of the picture, the same in light and dark mode)

im = Image.open(SRC).convert('RGB')
bg = im.getpixel((5, im.height // 2))
far = lambda p: sum(abs(a - b) for a, b in zip(p, bg)) > 60
y, x = im.height * 3 // 4, im.width // 2
xs = [i for i in range(im.width) if far(im.getpixel((i, y)))]
ys = [i for i in range(im.height // 5, im.height) if far(im.getpixel((x, i)))]
screen = im.crop((xs[0] + 2, ys[0] + 2, xs[-1] - 1, ys[-1] - 1))
screen = screen.resize((WIDTH, round(WIDTH * screen.height / screen.width)), Image.LANCZOS)

w, h = screen.width + 2 * BEZEL, screen.height + 2 * BEZEL
out = Image.new('RGBA', (w, h), (0, 0, 0, 0))
ImageDraw.Draw(out).rounded_rectangle((0, 0, w - 1, h - 1), RADIUS + BEZEL, fill=FRAME)
mask = Image.new('L', screen.size, 0)
ImageDraw.Draw(mask).rounded_rectangle((0, 0, screen.width - 1, screen.height - 1), RADIUS, fill=255)
out.paste(screen, (BEZEL, BEZEL), mask)
out.save(OUT, 'WEBP', quality=80, method=6)
print(OUT, out.size)
