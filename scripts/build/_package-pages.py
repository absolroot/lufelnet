"""Create the Pages tar from Jekyll's rendered output and selected static files."""

import hashlib
import json
import os
import shutil
import stat
import subprocess
import sys
import tarfile
import tempfile
from pathlib import Path, PurePosixPath


def deployable(route):
    parts = PurePosixPath(route).parts
    if route.startswith("/") or "\\" in route or ".." in parts:
        raise ValueError(f"Invalid output path: {route}")
    if ".git" in parts or ".github" in parts:
        return False
    if route in {"apps", "apps/patch-console.html", "apps/patch-console.js"}:
        raise ValueError(f"Unexpected local admin file: {route}")
    if parts[:1] == ("apps",) and {"patch-console", "patch-console-state"}.intersection(parts[1:3]):
        return False
    return not (parts[:2] == ("assets", "img") and len(parts) >= 4 and
                parts[2] in {"character-detail", "persona", "character-cards"} and parts[3] == "png")


def write_gnu_tar(target, groups, append=False):
    # NUL-delimited lists preserve whitespace, newlines and leading dashes.
    # Both -C arguments are absolute: GNU tar applies them sequentially.
    with tempfile.TemporaryDirectory() as temp:
        command = ["tar", "--append" if append else "--create", "--file", str(target), "--format=posix", "--pax-option=delete=atime,delete=ctime",
                   "--dereference", "--hard-dereference", "--no-recursion", "--null"]
        for index, (directory, routes) in enumerate(groups):
            listing = Path(temp) / str(index)
            listing.write_bytes(b"".join(os.fsencode("./" + path) + b"\0" for path in routes))
            command.extend(["--directory", str(directory), "--files-from", str(listing)])
        subprocess.run(command, check=True)


def write_packed_pages(target, pack, entries, checksum):
    with pack.open("rb") as stream:
        info = os.fstat(stream.fileno())
        if hashlib.file_digest(stream, "sha256").hexdigest() != checksum:
            raise ValueError("Rendered HTML pack checksum does not match its index")
        with tarfile.open(target, "w") as archive:
            for route, (offset, size) in sorted(entries.items()):
                if not deployable(route):
                    continue
                if not route.endswith(".html") or offset < 0 or size < 0 or offset + size > info.st_size:
                    raise ValueError(f"Invalid packed HTML entry: {route}")
                member = tarfile.TarInfo("./" + route)
                member.size = size
                member.mode = stat.S_IMODE(info.st_mode)
                member.mtime = info.st_mtime
                stream.seek(offset)
                archive.addfile(member, stream)


def package(site, target, pack=None):
    root = Path.cwd().resolve()
    manifest = site / ".static-routes.json"
    static = json.loads(manifest.read_text(encoding="utf-8"))
    index = site / ".release-pack.json"
    if index.exists() != (pack is not None):
        raise ValueError("Release pack and build index must be supplied together")
    metadata = json.loads(index.read_text(encoding="utf-8")) if pack else {}
    packed = metadata["pages"] if pack else {}
    if packed.keys() & static.keys():
        raise ValueError("Duplicate static and packed routes")
    files = {}
    for path in site.rglob("*"):
        if path in (manifest, index) or not path.is_file():
            continue
        route = path.relative_to(site).as_posix()
        if route in static or route in packed or not deployable(route):
            continue
        if path.is_symlink() and not path.resolve(strict=True).is_relative_to(site):
            raise ValueError(f"Rendered source outside build directory: {route}")
        files[route] = path
    rendered = sorted(files)
    direct_static = []
    direct_paths = True
    parents = {}
    for route, input_path in static.items():
        if not deployable(route):
            continue
        candidate = root / input_path
        if sys.platform == "linux":
            # Resolve shared directory links once but inspect each leaf.
            parent = candidate.parent
            if parent not in parents:
                parents[parent] = parent.resolve(strict=True)
            source = parents[parent] / candidate.name
            mode = source.lstat().st_mode
            if stat.S_ISLNK(mode):
                source = source.resolve(strict=True)
                mode = source.stat().st_mode
            if not stat.S_ISREG(mode):
                raise ValueError(f"Expected a regular source file: {route}")
        else:
            source = candidate.resolve(strict=True)
        if not source.is_relative_to(root):
            raise ValueError(f"Static source outside repository: {route}")
        files[route] = source
        direct_static.append(route)
        if source != root / route:
            direct_paths = False

    if pack:
        write_packed_pages(target, pack, packed, metadata["sha256"])
    if (sys.platform == "linux" and direct_paths and shutil.which("tar") and
            b"GNU tar" in subprocess.run(["tar", "--version"], capture_output=True).stdout):
        write_gnu_tar(target, [(site, rendered), (root, sorted(direct_static))], append=bool(pack))
        return

    with tarfile.open(target, "a" if pack else "w", dereference=True, bufsize=1024 * 1024) as archive:
        for route, source in sorted(files.items()):
            archive.add(source, arcname="./" + route, recursive=False)


if __name__ == "__main__":
    site, target, *extra = map(Path, sys.argv[1:])
    package(site.resolve(), target.resolve(), *(path.resolve() for path in extra))
