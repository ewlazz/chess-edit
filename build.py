"""src와 assets를 index.html 하나로 합칩니다.

python build.py            index.html
python build.py --single   인코더까지 넣은 chess-edit-tool.html도 만들기
"""
import base64
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
SRC = ROOT / "src"
ASSETS = ROOT / "assets"
PARTS = ["game", "scene", "grade", "opening", "throw", "idle", "moments", "alien", "render", "dance", "audio", "save", "songs", "works", "ui"]


def read(path):
    return path.read_text(encoding="utf-8")


def write(path, text):
    path.write_text(text, encoding="utf-8", newline="\n")
    print(path.name, f"{len(text) / 1024:.0f} KB")


def data_uri(path, mime):
    return f"data:{mime};base64," + base64.b64encode(path.read_bytes()).decode()


def assets_js():
    pieces = "".join(
        f"    {p.stem}: {json.dumps(data_uri(p, 'image/png'))},\n"
        for p in sorted((ASSETS / "pieces").glob("*.png"))
    )
    sounds = ",\n".join(
        f"  {k}: {json.dumps(data_uri(ASSETS / 'sounds' / f'{f}.mp3', 'audio/mpeg'))}"
        for k, f in (("queen", "the-queen"), ("rook", "the-rook"), ("bishop", "the-bishop"), ("knight", "the-knight"), ("gambit", "alien-gambit"), ("sting", "brilliant-effect"), ("brilliant", "brilliant-voice"), ("mine1", "my-gambit"), ("mine2", "my-legacy"), ("mine3", "my-precious"))
    )
    book = json.dumps(read(ASSETS / "book.txt").strip())
    return "const ASSET = {\n  pieces: {\n" + pieces + "    alien: " + json.dumps(data_uri(ASSETS / "alien.png", "image/png")) + ",\n  },\n" + sounds + ",\n  book: " + book + "\n};"


def main():
    chess = read(SRC / "vendor" / "chess.iife.js")
    page = (
        read(SRC / "page.html")
        .replace("/*CHESS*/", "/* chess.js, BSD-2-Clause, Copyright (c) Jeff Hlywa */\n" + chess + "\nconst Chess = ChessLib.Chess;")
        .replace("/*ASSET*/", assets_js())
        .replace("/*CODE*/", "\n".join(read(SRC / f"{p}.js") for p in PARTS))
    )
    write(ROOT / "index.html", page)
    if "--single" in sys.argv:
        encoder = read(ROOT / "lib" / "mediabunny.min.mjs")
        cut = page.rindex("<script>")
        tag = '<script type="text/plain" id="encoder">' + encoder + "</script>\n"
        write(ROOT / "chess-edit-tool.html", page[:cut] + tag + page[cut:])


if __name__ == "__main__":
    main()
