"""Automated Colab Pro A100/L4 High-RAM GPU builder for V6.0 Ultra-HD Maritime Survival Vest .GLB meshes."""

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
OUT_DIR = Path("/content/vest_glb_exports_v6")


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


def patch_hunyuan_v6() -> None:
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
        stxt = stxt.replace("target_count=40000", "target_count=95000")
        stxt = stxt.replace("simplify_quadric_decimation(target_count)", "simplify_quadric_decimation(face_count=target_count)")
        smu.write_text(stxt)
        print("Patched simplify_mesh_utils.py -> 95k high-detail triangles + face_count kwarg.", flush=True)

    tgp = REPO_DIR / "hy3dpaint" / "textureGenPipeline.py"
    if tgp.exists():
        ttxt = tgp.read_text()
        ttxt = ttxt.replace("for i in range(len(enhance_images)):", 'for i in range(len(enhance_images["albedo"])):')
        ttxt = ttxt.replace("self.render.save_mesh(output_mesh_path, downsample=True)", "self.render.save_mesh(output_mesh_path, downsample=False)")
        tgp.write_text(ttxt)
        print("Patched textureGenPipeline.py -> fixed multiview resize loop + native high-res UV bake.", flush=True)


def clean_cutout(img_rgba):
    """Remove white studio edge fringes left by background removal."""
    import cv2
    import numpy as np
    from PIL import Image

    arr = np.array(img_rgba).copy()
    alpha = arr[:, :, 3]
    # Trim 1px outer semi-transparent rim and sharpen opaque silhouette
    kernel = np.ones((3, 3), np.uint8)
    eroded = cv2.erode(alpha, kernel, iterations=1)
    clean_alpha = np.where(alpha > 210, 255, np.minimum(alpha, eroded))
    # Suppress washed-out bright halo pixels near border
    border = (clean_alpha > 0) & (clean_alpha < 245)
    rgb_f = arr[:, :, :3].astype(np.float32)
    lum = rgb_f.mean(axis=2)
    halo = border & (lum > 205)
    clean_alpha[halo] = 0
    arr[:, :, 3] = clean_alpha
    return Image.fromarray(arr, mode="RGBA")


