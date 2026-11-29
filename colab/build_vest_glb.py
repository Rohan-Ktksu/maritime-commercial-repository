"""Automated Colab Pro A100/L4 GPU builder for All-Domain Maritime Survival Vest .GLB meshes."""

from __future__ import annotations

import gc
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
    run("pip install -e . --no-build-isolation -q", cwd=REPO_DIR / "hy3dpaint" / "custom_rasterizer")
    run(
        "python -c \"import torch; from torch.utils.cpp_extension import load; "
        "load(name='mesh_inpaint_processor', sources=['mesh_inpaint_processor.cpp'], verbose=True)\"",
        cwd=REPO_DIR / "hy3dpaint" / "DifferentiableRenderer",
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

    import os

    os.chdir(str(REPO_DIR))
    sys.path.insert(0, str(REPO_DIR / "hy3dshape"))
    sys.path.insert(0, str(REPO_DIR / "hy3dpaint"))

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
        painted_glb = OUT_DIR / f"painted_{out_name}"
        final_glb = OUT_DIR / out_name
        print(f"Baking PBR textures onto {out_name}...", flush=True)
        paint_pipe(
            mesh_path=str(raw_glb),
            image_path=str(clean_png),
            output_mesh_path=str(painted_glb),
        )
        scene_or_mesh = trimesh.load(str(painted_glb))
        extents = scene_or_mesh.extents
        scale = target_height_m / max(float(extents[1]), 1e-4)
        scene_or_mesh.apply_translation(-scene_or_mesh.centroid)
        scene_or_mesh.apply_scale(scale)
        scene_or_mesh.export(str(final_glb))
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
