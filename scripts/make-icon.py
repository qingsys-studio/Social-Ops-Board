from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
BUILD = ROOT / "build"
PUBLIC = ROOT / "public"


def draw_icon(size=1024):
    scale = size / 1024
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)

    def box(values):
        return tuple(int(v * scale) for v in values)

    draw.rounded_rectangle(box((64, 64, 960, 960)), radius=int(220 * scale), fill=(15, 111, 104, 255))
    for tile in ((176, 176, 480, 480), (544, 176, 848, 480), (176, 544, 480, 848), (544, 544, 848, 848)):
        draw.rounded_rectangle(box(tile), radius=max(2, int(72 * scale)), fill=(231, 246, 244, 255))
    draw.ellipse(box((700, 220, 780, 300)), fill=(224, 160, 74, 255))
    draw.ellipse(box((588, 700, 668, 780)), fill=(26, 168, 156, 255))
    return img


def main():
    BUILD.mkdir(exist_ok=True)
    master = draw_icon(1024)
    master.save(BUILD / "icon.png", "PNG")
    master.resize((512, 512), Image.Resampling.LANCZOS).save(PUBLIC / "icon.png", "PNG")
    master.resize((32, 32), Image.Resampling.LANCZOS).save(PUBLIC / "favicon-32.png", "PNG")

    ico_sizes = [(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)]
    master.save(BUILD / "icon.ico", format="ICO", sizes=ico_sizes)
    master.save(PUBLIC / "favicon.ico", format="ICO", sizes=[(16, 16), (32, 32), (48, 48)])

    preview = Image.new("RGBA", (320, 160), (232, 237, 241, 255))
    for icon, pos in (
        (master.resize((128, 128), Image.Resampling.LANCZOS), (16, 16)),
        (master.resize((48, 48), Image.Resampling.LANCZOS), (168, 24)),
        (master.resize((32, 32), Image.Resampling.LANCZOS), (232, 32)),
        (master.resize((16, 16), Image.Resampling.LANCZOS), (280, 40)),
    ):
        preview.paste(icon, pos, icon)
    preview.save(BUILD / "icon-preview.png", "PNG")
    print("wrote icons")


if __name__ == "__main__":
    main()
