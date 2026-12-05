import * as THREE from "three";
import { hybridVestUrl } from "./vestAsset.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";

const root = document.getElementById("maritime-motion-design");
const studioStage = root.querySelector(".stage");
const modelFiles = { hybrid: hybridVestUrl, merchant: "/field/merchant.glb", csar: "/field/csar.glb" };
const status = root.querySelector("[data-vest-status]");
const pauseButton = root.querySelector("[data-vest-pause]");
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
const chapterButtons = [...root.querySelectorAll("[data-chapter]")];
const viewportElements = [...root.querySelectorAll("[data-model-view]")];
const walkTrack = root.querySelector("[data-walk-track]");
const pinnedStage = root.querySelector("[data-walk-pin]");
const walkCaption = root.querySelector("[data-walk-caption]");
const chapterArticles = [...walkTrack.querySelectorAll(".motion-chapter")];


const poses = {
  overview: [0.48, 0.07, 2.53, 0, 0.07, 0],
  flotation: [1.04, 0.15, 1.58, 0.01, 0.31, 0.04],
  beacon: [0.28, 0.14, 1.08, 0.13, 0.46, 0.14],
  supplies: [-0.63, 0.03, 1.27, -0.14, -0.14, 0.11],
};
const hybridPoses = {
  overview: poses.overview,
  flotation: [.30, .24, 1.49, -.04, .41, -.045],
  beacon: [.38, .15, 1.04, .20, .46, .025],
  supplies: [.46, .12, 1.12, .245, -.235, .28],
};
const hybridMarks = [
  new THREE.Vector3(.20, .46, .025),
  new THREE.Vector3(-.12, .45, -.055),
  new THREE.Vector3(.245, -.235, .28),
];
const focusKeys = ["beacon", "flotation", "supplies"];
const walkStops = [
  [0.00, "flotation"], [0.12, "flotation"], [0.43, "beacon"],
  [0.52, "beacon"], [0.96, "supplies"], [1.00, "supplies"],
];
const markPositions = [
  new THREE.Vector3(0.18, 0.50, 0.18),
  new THREE.Vector3(-0.10, 0.34, 0.21),
  new THREE.Vector3(-0.20, -0.15, 0.25),
];
const variantNames = { hybrid: "Hybrid vest", merchant: "Merchant vest", csar: "CSAR vest" };

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const cache = new Map();
let renderer;
let animationFrame = 0;
let lastFrame = 0;
let spinAngle = 0;
let paused = reduceMotion.matches;
let mountedModel;
let activeChapter = 0;
let heroKey;
let modelFailed = false;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(34, 1, 0.025, 30);
const target = new THREE.Vector3();
const projected = new THREE.Vector3();
scene.add(new THREE.HemisphereLight(0xfff4dd, 0x728483, 1.55));
const keyLight = new THREE.DirectionalLight(0xfff2df, 1.9);
keyLight.position.set(2, 3, 5);
scene.add(keyLight);
const fill = new THREE.DirectionalLight(0xd2edff, 1.3);
fill.position.set(-4, 1, -2);
scene.add(fill);

function normalizeModel(gltf, variant) {
  const model = gltf.scene;
  const bounds = new THREE.Box3().setFromObject(model);
  const size = bounds.getSize(new THREE.Vector3());
  const unit = 1.32 / Math.max(size.x, size.y, size.z);
  const center = bounds.getCenter(new THREE.Vector3());
  const holder = new THREE.Group();
  holder.add(model);
  model.position.sub(center);
  holder.scale.setScalar(unit);
  holder.position.y = 0.06;
  model.traverse(child => {
    if (!child.isMesh) return;
    if (!child.geometry.getAttribute("normal")) child.geometry.computeVertexNormals();
    if (variant === "hybrid") return;
    const materials = Array.isArray(child.material) ? child.material : [child.material];
    for (const material of materials) {
      material.roughness = Math.max(material.roughness, 0.39);
      if (variant === "merchant") {
        material.clippingPlanes = [new THREE.Plane(new THREE.Vector3(0, 1, 0), 0.39)];
      }
    }
  });
  return holder;
}


