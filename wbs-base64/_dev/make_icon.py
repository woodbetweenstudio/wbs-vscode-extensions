from PIL import Image, ImageDraw, ImageFont
S = 128 * 8
im = Image.new('RGBA', (S, S), (0, 0, 0, 0))
bg = Image.new('RGBA', (S, S))
bd = ImageDraw.Draw(bg)
top, bot = (36, 74, 60), (18, 36, 30)
for y in range(S):
    t = y / S
    bd.line([0, y, S, y], fill=tuple(int(top[i] * (1 - t) + bot[i] * t) for i in range(3)) + (255,))
mask = Image.new('L', (S, S), 0)
ImageDraw.Draw(mask).rounded_rectangle([16, 16, S - 16, S - 16], radius=int(S * 0.22), fill=255)
im.paste(bg, (0, 0), mask)
d = ImageDraw.Draw(im)
GOLD = (214, 178, 94)
d.rounded_rectangle([16, 16, S - 16, S - 16], radius=int(S * 0.22), outline=GOLD, width=int(S * 0.022))
f = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf', int(S * 0.30))
txt = 'B64'
tw = d.textlength(txt, font=f)
d.text(((S - tw) / 2, S * 0.17), txt, font=f, fill=(244, 240, 230))
# encode / decode arrows
y1, y2 = S * 0.66, S * 0.78
x0, x1 = S * 0.24, S * 0.76
w = int(S * 0.035)
d.line([x0, y1, x1 - S * 0.05, y1], fill=(137, 209, 133), width=w)
d.polygon([(x1, y1), (x1 - S * 0.07, y1 - S * 0.045), (x1 - S * 0.07, y1 + S * 0.045)], fill=(137, 209, 133))
d.line([x0 + S * 0.05, y2, x1, y2], fill=GOLD, width=w)
d.polygon([(x0, y2), (x0 + S * 0.07, y2 - S * 0.045), (x0 + S * 0.07, y2 + S * 0.045)], fill=GOLD)
im.resize((128, 128), Image.LANCZOS).save('media/icon.png')
