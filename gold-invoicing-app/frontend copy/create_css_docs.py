#!/usr/bin/env python3
"""
create_css_docs.py
CSS-focused documentation + graph for React/Vite codebases.

Extracts:
- CSS imports per JS/TS file (including CSS modules)
- CSS "components": class selectors, id selectors, keyframes, CSS variables
- Usage in code: className tokens, module usages (styles.foo), id="...", inline style keys

Outputs:
- docs/css_map.json
- docs/CSS_MAP.md
- docs/CSS_GRAPH.dot  (render: dot -Tpng docs/CSS_GRAPH.dot -o docs/css_graph.png)
"""

from __future__ import annotations
import os
import re
import json
from dataclasses import dataclass, asdict
from pathlib import Path
from typing import Dict, List, Optional, Set, Tuple

ROOT = Path(os.getcwd()).resolve()

JS_EXTS = {".js", ".jsx", ".ts", ".tsx"}
CSS_EXTS = {".css", ".scss", ".sass", ".less"}  # include if you have them; will parse mostly like CSS
INCLUDE_EXTS = JS_EXTS | CSS_EXTS

SKIP_DIRS = {
    "node_modules", ".git", "dist", "build", ".next", ".cache",
    "coverage", ".turbo", ".vite", "out"
}

OUT_DIR = ROOT / "docs"
JSON_OUT = OUT_DIR / "css_map.json"
MD_OUT = OUT_DIR / "CSS_MAP.md"
DOT_OUT = OUT_DIR / "CSS_GRAPH.dot"

# -------- comment stripping --------
LINE_COMMENT_RE = re.compile(r"//.*?$", re.MULTILINE)
BLOCK_COMMENT_RE = re.compile(r"/\*.*?\*/", re.DOTALL)

def strip_comments(code: str) -> str:
    code = re.sub(BLOCK_COMMENT_RE, "", code)
    code = re.sub(LINE_COMMENT_RE, "", code)
    return code

def to_rel(p: Path) -> str:
    try:
        return str(p.relative_to(ROOT)).replace("\\", "/")
    except Exception:
        return str(p).replace("\\", "/")

def is_skipped_dir(name: str) -> bool:
    return name in SKIP_DIRS or name.startswith(".")

def iter_files(root: Path) -> List[Path]:
    out: List[Path] = []
    for folder, subfolders, filenames in os.walk(root):
        subfolders[:] = [d for d in subfolders if not is_skipped_dir(d)]
        for fn in filenames:
            p = Path(folder) / fn
            if p.suffix.lower() in INCLUDE_EXTS:
                out.append(p)
    return sorted(out)

def read_text(p: Path) -> str:
    return p.read_text(encoding="utf-8", errors="ignore")

# -------- Import parsing (JS/TS) --------
# import "./x.css"
IMPORT_SIDE_EFFECT_RE = re.compile(r"^\s*import\s+['\"]([^'\"]+)['\"]\s*;?\s*$")
# import styles from "./x.module.css"
IMPORT_DEFAULT_FROM_RE = re.compile(r"^\s*import\s+([A-Za-z_$][\w$]*)\s+from\s+['\"]([^'\"]+)['\"]\s*;?\s*$")
# import { something } from "./x.css" (rare, but allow)
IMPORT_NAMED_FROM_RE = re.compile(r"^\s*import\s*{\s*([^}]+)\s*}\s*from\s*['\"]([^'\"]+)['\"]\s*;?\s*$")

def resolve_rel_import(spec: str, from_file: Path) -> Optional[Path]:
    if not spec.startswith("."):
        return None
    base = (from_file.parent / spec).resolve()

    # if already has extension
    if base.suffix:
        return base if base.exists() else None

    # try CSS first (we care about CSS here)
    for ext in [".css", ".scss", ".sass", ".less"]:
        p = Path(str(base) + ext)
        if p.exists():
            return p

    # folder import -> index.css (rare, but)
    if base.exists() and base.is_dir():
        for ext in [".css", ".scss", ".sass", ".less"]:
            idx = base / ("index" + ext)
            if idx.exists():
                return idx

    return None

@dataclass
class CssImport:
    source: str                  # original import string
    resolved: Optional[str]      # resolved rel path
    kind: str                    # "side-effect" | "module" | "default" | "named"
    alias: Optional[str] = None  # module var name (e.g., styles)

# -------- CSS parsing --------
# This is heuristic but works well for typical CSS.
CSS_CLASS_RE = re.compile(r"\.([_a-zA-Z]+[\w-]*)")
CSS_ID_RE = re.compile(r"#([_a-zA-Z]+[\w-]*)")
CSS_KEYFRAMES_RE = re.compile(r"@keyframes\s+([_a-zA-Z]+[\w-]*)")
CSS_VAR_RE = re.compile(r"(--[_a-zA-Z]+[\w-]*)\s*:")