function modelEntry(key) {
  if (!modelFiles[key]) return null;
  if (!cache.has(key)) {
    const entry = { model: null, error: false };
    cache.set(key, entry);
    loader.loadAsync(modelFiles[key]).then(gltf => {
      entry.model = normalizeModel(gltf, key);
      scheduleFrame();
      refreshStatus();
    }).catch(error => {
      entry.error = true;
      console.error("The vest GLB did not load", error);
      refreshStatus();
    });
  }
  return cache.get(key);
}

function refreshStatus() {
  const variant = studioStage.dataset.variant === "hero" ? "hybrid" : studioStage.dataset.variant;
  const entry = cache.get(variant);
  const show3D = studioStage.dataset.mode !== "cutaway" && !!entry?.model && !modelFailed;
  pauseButton.hidden = !show3D || studioStage.dataset.mode !== "overview";
  if (studioStage.dataset.mode === "cutaway") status.textContent = "Illustrated cutaway";
  else if (modelFailed || entry?.error) status.textContent = "Still render · 3D unavailable";
  else if (show3D) status.textContent = "Live 3D · drag to rotate";
  else status.textContent = "Loading live 3D…";
}

function setPaused(value) {
  paused = value;
  pauseButton.setAttribute("aria-pressed", String(paused));
  pauseButton.textContent = paused ? "Play rotation" : "Pause rotation";
  scheduleFrame();
}

const views = viewportElements.map(element => {
  const canvas = element.querySelector("canvas");
  return {
    element, canvas, context: canvas.getContext("2d", { alpha: true }),
    key: element.dataset.modelView, visible: false,
    progress: 0, goal: 0, speed: 0, yaw: 0, pitch: 0, zoom: 1, pointer: null,
    drawn: false, dirty: true,
  };
});
const walkView = views.find(view => view.key === "walkthrough");

function projectHeroMarkers(view) {
  const markerLayer = studioStage.querySelector(".pins");
  if (markerLayer.hidden) return;
  const pinBounds = markerLayer.getBoundingClientRect();
  const viewBounds = view.element.getBoundingClientRect();
  [...markerLayer.querySelectorAll("button")].forEach((button, index) => {
    const marks = ["hero", "hybrid"].includes(studioStage.dataset.variant) ? hybridMarks : markPositions;
    projected.copy(marks[index]).project(camera);
    const x = viewBounds.left - pinBounds.left + (projected.x * 0.5 + 0.5) * viewBounds.width;
    const y = viewBounds.top - pinBounds.top + (0.5 - projected.y * 0.5) * viewBounds.height;
    button.style.setProperty("--x", x.toFixed(1) + "px");
    button.style.setProperty("--y", y.toFixed(1) + "px");
  });
}

function showCurrentChapter(progress) {
  const chapter = progress < 0.285 ? 0 : progress < 0.73 ? 1 : 2;
  if (activeChapter === chapter) return;
  activeChapter = chapter;
  chapterButtons.forEach((button, index) => button.setAttribute("aria-pressed", String(index === chapter)));
  chapterArticles.forEach((article, index) => article.toggleAttribute("data-active", index === chapter));
  walkCaption.textContent = chapterArticles[chapter].querySelector(".label").textContent;
}

