#!/usr/bin/env python3
"""
Open an IFC model with IfcOpenShell and print a project summary.

Install once:
  py -3 -m pip install ifcopenshell

Run (default path is the project model):
  py -3 scripts/open_ifc.py
  py -3 scripts/open_ifc.py path/to/model.ifc
  py -3 scripts/open_ifc.py --list-products 30
"""
from __future__ import annotations

import argparse
import sys
from collections import Counter


def main() -> int:
    p = argparse.ArgumentParser(description="Open IFC and print summary (IfcOpenShell).")
    p.add_argument(
        "ifc_path",
        nargs="?",
        default=None,
        help="Path to .ifc file (default: model/udayproject2.ifc next to repo root)",
    )
    p.add_argument(
        "--list-products",
        type=int,
        metavar="N",
        default=0,
        help="Print first N IfcProduct instances (GlobalId, Name, type)",
    )
    p.add_argument(
        "--full-histogram",
        action="store_true",
        help="Scan every entity for type counts (slow on large IFCs; default is a quick summary)",
    )
    args = p.parse_args()

    try:
        import ifcopenshell
    except ImportError:
        print("IfcOpenShell is not installed.", file=sys.stderr)
        print("Run: py -3 -m pip install ifcopenshell", file=sys.stderr)
        return 1

    ifc_path = args.ifc_path
    if not ifc_path:
        from pathlib import Path

        root = Path(__file__).resolve().parents[1]
        ifc_path = str(root / "model" / "udayproject2.ifc")

    path = __import__("pathlib").Path(ifc_path)
    if not path.is_file():
        print(f"File not found: {path}", file=sys.stderr)
        return 1

    print(f"Opening IFC: {path.resolve()}")
    print(f"Size: {path.stat().st_size / (1024 * 1024):.2f} MB\n")

    try:
        f = ifcopenshell.open(str(path))
    except Exception as e:
        print(f"Failed to open IFC: {e}", file=sys.stderr)
        return 1

    print("--- File opened successfully ---\n")
    print(f"Schema: {f.schema}\n")

    # Project / context
    projects = f.by_type("IfcProject")
    if projects:
        proj = projects[0]
        name = getattr(proj, "Name", None) or "(no name)"
        print(f"IfcProject: {name}")
        desc = getattr(proj, "Description", None)
        if desc:
            print(f"  Description: {desc}")
    sites = f.by_type("IfcSite")
    for s in sites[:5]:
        print(f"  IfcSite: {getattr(s, 'Name', None) or '(no name)'}")
    buildings = f.by_type("IfcBuilding")
    for b in buildings[:5]:
        print(f"  IfcBuilding: {getattr(b, 'Name', None) or '(no name)'}")
    storeys = f.by_type("IfcBuildingStorey")
    print(f"\nBuilding storeys: {len(storeys)}")
    for st in storeys[:12]:
        elev = getattr(st, "Elevation", None)
        el = elev.wrappedValue if elev is not None and hasattr(elev, "wrappedValue") else elev
        print(f"  - {getattr(st, 'Name', None) or '(no name)'}  elevation={el}")

    # Entity counts (quick path uses indexed by_type; full scan is optional)
    print("--- Entity counts ---")
    if args.full_histogram:
        types = Counter(inst.is_a() for inst in f)
        for t, c in types.most_common(25):
            print(f"  {t}: {c}")
    else:
        common_types = [
            "IfcProject",
            "IfcSite",
            "IfcBuilding",
            "IfcBuildingStorey",
            "IfcSpace",
            "IfcWall",
            "IfcWallStandardCase",
            "IfcSlab",
            "IfcRoof",
            "IfcDoor",
            "IfcWindow",
            "IfcStair",
            "IfcRailing",
            "IfcColumn",
            "IfcBeam",
            "IfcFurnishingElement",
            "IfcFlowTerminal",
            "IfcDistributionElement",
        ]
        for t in common_types:
            lst = f.by_type(t)
            if lst:
                print(f"  {t}: {len(lst)}")
        print("  (Use --full-histogram for a complete type tally; may take a long time.)")

    products = f.by_type("IfcProduct")
    print(f"\nIfcProduct count: {len(products)}")

    n = args.list_products
    if n > 0:
        print(f"\n--- First {n} IfcProduct rows ---")
        for inst in products[:n]:
            gid = getattr(inst, "GlobalId", "")
            nm = getattr(inst, "Name", None) or ""
            print(f"  {inst.is_a():28}  {gid}  {nm}")

    print("\nDone. IFC is loaded in memory as object `f` would be in an interactive session.")
    print("For 3D viewing, use a BIM app or convert to GLB (see scripts/ifc_to_glb.py).")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
