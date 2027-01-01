from PIL import Image
import os
src = Image.open('apple-touch-icon.png').convert('RGBA')
for size in (192, 512):
    canvas = Image.new('RGBA', (size, size), (219, 208, 186, 255))
    fg = int(round(size * 0.78))
    s = src.resize((fg, fg), Image.LANCZOS)
    off = (size - fg) // 2
    canvas.paste(s, (off, off), s)
    canvas.convert('RGB').save('icon-%d.png' % size, optimize=True)
    print('ok', size)
