import argparse
import json
from collections import deque
from pathlib import Path
import numpy as np
from PIL import Image


def detect_bg_color(arr: np.ndarray) -> np.ndarray:
    """Sample the four corners and take the median RGB as the background color."""
    corners = np.array([
        arr[0, 0, :3],
        arr[0, -1, :3],
        arr[-1, 0, :3],
        arr[-1, -1, :3],
    ])
    return np.median(corners, axis=0).astype(int)


def find_bands(mask_1d: np.ndarray, min_gap: int = 12, min_size: int = 24) -> list[list[int]]:
    """Find contiguous [start, end] spans of foreground pixels."""
    spans = []
    in_span = False
    start = 0
    for i, val in enumerate(mask_1d):
        if val and not in_span:
            start = i
            in_span = True
        elif not val and in_span:
            if i - start >= min_size:
                spans.append([start, i])
            in_span = False
    if in_span and len(mask_1d) - start >= min_size:
        spans.append([start, len(mask_1d)])

    merged = []
    for s in spans:
        if merged and s[0] - merged[-1][1] < min_gap:
            merged[-1][1] = s[1]
        else:
            merged.append(s)
    return merged


def flood_fill_bg(cell_bg_mask: np.ndarray) -> np.ndarray:
    """
    Only mark background pixels that are connected to the outer border of the cell.
    Prevents punching holes in dark cracks, shadows, and iron grates inside a tile.
    """
    h, w = cell_bg_mask.shape
    visited = np.zeros((h, w), dtype=bool)
    queue = deque()

    # Seed from all 4 outer borders
    for x in range(w):
        if cell_bg_mask[0, x]:
            queue.append((0, x))
            visited[0, x] = True
        if cell_bg_mask[h - 1, x]:
            queue.append((h - 1, x))
            visited[h - 1, x] = True
    for y in range(h):
        if cell_bg_mask[y, 0] and not visited[y, 0]:
            queue.append((y, 0))
            visited[y, 0] = True
        if cell_bg_mask[y, w - 1] and not visited[y, w - 1]:
            queue.append((y, w - 1))
            visited[y, w - 1] = True

    while queue:
        cy, cx = queue.popleft()
        for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
            if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx] and cell_bg_mask[ny, nx]:
                visited[ny, nx] = True
                queue.append((ny, nx))

    return visited


def is_likely_prop(outer_bg_mask: np.ndarray, edge_threshold: float = 0.45) -> bool:
    """Check if a high percentage of the outer border is connected background."""
    border = np.concatenate([
        outer_bg_mask[0, :],
        outer_bg_mask[-1, :],
        outer_bg_mask[:, 0],
        outer_bg_mask[:, -1],
    ])
    return border.mean() >= edge_threshold


