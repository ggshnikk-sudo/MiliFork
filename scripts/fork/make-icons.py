"""Draws the MiliFork icon set from one geometry, so every size matches."""

from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "brand"

S = 4
SIZE = 1024 * S
BG = "#10182B"
EDGE = "#2DD4BF"
GLYPH = "#F4F7FB"
DEEP = "#0A101E"


def tile(cut: int) -> list[tuple[int, int]]:
    n = SIZE
    return [
        (cut, 0), (n - cut, 0), (n, cut), (n, n - cut),
        (n - cut, n), (cut, n), (0, n - cut), (0, cut),
    ]


def box(x: int, y: int, w: int, h: int) -> list[tuple[int, int]]:
    return [(x, y), (x + w, y), (x + w, y + h), (x, y + h)]


def draw_logo() -> Image.Image:
    img = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)

    d.polygon(tile(196 * S), fill=EDGE)
    d.polygon(tile(232 * S), fill=BG)

    d.polygon(box(410 * S, 196 * S, 204 * S, 70 * S), fill=DEEP)
    d.polygon(box(410 * S, 758 * S, 204 * S, 70 * S), fill=DEEP)

    d.polygon(box(262 * S, 286 * S, 96 * S, 250 * S), fill=GLYPH)
    d.polygon(box(464 * S, 220 * S, 96 * S, 316 * S), fill=GLYPH)
    d.polygon(box(666 * S, 286 * S, 96 * S, 250 * S), fill=GLYPH)
    d.polygon(box(262 * S, 510 * S, 500 * S, 96 * S), fill=GLYPH)
    d.polygon(
        [
            (430 * S, 606 * S), (594 * S, 606 * S),
            (568 * S, 830 * S), (456 * S, 830 * S),
        ],
        fill=GLYPH,
    )

    d.polygon(box(464 * S, 510 * S, 96 * S, 96 * S), fill=BG)
    d.polygon(box(498 * S, 544 * S, 28 * S, 28 * S), fill=EDGE)

    return img.resize((1024, 1024), Image.Resampling.LANCZOS)


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    logo = draw_logo()
    logo.save(OUT / "icon.png")

    sizes = [(1024, 1024), (512, 512), (256, 256), (128, 128), (64, 64), (32, 32), (16, 16)]
    frames = [logo.resize(size, Image.Resampling.LANCZOS) for size in sizes]
    frames[0].save(OUT / "icon.ico", sizes=sizes)
    frames[0].save(OUT / "icon.icns")

    print(f"wrote {OUT / 'icon.png'}, {OUT / 'icon.ico'}, {OUT / 'icon.icns'}")


if __name__ == "__main__":
    main()
