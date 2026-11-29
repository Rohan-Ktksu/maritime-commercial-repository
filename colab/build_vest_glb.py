"""Automated Colab Pro L4 GPU builder for All-Domain Maritime Survival Vest .GLB meshes."""

from __future__ import annotations

import gc
import os
import re
import subprocess
import sys
import urllib.request
from pathlib import Path

BASE_URL = "https://maritime-survival-vest-portal-production-933c7beb.up.railway.app/designs"
REPO_DIR = Path("/content/Hunyuan3D-2.1")
INPUT_DIR = Path("/content/vest_inputs")
OUT_DIR = Path("/content/vest_glb_exports")


def run(cmd: str, cwd: Path | None = None) -> None:
    print(f"+ {cmd}", flush=True)
    subprocess.run(cmd, shell=True, check=True, cwd=str(cwd) if cwd else None)


def ensure_basicsr_py313() -> None:
    bsr_dir = Path("/content/BasicSR")
    if not bsr_dir.exists():
        run(f"git clone -q --depth 1 https://github.com/xinntao/BasicSR.git {bsr_dir}")
    sp = bsr_dir / "setup.py"
    txt = sp.read_text()
    txt = re.sub(
        r"def get_version\(\):[\s\S]*?return locals\(\)\[[^\]]+\]",
        "def get_version():\n    return '1.4.2'",
        txt,
    )
    sp.write_text(txt)
    for fp in bsr_dir.rglob("*.py"):
        src = fp.read_text(errors="ignore")
        if "torchvision.transforms.functional_tensor" in src:
            fp.write_text(src.replace("torchvision.transforms.functional_tensor", "torchvision.transforms.functional"))
    run("pip install -q pymeshlab addict yapf fast-simplification")
    run(f"pip install -q --no-build-isolation --no-deps {bsr_dir}")
    run("pip install -q --no-deps realesrgan")


def patch_no_bpy() -> None:
    mu = REPO_DIR / "hy3dpaint" / "DifferentiableRenderer" / "mesh_utils.py"
    src = mu.read_text()
    if "except ImportError:\n    bpy = None" not in src:
        src = src.replace("import bpy", "try:\n    import bpy\nexcept ImportError:\n    bpy = None", 1)
        src += (
            "\n\nif bpy is None:\n"
            "    import trimesh as _trimesh\n"
            "    def convert_obj_to_glb(obj_path, glb_path, *args, **kwargs):\n"
            "        _m = _trimesh.load(str(obj_path), process=False)\n"
            "        _m.export(str(glb_path))\n"
        )
        mu.write_text(src)
        print("Patched mesh_utils.py with pure-trimesh convert_obj_to_glb fallback.", flush=True)

    smu = REPO_DIR / "hy3dpaint" / "utils" / "simplify_mesh_utils.py"
    if smu.exists():
        stxt = smu.read_text()
        if "simplify_quadric_decimation(target_count)" in stxt:
            smu.write_text(stxt.replace("simplify_quadric_decimation(target_count)", "simplify_quadric_decimation(face_count=target_count)"))
            print("Patched simplify_mesh_utils.py for newer trimesh face_count kwarg.", flush=True)


