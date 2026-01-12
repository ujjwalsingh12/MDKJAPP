#!/usr/bin/env python3
"""
create_docs.py
Generate a documentation map for a React/Vite codebase:
- per-file imports (external + local)
- detected functions/components
- detected exports (default + named)
- basic local dependency graph (who imports whom)
Outputs:
- docs/codebase_map.json
- docs/CODEBASE_MAP.md
- docs/IMPORT_GRAPH.dot (Graphviz)
"""

from __future__ import annotations
import os
import re
import json
from dataclasses import dataclass, asdict
from pathlib import Path
from typing import Dict, List, Optional, Set, Tuple

# -----------------------
# Config
# -----------------------

PROJECT_ROOT = Path(os.getcwd()).resolve()

INCLUDE_EXTS = {".js", ".jsx", ".ts", ".tsx"}
SKIP_DIRS = {
    "node_modules", ".git", "dist", "build", ".next", ".cache",
    "coverage", ".turbo", ".vite", "out"
}
SKIP_FILES = {
    "package-lock.json", "yarn.lock", "pnpm-lock.yaml"
}

OUTPUT_DIR = PROJECT_ROOT / "docs"
JSON_OUT = OUTPUT_DIR / "codebase_map.json"
MD_OUT = OUTPUT_DIR / "CODEBASE_MAP.md"
DOT_OUT = OUTPUT_DIR / "IMPORT_GRAPH.dot"

# If you want to also include CSS/JSON in the listing (not parsed):
LIST_ONLY_EXTS = {".css", ".json", ".md"}  # shown in MD under "Other files"


# -----------------------
# Regex helpers (lightweight JS parsing)
# -----------------------

# import X from '...'
IMPORT_DEFAULT_RE = re.compile(r"^\s*import\s+([A-Za-z_$][\w$]*)\s+from\s+['\"]([^'\"]+)['\"]\s*;?\s*$")
# import { A, B as C } from '...'
IMPORT_NAMED_RE = re.compile(r"^\s*import\s*{\s*([^}]+)\s*}\s*from\s*['\"]([^'\"]+)['\"]\s*;?\s*$")
# import * as X from '...'
IMPORT_NS_RE = re.compile(r"^\s*import\s+\*\s+as\s+([A-Za-z_$][\w$]*)\s+from\s+['\"]([^'\"]+)['\"]\s*;?\s*$")
# import '...'
IMPORT_SIDE_EFFECT_RE = re.compile(r"^\s*import\s+['\"]([^'\"]+)['\"]\s*;?\s*$")

# export default Something
EXPORT_DEFAULT_RE = re.compile(r"^\s*export\s+default\s+([A-Za-z_$][\w$]*)\s*;?\s*$")
# export { A, B as C }
EXPORT_NAMED_RE = re.compile(r"^\s*export\s*{\s*([^}]+)\s*}\s*;?\s*$")
# export function foo(
EXPORT_FUNCTION_RE = re.compile(r"^\s*export\s+function\s+([A-Za-z_$][\w$]*)\s*\(")
# function foo(
FUNCTION_DECL_RE = re.compile(r"^\s*function\s+([A-Za-z_$][\w$]*)\s*\(")
# const Foo = () =>, const Foo = function(
ARROW_OR_FN_ASSIGN_RE = re.compile(
    r"^\s*(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?(?:\([^)]*\)|[A-Za-z_$][\w$]*)\s*=>"
)
FN_EXPR_ASSIGN_RE = re.compile(
    r"^\s*(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?function\s*\("
)

# crude comment stripping (keeps line structure roughly)
LINE_COMMENT_RE = re.compile(r"//.*?$", re.MULTILINE)
BLOCK_COMMENT_RE = re.compile(r"/\*.*?\*/", re.DOTALL)

# detect react component-ish naming (PascalCase)
PASCAL_CASE_RE = re.compile(r"^[A-Z][A-Za-z0-9]*$")


