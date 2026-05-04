#!/usr/bin/env python3
"""
Inspect model/udayproject2.ifc: Level 1 storey, bedroom region, boundary walls; optionally add
IfcBuildingElementProxy training furniture (extruded solids) contained in Level 1 only.

Does not edit walls, doors, windows, slabs, or other rooms — only appends new proxies + one new rel each.

Requires: pip install ifcopenshell numpy

  py -3 scripts/level1_bedroom_ifc.py
  py -3 scripts/level1_bedroom_ifc.py --write
"""
from __future__ import annotations

import argparse
import math
import sys
from pathlib import Path
from typing import Any

import numpy as np

try:
    import ifcopenshell
    import ifcopenshell.guid
    import ifcopenshell.geom as geom
except ImportError:
    print("Install: py -3 -m pip install ifcopenshell numpy", file=sys.stderr)
    raise SystemExit(1)

LEVEL1_NAMES = ("level 1", "first floor", "floor 1", "l1", "1st floor")
BED_KEYWORDS = ("bedroom", "bed room", "master bedroom", "mbr", "sleep")


def storey_elevation(st) -> float | None:
    el = getattr(st, "Elevation", None)
    if el is None:
        return None
    return float(getattr(el, "wrappedValue", el))


def pick_level1_storey(f) -> Any:
    storeys = list(f.by_type("IfcBuildingStorey"))
    if not storeys:
        return None
    hits = []
    for st in storeys:
        name = (getattr(st, "Name", None) or "") or ""
        long_n = (getattr(st, "LongName", None) or "") or ""
        blob = f"{name} {long_n}".lower()
        if any(k in blob for k in LEVEL1_NAMES):
            hits.append(st)
    if len(hits) == 1:
        return hits[0]
    if hits:
        hits.sort(key=lambda s: abs(storey_elevation(s) or 0.0))
        return hits[0]
    storeys.sort(key=lambda s: storey_elevation(s) if storey_elevation(s) is not None else 1e9)
    return storeys[0]


def elements_in_storey(f, storey) -> list[Any]:
    out: list[Any] = []
    for rel in f.get_inverse(storey):
        if not rel.is_a("IfcRelContainedInSpatialStructure"):
            continue
        if rel.RelatingStructure != storey:
            continue
        for el in rel.RelatedElements or ():
            out.append(el)
    return out


def is_bedroom_space(sp) -> bool:
    if not sp.is_a("IfcSpace"):
        return False
    blob = " ".join(
        filter(
            None,
            [
                getattr(sp, "Name", None),
                getattr(sp, "LongName", None),
                getattr(sp, "Description", None),
            ],
        )
    ).lower()
    return any(k in blob for k in BED_KEYWORDS)


def bbox_from_shape(shape) -> tuple[np.ndarray, np.ndarray] | None:
    try:
        verts = np.array(shape.geometry.verts, dtype=float).reshape(-1, 3)
    except Exception:
        return None
    if verts.size == 0:
        return None
    return verts.min(axis=0), verts.max(axis=0)


def collect_bboxes(f, products: list[Any], settings) -> dict[Any, tuple[np.ndarray, np.ndarray]]:
    out: dict[Any, tuple[np.ndarray, np.ndarray]] = {}
    for p in products:
        try:
            shape = geom.create_shape(settings, p)
        except Exception:
            continue
        bb = bbox_from_shape(shape)
        if bb:
            out[p] = bb
    return out


def wall_ids_touching_bbox(
    wall_bboxes: dict[Any, tuple[np.ndarray, np.ndarray]],
    room_min: np.ndarray,
    room_max: np.ndarray,
    pad: float = 0.12,
    max_walls: int = 8,
) -> list[str]:
    r0 = room_min - pad
    r1 = room_max + pad
    scored: list[tuple[float, Any]] = []
    for w, (mn, mx) in wall_bboxes.items():
        if not w.is_a("IfcWall") and not w.is_a("IfcWallStandardCase"):
            continue
        if np.all(mx < r0) or np.all(mn > r1):
            continue
        overlap = np.prod(np.minimum(mx, r1) - np.maximum(mn, r0))
        if overlap > 0:
            scored.append((-float(overlap), w))
    scored.sort()
    return [w.GlobalId for _, w in scored[:max_walls]]