def main() -> None:
    INPUT_DIR.mkdir(parents=True, exist_ok=True)
    OUT_DIR.mkdir(parents=True, exist_ok=True)

    run("nvidia-smi")

    if not REPO_DIR.exists():
        run(f"git clone -q https://github.com/Tencent-Hunyuan/Hunyuan3D-2.1.git {REPO_DIR}")

    run(
        "pip install -q ninja pybind11 transformers==4.46.0 diffusers==0.30.0 "
        "accelerate huggingface-hub safetensors numpy scipy einops opencv-python "
        "imageio scikit-image rembg trimesh pygltflib xatlas omegaconf pyyaml "
        "tqdm pytorch-lightning torchmetrics timm onnxruntime torchdiffeq pydantic",
        cwd=REPO_DIR,
    )
    ensure_basicsr_py313()
    run("pip install -e . --no-build-isolation -q", cwd=REPO_DIR / "hy3dpaint" / "custom_rasterizer")
    import sysconfig

    ext = sysconfig.get_config_var("EXT_SUFFIX") or ".so"
    run(
        f"c++ -O3 -Wall -shared -std=c++11 -fPIC $(python -m pybind11 --includes) mesh_inpaint_processor.cpp -o mesh_inpaint_processor{ext}",
        cwd=REPO_DIR / "hy3dpaint" / "DifferentiableRenderer",
    )
    patch_no_bpy()

    ckpt = REPO_DIR / "hy3dpaint" / "ckpt" / "RealESRGAN_x4plus.pth"
    ckpt.parent.mkdir(parents=True, exist_ok=True)
    if not ckpt.exists():
        print("Downloading RealESRGAN_x4plus.pth...", flush=True)
        urllib.request.urlretrieve(
            "https://github.com/xinntao/Real-ESRGAN/releases/download/v0.1.0/RealESRGAN_x4plus.pth",
            ckpt,
        )

    targets = {
        "hybrid_vest_real.glb": "01_all_domain_hybrid_vest.jpg",
        "merchant_solas_real.glb": "02_merchant_navy_solas_vest.jpg",
        "military_csar_real.glb": "03_military_naval_csar_vest.jpg",
    }

    for jpg_name in targets.values():
        dst = INPUT_DIR / jpg_name
        urllib.request.urlretrieve(f"{BASE_URL}/{jpg_name}", dst)
        print(f"Downloaded {jpg_name}: {dst.stat().st_size} bytes", flush=True)

    os.chdir(str(REPO_DIR))
    for p in [
        str(REPO_DIR / "hy3dpaint"),
        str(REPO_DIR / "hy3dshape"),
        str(REPO_DIR / "hy3dpaint" / "custom_rasterizer"),
    ]:
        if p not in sys.path:
            sys.path.insert(0, p)

    import custom_rasterizer

    assert hasattr(custom_rasterizer, "rasterize"), f"Bad custom_rasterizer: {custom_rasterizer}"

    import torch
    import trimesh
    from PIL import Image
    from hy3dshape.rembg import BackgroundRemover
    from hy3dshape.pipelines import Hunyuan3DDiTFlowMatchingPipeline
    from textureGenPipeline import Hunyuan3DPaintPipeline, Hunyuan3DPaintConfig

    rembg = BackgroundRemover()
    shape_pipe = Hunyuan3DDiTFlowMatchingPipeline.from_pretrained("tencent/Hunyuan3D-2.1")

    raw_meshes = {}
    for out_name, jpg_name in targets.items():
        img_path = INPUT_DIR / jpg_name
        print(f"Generating 3D shape for {jpg_name}...", flush=True)
        img_rgba = rembg(Image.open(img_path).convert("RGBA"))
        clean_png = OUT_DIR / f"{img_path.stem}_nobg.png"
        img_rgba.save(clean_png)
        mesh = shape_pipe(image=img_rgba)[0]
        raw_glb = OUT_DIR / f"raw_{out_name}"
        mesh.export(raw_glb)
        raw_meshes[out_name] = (raw_glb, clean_png)

    del shape_pipe
    gc.collect()
    torch.cuda.empty_cache()

    conf = Hunyuan3DPaintConfig(max_num_view=6, resolution=512)
    conf.realesrgan_ckpt_path = "hy3dpaint/ckpt/RealESRGAN_x4plus.pth"
    conf.multiview_cfg_path = "hy3dpaint/cfgs/hunyuan-paint-pbr.yaml"
    conf.custom_pipeline = "hy3dpaint/hunyuanpaintpbr"
    paint_pipe = Hunyuan3DPaintPipeline(conf)

    target_height_m = 0.62
    final_files = []
    for out_name, (raw_glb, clean_png) in raw_meshes.items():
        stem = Path(out_name).stem
        painted_obj = OUT_DIR / f"painted_{stem}.obj"
        final_glb = OUT_DIR / out_name
        print(f"Baking PBR textures onto {out_name}...", flush=True)
        paint_pipe(
            mesh_path=str(raw_glb),
            image_path=str(clean_png),
            output_mesh_path=str(painted_obj),
        )
        painted_glb = OUT_DIR / f"painted_{stem}.glb"
        scene_or_mesh = trimesh.load(str(painted_glb if painted_glb.exists() else painted_obj), process=False)
        mesh_obj = list(scene_or_mesh.geometry.values())[0] if isinstance(scene_or_mesh, trimesh.Scene) else scene_or_mesh
        albedo_p = OUT_DIR / f"painted_{stem}.jpg"
        met_p = OUT_DIR / f"painted_{stem}_metallic.jpg"
        rgh_p = OUT_DIR / f"painted_{stem}_roughness.jpg"
        if albedo_p.exists():
            albedo = Image.open(albedo_p).convert("RGB")
            mr_img = None
            if met_p.exists() and rgh_p.exists():
                r_ch = Image.open(rgh_p).convert("L").resize(albedo.size)
                m_ch = Image.open(met_p).convert("L").resize(albedo.size)
                mr_img = Image.merge("RGB", (Image.new("L", albedo.size, 255), r_ch, m_ch))
            mat = trimesh.visual.material.PBRMaterial(
                baseColorTexture=albedo,
                metallicRoughnessTexture=mr_img,
                metallicFactor=1.0 if mr_img else 0.05,
                roughnessFactor=1.0 if mr_img else 0.75,
            )
            mesh_obj.visual = trimesh.visual.TextureVisuals(uv=mesh_obj.visual.uv, material=mat)
        extents = mesh_obj.extents
        scale = target_height_m / max(float(extents[1]), 1e-4)
        mesh_obj.apply_translation(-mesh_obj.centroid)
        mesh_obj.apply_scale(scale)
        mesh_obj.export(str(final_glb))
        print(f"Exported {final_glb.name} ({final_glb.stat().st_size} bytes)", flush=True)
        final_files.append(final_glb)

    try:
        from google.colab import files

        for glb in final_files:
            files.download(str(glb))
    except ImportError:
        print("Saved outside Colab:", [str(p) for p in final_files])


if __name__ == "__main__":
    main()
