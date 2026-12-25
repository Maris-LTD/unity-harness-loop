---
name: blender-self-verify
description: Run a 3-layer self-verification loop (automated Python geometry/BVH/axis checks, multi-angle orthographic + junction close-up renders, and visual checklist review) before presenting any modeled or edited Blender 3D asset to the user. Use whenever building, modifying, or fixing 3D meshes in Blender via MCP.
---

# Blender Self-Verify Workflow

Never present a newly created or modified 3D model based solely on wide hero shots. Always run all 3 verification layers below after building or fixing geometry.

## Layer 1: Automated Python Geometry Checks

{{#antigravity}}
Run a single verification script in Blender via `call_mcp_tool(ServerName="blender_blender", ToolName="execute_blender_code", ...)` that checks and reports failures in `result`:
{{/antigravity}}
{{#claude}}
Run a single verification script in Blender via the Blender MCP `execute_blender_code` tool that checks and reports failures in `result`:
{{/claude}}

1. **Non-overlapping parts (`BVHTree.overlap`):**
   - Test pairs that must have clear separation (e.g. funnel vs cabin roof, side props/lifebuoys vs gunwale rail, deck props vs bollards/cleats).
   - Fail if any unintended pair reports overlapping polygons.
2. **Attachment / floating check:**
   - For child/attached parts (blades on hub, searchlight lens on housing, doors/windows on walls, mast/funnel on roof), assert world-space bounding box distance to the host mesh is within tolerance (no floating pieces).
3. **Orientation & right-hand-rule axis check:**
   - Verify expected world-space axes via `obj.matrix_world.to_3x3() @ Vector((0, 0, 1))`:
     - Vertical masts/posts must have `dot(up, +Z) >= 0.999`.
     - Aft-raked parts (e.g. funnel) must tilt toward the aft axis (never forward into the cabin).
4. **Parametric bounds & normals:**
   - For lofted hulls/curved surfaces, assert monotonic ordering across all stations (e.g. `keel_z < waterline_z < sheer_z`).
   - Confirm `bmesh.ops.recalc_face_normals` was applied and check for zero-area or degenerate faces on key meshes.

## Layer 2: Multi-Angle + Junction Close-Up Renders

{{#antigravity}}
Render PNGs to the conversation `scratch/` folder and inspect every image with `read_file`:
{{/antigravity}}
{{#claude}}
Render PNGs to a temporary output folder and inspect every image with `Read`:
{{/claude}}

1. **4 full views (generous framing, nothing cropped):**
   - `3/4` perspective hero shot (leave the Blender viewport camera here at the end).
   - Orthographic `Side`, `Front`, and `Top` views matched to the reference sheet's orientation.
2. **At least 3 close-up renders of high-risk junctions:**
   - Curved ends / seams (e.g. bow forefoot, waterline split, stern curve).
   - Surface-mounted frames/trim (e.g. windows and doors seated on sloped/curved walls).
   - Tight clearance props (e.g. lifebuoys vs gunwale rail, funnel vs cabin roof, propeller vs rudder).

## Layer 3: Self-Fix Checklist Before Reporting

Inspect every full view and close-up against the reference image:

- [ ] Silhouette matches all provided ortho views (no dented curves, wrong plank/grain direction, or unintended flat/square ends).
- [ ] All windows/doors/props align strictly to exact host surface normals (`to_track_quat`), with zero skew or gap.
- [ ] Multi-material bands on curved meshes (e.g. lifebuoy stripes) are assigned by segment/loop index for crisp straight seams.
- [ ] Zero unintended intersections, floating parts, or inverted tilt angles.

If any Layer 1 check fails or any Layer 2/3 image shows a defect, fix the mesh, re-run the affected checks and close-up renders, and re-verify before replying to the user.