def parse_css_components(css: str) -> Dict[str, List[str]]:
    css = re.sub(BLOCK_COMMENT_RE, "", css)
    classes = sorted(set(CSS_CLASS_RE.findall(css)))
    ids = sorted(set(CSS_ID_RE.findall(css)))
    keyframes = sorted(set(CSS_KEYFRAMES_RE.findall(css)))
    variables = sorted(set(CSS_VAR_RE.findall(css)))
    return {
        "classes": classes,
        "ids": ids,
        "keyframes": keyframes,
        "variables": variables,
    }

# -------- Usage parsing (JS/TSX) --------
# className="a b"
CLASSNAME_STR_RE = re.compile(r"className\s*=\s*['\"]([^'\"]+)['\"]")
# id="something"
ID_STR_RE = re.compile(r"\bid\s*=\s*['\"]([^'\"]+)['\"]")

# className={styles.foo} or className={styles["foo"]}
# We'll detect module alias + property names.
MODULE_DOT_RE = re.compile(r"\b([A-Za-z_$][\w$]*)\.([A-Za-z_$][\w$]*)\b")
MODULE_BRACKET_RE = re.compile(r"\b([A-Za-z_$][\w$]*)\s*\[\s*['\"]([^'\"]+)['\"]\s*\]")

# inline style={{ backgroundColor: ..., fontSize: ... }}
STYLE_KEYS_RE = re.compile(r"\bstyle\s*=\s*{{(.*?)}}", re.DOTALL)
OBJ_KEY_RE = re.compile(r"([A-Za-z_$][\w$]*)\s*:")

def split_class_tokens(s: str) -> List[str]:
    # split by whitespace, drop empties
    return [t for t in re.split(r"\s+", s.strip()) if t]

@dataclass
class FileCssInfo:
    rel_path: str
    kind: str  # "code" | "css"
    css_imports: List[CssImport]
    used_classes: List[str]            # from className="..."
    used_ids: List[str]                # from id="..."
    used_inline_style_keys: List[str]  # style={{ key: ... }}
    css_module_usages: Dict[str, List[str]]  # alias -> [classKeys]
    css_components: Dict[str, List[str]]     # only for css files

def parse_code_file(p: Path) -> FileCssInfo:
    raw = read_text(p)
    code = strip_comments(raw)
    lines = code.splitlines()

    css_imports: List[CssImport] = []
    module_aliases_for_css: Set[str] = set()

    for line in lines:
        m = IMPORT_SIDE_EFFECT_RE.match(line)
        if m:
            src = m.group(1)
            resolved = resolve_rel_import(src, p)
            if resolved and resolved.suffix.lower() in CSS_EXTS:
                css_imports.append(CssImport(source=src, resolved=to_rel(resolved), kind="side-effect"))
            continue

        m = IMPORT_DEFAULT_FROM_RE.match(line)
        if m:
            alias, src = m.group(1), m.group(2)
            resolved = resolve_rel_import(src, p)
            if resolved and resolved.suffix.lower() in CSS_EXTS:
                kind = "module" if ".module." in resolved.name else "default"
                css_imports.append(CssImport(source=src, resolved=to_rel(resolved), kind=kind, alias=alias))
                if kind == "module":
                    module_aliases_for_css.add(alias)
            continue

        m = IMPORT_NAMED_FROM_RE.match(line)
        if m:
            src = m.group(2)
            resolved = resolve_rel_import(src, p)
            if resolved and resolved.suffix.lower() in CSS_EXTS:
                css_imports.append(CssImport(source=src, resolved=to_rel(resolved), kind="named"))
            continue

    used_classes: Set[str] = set()
    for m in CLASSNAME_STR_RE.finditer(code):
        used_classes.update(split_class_tokens(m.group(1)))

    used_ids: Set[str] = set(ID_STR_RE.findall(code))

    used_inline_keys: Set[str] = set()
    for m in STYLE_KEYS_RE.finditer(code):
        body = m.group(1)
        for km in OBJ_KEY_RE.finditer(body):
            used_inline_keys.add(km.group(1))

    # css module class usages
    css_module_usages: Dict[str, Set[str]] = {a: set() for a in module_aliases_for_css}

    # styles.foo
    for m in MODULE_DOT_RE.finditer(code):
        alias, prop = m.group(1), m.group(2)
        if alias in css_module_usages:
            css_module_usages[alias].add(prop)

    # styles["foo"]
    for m in MODULE_BRACKET_RE.finditer(code):
        alias, prop = m.group(1), m.group(2)
        if alias in css_module_usages:
            css_module_usages[alias].add(prop)

    return FileCssInfo(
        rel_path=to_rel(p),
        kind="code",
        css_imports=css_imports,
        used_classes=sorted(used_classes),
        used_ids=sorted(used_ids),
        used_inline_style_keys=sorted(used_inline_keys),
        css_module_usages={k: sorted(v) for k, v in css_module_usages.items()},
        css_components={}
    )

