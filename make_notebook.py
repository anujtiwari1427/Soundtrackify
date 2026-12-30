import json
from pathlib import Path
def cell(source):
    return dict(cell_type="code", metadata={}, source=source.splitlines(True), execution_count=None, outputs=[])
intro = Path("README.md").read_text().split("## Local use")[0] + "\nThis product uses the TMDB API but is not endorsed or certified by TMDB."
install = "%pip install -q " + " ".join(repr(x) for x in Path("requirements.txt").read_text().splitlines())
source = Path("soundtrackify.py").read_text()
compile(source, "notebook", "exec")
nb = dict(nbformat=4, nbformat_minor=0, metadata=dict(kernelspec=dict(name="python3", display_name="Python 3")), cells=[
    dict(cell_type="markdown", metadata={}, source=intro.splitlines(True)), cell(install), cell(source)])
Path("Soundtrackify.ipynb").write_text(json.dumps(nb, indent=1, ensure_ascii=False)+"\n")