function currentPose(view) {
  if (view.key === "hero") {
    if (studioStage.dataset.mode === "inspect") {
      const marker = studioStage.querySelector(".pin[aria-pressed='true']");
      const selected = ["hero", "hybrid"].includes(studioStage.dataset.variant) ? hybridPoses : poses;
      return selected[focusKeys[Number(marker?.dataset.feature ?? 0)]];
    }
    const pose = poses.overview.slice();
    pose[0] += spinAngle;
    return pose;
  }
  const endIndex = walkStops.findIndex(([stop], index) => index > 0 && view.progress <= stop);
  const [startPoint, startName] = walkStops[endIndex - 1];
  const [endPoint, endName] = walkStops[endIndex];
  const start = hybridPoses[startName];
  const end = hybridPoses[endName];
  const fraction = (view.progress - startPoint) / (endPoint - startPoint);
  const descendsToPocket = startName === "beacon" && endName === "supplies";
  const phase = descendsToPocket
    ? fraction ** 3 * (10 + fraction * (-15 + 6 * fraction))
    : fraction ** 2 * (3 - 2 * fraction);
  const pose = start.map((value, index) => THREE.MathUtils.lerp(value, end[index], phase));
  if (descendsToPocket) {
    // Pull back through the middle of the move so the viewer can follow the front of the vest.
    const arc = 4 * fraction * (1 - fraction);
    pose[2] += 0.22 * arc ** 3;
  }
  return pose;
}

function updateWalkProgress(scrollDistance) {
  const travel = Math.max(1, walkTrack.clientHeight - pinnedStage.offsetHeight);
  const inset = Number.parseFloat(getComputedStyle(walkTrack).getPropertyValue("--vest-pin-top")) || 0;
  const distance = THREE.MathUtils.clamp(scrollDistance + inset, 0, travel);
  const progress = distance / travel;
  if (modelFailed || cache.get("hybrid")?.error) showCurrentChapter(progress);
  if (Math.abs(walkView.goal - progress) < 0.0001) return;
  walkView.goal = progress;
  walkView.element.dataset.scrollProgress = progress.toFixed(3);
  scheduleFrame();
}

function observeWalkScroll() {
  walkView.element.dataset.scrollProgress = "0.000";
  let pending = 0;
  const readPosition = () => {
    if (pending) return;
    pending = requestAnimationFrame(() => {
      pending = 0;
      updateWalkProgress(-walkTrack.getBoundingClientRect().top);
    });
  };
  window.addEventListener("scroll", readPosition, { passive: true });
  window.addEventListener("resize", readPosition);
  new ResizeObserver(readPosition).observe(walkTrack);
  readPosition();
}

function draw(view) {
  const isHero = view.key === "hero";
  const stageVariant = studioStage.dataset.variant;
  const variant = isHero && stageVariant !== "hero" ? stageVariant : "hybrid";
  const entry = isHero && studioStage.dataset.mode === "cutaway" ? null : modelEntry(variant);
  if (!entry?.model || !view.context) {
    view.element.classList.remove("is-live");
    view.drawn = false;
    return;
  }
  const width = view.element.clientWidth;
  const height = view.element.clientHeight;
  if (!width || !height) return;
  if (mountedModel !== entry.model) {
    if (mountedModel) scene.remove(mountedModel);
    mountedModel = entry.model;
    scene.add(mountedModel);
  }
  const [heading, tilt, distance, x, y, z] = currentPose(view);
  const yaw = heading + view.yaw;
  const pitch = THREE.MathUtils.clamp(tilt + view.pitch, -0.95, 0.95);
  const range = distance * view.zoom;
  target.set(x, y, z);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  camera.position.set(
    x + Math.sin(yaw) * Math.cos(pitch) * range,
    y + Math.sin(pitch) * range,
    z + Math.cos(yaw) * Math.cos(pitch) * range,
  );
  camera.lookAt(target);
  const resolution = Math.min(1.55, devicePixelRatio || 1);
  const pixelWidth = Math.round(width * resolution);
  const pixelHeight = Math.round(height * resolution);
  if (view.canvas.width !== pixelWidth || view.canvas.height !== pixelHeight) {
    view.canvas.width = pixelWidth;
    view.canvas.height = pixelHeight;
  }
  if (renderer.domElement.width !== pixelWidth || renderer.domElement.height !== pixelHeight) {
    renderer.setSize(pixelWidth, pixelHeight, false);
  }
  renderer.render(scene, camera);
  view.context.clearRect(0, 0, pixelWidth, pixelHeight);
  view.context.drawImage(renderer.domElement, 0, 0);
  view.element.classList.add("is-live");
  view.element.dataset.triangles = String(renderer.info.render.triangles);
  view.element.dataset.cameraDistance = range.toFixed(3);
  view.element.dataset.cameraYaw = yaw.toFixed(3);
  if (view === walkView) view.element.dataset.cameraProgress = view.progress.toFixed(4);
  view.drawn = true;
  view.dirty = false;
  if (isHero) projectHeroMarkers(view);
}