def parse_css_file(p: Path) -> FileCssInfo:
    raw = read_text(p)
    comps = parse_css_components(raw)
    return FileCssInfo(
        rel_path=to_rel(p),
        kind="css",
        css_imports=[],
        used_classes=[],
        used_ids=[],
        used_inline_style_keys=[],
        css_module_usages={},
        css_components=comps
    )

def build_map(files: List[Path]) -> Dict[str, FileCssInfo]:
    m: Dict[str, FileCssInfo] = {}
    for p in files:
        ext = p.suffix.lower()
        if ext in JS_EXTS:
            info = parse_code_file(p)
            m[info.rel_path] = info
        elif ext in CSS_EXTS:
            info = parse_css_file(p)
            m[info.rel_path] = info
    return m

def build_reverse_css_imports(file_map: Dict[str, FileCssInfo]) -> Dict[str, List[str]]:
    rev: Dict[str, Set[str]] = {}
    for f, info in file_map.items():
        if info.kind != "code":
            continue
        for imp in info.css_imports:
            if imp.resolved:
                rev.setdefault(imp.resolved, set()).add(f)
    return {k: sorted(v) for k, v in rev.items()}

def write_json(file_map: Dict[str, FileCssInfo], rev_css: Dict[str, List[str]]) -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    payload = {
        "project_root": str(ROOT),
        "generated_at": __import__("datetime").datetime.now().isoformat(),
        "files": {k: asdict(v) for k, v in file_map.items()},
        "reverse_css_imports": rev_css,
    }
    JSON_OUT.write_text(json.dumps(payload, indent=2), encoding="utf-8")

def write_md(file_map: Dict[str, FileCssInfo], rev_css: Dict[str, List[str]]) -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)

    code_files = sorted([k for k, v in file_map.items() if v.kind == "code"])
    css_files = sorted([k for k, v in file_map.items() if v.kind == "css"])

    lines: List[str] = []
    lines.append("# CSS Map\n")
    lines.append(f"- Project root: `{ROOT}`\n")
    lines.append(f"- Generated: `{__import__('datetime').datetime.now().isoformat()}`\n\n")
    lines.append("---\n\n")

    lines.append("## CSS Files\n")
    for f in css_files:
        info = file_map[f]
        lines.append(f"### `{f}`\n")
        comps = info.css_components

        def bullet(title: str, items: List[str]):
            if items:
                lines.append(f"- **{title}:** {', '.join(f'`{x}`' for x in items[:60])}")
                if len(items) > 60:
                    lines.append(f" … (+{len(items)-60} more)")
                lines.append("\n")

        bullet("Classes", comps.get("classes", []))
        bullet("IDs", comps.get("ids", []))
        bullet("Keyframes", comps.get("keyframes", []))
        bullet("CSS Variables", comps.get("variables", []))

        used_by = rev_css.get(f, [])
        if used_by:
            lines.append("- **Imported by:**\n")
            for u in used_by:
                lines.append(f"  - `{u}`\n")
        lines.append("\n")

    lines.append("---\n\n## Code Files (CSS usage)\n")
    for f in code_files:
        info = file_map[f]
        if not (info.css_imports or info.used_classes or info.used_ids or info.css_module_usages or info.used_inline_style_keys):
            continue

        lines.append(f"### `{f}`\n")

        if info.css_imports:
            lines.append("- **CSS Imports:**\n")
            for imp in info.css_imports:
                alias = f" as `{imp.alias}`" if imp.alias else ""
                lines.append(f"  - `{imp.source}` → `{imp.resolved or '(unresolved)'}` ({imp.kind}{alias})\n")

        if info.used_classes:
            lines.append(f"- **className tokens:** {', '.join(f'`{x}`' for x in info.used_classes[:80])}")
            if len(info.used_classes) > 80:
                lines.append(f" … (+{len(info.used_classes)-80} more)")
            lines.append("\n")

        if info.used_ids:
            lines.append(f"- **id tokens:** {', '.join(f'`{x}`' for x in info.used_ids[:80])}")
            if len(info.used_ids) > 80:
                lines.append(f" … (+{len(info.used_ids)-80} more)")
            lines.append("\n")

        if info.css_module_usages:
            for alias, keys in info.css_module_usages.items():
                if keys:
                    lines.append(f"- **CSS module usage** `{alias}.*`: {', '.join(f'`{k}`' for k in keys[:80])}")
                    if len(keys) > 80:
                        lines.append(f" … (+{len(keys)-80} more)")
                    lines.append("\n")

        if info.used_inline_style_keys:
            lines.append(f"- **inline style keys:** {', '.join(f'`{x}`' for x in info.used_inline_style_keys[:80])}")
            if len(info.used_inline_style_keys) > 80:
                lines.append(f" … (+{len(info.used_inline_style_keys)-80} more)")
            lines.append("\n")

        lines.append("\n")

    MD_OUT.write_text("".join(lines), encoding="utf-8")

