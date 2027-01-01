import bpy
import json
import shutil
import sys
import tempfile
import zipfile
from pathlib import Path, PurePosixPath

MANIFEST_NAME = '__blender_preview_manifest__.json'


class PreviewError(Exception):
    def __init__(self, code, message):
        super().__init__(message)
        self.code = code
        self.message = message


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def operator(path):
    target = bpy.ops
    for part in path.split('.'):
        target = getattr(target, part)
    return target


def safe_extract(archive, root):
    for info in archive.infolist():
        name = info.filename.replace('\\', '/')
        pure = PurePosixPath(name)
        if not name or pure.is_absolute() or '..' in pure.parts or (pure.parts and pure.parts[0].endswith(':')):
            raise PreviewError('invalid-archive', f'Unsafe archive path: {info.filename}')
        target = root.joinpath(*pure.parts)
        if info.is_dir():
            target.mkdir(parents=True, exist_ok=True)
            continue
        target.parent.mkdir(parents=True, exist_ok=True)
        with archive.open(info) as source, target.open('wb') as destination:
            shutil.copyfileobj(source, destination)


def call_import(candidates, path):
    errors = []
    for name in candidates:
        try:
            reset_scene()
            operator(name)(filepath=str(path))
            return
        except Exception as error:
            errors.append(f'{name}: {error}')
    raise PreviewError('format-unsupported', f'No usable importer for {path.suffix}: ' + ' | '.join(errors))


def import_model(path):
    extension = path.suffix.lower()
    if extension == '.blend':
        bpy.ops.wm.open_mainfile(filepath=str(path))
        return
    if extension in {'.glb', '.gltf', '.vrm'}:
        call_import(['import_scene.gltf'], path)
        return
    if extension == '.fbx':
        call_import(['import_scene.fbx', 'wm.fbx_import'], path)
        return
    if extension == '.obj':
        call_import(['wm.obj_import', 'import_scene.obj'], path)
        return
    if extension == '.ply':
        call_import(['wm.ply_import', 'import_mesh.ply'], path)
        return
    if extension == '.stl':
        call_import(['wm.stl_import', 'import_mesh.stl'], path)
        return
    if extension in {'.usd', '.usda', '.usdc', '.usdz'}:
        if extension == '.usdz':
            try:
                call_import(['wm.usd_import'], path)
                return
            except PreviewError:
                pass
            target = path.parent / f'{path.stem}_usdz'
            target.mkdir(parents=True, exist_ok=True)
            with zipfile.ZipFile(path) as archive:
                safe_extract(archive, target)
            candidates = sorted(target.rglob('*.usd')) + sorted(target.rglob('*.usda')) + sorted(target.rglob('*.usdc'))
            if not candidates:
                raise PreviewError('format-unsupported', 'USDZ contains no USD scene')
            import_model(candidates[0])
            return
        call_import(['wm.usd_import'], path)
        return
    if extension == '.abc':
        call_import(['wm.alembic_import'], path)
        return
    if extension == '.otio':
        call_import(['wm.otio_import'], path)
        return
    if extension == '.spz':
        call_import(['wm.spz_import'], path)
        return
    if extension == '.dae':
        call_import(['wm.collada_import', 'import_scene.collada'], path)
        return
    if extension in {'.x3d', '.wrl'}:
        call_import(['import_scene.x3d'], path)
        return
    if extension == '.3ds':
        call_import(['import_scene.3ds', 'wm.import_3ds'], path)
        return
    raise PreviewError('format-unsupported', f'Unsupported Blender format: {extension}')


def main():
    args = sys.argv[sys.argv.index('--') + 1:]
    if len(args) != 2:
        raise PreviewError('invalid-archive', 'Expected archive and output paths')
    archive_path = Path(args[0])
    output_path = Path(args[1])
    with tempfile.TemporaryDirectory(prefix='dsh-blender-preview-') as temporary:
        work = Path(temporary)
        with zipfile.ZipFile(archive_path) as archive:
            try:
                manifest = json.loads(archive.read(MANIFEST_NAME))
                primary_name = manifest['primary']
            except Exception as error:
                raise PreviewError('invalid-archive', f'Invalid model manifest: {error}')
            if not isinstance(primary_name, str) or not primary_name or Path(primary_name).name != primary_name or primary_name in {'.', '..'}:
                raise PreviewError('invalid-archive', 'Invalid primary model name')
            safe_extract(archive, work)
        primary = work / primary_name
        if not primary.is_file():
            raise PreviewError('invalid-archive', 'Primary model is missing from the archive')
        import_model(primary)
        if not bpy.data.objects:
            raise PreviewError('empty', 'The model contains no objects')
        bpy.ops.export_scene.gltf(
            filepath=str(output_path),
            export_format='GLB',
            use_selection=False,
            export_apply=True,
        )


if __name__ == '__main__':
    try:
        main()
    except PreviewError as error:
        print(f'BLENDER_PREVIEW_ERROR:{error.code}:{error.message}', file=sys.stderr)
        sys.exit(2)
    except Exception as error:
        print(f'BLENDER_PREVIEW_ERROR:conversion-failed:{error}', file=sys.stderr)
        sys.exit(1)
