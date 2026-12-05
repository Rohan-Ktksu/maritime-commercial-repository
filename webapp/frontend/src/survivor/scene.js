import * as T from "three";
import {createWearer} from "./wearer.js";
import {sampleStroke,strokePeriod,strokeDistance} from "./stroke.js";
import {ocean} from "./sea.js";

// Camera positions and sight lines are in garment coordinates, in metres.
const shots={
  swim:     [[1.00,.46,1.66],[0,.143,.12]],
  flotation:[[1.28,.64,.71],[0,.14,-.025]],
  beacon:   [[-.32,.70,.86],[.073,.225,-.064]],
  signal:   [[-.19,.74,.80],[.038,.218,-.027]],
  sensing:  [[.19,.83,.70],[.013,.20,.025]],
  hydration:[[.32,.67,.80],[-.022,.267,-.092]],
  supplies: [[-.26,.72,.81],[.068,.21,.11]],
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
  let distance=0,chapterTime=0,framed=false;
  let requested="swim",strokeMix=1,stage=0,velocity=0;
  const swimEye=new T.Vector3(),swimAim=new T.Vector3();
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
    time+=dt;
    const wantsSwim=requested==="swim" && (key==="swim" || stage<.02);
    // Slow the last stroke under drag. Heel motion, torso pitch and wake share this transition.
    strokeMix=T.MathUtils.clamp(strokeMix+dt*(wantsSwim?.52:-.395),0,1);
    const drive=T.MathUtils.smootherstep(strokeMix,0,1);
    if(key!==requested){
      // Put down a held item and open the fingers before reaching for the next one.
      stage=Math.max(0,stage-dt*.98);
      if(stage===0){key=requested;chapterTime=0;}
    }else if(drive<.04 && key!=="swim"){
      chapterTime+=dt;
      const phase=(chapterTime%7.2)/7.2;
      stage=T.MathUtils.smoothstep(phase,0,.44)*(1-T.MathUtils.smoothstep(phase,.59,.98));
    }
    sampleStroke(time,stroke);
    const drag=1-Math.exp(-dt*(wantsSwim?4.0:1.9));
    velocity=wantsSwim && drive===1?stroke[6]:T.MathUtils.lerp(velocity,drive*stroke[6],drag);
    distance+=dt*velocity;
    wearer.root.position.z=distance;
    const phase=2*Math.PI*time/(3*strokePeriod);
    const approach=.5-.5*Math.cos(phase);
    const yaw=1.63-.46*approach, range=2.36-.42*approach;
    swimAim.set(0,.065+.038*approach,-.055+.34*Math.sin(phase));
    swimEye.set(range*Math.sin(yaw),.84+.13*approach,swimAim.z+range*Math.cos(yaw));
    const shot=shots[key==="swim"?"flotation":key];
    look.fromArray(shot[1]);goal.fromArray(shot[0]);
    goal.sub(look).multiplyScalar(1-.075*stage).add(look);
    goal.lerp(swimEye,drive);look.lerp(swimAim,drive);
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
    wearer.pose(key,time,dt,snap,stroke,stage,drive);moveSea(time,key,blend,distance,strokeDistance*3,velocity,dt,stroke[5],drive);renderer.render(scene,camera);
    if(onFocus && key!=="swim" && drive<.035){
      projected.copy(wearer.focus).project(camera);
      onFocus(key,(1+projected.x)/2,(1-projected.y)/2,key==="flotation"?1-drive:stage);
    }
    snap=false;
    if(playing)queue();
  }
  function queue(){if(visible && !frame)frame=requestAnimationFrame(draw);}
  new ResizeObserver(()=>{size();queue();}).observe(canvas.parentElement);
  size();
  return {
    setChapter(next,immediate){
      if(!immediate && next===key && next!==requested){
        const progress=.5-Math.sin(Math.asin(1-2*stage)/3);
        chapterTime=7.2*.44*progress;
      }
      requested=next;
      if(immediate){
        key=next;strokeMix=next==="swim"?1:0;velocity=0;
        chapterTime=3.5;stage=next==="swim"?0:1;snap=true;
      }
      queue();
    },
    setPlayback(inView,animate){visible=inView;playing=animate;last=0;if(!inView){cancelAnimationFrame(frame);frame=0;}else queue();},
  };
}
