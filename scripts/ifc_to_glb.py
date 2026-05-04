"""
Convert an IFC file to GLB using IfcOpenShell's GltfSerializer.
Requires: pip install ifcopenshell
"""
import argparse
import multiprocessing
import sys

import ifcopenshell.geom as geom


def main() -> int:
    p = argparse.ArgumentParser(description="IFC → GLB via IfcOpenShell")
    p.add_argument("input_ifc", help="Path to .ifc file")
    p.add_argument("output_glb", help="Path to output .glb file")
    p.add_argument(
        "-j",
        "--threads",
        type=int,
        default=max(1, (multiprocessing.cpu_count() or 2) - 1),
        help="Geometry threads (default: CPU count - 1)",
    )
    args = p.parse_args()

    geom_settings = geom.settings()

    ser_settings = geom.serializer_settings()
    serializer = geom.serializers.gltf(args.output_glb, geom_settings, ser_settings)
    serializer.writeHeader()

    it = geom.iterator(geom_settings, args.input_ifc, args.threads)
    if not it.initialize():
        print("Failed to initialize geometry iterator.", file=sys.stderr)
        return 1

    n = 0
    while True:
        shape = it.get()
        if shape is not None:
            serializer.write(shape)
            n += 1
        if not it.next():
            break

    serializer.finalize()
    print(f"Wrote {args.output_glb} ({n} mesh objects)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
