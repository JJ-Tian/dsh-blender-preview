# Blender model preview

A DeepSeek Harness Client UI bundle that adds a **3D model** tab to the right sidebar. It renders models locally in the browser; no model is uploaded to a third-party service.

## Install

1. Open **Plugins** in DeepSeek Harness.
2. Choose **Add plugin** and select this repository or a local checkout of it.
3. Open a Session, then open the right sidebar and choose **Blender model preview** from its guide.

The source repository is <https://github.com/JJ-Tian/dsh-blender-preview>.

## Use

- Click **Open model** or drop files onto the preview area.
- Select **one primary model** at a time. For glTF, OBJ, USD, or other formats with companion files, select those files too; every selected file must have a unique name.
- Drag to orbit, scroll to zoom, and use the toolbar for reset, auto-rotate, and wireframe view.
- Keyboard: focus the preview, use **arrow keys** to orbit, **+ / -** to zoom, and **0** to reset the view.

## Formats and fallbacks

- **Direct browser / Web Worker:** `.blend` through PlugBlend, plus GLB, GLTF, OBJ, STL, FBX, PLY, DAE, USDZ, VRML (`.wrl`), and 3DS (`.3ds`). PlugBlend supports Blender 2.7x–5.3+ according to its documentation; this plugin was verified with a Blender 5.3.1 file.
- **Local Blender conversion:** when Blender is installed, additional formats such as Alembic (`.abc`), OTIO (`.otio`), SPZ (`.spz`), VRM (`.vrm`), X3D (`.x3d`), USD (`.usd`, `.usda`, `.usdc`) are sent to the authenticated local Host route and converted to GLB. The conversion script also tries the importers available in your Blender version for other formats.
- **No Blender installed:** `.blend` and the direct browser formats still work. A format that requires the Host converter shows a localized explanation instead of failing silently. For maximum compatibility, ask the sender to provide GLB as well.
- Complex `.blend` scenes can exceed a pure JavaScript parser's coverage. If parsing fails, export **File > Export > glTF 2.0 (.glb)** and open that file instead.

Blender is auto-detected at `/Applications/Blender.app/Contents/MacOS/Blender` on macOS, in common system locations, or on `PATH`. Set the `BLENDER_PATH` environment variable to use another executable.

## Privacy and limits

Direct browser parsing stays in the page or its Web Worker. The optional Host converter is owner-only, uses a temporary local directory, deletes it afterward, limits input/output to 512 MiB, and times out after 180 seconds. Model files are untrusted input; review files from people you do not trust before opening them.

## Rebuild the bundled Client module

The installable `client.js` already contains Three.js, PlugBlend, its worker, and the loaders. To change the source, install the development dependencies and run `npm run build` in this directory. React remains shared with Harness; no CDN is used.
