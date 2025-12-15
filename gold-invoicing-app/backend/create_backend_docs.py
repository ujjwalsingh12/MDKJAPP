#!/usr/bin/env python3
"""
create_backend_docs.py

Generate a documentation map for a Flask/Python backend:
- per-file imports (stdlib/external/local)
- detected functions/classes
- detected Flask routes (@app.route / @bp.route best-effort)
- local dependency graph + reverse deps

Outputs:
- docs_backend/backend_map.json
- docs_backend/BACKEND_MAP.md
- docs_backend/IMPORT_GRAPH.dot
"""

from __future__ import annotations
import ast
import os
import sys
import json
from dataclasses import dataclass, asdict
from pathlib import Path
from typing import Dict, List, Optional, Set, Tuple

PROJECT_ROOT = Path(os.getcwd()).resolve()

INCLUDE_EXTS = {".py"}
SKIP_DIRS = {
    "__pycache__", ".git", ".pytest_cache", ".mypy_cache", ".ruff_cache",
    "venv", ".venv", "env", ".env", "dist", "build"
}
SKIP_FILES = set()

OUTPUT_DIR = PROJECT_ROOT / "docs_backend"
JSON_OUT = OUTPUT_DIR / "backend_map.json"
MD_OUT = OUTPUT_DIR / "BACKEND_MAP.md"
DOT_OUT = OUTPUT_DIR / "IMPORT_GRAPH.dot"


# -----------------------
# Data models
# -----------------------

@dataclass
class ImportItem:
    kind: str               # "import" or "from"
    module: Optional[str]   # e.g. "flask", "app.routes"
    name: Optional[str]     # e.g. "Blueprint", "queries"
    alias: Optional[str]    # e.g. "np" if "import numpy as np"


@dataclass
class RouteItem:
    decorator: str          # "app.route" / "bp.route" / etc
    rule: Optional[str]     # "/path"
    methods: List[str]      # ["GET","POST"]
    endpoint_fn: str        # function name


@dataclass
class FileInfo:
    path: str
    rel_path: str
    imports: List[ImportItem]
    local_imports_resolved: List[str]     # rel paths resolved (best effort)
    functions: List[str]
    classes: List[str]
    routes: List[RouteItem]


# -----------------------
# Helpers
# -----------------------

def is_skipped_dir(name: str) -> bool:
    return name in SKIP_DIRS or name.startswith(".")


def iter_py_files(root: Path) -> List[Path]:
    out: List[Path] = []
    for folder, subfolders, filenames in os.walk(root):
        subfolders[:] = [d for d in subfolders if not is_skipped_dir(d)]
        for fn in filenames:
            if fn in SKIP_FILES:
                continue
            p = Path(folder) / fn
            if p.suffix.lower() in INCLUDE_EXTS:
                out.append(p)
    return sorted(out)


def to_rel(p: Path) -> str:
    try:
        return str(p.relative_to(PROJECT_ROOT)).replace("\\", "/")
    except Exception:
        return str(p).replace("\\", "/")


def safe_read(p: Path) -> str:
    return p.read_text(encoding="utf-8", errors="ignore")


def module_to_path(module: str) -> Optional[Path]:
    """
    Convert 'app.routes.entries' -> <root>/app/routes/entries.py
    Also supports packages: 'app.routes' -> <root>/app/routes/__init__.py if exists
    """
    parts = module.split(".")
    file_candidate = PROJECT_ROOT.joinpath(*parts).with_suffix(".py")
    if file_candidate.exists():
        return file_candidate

    pkg_init = PROJECT_ROOT.joinpath(*parts) / "__init__.py"
    if pkg_init.exists():
        return pkg_init

    return None


def resolve_local_import(item: ImportItem, from_file: Path) -> Optional[Path]:
    """
    Best-effort local import resolver:
    - relative imports: from .utils import x
    - absolute imports that point into this repo (like app.routes.entries)
    """
    if item.kind == "from" and item.module:
        mod = item.module

        # relative import like ".utils" or "..services"
        if mod.startswith("."):
            # count leading dots
            dots = 0
            for ch in mod:
                if ch == ".":
                    dots += 1
                else:
                    break
            remainder = mod[dots:]  # after dots
            base = from_file.parent
            for _ in range(dots - 1):
                base = base.parent

            if remainder:
                target = base.joinpath(*remainder.split("."))
            else:
                target = base

            # try module file
            py = target.with_suffix(".py")
            if py.exists():
                return py
            # try package
            init = target / "__init__.py"
            if init.exists():
                return init

            return None

        # absolute: app.routes.entries
        p = module_to_path(mod)
        if p is not None:
            return p

    if item.kind == "import" and item.module:
        p = module_to_path(item.module)
        if p is not None:
            return p

    return None