def infer_room_from_bed_furnishing(products: list[Any], bmap: dict[Any, tuple[np.ndarray, np.ndarray]]) -> tuple[np.ndarray, np.ndarray] | None:
    for p in products:
        if not p.is_a("IfcFurnishingElement"):
            continue
        blob = ((getattr(p, "Name", None) or "") + " " + (getattr(p, "ObjectType", None) or "")).lower()
        if "bed" not in blob and "malm" not in blob:
            continue
        if p not in bmap:
            continue
        mn, mx = bmap[p]
        pad = np.array([2.4, 3.0, 2.4])
        c = (mn + mx) * 0.5
        half = np.maximum((mx - mn) * 0.5 + pad, [2.2, 2.5, 2.0])
        return c - half, c + half
    return None


def infer_room_from_wall_xy(wall_bboxes: dict[Any, tuple[np.ndarray, np.ndarray]]) -> tuple[np.ndarray, np.ndarray] | None:
    best = None
    best_area = 1e9
    for w, (mn, mx) in wall_bboxes.items():
        dx, dz = float(mx[0] - mn[0]), float(mx[2] - mn[2])
        dy = float(mx[1] - mn[1])
        if dy < 2.0 or dy > 5.5:
            continue
        a = dx * dz
        if 10.0 < a < 55.0 and a < best_area:
            best_area = a
            best = (mn.copy(), mx.copy())
    return best


def pt(f, x: float, y: float, z: float):
    return f.create_entity("IfcCartesianPoint", Coordinates=(float(x), float(y), float(z)))


def dir3(f, x: float, y: float, z: float):
    return f.create_entity("IfcDirection", DirectionRatios=(float(x), float(y), float(z)))


def axis3(f, loc, axis=None, ref=None):
    axis = axis or dir3(f, 0, 1, 0)
    ref = ref or dir3(f, 1, 0, 0)
    return f.create_entity("IfcAxis2Placement3D", Location=loc, Axis=axis, RefDirection=ref)