function scheduleFrame() {
  if (!animationFrame && renderer && !document.hidden) {
    animationFrame = requestAnimationFrame(frame);
  }
}

function advanceWalkCamera(view, elapsed) {
  const error = view.goal - view.progress;
  if (reduceMotion.matches || error === 0 || (Math.abs(error) < 0.0006 && Math.abs(view.speed) < 0.006)) {
    view.progress = view.goal;
    view.speed = 0;
    return false;
  }

  // Limit both velocity and acceleration when a wheel step moves the scroll target abruptly.
  const dt = Math.min(elapsed, 32) / 1000;
  const acceleration = 3.8;
  const descending = Math.max(view.progress, view.goal) > 0.52;
  const speedLimit = descending ? 0.68 : 0.92;
  const desiredSpeed = Math.sign(error) * Math.min(
    speedLimit, Math.abs(error) * 8, Math.sqrt(2 * acceleration * Math.abs(error)),
  );
  view.speed += THREE.MathUtils.clamp(desiredSpeed - view.speed, -acceleration * dt, acceleration * dt);
  const step = view.speed * dt;
  if (step * error > 0 && Math.abs(step) >= Math.abs(error)) {
    view.progress = view.goal;
    view.speed = 0;
    return false;
  }
  view.progress = THREE.MathUtils.clamp(view.progress + step, 0, 1);
  return true;
}

function frame(time) {
  animationFrame = 0;
  const elapsed = lastFrame ? Math.min(time - lastFrame, 45) : 16;
  lastFrame = time;
  let running = false;
  for (const view of views) {
    if (!view.visible) continue;
    const auto = view.key === "hero" && studioStage.dataset.mode === "overview" && !paused;
    if (auto) spinAngle = (spinAngle + elapsed * 0.00025) % (Math.PI * 2);
    const previousProgress = view.progress;
    const moving = view === walkView && advanceWalkCamera(view, elapsed);
    if (view === walkView) showCurrentChapter(view.progress);
    if (view.dirty || !view.drawn || auto || view.progress !== previousProgress) draw(view);
    running ||= moving || (auto && view.drawn);
  }
  if (running) scheduleFrame();
  else lastFrame = 0;
}

function updateZoom(view, delta) {
  view.zoom = THREE.MathUtils.clamp(view.zoom * delta, 0.68, 1.85);
  view.dirty = true;
  scheduleFrame();
}

function setupInteraction(view) {
  view.element.addEventListener("pointerdown", event => {
    if (event.target.closest("button") || !view.drawn || event.button !== 0) return;
    view.pointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
    view.element.setPointerCapture(event.pointerId);
    if (view.key === "hero" && !paused) setPaused(true);
  });
  view.element.addEventListener("pointermove", event => {
    const prior = view.pointer;
    if (!prior || prior.id !== event.pointerId) return;
    view.yaw -= (event.clientX - prior.x) * 0.011;
    view.pitch = THREE.MathUtils.clamp(view.pitch + (event.clientY - prior.y) * 0.009, -0.95, 0.95);
    prior.x = event.clientX;
    prior.y = event.clientY;
    view.dirty = true;
    scheduleFrame();
  });
  function release(event) {
    if (view.pointer?.id === event.pointerId) view.pointer = null;
  }
  view.element.addEventListener("pointerup", release);
  view.element.addEventListener("pointercancel", release);
  view.element.addEventListener("lostpointercapture", release);
  view.element.addEventListener("keydown", event => {
    if (event.target !== view.element || !view.drawn) return;
    const movement = { ArrowLeft: [-0.16, 0], ArrowRight: [0.16, 0], ArrowUp: [0, 0.12], ArrowDown: [0, -0.12] };
    if (movement[event.key]) {
      event.preventDefault();
      if (view.key === "hero" && !paused) setPaused(true);
      view.yaw += movement[event.key][0];
      view.pitch = THREE.MathUtils.clamp(view.pitch + movement[event.key][1], -0.95, 0.95);
      view.dirty = true;
      scheduleFrame();
    } else if (["+", "=", "-"].includes(event.key)) {
      event.preventDefault();
      updateZoom(view, event.key === "-" ? 1.15 : 0.87);
    }
  });
  for (const button of view.element.querySelectorAll("[data-zoom]")) {
    button.addEventListener("click", () => updateZoom(view, button.dataset.zoom === "in" ? 0.86 : 1.16));
  }
}