def synthesize_normal_and_ao(albedo_img, roughness_img, size=(1536, 1536)):
    """Derive 2K tangent-space Normal Map + cavity AO with woven Cordura micro-detail."""
    import cv2
    import numpy as np
    from PIL import Image

    alb_2k = albedo_img.resize(size, Image.Resampling.LANCZOS)
    rgb = np.array(alb_2k, dtype=np.float32) / 255.0
    gray = 0.299 * rgb[:, :, 0] + 0.587 * rgb[:, :, 1] + 0.114 * rgb[:, :, 2]

    if roughness_img is not None:
        rgh_2k = np.array(roughness_img.resize(size, Image.Resampling.BILINEAR), dtype=np.float32) / 255.0
    else:
        rgh_2k = np.full(gray.shape, 0.72, dtype=np.float32)

    # Woven 500D Cordura / ripstop micro-grain only on matte fabric areas (roughness > 0.45)
    yy, xx = np.meshgrid(np.arange(size[0], dtype=np.float32), np.arange(size[1], dtype=np.float32), indexing="ij")
    twill = (0.5 * np.sin((xx + yy) * 0.95) + 0.5 * np.sin((xx - yy) * 0.95)).astype(np.float32)
    ripstop = np.where(((xx % 24) < 1.8) | ((yy % 24) < 1.8), np.float32(0.35), np.float32(0.0))
    fabric_mask = np.clip((rgh_2k - 0.42) / 0.35, 0.0, 1.0).astype(np.float32)
    height_map = np.asarray(gray * 0.85 + fabric_mask * (0.018 * twill + 0.012 * ripstop), dtype=np.float32)

    # Structural Sobel gradients -> tangent-space normal map
    gx = cv2.Sobel(height_map, cv2.CV_32F, 1, 0, ksize=3) * 2.2
    gy = cv2.Sobel(height_map, cv2.CV_32F, 0, 1, ksize=3) * 2.2
    nx = -gx
    ny = -gy
    nz = np.ones_like(nx)
    norm_len = np.sqrt(nx * nx + ny * ny + nz * nz) + 1e-6
    normal_rgb = np.stack(
        [
            ((nx / norm_len) * 0.5 + 0.5) * 255.0,
            ((ny / norm_len) * 0.5 + 0.5) * 255.0,
            ((nz / norm_len) * 0.5 + 0.5) * 255.0,
        ],
        axis=-1,
    )
    normal_img = Image.fromarray(np.clip(normal_rgb, 0, 255).astype(np.uint8), mode="RGB")

    # Cavity Ambient Occlusion (darkens deep seams and pocket creases subtly)
    blur_wide = cv2.GaussianBlur(gray, (0, 0), sigmaX=7.0)
    cavity = np.clip(1.0 - np.maximum(0.0, blur_wide - gray) * 1.45, 0.72, 1.0)
    ao_img = Image.fromarray((cavity * 255.0).astype(np.uint8), mode="L")
    return alb_2k, normal_img, ao_img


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
    patch_hunyuan_v6()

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

    import torch
    import custom_rasterizer

    assert hasattr(custom_rasterizer, "rasterize"), f"Bad custom_rasterizer: {custom_rasterizer}"

    import trimesh
    from PIL import Image
    from hy3dshape.rembg import BackgroundRemover
    from hy3dshape.pipelines import Hunyuan3DDiTFlowMatchingPipeline
    from textureGenPipeline import Hunyuan3DPaintPipeline, Hunyuan3DPaintConfig

    raw_meshes = {}
    need_shape = [
        (out_name, jpg_name)
        for out_name, jpg_name in targets.items()
        if not ((OUT_DIR / f"raw_{out_name}").exists() and (OUT_DIR / f"{Path(jpg_name).stem}_nobg.png").exists())
    ]
    if need_shape:
        rembg = BackgroundRemover()
        shape_pipe = Hunyuan3DDiTFlowMatchingPipeline.from_pretrained("tencent/Hunyuan3D-2.1")
        for out_name, jpg_name in need_shape:
            img_path = INPUT_DIR / jpg_name
            print(f"Generating V6.0 high-detail 3D shape (octree=448, steps=60) for {jpg_name}...", flush=True)
            img_rgba = clean_cutout(rembg(Image.open(img_path).convert("RGBA")))
            clean_png = OUT_DIR / f"{img_path.stem}_nobg.png"
            img_rgba.save(clean_png)
            try:
                mesh = shape_pipe(
                    image=img_rgba,
                    num_inference_steps=60,
                    octree_resolution=448,
                    num_chunks=8000,
                    guidance_scale=7.5,
                    dual_guidance_scale=10.5,
                )[0]
            except torch.cuda.OutOfMemoryError:
                torch.cuda.empty_cache()
                print("448 octree OOM fallback -> octree=384, steps=60", flush=True)
                mesh = shape_pipe(
                    image=img_rgba,
                    num_inference_steps=60,
                    octree_resolution=384,
                    num_chunks=8000,
                )[0]
            raw_glb = OUT_DIR / f"raw_{out_name}"
            mesh.export(raw_glb)
        del shape_pipe
        gc.collect()
        torch.cuda.empty_cache()

    for out_name, jpg_name in targets.items():
        img_path = INPUT_DIR / jpg_name
        raw_meshes[out_name] = (OUT_DIR / f"raw_{out_name}", OUT_DIR / f"{img_path.stem}_nobg.png")

    conf = Hunyuan3DPaintConfig(max_num_view=6, resolution=512)
    conf.render_size = 2048
    conf.texture_size = 4096
    conf.realesrgan_ckpt_path = "hy3dpaint/ckpt/RealESRGAN_x4plus.pth"
    conf.multiview_cfg_path = "hy3dpaint/cfgs/hunyuan-paint-pbr.yaml"
    conf.custom_pipeline = "hy3dpaint/hunyuanpaintpbr"
    paint_pipe = None

    target_height_m = 0.62
    final_files = []
    for out_name, (raw_glb, clean_png) in raw_meshes.items():
        stem = Path(out_name).stem
        painted_obj = OUT_DIR / f"painted_{stem}.obj"
        final_glb = OUT_DIR / out_name
        has_painted = any((OUT_DIR / f"painted_{stem}{ext}").exists() for ext in (".png", ".jpg")) and (
            (OUT_DIR / f"painted_{stem}.glb").exists() or painted_obj.exists()
        )
        if not has_painted:
            if paint_pipe is None:
                paint_pipe = Hunyuan3DPaintPipeline(conf)
            print(f"Baking V6.0 PBR + 1.5K Normal/AO textures onto {out_name}...", flush=True)
            paint_pipe(
                mesh_path=str(raw_glb),
                image_path=str(clean_png),
                output_mesh_path=str(painted_obj),
            )
        else:
            print(f"Reusing existing painted PBR atlases for {out_name}...", flush=True)
        painted_glb = OUT_DIR / f"painted_{stem}.glb"
        scene_or_mesh = trimesh.load(str(painted_glb if painted_glb.exists() else painted_obj), process=False)
        mesh_obj = list(scene_or_mesh.geometry.values())[0] if isinstance(scene_or_mesh, trimesh.Scene) else scene_or_mesh
        albedo_p = next((OUT_DIR / f"painted_{stem}{ext}" for ext in (".png", ".jpg") if (OUT_DIR / f"painted_{stem}{ext}").exists()), None)
        met_p = next((OUT_DIR / f"painted_{stem}_metallic{ext}" for ext in (".png", ".jpg") if (OUT_DIR / f"painted_{stem}_metallic{ext}").exists()), None)
        rgh_p = next((OUT_DIR / f"painted_{stem}_roughness{ext}" for ext in (".png", ".jpg") if (OUT_DIR / f"painted_{stem}_roughness{ext}").exists()), None)
        if albedo_p is not None:
            albedo = Image.open(albedo_p).convert("RGB")
            rgh_img = Image.open(rgh_p).convert("L") if rgh_p is not None else None
            met_img = Image.open(met_p).convert("L") if met_p is not None else None

            alb_2k, normal_2k, ao_2k = synthesize_normal_and_ao(albedo, rgh_img, size=(1536, 1536))
            mr_img = None
            if rgh_img is not None and met_img is not None:
                r_ch = rgh_img.resize((1536, 1536), Image.Resampling.BILINEAR)
                m_ch = met_img.resize((1536, 1536), Image.Resampling.BILINEAR)
                mr_img = Image.merge("RGB", (ao_2k, r_ch, m_ch))

            mat = trimesh.visual.material.PBRMaterial(
                baseColorTexture=alb_2k,
                metallicRoughnessTexture=mr_img,
                normalTexture=normal_2k,
                occlusionTexture=ao_2k,
                metallicFactor=1.0 if mr_img else 0.06,
                roughnessFactor=1.0 if mr_img else 0.72,
            )
            mesh_obj.visual = trimesh.visual.TextureVisuals(uv=mesh_obj.visual.uv, material=mat)

        extents = mesh_obj.extents
        scale = target_height_m / max(float(extents[1]), 1e-4)
        mesh_obj.apply_translation(-mesh_obj.centroid)
        mesh_obj.apply_scale(scale)
        mesh_obj.export(str(final_glb))
        print(
            f"Exported {final_glb.name} ({final_glb.stat().st_size} bytes | faces={len(mesh_obj.faces)} | extents={mesh_obj.extents.round(4).tolist()})",
            flush=True,
        )
        final_files.append(final_glb)

    try:
        from google.colab import files

        for glb in final_files:
            files.download(str(glb))
    except ImportError:
        print("Saved outside Colab:", [str(p) for p in final_files])


if __name__ == "__main__":
    main()
