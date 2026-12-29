"""Draws the Windows installer's pictures from draw.html into sidebar.bmp and header.bmp.
Needs Windows with Edge, and Pillow:  python src-tauri/installer/draw.py"""
import pathlib, subprocess, tempfile
from PIL import Image

EDGE = r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
here = pathlib.Path(__file__).resolve().parent
with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp:
    shot = pathlib.Path(tmp, "art.png")
    # Twice the size it is shown at, for screens with larger text.
    subprocess.run([EDGE, "--headless=new", f"--user-data-dir={tmp}", "--force-device-scale-factor=2", "--allow-file-access-from-files",
                    "--hide-scrollbars", "--window-size=600,700", f"--screenshot={shot}", (here / "draw.html").as_uri()], check=True, stderr=subprocess.DEVNULL)
    art = Image.open(shot).convert("RGB")
    art.crop((0, 0, 328, 628)).save(here / "sidebar.bmp")
    art.crop((0, 800, 300, 914)).save(here / "header.bmp")
