"""Convert supplied game cuts and rebuild the JP playback timing index."""
import argparse
import json
import subprocess
import tempfile
import unicodedata
from pathlib import Path

root = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("folder", type=Path, help="Folder of title-named MP3s")
parser.add_argument("metadata", type=Path, help="JP musics JSON with fillerSec")
args = parser.parse_args()
audio = root / "audio"
audio.mkdir(exist_ok=True)
leads = {row["id"]: round(1000 * row["fillerSec"])
         for row in json.loads(args.metadata.read_text())}


def normalize(title):
    return "".join(c for c in unicodedata.normalize("NFKC", title).casefold()
                   if c.isalnum())


titles = {}
for song in json.loads((root / "songs.json").read_text()):
    # Append uses the longer release. Other difficulties use the original.
    title = song["title"] + (" (388)" if song["id"] == 388 else "")
    key = normalize(title)
    if not key or key in titles:
        raise ValueError(f"Ambiguous title {title}")
    titles[key] = song["id"]

for path in sorted(args.folder.rglob("*.mp3")):
    track = titles.get(normalize(path.stem))
    if track is None:
        print("No match", path.name)
        continue
    target = audio / f"{track}.mp3"
    if target.exists():
        continue
    with tempfile.TemporaryDirectory(dir=audio) as tmp:
        out = Path(tmp) / target.name
        subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-i", path,
                        "-vn", "-map_metadata", "-1", "-ac", "1", "-ar", "24000",
                        "-b:a", "64k", "-compression_level", "6", out], check=True)
        out.replace(target)

ids = sorted(int(path.stem) for path in audio.glob("*.mp3"))
index = {i: leads[i] for i in ids}
(root / "src/music.json").write_text(json.dumps(index, separators=(",", ":")) + "\n")
print(f"Indexed {len(index)} tracks")
