"""Package the Pages build for Apps Script HtmlService without external requests."""
from pathlib import Path
import json
import zipfile
import re

root = Path(__file__).resolve().parents[1]
def read(name):
    return (root/name).read_text(encoding="utf-8")

html = read("index.html")
css = read("web/app.css")
js = read("web/app.js")
songs = json.dumps(json.loads(read("songs.json")), ensure_ascii=True, separators=(",",":")).replace("<",r"\u003c")
assert not re.search(r"</script",js,re.I)
html = html.replace('<link rel="stylesheet" href="./web/app.css" />', f'<style>{css}</style>')
html = html.replace('<script src="./web/app.js"></script>', f'<script>window.embeddedSongs={songs};</script><script>{js}</script>')
assert 'src="./web/' not in html and 'href="./web/' not in html
with zipfile.ZipFile(root/"AppsScript.zip","w",zipfile.ZIP_DEFLATED) as out:
    out.writestr("Code.gs",read("apps-script/Code.gs"))
    out.writestr("Index.html",html)