@dataclass
class ImportInfo:
    source: str
    default: Optional[str] = None
    named: List[str] = None
    namespace: Optional[str] = None
    side_effect_only: bool = False

    def __post_init__(self):
        if self.named is None:
            self.named = []


@dataclass
class FileInfo:
    path: str
    rel_path: str
    imports: List[ImportInfo]
    exports_default: Optional[str]
    exports_named: List[str]
    functions: List[str]
    components: List[str]
    local_imports_resolved: List[str]  # rel paths resolved (best effort)


def is_skipped_dir(dir_name: str) -> bool:
    return dir_name in SKIP_DIRS or dir_name.startswith(".")


def iter_source_files(root: Path) -> List[Path]:
    files: List[Path] = []
    for folder, subfolders, filenames in os.walk(root):
        folder_path = Path(folder)

        # prune subfolders in-place
        subfolders[:] = [d for d in subfolders if not is_skipped_dir(d)]

        for fn in filenames:
            if fn in SKIP_FILES:
                continue
            p = folder_path / fn
            if p.suffix.lower() in INCLUDE_EXTS or p.suffix.lower() in LIST_ONLY_EXTS:
                files.append(p)
    return sorted(files)


def read_text(p: Path) -> str:
    return p.read_text(encoding="utf-8", errors="ignore")


def strip_comments(code: str) -> str:
    code = re.sub(BLOCK_COMMENT_RE, "", code)
    code = re.sub(LINE_COMMENT_RE, "", code)
    return code


def parse_imports(code: str) -> List[ImportInfo]:
    imports: List[ImportInfo] = []
    lines = code.splitlines()

    for line in lines:
        m = IMPORT_DEFAULT_RE.match(line)
        if m:
            imports.append(ImportInfo(source=m.group(2), default=m.group(1)))
            continue

        m = IMPORT_NAMED_RE.match(line)
        if m:
            raw = m.group(1)
            named = [x.strip() for x in raw.split(",") if x.strip()]
            imports.append(ImportInfo(source=m.group(2), named=named))
            continue

        m = IMPORT_NS_RE.match(line)
        if m:
            imports.append(ImportInfo(source=m.group(2), namespace=m.group(1)))
            continue

        m = IMPORT_SIDE_EFFECT_RE.match(line)
        if m:
            imports.append(ImportInfo(source=m.group(1), side_effect_only=True))
            continue

    return imports


def parse_exports_and_symbols(code: str) -> Tuple[Optional[str], List[str], List[str], List[str]]:
    exports_default = None
    exports_named: List[str] = []
    functions: Set[str] = set()
    components: Set[str] = set()

    lines = code.splitlines()

    for line in lines:
        m = EXPORT_DEFAULT_RE.match(line)
        if m:
            exports_default = m.group(1)

        m = EXPORT_FUNCTION_RE.match(line)
        if m:
            name = m.group(1)
            functions.add(name)
            if PASCAL_CASE_RE.match(name):
                components.add(name)

        m = EXPORT_NAMED_RE.match(line)
        if m:
            raw = m.group(1)
            # supports: A, B as C
            parts = [x.strip() for x in raw.split(",") if x.strip()]
            for part in parts:
                if " as " in part:
                    _, alias = [z.strip() for z in part.split(" as ", 1)]
                    exports_named.append(alias)
                else:
                    exports_named.append(part)

        m = FUNCTION_DECL_RE.match(line)
        if m:
            name = m.group(1)
            functions.add(name)
            if PASCAL_CASE_RE.match(name):
                components.add(name)

        m = ARROW_OR_FN_ASSIGN_RE.match(line)
        if m:
            name = m.group(1)
            functions.add(name)
            if PASCAL_CASE_RE.match(name):
                components.add(name)

        m = FN_EXPR_ASSIGN_RE.match(line)
        if m:
            name = m.group(1)
            functions.add(name)
            if PASCAL_CASE_RE.match(name):
                components.add(name)

    # if export default exists and is PascalCase, treat as component too
    if exports_default and PASCAL_CASE_RE.match(exports_default):
        components.add(exports_default)
        functions.add(exports_default)

    return exports_default, sorted(set(exports_named)), sorted(functions), sorted(components)