def classify_import(module_name: Optional[str]) -> str:
    """
    Rough classification:
    - local: starts with 'app' or resolves to a file in repo
    - stdlib/external: can't be perfectly detected without env; we keep it simple.
    """
    if not module_name:
        return "unknown"
    if module_name == "app" or module_name.startswith("app."):
        return "local"
    return "external_or_stdlib"


# -----------------------
# AST parsing
# -----------------------

def get_str(node: ast.AST) -> Optional[str]:
    if isinstance(node, ast.Constant) and isinstance(node.value, str):
        return node.value
    if isinstance(node, ast.Str):
        return node.s
    return None


def extract_methods_kw(call: ast.Call) -> List[str]:
    methods: List[str] = []
    for kw in call.keywords:
        if kw.arg == "methods":
            if isinstance(kw.value, (ast.List, ast.Tuple)):
                for el in kw.value.elts:
                    s = get_str(el)
                    if s:
                        methods.append(s.upper())
            elif isinstance(kw.value, ast.Constant) and isinstance(kw.value.value, str):
                methods.append(kw.value.value.upper())
    return methods


def decorator_name(dec: ast.AST) -> str:
    # app.route, bp.route, something.route
    if isinstance(dec, ast.Call):
        return decorator_name(dec.func)
    if isinstance(dec, ast.Attribute):
        left = decorator_name(dec.value)
        return f"{left}.{dec.attr}" if left else dec.attr
    if isinstance(dec, ast.Name):
        return dec.id
    return "decorator"


def parse_file(p: Path) -> FileInfo:
    code = safe_read(p)
    rel = to_rel(p)

    imports: List[ImportItem] = []
    functions: Set[str] = set()
    classes: Set[str] = set()
    routes: List[RouteItem] = []

    try:
        tree = ast.parse(code, filename=str(p))
    except SyntaxError:
        # if syntax error, still return something
        return FileInfo(
            path=str(p),
            rel_path=rel,
            imports=[],
            local_imports_resolved=[],
            functions=[],
            classes=[],
            routes=[],
        )

    for node in ast.walk(tree):
        # imports
        if isinstance(node, ast.Import):
            for a in node.names:
                imports.append(ImportItem(kind="import", module=a.name, name=None, alias=a.asname))
        elif isinstance(node, ast.ImportFrom):
            mod = node.module or ""
            # preserve leading dots via node.level
            if node.level and node.level > 0:
                mod = "." * node.level + mod
            for a in node.names:
                imports.append(ImportItem(kind="from", module=mod, name=a.name, alias=a.asname))

        # defs
        elif isinstance(node, ast.FunctionDef):
            functions.add(node.name)
            # detect flask route decorators on this function
            for dec in node.decorator_list:
                dec_name = decorator_name(dec)
                if dec_name.endswith(".route") or dec_name in ("route", "app.route"):
                    rule = None
                    methods: List[str] = []
                    if isinstance(dec, ast.Call):
                        if dec.args:
                            rule = get_str(dec.args[0])
                        methods = extract_methods_kw(dec)
                    routes.append(RouteItem(
                        decorator=dec_name,
                        rule=rule,
                        methods=methods,
                        endpoint_fn=node.name
                    ))
        elif isinstance(node, ast.AsyncFunctionDef):
            functions.add(node.name)
        elif isinstance(node, ast.ClassDef):
            classes.add(node.name)

    # resolve local deps
    local_resolved: List[str] = []
    for imp in imports:
        resolved = resolve_local_import(imp, p)
        if resolved is not None:
            local_resolved.append(to_rel(resolved))

    return FileInfo(
        path=str(p),
        rel_path=rel,
        imports=imports,
        local_imports_resolved=sorted(set(local_resolved)),
        functions=sorted(functions),
        classes=sorted(classes),
        routes=routes
    )


def build_map(files: List[Path]) -> Dict[str, FileInfo]:
    return {to_rel(p): parse_file(p) for p in files}


def build_reverse_deps(file_infos: Dict[str, FileInfo]) -> Dict[str, List[str]]:
    rev: Dict[str, Set[str]] = {k: set() for k in file_infos.keys()}
    for src, info in file_infos.items():
        for dst in info.local_imports_resolved:
            if dst in rev:
                rev[dst].add(src)
    return {k: sorted(v) for k, v in rev.items()}


# -----------------------
# Writers
# -----------------------

def write_json(file_infos: Dict[str, FileInfo], rev_deps: Dict[str, List[str]]) -> None:
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    out = {
        "project_root": str(PROJECT_ROOT),
        "generated_at": __import__("datetime").datetime.now().isoformat(),
        "files": {k: asdict(v) for k, v in file_infos.items()},
        "reverse_deps": rev_deps,
    }
    JSON_OUT.write_text(json.dumps(out, indent=2), encoding="utf-8")