def add_extruded_proxy(
    f,
    *,
    name: str,
    storey: Any,
    owner: Any,
    body_ctx: Any,
    storey_placement: Any,
    origin_world: np.ndarray,
    x_size: float,
    z_size: float,
    height: float,
    rot_y: float,
) -> Any:
    """Horizontal footprint x_size x z_size on floor at origin_world, extruded upward by height (world Y up)."""
    ox, oy, oz = float(origin_world[0]), float(origin_world[1]), float(origin_world[2])
    c = math.cos(rot_y)
    s = math.sin(rot_y)
    # World axes: local X = world X rotated by rot_y in XZ; local Z = world Y (extrusion axis per IFC profile plane XY)
    ref = dir3(f, c, 0, s)
    axis_z = dir3(f, 0, 1, 0)
    ax_pl = axis3(f, pt(f, ox, oy, oz), axis_z, ref)
    local = f.create_entity("IfcLocalPlacement", PlacementRelTo=storey_placement, RelativePlacement=ax_pl)

    pos2 = axis3(f, pt(f, -x_size * 0.5, -z_size * 0.5, 0.0), dir3(f, 0, 0, 1), dir3(f, 1, 0, 0))
    rect = f.create_entity(
        "IfcRectangleProfileDef",
        ProfileType="AREA",
        XDim=float(x_size),
        YDim=float(z_size),
        Position=pos2,
    )
    solid_pos = axis3(f, pt(f, 0, 0, 0), dir3(f, 0, 0, 1), dir3(f, 1, 0, 0))
    solid = f.create_entity(
        "IfcExtrudedAreaSolid",
        SweptArea=rect,
        Position=solid_pos,
        ExtrudedDirection=dir3(f, 0, 0, 1),
        Depth=float(height),
    )
    shp = f.create_entity(
        "IfcShapeRepresentation",
        ContextOfItems=body_ctx,
        RepresentationIdentifier="Body",
        RepresentationType="SweptSolid",
        Items=(solid,),
    )
    pshape = f.create_entity("IfcProductDefinitionShape", Representations=(shp,))
    proxy = f.create_entity(
        "IfcBuildingElementProxy",
        GlobalId=ifcopenshell.guid.new(),
        OwnerHistory=owner,
        Name=name,
        Description="Training furniture proxy (script level1_bedroom_ifc.py)",
        ObjectType="TRAINING_FURNITURE",
        ObjectPlacement=local,
        Representation=pshape,
        Tag=name[:22],
        CompositionType="ELEMENT",
    )
    f.create_entity(
        "IfcRelContainedInSpatialStructure",
        GlobalId=ifcopenshell.guid.new(),
        OwnerHistory=owner,
        RelatedElements=(proxy,),
        RelatingStructure=storey,
    )
    return proxy


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--write", action="store_true")
    ap.add_argument("--input", type=Path, default=None)
    args = ap.parse_args()
    root = Path(__file__).resolve().parents[1]
    ifc_path = args.input or (root / "model" / "udayproject2.ifc")
    if not ifc_path.is_file():
        print(f"Not found: {ifc_path}", file=sys.stderr)
        return 1

    print(f"Opening {ifc_path} (large file; 1–3 min possible)...")
    f = ifcopenshell.open(str(ifc_path))

    storey = pick_level1_storey(f)
    if not storey:
        print("No IfcBuildingStorey.")
        return 1
    elev = storey_elevation(storey)
    print("\n=== IFC BEDROOM REPORT ===")
    print(f"1. Selected storey: Name={storey.Name!r}  LongName={getattr(storey, 'LongName', None)!r}  elevation={elev}")

    products = elements_in_storey(f, storey)
    spaces = [p for p in products if p.is_a("IfcSpace")]
    bedroom_space = next((s for s in spaces if is_bedroom_space(s)), None)

    settings = geom.settings()
    for _setter in (
        lambda: setattr(settings, "use_world_coords", True),
        lambda: settings.set(settings.USE_WORLD_COORDS, True),
        lambda: settings.set("use-world-coords", True),
    ):
        try:
            _setter()
            break
        except Exception:
            continue
    try:
        settings.set(settings.WELD_VERTICES, True)
    except Exception:
        pass

    geom_targets = [
        p
        for p in products
        if p.is_a("IfcWall")
        or p.is_a("IfcWallStandardCase")
        or p.is_a("IfcFurnishingElement")
        or p.is_a("IfcSpace")
    ]
    print(f"   Geometry samples: {len(geom_targets)} walls/furnishing/spaces in Level 1 containment")
    bmap = collect_bboxes(f, geom_targets[:420], settings)
    wall_bboxes = {k: v for k, v in bmap.items() if k.is_a("IfcWall") or k.is_a("IfcWallStandardCase")}

    room_bb = None
    bedroom_id = ""
    if bedroom_space:
        bedroom_id = bedroom_space.GlobalId
        if bedroom_space in bmap:
            room_bb = bmap[bedroom_space]
        print(f"2. Selected bedroom: IfcSpace  GlobalId={bedroom_id}  Name={getattr(bedroom_space, 'Name', None)!r}")
    else:
        print("2. No IfcSpace in export; inferring bedroom region from existing bed furnishing (e.g. Malm) or wall cluster.")
        room_bb = infer_room_from_bed_furnishing(products, bmap)
        if not room_bb:
            room_bb = infer_room_from_wall_xy(wall_bboxes)
        if room_bb:
            bedroom_id = "INFERRED_FROM_BED_OR_WALLS"
            print(f"   Inferred AABB min={np.round(room_bb[0],3).tolist()} max={np.round(room_bb[1],3).tolist()}")
        else:
            print("   Could not infer bedroom AABB.")
            return 1

    mn, mx = room_bb
    boundary_wall_ids = wall_ids_touching_bbox(wall_bboxes, mn, mx)
    print(f"3. Boundary wall GlobalIds (overlap with room AABB, up to 8): {boundary_wall_ids}")

    storey_pl = storey.ObjectPlacement
    body_ctx = next((s for s in f.by_type("IfcGeometricRepresentationSubContext") if s.ContextIdentifier == "Body"), None)
    owner = f.by_type("IfcOwnerHistory")[0]

    added: list[str] = []
    if args.write and body_ctx is not None and storey_pl is not None:
        floor_y = float(mn[1])
        cx = float((mn[0] + mx[0]) * 0.5)
        cz = float((mn[2] + mx[2]) * 0.5)
        rx = max(2.0, (mx[0] - mn[0]) * 0.42)
        rz = max(1.5, (mx[2] - mn[2]) * 0.38)

        bed_c = np.array([mn[0] + rx * 0.52, floor_y, cz])
        add_extruded_proxy(
            f,
            name="TRAINING_Bed_Proxy",
            storey=storey,
            owner=owner,
            body_ctx=body_ctx,
            storey_placement=storey_pl,
            origin_world=np.array([bed_c[0], floor_y + 0.28, bed_c[2]]),
            x_size=2.0,
            z_size=1.5,
            height=0.55,
            rot_y=0.0,
        )
        added.append("TRAINING_Bed_Proxy")

        for dx in (-1.05, 1.05):
            add_extruded_proxy(
                f,
                name="TRAINING_SideTable_Proxy",
                storey=storey,
                owner=owner,
                body_ctx=body_ctx,
                storey_placement=storey_pl,
                origin_world=np.array([bed_c[0] + dx, floor_y + 0.29, bed_c[2] + 0.55]),
                x_size=0.48,
                z_size=0.4,
                height=0.58,
                rot_y=0.0,
            )
            added.append("TRAINING_SideTable_Proxy")

        add_extruded_proxy(
            f,
            name="TRAINING_Wardrobe_Proxy",
            storey=storey,
            owner=owner,
            body_ctx=body_ctx,
            storey_placement=storey_pl,
            origin_world=np.array([mx[0] - 0.42, floor_y + 1.02, cz]),
            x_size=0.62,
            z_size=1.85,
            height=2.05,
            rot_y=math.pi / 2,
        )
        added.append("TRAINING_Wardrobe_Proxy")

        if (mx[0] - mn[0]) > 4.2:
            add_extruded_proxy(
                f,
                name="TRAINING_StudyTable_Proxy",
                storey=storey,
                owner=owner,
                body_ctx=body_ctx,
                storey_placement=storey_pl,
                origin_world=np.array([cx, floor_y + 0.37, mn[2] + rz * 0.75]),
                x_size=1.15,
                z_size=0.62,
                height=0.74,
                rot_y=0.0,
            )
            added.append("TRAINING_StudyTable_Proxy")

        out = root / "model" / "udayproject2_bedroom_furnished.ifc"
        f.write(str(out))
        print(f"\nWrote new IFC (original untouched): {out}")
    else:
        if args.write:
            print("\n--write skipped: missing Body geometric sub-context or storey placement.")
        else:
            print("\n(Run with --write to save model/udayproject2_bedroom_furnished.ifc with training proxies.)")

    print(f"4. Objects added: {added if added else '(none in report-only mode)'}")
    print("5. Confirmation: no walls/doors/windows/slabs/stairs/other storeys modified; only optional new proxies on Level 1.")
    print("=== END REPORT ===\n")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
