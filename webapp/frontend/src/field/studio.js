const images = {
  "hero": "/field/hero.jpg",
  "merchant": "/field/merchant.jpg",
  "csar": "/field/csar.jpg",
  "electronics": "/field/electronics.jpg",
  "hero-cutout": "/field/hybrid-cutout.webp"
};
const select = (query, root = document) => root.querySelector(query);
const all = (query, root = document) => [...root.querySelectorAll(query)];
function applyImage(image, asset, alt) {
  image.src = images[asset];
  if (alt) image.alt = alt;
}
function pressOnly(buttons, activeButton) {
  for (const button of buttons) button.setAttribute("aria-pressed", String(button === activeButton));
}


const navigation = select("#site-nav");
const menu = select(".nav-toggle");
function setMenu(open) {
  navigation.classList.toggle("is-open", open);
  menu.setAttribute("aria-expanded", String(open));
}
menu.addEventListener("click", () => setMenu(menu.getAttribute("aria-expanded") === "false"));
for (const link of all("a", navigation)) link.addEventListener("click", () => setMenu(false));
select(".site-header").addEventListener("keydown", event => {
  if (event.key === "Escape" && menu.getAttribute("aria-expanded") === "true") {
    setMenu(false);
    menu.focus();
  }
});

const variants = {
  hero: { title:"Hybrid", description:"Integrated flotation and rescue equipment concept.", alt:"Three-quarter render of the Hybrid maritime survival vest", points:[[65,23],[51,15],[63,66]] },
  merchant: { title:"Merchant", description:"High-visibility vest concept for commercial crews.", alt:"Orange Merchant maritime survival vest", points:[[64,22],[41,16],[60,63]] },
  csar: { title:"CSAR", description:"Naval rescue concept with flotation beneath the outer shell.", alt:"Dark olive CSAR maritime survival vest", points:[[30,35],[52,15],[55,64]] }
};
const features = [
  ["Locator beacon","A dedicated beacon is positioned where it can help rescuers locate the wearer."],
  ["Flotation collar","Buoyancy is concentrated near the upper body in the concept design."],
  ["Supply pocket","The front pocket makes emergency supplies accessible from the vest."]
];
const studio = select("#studio");
const stage = select(".stage", studio);
const markerLayer = select(".pins", stage);
const markerButtons = all("[data-feature]", markerLayer);
const variantButtons = all("button[data-variant]", studio);
const modeButtons = all("[data-mode-button]", studio);
const studioImage = select("#studio-image", studio);
const studioTitle = select("#studio-title", studio);
const studioDetail = select("#studio-detail", studio);
let variant = "hero";
let studioMode = "overview";
let feature = 0;
function updateStudio() {
  const selected = variants[variant];
  const inspecting = studioMode === "inspect";
  let title = selected.title;
  let description = selected.description;
  stage.dataset.mode = studioMode;
  stage.dataset.variant = variant;
  markerLayer.hidden = !inspecting;
  pressOnly(variantButtons, variantButtons.find(button => button.dataset.variant === variant));
  pressOnly(modeButtons, modeButtons.find(button => button.dataset.modeButton === studioMode));
  pressOnly(markerButtons, markerButtons[feature]);
  if (studioMode === "cutaway") {
    applyImage(studioImage, "electronics", "Open concept housing for the electronics module");
    title = "Electronics housing";
    description = "Concept cutaway showing where the sensing and signaling electronics sit.";
  } else {
    const asset = studioMode === "overview" && variant === "hero" ? "hero-cutout" : variant;
    applyImage(studioImage, asset, selected.alt);
    if (inspecting) [title, description] = features[feature];
  }
  for (const [index, marker] of markerButtons.entries()) {
    const [x, y] = selected.points[index];
    marker.style.setProperty("--x", x + "%");
    marker.style.setProperty("--y", y + "%");
  }
  studioTitle.textContent = title;
  studioDetail.textContent = description;
}
for (const button of modeButtons) button.addEventListener("click", () => {
  studioMode = button.dataset.modeButton;
  updateStudio();
});
for (const button of variantButtons) button.addEventListener("click", () => {
  variant = button.dataset.variant;
  if (studioMode === "cutaway") studioMode = "overview";
  updateStudio();
});
for (const button of markerButtons) button.addEventListener("click", () => {
  feature = Number(button.dataset.feature);
  updateStudio();
});
select("#explore-vest").addEventListener("click", () => {
  studioMode = "inspect";
  updateStudio();
  modeButtons[1].focus({preventScroll:true});
});

const chapterButtons = all("[data-chapter]");
const chapterKeys = ["flotation", "beacon", "supplies"];
for (const button of chapterButtons) button.addEventListener("click", () => {
  const chapter = chapterKeys[Number(button.dataset.chapter)];
  pressOnly(chapterButtons, button);
  document.getElementById("camera-stop-" + chapter).scrollIntoView({
    block: "start",
    behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
  });
});

const reset = select("[data-reset-view]");
reset.addEventListener("click", () => {
  studioMode = "overview";
  updateStudio();
  stage.dispatchEvent(new Event("reset-view"));
});
import("./viewer.js").catch(() => {
  select("[data-vest-status]").textContent = "Still render · 3D unavailable";
});