def write_md(file_infos: Dict[str, FileInfo], rev_deps: Dict[str, List[str]]) -> None:
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

    lines: List[str] = []
    lines.append("# Backend Codebase Map\n")
    lines.append(f"- Project root: `{PROJECT_ROOT}`\n")
    lines.append(f"- Generated: `{__import__('datetime').datetime.now().isoformat()}`\n")
    lines.append("\n---\n")

    # Quick landmarks (based on your structure)
    lines.append("## Landmarks\n")
    lines.append("- `app.py` / `wsgi.py`: entrypoints\n")
    lines.append("- `app/routes/*`: Flask route blueprints/endpoints\n")
    lines.append("- `app/services/*`: business logic / DB query layer\n")
    lines.append("- `db.py`, `config.py`: database/config wiring\n")
    lines.append("- `app/models.py`: data models (if ORM used)\n")
    lines.append("\n---\n")

    # list routes collected (easy view)
    all_routes: List[Tuple[str, RouteItem]] = []
    for rel, info in file_infos.items():
        for r in info.routes:
            all_routes.append((rel, r))
    all_routes.sort(key=lambda x: (x[0], x[1].rule or "", x[1].endpoint_fn))

    lines.append("## Routes (detected)\n")
    if not all_routes:
        lines.append("_No @*.route decorators detected._\n\n")
    else:
        lines.append("| File | Decorator | Rule | Methods | Function |\n")
        lines.append("|---|---|---|---|---|\n")
        for rel, r in all_routes:
            methods = ",".join(r.methods) if r.methods else ""
            lines.append(f"| `{rel}` | `{r.decorator}` | `{r.rule or ''}` | `{methods}` | `{r.endpoint_fn}` |\n")
        lines.append("\n")

    lines.append("\n---\n## Files\n")

    for rel in sorted(file_infos.keys()):
        info = file_infos[rel]
        lines.append(f"### `{rel}`\n")

        if info.classes:
            lines.append(f"- **Classes:** {', '.join(f'`{c}`' for c in info.classes)}\n")
        if info.functions:
            lines.append("- **Functions:** " +", ".join(f"`{f}`" for f in info.functions) + "\n")
        # imports grouped
        ext_imports: List[str] = []
        local_imports: List[str] = []
        for imp in info.imports:
            mod = imp.module or ""
            if classify_import(mod) == "local":
                local_imports.append(mod)
            else:
                ext_imports.append(mod)

        if ext_imports:
            lines.append("- **External/stdlib imports:**\n")
            for m in sorted(set(ext_imports)):
                if m:
                    lines.append(f"  - `{m}`\n")

        if local_imports:
            lines.append("- **Local imports:**\n")
            for m in sorted(set(local_imports)):
                if m:
                    lines.append(f"  - `{m}`\n")

        if info.local_imports_resolved:
            lines.append("- **Depends on (resolved local):**\n")
            for d in info.local_imports_resolved:
                lines.append(f"  - `{d}`\n")

        used_by = rev_deps.get(rel, [])
        if used_by:
            lines.append("- **Used by:**\n")
            for u in used_by:
                lines.append(f"  - `{u}`\n")

        if info.routes:
            lines.append("- **Routes in this file:**\n")
            for r in info.routes:
                methods = ",".join(r.methods) if r.methods else ""
                lines.append(f"  - `{r.rule or ''}` [{methods}] → `{r.endpoint_fn}` (`{r.decorator}`)\n")

        lines.append("\n")

    MD_OUT.write_text("".join(lines), encoding="utf-8")


def write_dot(file_infos: Dict[str, FileInfo]) -> None:
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

    nodes = [k for k in file_infos.keys() if k.endswith(".py")]
    node_set = set(nodes)

    dot: List[str] = []
    dot.append("digraph Imports {\n")
    dot.append('  rankdir="LR";\n')
    dot.append('  node [shape=box, fontsize=10];\n')

    for src in nodes:
        for dst in file_infos[src].local_imports_resolved:
            if dst in node_set:
                dot.append(f'  "{src}" -> "{dst}";\n')

    dot.append("}\n")
    DOT_OUT.write_text("".join(dot), encoding="utf-8")


def main() -> None:
    files = iter_py_files(PROJECT_ROOT)
    file_infos = build_map(files)
    rev_deps = build_reverse_deps(file_infos)

    write_json(file_infos, rev_deps)
    write_md(file_infos, rev_deps)
    write_dot(file_infos)

    print("✅ Done.")
    print(f"- JSON: {to_rel(JSON_OUT)}")
    print(f"- MD:   {to_rel(MD_OUT)}")
    print(f"- DOT:  {to_rel(DOT_OUT)}")
    print("\nTip: To render the graph:")
    print("  dot -Tpng docs_backend/IMPORT_GRAPH.dot -o docs_backend/import_graph.png")


if __name__ == "__main__":
    main()