def pack_tileset(
    input_path: Path,
    output_path: Path,
    tile_size: int = 128,
    tolerance: int = 18,
    min_gap: int = 12,
    auto_alpha: bool = True,
    alpha_all: bool = False,
    skip_last: bool = False,
    prop_rows: set[int] | None = None,
) -> None:
    img = Image.open(input_path).convert("RGBA")
    arr = np.array(img)

    bg_rgb = detect_bg_color(arr)
    diff = np.abs(arr[:, :, :3].astype(int) - bg_rgb).max(axis=2)
    is_fg = diff > tolerance

    col_bands = find_bands(is_fg.any(axis=0), min_gap=min_gap)
    row_bands = find_bands(is_fg.any(axis=1), min_gap=min_gap)

    out_cols = len(col_bands)
    out_rows = len(row_bands)
    print(f"Input: {input_path.name} ({img.width}x{img.height})")
    print(f"Detected background RGB: {tuple(bg_rgb.tolist())}")
    print(f"Detected grid: {out_cols} columns x {out_rows} rows ({out_cols * out_rows} tiles)")

    packed = Image.new("RGBA", (out_cols * tile_size, out_rows * tile_size), (0, 0, 0, 0))
    tiles_meta = []

    # Use a single consistent width/height for solid terrain blocks (e.g., rows 0-3)
    # so every tile in the grid aligns edge-to-edge without black gaps.
    terrain_w = int(np.median([x1 - x0 for x0, x1 in col_bands]))
    terrain_h = int(np.median([y1 - y0 for y0, y1 in row_bands[:-1]])) if len(row_bands) > 1 else terrain_w

    for r, (y0, y1) in enumerate(row_bands):
        for c, (x0, x1) in enumerate(col_bands):
            tile_id = r * out_cols + c
            if skip_last and r == out_rows - 1 and c == out_cols - 1:
                tiles_meta.append({"id": tile_id, "row": r, "col": c, "skipped": True})
                continue

            # Determine if this cell belongs to a prop row
            is_prop_row = (prop_rows is not None and r in prop_rows)

            if is_prop_row:
                cell = arr[y0:y1, x0:x1].copy()
                cell_diff = np.abs(cell[:, :, :3].astype(int) - bg_rgb).max(axis=2)
                cell_bg_mask = cell_diff <= tolerance
                outer_bg = flood_fill_bg(cell_bg_mask)

                # Only strip bg if it's actually a prop (leaves solid sand_bones alone)
                if is_likely_prop(outer_bg, edge_threshold=0.20):
                    cell[outer_bg, 3] = 0
                    src_tile = Image.fromarray(cell, "RGBA")
                    src_tile.thumbnail((tile_size, tile_size), Image.NEAREST)
                    tile_img = Image.new("RGBA", (tile_size, tile_size), (0, 0, 0, 0))
                    offset_x = (tile_size - src_tile.width) // 2
                    offset_y = tile_size - src_tile.height
                    tile_img.paste(src_tile, (offset_x, offset_y))
                    transparent_bg = True
                else:
                    tile_img = Image.fromarray(cell, "RGBA").resize((tile_size, tile_size), Image.NEAREST)
                    transparent_bg = False
            else:
                # TERRAIN: Never erase pixels, never shrink—fill the full square edge-to-edge.
                # Center-crop slightly inward (2px) to trim any anti-aliased gray border edge.
                pad = 2
                cell = arr[y0 + pad:y1 - pad, x0 + pad:x1 - pad].copy()
                cell[:, :, 3] = 255  # Force 100% opaque
                tile_img = Image.fromarray(cell, "RGBA").resize((tile_size, tile_size), Image.NEAREST)
                transparent_bg = False

            packed.paste(tile_img, (c * tile_size, r * tile_size))
            tiles_meta.append({
                "id": tile_id,
                "row": r,
                "col": c,
                "transparent_bg": transparent_bg,
            })

    output_path.parent.mkdir(parents=True, exist_ok=True)
    packed.save(output_path)

    meta_path = output_path.with_suffix(".meta.json")
    meta = {
        "source": input_path.name,
        "tileset": output_path.name,
        "tileSize": tile_size,
        "columns": out_cols,
        "rows": out_rows,
        "tileCount": out_cols * out_rows,
        "tiles": tiles_meta,
    }
    meta_path.write_text(json.dumps(meta, indent=2), encoding="utf-8")

    print(f"Saved tileset: {output_path} ({packed.width}x{packed.height})")
    print(f"Saved metadata: {meta_path}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Auto-slice and pack AI-generated tileset sheets.")
    parser.add_argument("input", type=Path, help="Path to raw sprite/tileset PNG")
    parser.add_argument("-o", "--output", type=Path, default=Path("tileset_packed.png"), help="Output PNG path")
    parser.add_argument("-s", "--size", type=int, default=64, help="Target tile size in pixels (default: 64)")
    parser.add_argument("-t", "--tolerance", type=int, default=18, help="Background color tolerance (default: 18)")
    parser.add_argument("--min-gap", type=int, default=12, help="Minimum empty gap (px) between tiles (default: 12)")
    parser.add_argument("--prop-rows", type=str, default=None, help="Comma-separated 0-based row indices containing props (e.g., '4')")
    parser.add_argument("--no-auto-alpha", action="store_true", help="Disable automatic background removal for props")
    parser.add_argument("--alpha-all", action="store_true", help="Strip background from every tile")
    parser.add_argument("--skip-last", action="store_true", help="Skip the bottom-right tile (useful if watermarked)")
    args = parser.parse_args()

    prop_rows_set = {int(x) for x in args.prop_rows.split(",")} if args.prop_rows else None

    pack_tileset(
        input_path=args.input,
        output_path=args.output,
        tile_size=args.size,
        tolerance=args.tolerance,
        min_gap=args.min_gap,
        auto_alpha=not args.no_auto_alpha,
        alpha_all=args.alpha_all,
        skip_last=args.skip_last,
        prop_rows=prop_rows_set,
    )