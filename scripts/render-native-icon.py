"""Regenerate the bundled Orla icon (requires Inkscape and Pillow)."""
from pathlib import Path
from subprocess import run
from tempfile import TemporaryDirectory

from PIL import Image

ICONS = Path(__file__).resolve().parents[1] / "src-tauri" / "icons"
SIZES = (16, 24, 32, 48, 64, 128, 256)


def main():
    with TemporaryDirectory() as temp:
        frames = {}
        for size in SIZES:
            target = Path(temp) / f"orla-{size}.png"
            run(
                [
                    "inkscape", str(ICONS / "orla-glass.svg"),
                    f"--export-filename={target}",
                    f"--export-width={size}", f"--export-height={size}",
                ],
                check=True,
            )
            with Image.open(target) as image:
                frames[size] = image.convert("RGBA")
        frames[256].save(ICONS / "icon.png", format="PNG", optimize=True)
        frames[256].save(
            ICONS / "icon.ico", format="ICO",
            sizes=[(size, size) for size in SIZES],
            append_images=[frames[size] for size in SIZES[:-1]],
        )
    with Image.open(ICONS / "icon.ico") as icon:
        assert icon.ico.sizes() == {(size, size) for size in SIZES}
        for size in SIZES:
            pixels = icon.ico.getimage((size, size)).convert("RGBA")
            low, high = pixels.getchannel("A").getextrema()
            assert low <= 4 and high == 255
    with Image.open(ICONS / "icon.png") as icon:
        assert icon.mode == "RGBA" and icon.size == (256, 256)


if __name__ == "__main__":
    main()