def resolve_local_import(import_source: str, from_file: Path) -> Optional[Path]:
    """
    Resolve relative imports best-effort for Vite/React style:
    ./x, ../y, ./x.jsx, ./x/index.jsx etc.
    Only resolves relative paths that start with '.'.
    """
    if not import_source.startswith("."):
        return None

    base = (from_file.parent / import_source).resolve()

    # if user already provided an extension
    if base.suffix in INCLUDE_EXTS:
        return base if base.exists() else None

    # try common extensions
    for ext in [".jsx", ".js", ".tsx", ".ts"]:
        p = Path(str(base) + ext)
        if p.exists():
            return p

    # try index files (folder imports)
    if base.exists() and base.is_dir():
        for ext in [".jsx", ".js", ".tsx", ".ts"]:
            idx = base / ("index" + ext)
            if idx.exists():
                return idx

    # sometimes import './ReceiptPage' maps to './ReceiptPage.jsx' or folder main file
    # if base doesn't exist, try as file without ext directly
    if base.exists() and base.is_file():
        return base

    return None


def to_rel(p: Path) -> str:
    try:
        return str(p.relative_to(PROJECT_ROOT)).replace("\\", "/")
    except Exception:
        return str(p).replace("\\", "/")


def build_map(files: List[Path]) -> Dict[str, FileInfo]:
    file_infos: Dict[str, FileInfo] = {}

    for p in files:
        rel = to_rel(p)

        if p.suffix.lower() not in INCLUDE_EXTS:
            # list-only file
            file_infos[rel] = FileInfo(
                path=str(p),
                rel_path=rel,
                imports=[],
                exports_default=None,
                exports_named=[],
                functions=[],
                components=[],
                local_imports_resolved=[]
            )
            continue

        raw = read_text(p)
        code = strip_comments(raw)

        imports = parse_imports(code)
        exports_default, exports_named, functions, components = parse_exports_and_symbols(code)

        local_resolved: List[str] = []
        for imp in imports:
            resolved = resolve_local_import(imp.source, p)
            if resolved is not None:
                local_resolved.append(to_rel(resolved))

        file_infos[rel] = FileInfo(
            path=str(p),
            rel_path=rel,
            imports=imports,
            exports_default=exports_default,
            exports_named=exports_named,
            functions=functions,
            components=components,
            local_imports_resolved=sorted(set(local_resolved)),
        )

    return file_infos


def build_reverse_deps(file_infos: Dict[str, FileInfo]) -> Dict[str, List[str]]:
    rev: Dict[str, Set[str]] = {k: set() for k in file_infos.keys()}
    for src, info in file_infos.items():
        for dst in info.local_imports_resolved:
            if dst in rev:
                rev[dst].add(src)
    return {k: sorted(v) for k, v in rev.items()}


def write_json(file_infos: Dict[str, FileInfo], rev_deps: Dict[str, List[str]]) -> None:
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

    out = {
        "project_root": str(PROJECT_ROOT),
        "generated_at": __import__("datetime").datetime.now().isoformat(),
        "files": {k: asdict(v) for k, v in file_infos.items()},
        "reverse_deps": rev_deps,
    }
    JSON_OUT.write_text(json.dumps(out, indent=2), encoding="utf-8")


def md_escape(s: str) -> str:
    return s.replace("|", "\\|")


