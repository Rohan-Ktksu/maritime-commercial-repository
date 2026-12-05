import * as T from "three";
import {createWearer} from "./wearer.js";
import {ocean} from "./sea.js";

// Camera positions and sight lines are in garment coordinates, in metres.
const shots={
  swim:     [[1.00,.46,1.66],[0,.143,.12]],
  flotation:[[-.58,.48,1.21],[0,.205,.00]],
  beacon:   [[.49,.55,.93],[.112,.316,.118]],
  signal:   [[.55,.51,.91],[.10,.36,.11]],
  sensing:  [[.20,.46,1.04],[0,.225,.138]],
  hydration:[[-.55,.49,1.03],[-.07,.25,.13]],
  supplies: [[.53,.31,.90],[.15,.075,.23]],
};
export async function createScene(canvas) {
  const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:"low-power"});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.55));renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.06;
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(33,1,.025,90);
  const moveSea=ocean(scene,renderer);
  const wearer=await createWearer();scene.add(wearer.root);
  const aim=new T.Vector3(),goal=new T.Vector3(),look=new T.Vector3();
  let distance=0;
  let key="swim",frame=0,last=0,time=1.5,visible=false,playing=false,snap=true;
  function size() {
    const w=canvas.parentElement.clientWidth,h=canvas.parentElement.clientHeight;
    if(w && h){renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}
  }
  function draw(now) {
    frame=0;
    if(!visible)return;
    const dt=last?Math.min((now-last)/1000,.08):1/60;last=now;
    if(playing){
      time+=dt;
      if(key==="swim")distance+=dt*(.17+.073*Math.sin(time*2.5));
    }
    wearer.root.position.z=distance;
    const blend=snap || !playing?1:1-Math.exp(-dt*4.6);
    goal.fromArray(shots[key][0]);look.fromArray(shots[key][1]);
    if(camera.aspect<1.25)goal.sub(look).multiplyScalar(1.13).add(look);
    if(playing){goal.x+=.032*Math.sin(time*.39);goal.y+=.010*Math.sin(time*.75);}
    goal.z+=distance;look.z+=distance;
    camera.position.lerp(goal,blend);aim.lerp(look,blend);camera.lookAt(aim);
    wearer.pose(key,time,dt,snap || !playing);moveSea(time,key,blend,distance);renderer.render(scene,camera);
    snap=false;
    if(playing)queue();
  }
  function queue(){if(visible && !frame)frame=requestAnimationFrame(draw);}
  new ResizeObserver(()=>{size();queue();}).observe(canvas.parentElement);
  size();
  return {
    setChapter(next,immediate){key=next;snap=immediate;queue();},
    setPlayback(inView,animate){visible=inView;playing=animate;last=0;if(!inView){cancelAnimationFrame(frame);frame=0;}else queue();},
  };
}
