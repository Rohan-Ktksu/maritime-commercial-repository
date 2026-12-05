import * as T from "three";
import {createWearer} from "./wearer.js";
import {sampleStroke,strokePeriod,strokeDistance} from "./stroke.js";
import {ocean} from "./sea.js";

// Camera positions and sight lines are in garment coordinates, in metres.
const shots={
  swim:     [[1.00,.46,1.66],[0,.143,.12]],
  flotation:[[-.94,.39,.69],[0,.185,-.052]],
  beacon:   [[.49,.55,.93],[.112,.316,.118]],
  signal:   [[.55,.51,.91],[.10,.36,.11]],
  sensing:  [[.18,.48,.96],[0,.25,.13]],
  hydration:[[.42,.62,1.16],[-.039,.36,.12]],
  supplies: [[.53,.31,.90],[.15,.075,.23]],
};
export async function createScene(canvas,onFocus) {
  const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:"low-power"});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.55));renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.06;
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(33,1,.025,90);
  const wearer=await createWearer();scene.add(wearer.root);
  const moveSea=await ocean(scene,renderer,wearer.contacts);
  const aim=new T.Vector3(),goal=new T.Vector3(),look=new T.Vector3();
  const rig=new T.Vector3(), aimVelocity=new T.Vector3(), rigVelocity=new T.Vector3();
  const stroke=new Float32Array(7);
  let distance=0, chapterTime=0, framed=false;
  const projected=new T.Vector3();
  let key="swim",frame=0,last=0,time=0,visible=false,playing=false,snap=true;

  // Ease out of the previous shot with its current velocity, including on a quick reversal.
  function settle(value,velocity,destination,dt) {
    const rate=7, decay=Math.exp(-rate*dt);
    for(const axis of ["x","y","z"]){
      const gap=value[axis]-destination[axis];
      const slope=velocity[axis]+rate*gap;
      value[axis]=destination[axis]+(gap+slope*dt)*decay;
      velocity[axis]=(velocity[axis]-rate*slope*dt)*decay;
    }
  }
  function size() {
    const w=canvas.parentElement.clientWidth,h=canvas.parentElement.clientHeight;
    if(w && h){renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();if(!playing)snap=true;}
  }
  function draw(now) {
    frame=0;
    if(!visible)return;
    const dt=playing && last?Math.min((now-last)/1000,.085):0;last=now;
    time+=dt;chapterTime+=dt;
    const phase=(chapterTime%6.4)/6.4;
    const reach=T.MathUtils.smoothstep(phase,.08,.42)*(1-T.MathUtils.smoothstep(phase,.74,.97));
    sampleStroke(time,stroke);
    if(key==="swim")distance+=dt*stroke[6];
    wearer.root.position.z=distance;
    goal.fromArray(shots[key][0]);look.fromArray(shots[key][1]);
    if(key==="swim"){
      // Look across the swimmer's path to read the hips, shoulders and the water passing under the vest.
      const phase=2*Math.PI*time/(3*strokePeriod);
      const approach=.5-.5*Math.cos(phase);
      const yaw=1.63-.46*approach, range=2.36-.42*approach;
      const pass=.34*Math.sin(phase);
      look.set(0,.065+.038*approach,-.055+pass);
      goal.set(range*Math.sin(yaw),.84+.13*approach,look.z+range*Math.cos(yaw));
    }
    if(key!=="swim")goal.sub(look).multiplyScalar(1-.12*reach).add(look);
    if(camera.aspect<1.25)goal.sub(look).multiplyScalar(1.16).add(look);
    if(snap || !framed){
      framed=true;
      rig.copy(goal);aim.copy(look);rigVelocity.set(0,0,0);aimVelocity.set(0,0,0);
    }else{
      settle(rig,rigVelocity,goal,dt);settle(aim,aimVelocity,look,dt);
    }
    camera.position.copy(rig);camera.position.z+=distance;
    camera.lookAt(aim.x,aim.y,aim.z+distance);
    const blend=snap?1:1-Math.exp(-dt*5);
    wearer.pose(key,time,dt,snap,stroke,reach);moveSea(time,key,blend,distance,strokeDistance*3,stroke[6],dt,stroke[5]);renderer.render(scene,camera);
    if(onFocus && key!=="swim"){
      projected.copy(wearer.focus).project(camera);
      onFocus(key,(1+projected.x)/2,(1-projected.y)/2,reach);
    }
    snap=false;
    if(playing)queue();
  }
  function queue(){if(visible && !frame)frame=requestAnimationFrame(draw);}
  new ResizeObserver(()=>{size();queue();}).observe(canvas.parentElement);
  size();
  return {
    setChapter(next,immediate){
      if(next!==key)chapterTime=immediate?3.5:0;
      key=next;snap=immediate;queue();
    },
    setPlayback(inView,animate){visible=inView;playing=animate;last=0;if(!inView){cancelAnimationFrame(frame);frame=0;}else queue();},
  };
}
