"""Build the Pages download from the checked, committed game. Python 3.10+."""
import argparse
import hashlib
from pathlib import Path
import re
import subprocess
from zipfile import ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1]
INCLUDE = [".gitattributes", "Play Arcade Cup.html", "README.md", "REFERENCE.md",
           "docs", "tools/.gitignore", "tools/package.json", "tools/package-lock.json",
           "tools/home-bootstrap.js", "tools/build-runtime.cjs", "tools/package.py"]


def game_files():
    # Include only tracked game files. Never include local dependencies or QA logs.
    def git(*args):
        return subprocess.check_output(["git", *args], cwd=ROOT)

    tree = git("ls-tree", "-r", "-z", "HEAD", "--", *INCLUDE).decode().strip("\0")
    result = {}
    rows = tree.split("\0")
    names = [row.split("\t", 1)[1] for row in rows]
    hashes = git("hash-object", "--no-filters", "--", *names).decode().splitlines()
    for row, actual_hash in zip(rows, hashes, strict=True):
        attr, path = row.split("\t", 1)
        mode, kind, oid = attr.split()
        if mode != "100644" or kind != "blob" or (ROOT / path).is_symlink():
            raise SystemExit(f"Unexpected file type in {path}")
        data = (ROOT / path).read_bytes()
        if actual_hash != oid:
            raise SystemExit(f"Uncommitted change or wrong line endings in {path}")
        result[path] = data
    for path in [*INCLUDE, "docs/.nojekyll", "docs/vendor/peerjs-LICENSE.txt"]:
        if path != "docs" and path not in result:
            raise SystemExit(f"Missing release file {path}")
    actual = {p.relative_to(ROOT).as_posix() for p in (ROOT / "docs").rglob("*") if p.is_file()}
    if actual != {k for k in result if k.startswith("docs/")}:
        raise SystemExit("Publish from a clean docs directory")
    labels = []
    for page in ["index", "pack", "help"]:
        label = re.search(rb'data-build="([a-f0-9]{8})"', result[f"docs/{page}.html"])
        if not label:
            raise SystemExit(f"Missing build identifier on {page}")
        labels.append(label[1].decode())
    if len(set(labels)) != 1:
        raise SystemExit("Mixed page versions")
    print(f"Build {labels[0]}, {len(result)} files")
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path, help="New .zip outside the published directory")
    path = parser.parse_args().output.resolve()
    if path.suffix.lower() != ".zip" or ROOT / "docs" in path.parents:
        parser.error("Choose a .zip outside docs")
    subprocess.run(["node", "tools/build-runtime.cjs", "--check"], cwd=ROOT, check=True)
    files = game_files()
    # Fixed metadata and stored bytes give the same checksum on Windows and Linux.
    with ZipFile(path, "x") as archive:
        for name in sorted(files):
            info = ZipInfo(name)
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            archive.writestr(info, files[name])
    with ZipFile(path) as archive:
        if archive.namelist() != sorted(files) or any(archive.read(k) != v for k, v in files.items()):
            raise SystemExit("Archive differs from source")
    print(hashlib.sha256(path.read_bytes()).hexdigest(), path.name)


if __name__ == "__main__":
    main()
