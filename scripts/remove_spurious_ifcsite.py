#!/usr/bin/env python3
"""
Remove misclassified IfcSite instances (e.g. Revit geometry exported as IfcSite).

The udayproject2 model had a planting trough as a second IfcSite alongside Default.
Requires: pip install ifcopenshell
"""
from __future__ import annotations

import argparse
import sys
from pathlib import Path

# Known bogus: planting trough wrongly typed as IfcSite (GlobalId from Revit export)
DEFAULT_REMOVE_GUIDS = frozenset({"2GwvVbZ6HBxw1N8L1DWjmb"})


def _unlink_product_from_relationships(f, product, util_element) -> None:
    """IfcRelContainedInSpatialStructure (etc.) still references the product; remove_deep leaves a shell."""
    for rel in list(f.get_inverse(product)):
        if rel.is_a("IfcRelContainedInSpatialStructure"):
            related = list(rel.RelatedElements or ())
            if product not in related:
                continue
            related = [x for x in related if x != product]
            rel.RelatedElements = tuple(related) if related else ()
        elif rel.is_a("IfcRelAssociatesMaterial"):
            ro = list(rel.RelatedObjects or ())
            if product not in ro:
                continue
            ro = [x for x in ro if x != product]
            if not ro:
                util_element.remove_deep(f, rel)
            else:
                rel.RelatedObjects = tuple(ro)
        elif rel.is_a("IfcRelDefinesByProperties"):
            ro = list(rel.RelatedObjects or ())
            if product not in ro:
                continue
            ro = [x for x in ro if x != product]
            if not ro:
                util_element.remove_deep(f, rel)
            else:
                rel.RelatedObjects = tuple(ro)


def main() -> int:
    p = argparse.ArgumentParser(description="Remove spurious IfcSite from IFC.")
    p.add_argument(
        "ifc_path",
        nargs="?",
        default=None,
        help="Path to .ifc (default: model/udayproject2.ifc)",
    )
    p.add_argument(
        "--guid",
        action="append",
        default=[],
        help="GlobalId to remove (repeatable). Default includes known bogus site.",
    )
    args = p.parse_args()

    try:
        import ifcopenshell
        import ifcopenshell.util.element as util_element
    except ImportError:
        print("IfcOpenShell is required: py -3 -m pip install ifcopenshell", file=sys.stderr)
        return 1

    ifc_path = args.ifc_path
    if not ifc_path:
        root = Path(__file__).resolve().parents[1]
        ifc_path = str(root / "model" / "udayproject2.ifc")

    path = Path(ifc_path)
    if not path.is_file():
        print(f"File not found: {path}", file=sys.stderr)
        return 1

    guids = set(args.guid) | set(DEFAULT_REMOVE_GUIDS)

    print(f"Opening {path} ...")
    f = ifcopenshell.open(str(path))
    removed = 0
    for gid in guids:
        el = f.by_guid(gid)
        if el is None:
            print(f"  (skip) no entity for GlobalId {gid}")
            continue
        if not el.is_a("IfcSite"):
            print(f"  (skip) {gid} is {el.is_a()}, not IfcSite")
            continue
        print(f"  Removing IfcSite {gid!r} Name={el.Name!r}")
        _unlink_product_from_relationships(f, el, util_element)
        util_element.remove_deep(f, el)
        removed += 1

    print(f"Writing {path} ...")
    f.write(str(path))
    print(f"Done. Removed {removed} element(s).")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
