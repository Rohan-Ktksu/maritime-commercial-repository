import {swell} from "./stroke.js";
import * as T from "three";

const slots=20, life=1.05, sprayCount=112;
const up=new T.Vector3(0,1,0);

// The same world-space impulses bend the reflection and carry aerated water away from the limb.
export async function addStrokeWater(scene,water,contacts) {
  const atlas=await new T.TextureLoader().loadAsync("/survivor/stroke-water.png");
  atlas.colorSpace=T.NoColorSpace;
  const impulses=Array.from({length:slots},()=>new T.Vector4(0,0,-10,0));
  water.material.uniforms.contactMap={value:atlas};
  water.material.uniforms.contacts={value:impulses};
  const shader=water.material.fragmentShader;
  const normalLine="vec3 surfaceNormal = normalize( noise.xzy * vec3( 1.5, 1.0, 1.5 ) );";
  water.material.fragmentShader=`uniform sampler2D contactMap;
    uniform vec4 contacts[${slots}];
    `+shader.replace(normalLine,normalLine+`
    float contactFoam=0.;
    if(abs(worldPosition.x)<1.8 && abs(worldPosition.z-swimmerDistance)<3.4){
      vec2 slope=vec2(0.);
      for(int i=0;i<${slots};i++){
        vec4 e=contacts[i];float age=time-e.z;
        if(age<0. || age>=${life} || e.w==0.)continue;
        float foot=step(e.w,0.), side=sign(e.x);
        float span=mix(.105,.085,foot)+age*.18;
        float lengthZ=mix(.23,.26,foot)+age*.37;
        vec2 delta=worldPosition.xz-e.xy;
        delta.x-=side*age*mix(.12,.055,foot);
        delta.y+=age*mix(.33,.48,foot);
        vec2 uv=vec2(.5+.5*side*delta.x/span,(.075-delta.y)/lengthZ);
        if(any(lessThan(uv,vec2(0.))) || any(greaterThan(uv,vec2(1.))))continue;
        vec3 profile=texture2D(contactMap,vec2((foot+clamp(uv.x,.002,.998))*.5,1.-uv.y)).rgb;
        float force=abs(e.w)*(1.-smoothstep(.16,${life},age));
        slope+=(profile.rg-.5)*vec2(side,-1.)*force*1.9;
        contactFoam=max(contactFoam,profile.b*force);
      }
      surfaceNormal=normalize(surfaceNormal+vec3(slope.x,0.,slope.y));
    }
    `)
    .replace("clamp(foam,0.,.40)","clamp(foam+.88*contactFoam,0.,.92)");
  const spray=new T.InstancedMesh(new T.SphereGeometry(1,7,5),
    new T.MeshStandardMaterial({color:0xbadad8,roughness:.22,transparent:true,opacity:.78,depthWrite:false}),sprayCount);
  spray.frustumCulled=false;spray.count=0;spray.instanceMatrix.setUsage(T.DynamicDrawUsage);
  scene.add(spray);
  const drops=Array.from({length:sprayCount},()=>({p:new T.Vector3(),v:new T.Vector3(),at:-10,r:0}));
  const dummy=new T.Object3D(), direction=new T.Vector3();
  const previous=contacts.map(()=>new T.Vector3()), here=new T.Vector3();
  const lastEmission=contacts.map(()=>-10);
  let active=false,prevDistance=0,prevBend=0,slot=0,dropIndex=0;
  function emit(i,time,surface,force) {
    const foot=i>=2,side=i%2?1:-1;
    impulses[slot].set(here.x,here.z,time,(foot?-1:1)*force);
    slot=(slot+1)%slots;
    const count=foot?7:4;
    for(let j=0;j<count;j++){
      const drop=drops[dropIndex];
      dropIndex=(dropIndex+1)%sprayCount;
      const f=(j+.5)/count, angle=j*2.40+i*.78;
      drop.at=time;drop.r=.0035+.0045*f;
      drop.p.set(here.x+.025*Math.sin(angle),surface+.006,here.z+.022*Math.cos(angle));
      drop.v.set(side*(.07+.21*Math.sin(angle)),(.33+.55*f)*force*(foot?1.35:1),-(.27+.41*f)*force);
    }
  }
  return (key,time,dt,distance,bend)=>{
    for(let i=0;i<contacts.length;i++){
      contacts[i].getWorldPosition(here);
      if(active && dt>0){
        const surface=water.position.y+swell(here.x,here.z,time);
        const backward=(previous[i].z-here.z+distance-prevDistance)/dt;
        const down=(previous[i].y-here.y)/dt;
        const foot=i>=2;
        const pressure=foot?Math.max(0,(prevBend-bend)/dt)*.67+Math.max(0,down)*.66:backward;
        const gap=here.y-surface;
        if(key!=="swim" && !foot && Math.abs(gap)<.037 && time-lastEmission[i]>.27){
          const sweep=Math.abs(here.x-previous[i].x)/dt;
          if(sweep>.025){emit(i,time,surface,Math.min(.26,.08+.95*sweep));lastEmission[i]=time;}
        }
        if(key==="swim" && pressure>(foot?.24:.27) && gap<(foot?.14:.065) && gap>-.22 && time-lastEmission[i]>(foot?.12:.105)){
          const immersion=1-T.MathUtils.smoothstep(Math.abs(gap),.07,.24);
          emit(i,time,surface,T.MathUtils.clamp(pressure*(foot?1.24:1.35)*immersion,.18,1.15));
          lastEmission[i]=time;
        }
      }
      previous[i].copy(here);
    }
    active=true;prevDistance=distance;prevBend=bend;
    let visible=0;
    for(const drop of drops){
      const age=time-drop.at;
      if(age<0 || age>2*drop.v.y/5.6)continue;
      dummy.position.copy(drop.p).addScaledVector(drop.v,age);dummy.position.y-=2.8*age*age;
      direction.copy(drop.v);direction.y-=5.6*age;
      dummy.quaternion.setFromUnitVectors(up,direction.normalize());
      dummy.scale.set(drop.r,drop.r*1.8,drop.r);dummy.updateMatrix();spray.setMatrixAt(visible++,dummy.matrix);
    }
    spray.count=visible;if(visible)spray.instanceMatrix.needsUpdate=true;
  };
}