def write_dot(file_map: Dict[str, FileCssInfo]) -> None:
    """
    Graph:
    - code file -> css file (imports)
    - css file -> .class nodes / #id nodes (defined)
    - code file -> .class nodes / #id nodes (used)
    - code file -> inline-style:key nodes (used)
    """
    OUT_DIR.mkdir(parents=True, exist_ok=True)

    # nodes we include (limit noise to src/)
    def is_src_path(rel: str) -> bool:
        return rel.startswith("src/")

    dot: List[str] = []
    dot.append("digraph CSSGraph {\n")
    dot.append('  rankdir="LR";\n')
    dot.append('  node [fontsize=10];\n\n')

    # Node styles
    dot.append('  // node styles\n')
    dot.append('  // code files\n')
    dot.append('  // css files\n')
    dot.append('  // class/id/style nodes\n\n')

    # Emit nodes
    for rel, info in file_map.items():
        if not is_src_path(rel):
            continue
        if info.kind == "code":
            dot.append(f'  "{rel}" [shape=box];\n')
        elif info.kind == "css":
            dot.append(f'  "{rel}" [shape=folder];\n')

    # Collect class/id/style nodes
    class_nodes: Set[str] = set()
    id_nodes: Set[str] = set()
    style_nodes: Set[str] = set()

    # CSS definitions
    for rel, info in file_map.items():
        if info.kind != "css" or not is_src_path(rel):
            continue
        for c in info.css_components.get("classes", []):
            class_nodes.add(f".{c}")
        for i in info.css_components.get("ids", []):
            id_nodes.add(f"#{i}")

    # Code usage tokens
    for rel, info in file_map.items():
        if info.kind != "code" or not is_src_path(rel):
            continue
        for c in info.used_classes:
            class_nodes.add(f".{c}")
        for i in info.used_ids:
            id_nodes.add(f"#{i}")
        for k in info.used_inline_style_keys:
            style_nodes.add(f"style:{k}")

    # Emit class/id/style nodes
    for n in sorted(class_nodes):
        dot.append(f'  "{n}" [shape=ellipse];\n')
    for n in sorted(id_nodes):
        dot.append(f'  "{n}" [shape=ellipse];\n')
    for n in sorted(style_nodes):
        dot.append(f'  "{n}" [shape=note];\n')

    dot.append("\n  // edges\n")

    # code -> css (imports)
    for rel, info in file_map.items():
        if info.kind != "code" or not is_src_path(rel):
            continue
        for imp in info.css_imports:
            if imp.resolved and is_src_path(imp.resolved):
                dot.append(f'  "{rel}" -> "{imp.resolved}" [label="imports"];\n')

    # css -> classes/ids (defines)
    for rel, info in file_map.items():
        if info.kind != "css" or not is_src_path(rel):
            continue
        for c in info.css_components.get("classes", []):
            dot.append(f'  "{rel}" -> ".{c}" [label="defines"];\n')
        for i in info.css_components.get("ids", []):
            dot.append(f'  "{rel}" -> "#{i}" [label="defines"];\n')

    # code -> class/id/style (uses)
    for rel, info in file_map.items():
        if info.kind != "code" or not is_src_path(rel):
            continue
        for c in info.used_classes:
            dot.append(f'  "{rel}" -> ".{c}" [label="uses"];\n')
        for i in info.used_ids:
            dot.append(f'  "{rel}" -> "#{i}" [label="uses"];\n')
        for k in info.used_inline_style_keys:
            dot.append(f'  "{rel}" -> "style:{k}" [label="inline"];\n')

        # css module alias usage also maps to ".classKey" nodes (best-effort)
        for alias, keys in info.css_module_usages.items():
            for k in keys:
                dot.append(f'  "{rel}" -> ".{k}" [label="module"];\n')

    dot.append("}\n")
    DOT_OUT.write_text("".join(dot), encoding="utf-8")

def main() -> None:
    files = iter_files(ROOT)
    file_map = build_map(files)
    rev_css = build_reverse_css_imports(file_map)

    write_json(file_map, rev_css)
    write_md(file_map, rev_css)
    write_dot(file_map)

    print("✅ Done.")
    print(f"- JSON: {to_rel(JSON_OUT)}")
    print(f"- MD:   {to_rel(MD_OUT)}")
    print(f"- DOT:  {to_rel(DOT_OUT)}")
    print("\nRender graph (optional):")
    print("  dot -Tpng docs/CSS_GRAPH.dot -o docs/css_graph.png")

if __name__ == "__main__":
    main()