def write_md(file_infos: Dict[str, FileInfo], rev_deps: Dict[str, List[str]]) -> None:
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

    js_files = [k for k, v in file_infos.items() if Path(k).suffix in INCLUDE_EXTS]
    other_files = [k for k, v in file_infos.items() if Path(k).suffix in LIST_ONLY_EXTS]

    lines: List[str] = []
    lines.append("# Codebase Map\n")
    lines.append(f"- Project root: `{PROJECT_ROOT}`\n")
    lines.append(f"- Generated: `{__import__('datetime').datetime.now().isoformat()}`\n")
    lines.append("\n---\n")

    # High-level sections
    lines.append("## Quick Index\n")
    lines.append("- `src/routes.jsx` should describe app navigation and route-to-page mapping.\n")
    lines.append("- `src/pages/*` should contain screen-level components.\n")
    lines.append("- `src/components/*` should contain reusable UI components.\n")
    lines.append("- `src/api/*` should contain API wiring.\n")
    lines.append("\n---\n")

    # Per-file summary
    lines.append("## Files (JS/TS)\n")
    for rel in js_files:
        info = file_infos[rel]
        lines.append(f"### `{rel}`\n")

        if info.exports_default:
            lines.append(f"- **Default export:** `{info.exports_default}`\n")
        if info.exports_named:
            lines.append(f"- **Named exports:** {', '.join(f'`{x}`' for x in info.exports_named)}\n")

        if info.components:
            lines.append(f"- **Components (detected):** {', '.join(f'`{x}`' for x in info.components)}\n")
        if info.functions:
            # avoid repeating if same as components
            extra_funcs = [f for f in info.functions if f not in set(info.components)]
            if extra_funcs:
                lines.append(f"- **Functions (detected):** {', '.join(f'`{x}`' for x in extra_funcs)}\n")

        if info.imports:
            ext_imps = [imp for imp in info.imports if not imp.source.startswith(".")]
            loc_imps = [imp for imp in info.imports if imp.source.startswith(".")]

            if ext_imps:
                lines.append("- **External imports:**\n")
                for imp in ext_imps:
                    lines.append(f"  - `{imp.source}`\n")

            if loc_imps:
                lines.append("- **Local imports:**\n")
                for imp in loc_imps:
                    resolved = resolve_local_import(imp.source, Path(info.path))
                    resolved_rel = to_rel(resolved) if resolved else "(unresolved)"
                    lines.append(f"  - `{imp.source}` → `{resolved_rel}`\n")

        if info.local_imports_resolved:
            lines.append("- **Depends on (resolved local):**\n")
            for d in info.local_imports_resolved:
                lines.append(f"  - `{d}`\n")

        if rev_deps.get(rel):
            lines.append("- **Used by (reverse deps):**\n")
            for u in rev_deps[rel]:
                lines.append(f"  - `{u}`\n")

        lines.append("\n")

    if other_files:
        lines.append("\n---\n## Other files (listed, not parsed)\n")
        for rel in other_files:
            lines.append(f"- `{rel}`\n")

    MD_OUT.write_text("".join(lines), encoding="utf-8")


def write_dot(file_infos: Dict[str, FileInfo]) -> None:
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

    # only include src/* JS nodes by default
    nodes = [k for k in file_infos.keys() if k.startswith("src/") and Path(k).suffix in INCLUDE_EXTS]

    dot: List[str] = []
    dot.append("digraph Imports {\n")
    dot.append('  rankdir="LR";\n')
    dot.append('  node [shape=box, fontsize=10];\n')

    node_set = set(nodes)
    for src in nodes:
        for dst in file_infos[src].local_imports_resolved:
            if dst in node_set:
                dot.append(f'  "{src}" -> "{dst}";\n')

    dot.append("}\n")
    DOT_OUT.write_text("".join(dot), encoding="utf-8")


def main() -> None:
    all_files = iter_source_files(PROJECT_ROOT)

    # build map for all relevant files
    file_infos = build_map(all_files)
    rev_deps = build_reverse_deps(file_infos)

    write_json(file_infos, rev_deps)
    write_md(file_infos, rev_deps)
    write_dot(file_infos)

    print("✅ Done.")
    print(f"- JSON: {to_rel(JSON_OUT)}")
    print(f"- MD:   {to_rel(MD_OUT)}")
    print(f"- DOT:  {to_rel(DOT_OUT)}")
    print("\nTip: To render the graph:")
    print("  dot -Tpng docs/IMPORT_GRAPH.dot -o docs/import_graph.png")


if __name__ == "__main__":
    main()