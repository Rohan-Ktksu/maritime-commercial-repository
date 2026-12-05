const articles=[...document.querySelectorAll(".scene-chapters article")];
const plate=document.querySelector(".study-plate"), viewport=document.querySelector("#viewport");
const poster=document.querySelector("#scene-poster"), canvas=document.querySelector("#ocean-view");
const previous=document.querySelector("#previous"), next=document.querySelector("#next"), play=document.querySelector("#play");
const status=document.querySelector("#scene-status"), media=matchMedia("(prefers-reduced-motion: reduce)");
let active=-1, player, paused=media.matches, visible=false, loading=false, failed=false;
const studyFilm=document.getElementById("study-film-dialog");
const point=document.getElementById("feature-point");
const featureLabels={
  flotation:["Raised collar","Head resting in collar"],
  beacon:["Shoulder locator","Beacon tab lifted"],
  signal:["Signal lens","Light on"],
  sensing:["Liner beneath shell","Palm over liner"],
  hydration:["Drinking tube","Mouthpiece at lips"],
  supplies:["Supply pocket","Pack lifted"],
};
function markFeature(key,x,y,reach) {
  if(articles[active]?.id!==key || failed)return;
  const label=featureLabels[key][Number(reach>.92)];
  if(point.textContent!==label)point.textContent=label;
  point.hidden=x<.025 || x>.975 || y<.04 || y>.96;
  const width=viewport.clientWidth, labelRoom=point.offsetWidth+30;
  const leftFits=x*width>=labelRoom,rightFits=(1-x)*width>=labelRoom;
  point.classList.toggle("align-left",leftFits && (key==="hydration" || x>.5 || !rightFits));
  point.style.left=(100*x)+"%";point.style.top=(100*y)+"%";
}
function refreshPlayback() {
  play.disabled=!player || failed;
  play.textContent=paused?"Play motion":"Pause motion";
  play.setAttribute("aria-pressed",String(paused));
  if(player && !failed) {status.textContent=paused?"Motion paused":"Live 3D";player.setPlayback(visible && !document.hidden && !studyFilm.open,!paused);}
}
function chapter(index) {
  if(index===active)return;
  active=index;point.hidden=true;
  const article=articles[index],name=article.querySelector("h2").textContent;
  previous.disabled=index===0;next.disabled=index===articles.length-1;
  document.querySelector("#scene-title").textContent=name;
  document.querySelector("#scene-counter").textContent=String(index+1).padStart(2,"0")+" / 07";
  poster.src="/survivor/"+article.id+".jpg";poster.alt=name+" — survivor demonstration";
  canvas.setAttribute("aria-label",name+" — survivor demonstration");
  player?.setChapter(article.id,paused);
}
function readScroll() {
  const narrow=matchMedia("(max-width:760px)").matches;
  const line=narrow ? plate.getBoundingClientRect().bottom+Math.max(32,(innerHeight-plate.offsetHeight)*.36) : innerHeight*.48;
  let index=0;
  for(let i=1;i<articles.length;i++){if(articles[i].getBoundingClientRect().top>line)break;index=i;}
  chapter(index);
}
let pending=false;
function queueScroll(){if(!pending){pending=true;requestAnimationFrame(()=>{pending=false;readScroll();});}}
addEventListener("scroll",queueScroll,{passive:true});addEventListener("resize",queueScroll);
function go(index) {
  const target=articles[index]; if(!target)return;
  history.replaceState(null,"","#"+target.id);
  target.scrollIntoView({block:"start",behavior:media.matches?"instant":"smooth"});
}
previous.onclick=()=>go(active-1);next.onclick=()=>go(active+1);
play.onclick=()=>{paused=!paused;refreshPlayback();};
media.addEventListener("change",()=>{paused=media.matches;refreshPlayback();});
document.addEventListener("visibilitychange",refreshPlayback);
function fallback(){
  failed=true;point.hidden=true;canvas.hidden=true;poster.hidden=false;play.disabled=true;
  status.textContent="Still view";player?.setPlayback(false,false);
}
async function prepare() {
  if(loading || failed)return;
  loading=true;
  try {
    const {createScene}=await import("./scene.js");
    player=await createScene(canvas,markFeature);
    player.setChapter(articles[active].id,paused);
    player.setPlayback(true,false);
    canvas.hidden=false;poster.hidden=true;
    refreshPlayback();
  } catch(error){console.warn("Survivor scene unavailable",error);fallback();}
}
canvas.addEventListener("webglcontextlost",event=>{event.preventDefault();fallback();});
new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;if(visible)prepare();refreshPlayback();},{rootMargin:"90px"}).observe(viewport);
readScroll();

const film=document.getElementById("swim-film");
const filmButton=document.getElementById("film-play");
let filmVisible=false, filmPaused=media.matches;

function syncFilm() {
  if(!filmVisible || document.hidden || filmPaused) film.pause();
  else film.play().catch(error=>{
    // Scrolling out of view can interrupt a pending play request. Resume on return.
    if(error.name==="AbortError")return;
    filmPaused=true;
    filmButton.textContent="Play swim film";
    filmButton.setAttribute("aria-pressed","true");
  });
  filmButton.textContent=filmPaused?"Play swim film":"Pause swim film";
  filmButton.setAttribute("aria-pressed",String(filmPaused));
}
filmButton.addEventListener("click",()=>{filmPaused=!filmPaused;syncFilm();});
media.addEventListener("change",()=>{filmPaused=media.matches;syncFilm();});
document.addEventListener("visibilitychange",syncFilm);
new IntersectionObserver(([entry])=>{filmVisible=entry.isIntersecting;syncFilm();}).observe(film);

const fullSequence=studyFilm.querySelector("video");
document.getElementById("watch-study").onclick=()=>{
  studyFilm.showModal();
  refreshPlayback();
  if(!fullSequence.hasAttribute("src"))fullSequence.src="/survivor/afloat-study.mp4";
  fullSequence.play().catch(()=>{}); // Native controls also allow manual playback.
};
studyFilm.addEventListener("close",()=>{fullSequence.pause();refreshPlayback();});
