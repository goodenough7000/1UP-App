"""Rebuild the frozen replay with no downloads or third-party Python modules."""
import difflib
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import zipfile

ROOT = Path(__file__).resolve().parent
OUTPUTS = ("daily.csv", "events.csv", "replay-summary.json", "legacy-events.csv",
           "legacy-summary.json", "results.md")

def main():
    node = shutil.which("node")
    if not node:
        raise SystemExit("Install Node.js 18 or later so the team model can run.")
    with tempfile.TemporaryDirectory(prefix="flood-desk-replay-") as scratch:
        base = Path(scratch)
        cache = base / "cache"
        cache.mkdir()
        with zipfile.ZipFile(ROOT / "source-data.zip") as archive:
            for item in archive.infolist():
                target = (cache / item.filename).resolve()
                if cache.resolve() not in target.parents:
                    raise ValueError(f"Unexpected archive path: {item.filename}")
                archive.extract(item, cache)
        work = base / "replay"
        work.mkdir()
        for name in ("model.json", "flood-model.mjs"):
            shutil.copyfile(ROOT / name, work / name)
        full = work / "full"
        full.mkdir()
        for source in (ROOT / "full").iterdir():
            if source.suffix in (".py", ".mjs"):
                shutil.copyfile(source, full / source.name)
        env = dict(os.environ, TMP=str(cache), TEMP=str(cache), TMPDIR=str(cache), TZ="America/Toronto")
        for exe, script in ((node, "legacy.mjs"), (node, "score.mjs"),
                            (sys.executable, "evaluate.py"), (sys.executable, "report.py")):
            result = subprocess.run([exe, str(full / script)], cwd=work, env=env, capture_output=True)
            if result.returncode:
                raise SystemExit(result.stderr.decode(errors="replace"))
        for name in OUTPUTS:
            expected = (ROOT / "full" / name).read_text(encoding="utf-8")
            actual = (full / name).read_text(encoding="utf-8")
            if name.endswith(".json") and json.loads(expected) == json.loads(actual):
                continue
            if actual != expected:
                diff = difflib.unified_diff(expected.splitlines(), actual.splitlines(), n=1)
                raise SystemExit(f"{name} differs:\n" + "\n".join(list(diff)[:12]))
        print(f"Reproduced all {len(OUTPUTS)} result files from the frozen inputs.")

if __name__ == "__main__":
    main()