function onStudioChange() {
  const next = studioStage.dataset.variant === "hero" ? "hybrid" : studioStage.dataset.variant;
  const heroView = views[0];
  const selected = studioStage.dataset.mode + "/" + next;
  if (heroKey !== selected) {
    heroKey = selected;
    heroView.yaw = heroView.pitch = 0;
    heroView.zoom = 1;
    const name = variantNames[next];
    heroView.element.setAttribute("aria-label", name + ". Drag or use the arrow keys to rotate. Press plus or minus to zoom.");
    heroView.element.querySelector("[data-zoom='in']").setAttribute("aria-label", "Zoom in on " + name);
    heroView.element.querySelector("[data-zoom='out']").setAttribute("aria-label", "Zoom out of " + name);
  }
  if (studioStage.dataset.mode !== "cutaway") modelEntry(next);
  heroView.dirty = true;
  heroView.drawn = false;
  heroView.element.classList.remove("is-live");
  refreshStatus();
  scheduleFrame();
}

function start() {
  observeWalkScroll();
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
    renderer.setClearColor(0x000000, 0);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.localClippingEnabled = true;
  } catch {
    modelFailed = true;
    refreshStatus();
    return;
  }
  const room = new RoomEnvironment();
  const generator = new THREE.PMREMGenerator(renderer);
  scene.environment = generator.fromScene(room, 0.035).texture;
  scene.environmentIntensity = 0.9;
  room.dispose();
  generator.dispose();
  renderer.domElement.addEventListener("webglcontextlost", event => {
    event.preventDefault();
    modelFailed = true;
    cancelAnimationFrame(animationFrame);
    renderer = null;
    views.forEach(view => view.element.classList.remove("is-live"));
    refreshStatus();
  });
  const byElement = new Map(views.map(view => [view.element, view]));
  const intersection = new IntersectionObserver(entries => {
    for (const entry of entries) {
      const view = byElement.get(entry.target);
      view.visible = entry.isIntersecting && entry.intersectionRatio > 0;
      if (view.visible) view.dirty = true;
      else if (view === walkView) view.speed = 0;
    }
    scheduleFrame();
  });
  const size = new ResizeObserver(entries => {
    for (const entry of entries) byElement.get(entry.target).dirty = true;
    scheduleFrame();
  });
  for (const view of views) {
    intersection.observe(view.element);
    size.observe(view.element);
    setupInteraction(view);
  }
  studioStage.addEventListener("click", event => {
    if (event.target.closest("[data-feature]")) onStudioChange();
  });
  new MutationObserver(onStudioChange).observe(studioStage, { attributes: true, attributeFilter: ["data-mode", "data-variant"] });
  studioStage.addEventListener("reset-view", () => {
    spinAngle = 0;
    heroKey = null;
    onStudioChange();
  });
  pauseButton.addEventListener("click", () => setPaused(!paused));
  reduceMotion.addEventListener("change", event => setPaused(event.matches));
  document.addEventListener("visibilitychange", scheduleFrame);
  setPaused(paused);
  onStudioChange();
}

start();
