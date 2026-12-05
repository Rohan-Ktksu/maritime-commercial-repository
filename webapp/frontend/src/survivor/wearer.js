import {swell,swimLevel} from "./stroke.js";
import * as T from "three";
import { hybridVestUrl } from "../field/vestAsset.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";

const v = (x,y,z) => new T.Vector3(x,y,z);
const mat=(color,roughness=.55)=>new T.MeshStandardMaterial({color,roughness});
const neoprene=mat(0x252e31,.93), seals=mat(0x151c1c,.73), fabric=mat(0x3c4443,.72);
const up=v(0,1,0);
const ball=new T.SphereGeometry(1,28,20);
function oval(group,material,position,scale) {
  const mesh=new T.Mesh(ball,material);mesh.position.set(...position);mesh.scale.set(...scale);group.add(mesh);return mesh;
}
function limb(group,material,radii,length,depth) {
  // Elliptical garment sections taper at the wrist/ankle and swell over muscle.
  const profile=radii.map(([y,r])=>new T.Vector2(r,y*length));
  const mesh=new T.Mesh(new T.LatheGeometry(profile,24),material);
  const holder=new T.Group();mesh.scale.z=depth;holder.add(mesh);group.add(holder);return holder;
}
function along(link,from,to,length) {
  const axis=to.clone().sub(from);
  link.position.copy(from);link.quaternion.setFromUnitVectors(up,axis.clone().normalize());
  link.scale.y=axis.length()/length;
}
function buildArm(group,side,contacts) {
  const upperLength=.295, lowerLength=.26;
  const upper=limb(group,neoprene,[[0,.043],[.08,.070],[.28,.073],[.65,.058],[.9,.05],[1,.045]],upperLength,.91);
  const lower=limb(group,neoprene,[[0,.046],[.15,.053],[.38,.054],[.75,.039],[.96,.032],[1,.032]],lowerLength,.91);
  const elbow=oval(group,neoprene,[0,0,0],[.051,.050,.050]);
  const cuff=oval(lower,seals,[0,lowerLength*.94,0],[.036,.023,.033]);
  cuff.rotation.z=.035;
  const palm=new T.Group();group.add(palm);
  contacts.push(oval(palm,seals,[0,.030,0],[.039,.055,.018]));
  const fingers=[];
  for(let i=0;i<4;i++){
    const finger=oval(palm,seals,[(i-1.5)*.016,.086-Math.abs(i-1)*.007,.005],[.009,.036-Math.abs(i-1)*.003,.009]);
    fingers.push(finger);
    finger.rotation.z=(1.5-i)*.055;
  }
  const thumb=oval(palm,seals,[-side*.04,.042,.007],[.012,.035,.011]);thumb.rotation.z=side*.55;
  const shoulder=v(side*.207,.167,0);
  oval(group,neoprene,shoulder.toArray(),[.084,.082,.079]);
  return (hand,paddle,grip)=>{
    for(let i=0;i<fingers.length;i++){
      const curl=grip*(i===0?.48:1);
      fingers[i].rotation.x=-.96*curl;
      fingers[i].position.y=.086-Math.abs(i-1)*.007-.017*curl;
      fingers[i].position.z=.005-.015*curl;
    }
    const axis=hand.clone().sub(shoulder);
    const distance=T.MathUtils.clamp(axis.length(),.085,upperLength+lowerLength-.002);
    axis.normalize();
    const wrist=shoulder.clone().addScaledVector(axis,distance);
    const bend=v(side*1,-.48,-.22);bend.addScaledVector(axis,-bend.dot(axis)).normalize();
    const a=(upperLength**2-lowerLength**2+distance**2)/(2*distance);
    const joint=shoulder.clone().addScaledVector(axis,a).addScaledVector(bend,Math.sqrt(Math.max(0,upperLength**2-a*a)));
    along(upper,shoulder,joint,upperLength);along(lower,joint,wrist,lowerLength);
    elbow.position.copy(joint);palm.position.copy(wrist);palm.quaternion.copy(paddle??lower.quaternion);
  };
}
function buildLeg(group,side,contacts) {
  const leg=new T.Group();leg.position.set(side*.105,-.29,0);group.add(leg);
  oval(leg,neoprene,[0,-.17,-.008],[.095,.235,.102]);
  const knee=new T.Group();knee.position.y=-.34;leg.add(knee);
  oval(knee,fabric,[0,-.02,.05],[.070,.091,.055]);
  oval(knee,neoprene,[0,-.175,-.015],[.067,.20,.073]);
  contacts.push(oval(knee,seals,[0,-.36,.05],[.064,.065,.139]));
  const heel=new T.Object3D();
  heel.position.set(0,-.36,-.055);knee.add(heel);
  heel.name=side<0?"leftHeel":"rightHeel";
  const point=v(),hinge=v(),vertical=v(),orientation=new T.Quaternion();
  return (bend,swimming,time)=>{
    leg.rotation.x=-.18+swimming*(.23-.30*bend);
    leg.rotation.z=side*swimming*(.045+.38*bend);
    knee.rotation.x=-.18;
    if(!swimming)return;
    knee.getWorldPosition(hinge);
    vertical.copy(up).applyQuaternion(leg.getWorldQuaternion(orientation).invert());
    // Solve the hinged shin against the wave under this heel, preserving limb length.
    const a=-.36*vertical.y-.055*vertical.z, b=.055*vertical.y-.36*vertical.z;
    const clearance=-.095+.165*T.MathUtils.smoothstep(bend,.40,.88);
    for(let i=0;i<2;i++){
      heel.getWorldPosition(point);
      const height=swimLevel+swell(point.x,point.z,time)+clearance-hinge.y;
      knee.rotation.x=T.MathUtils.clamp(Math.atan2(b,a)-Math.acos(T.MathUtils.clamp(height/Math.hypot(a,b),-1,1)),-.35,1.75);
    }
  };
}
function crop(source,test) {
  const g=source.clone(),pos=g.attributes.position,idx=source.index?.array;
  const count=idx?.length??pos.count,triangles=[];
  for(let i=0;i<count;i+=3) {
    const a=idx?idx[i]:i,b=idx?idx[i+1]:i+1,c=idx?idx[i+2]:i+2;
    const mean=method=>(pos[method](a)+pos[method](b)+pos[method](c))/3;
    if(test(mean("getX"),mean("getY"),mean("getZ"))) triangles.push(a,b,c);
  }
  g.setIndex(triangles);return g;
}
export async function createWearer() {
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const textures=new T.TextureLoader(), path="/survivor/";
  const [vest,scan,color,normal]=await Promise.all([loader.loadAsync(hybridVestUrl),
    loader.loadAsync(path+"LeePerrySmith.glb"),textures.loadAsync(path+"Map-COL.jpg"),
    textures.loadAsync(path+"Infinite-Level_02_Tangent_SmoothUV.jpg")]);
  const root=new T.Group(),torso=new T.Group();root.add(torso);
  oval(torso,neoprene,[0,-.015,0],[.178,.304,.122]);
  oval(torso,neoprene,[0,-.267,-.015],[.18,.16,.135]);
  oval(torso,seals,[0,.227,0],[.098,.105,.091]);
  vest.scene.scale.set(.401,.364,.383);
  vest.scene.position.set(.006,.014,.063);
  torso.add(vest.scene);
  const head=new T.Group();head.position.set(0,.256,.010);torso.add(head);
  const geom=scan.scene.getObjectByName("LeePerrySmith").geometry;
  color.colorSpace=T.SRGBColorSpace;color.flipY=true;normal.flipY=true;
  const skin=new T.MeshStandardMaterial({map:color,normalMap:normal,normalScale:new T.Vector2(.50,.50),roughness:.56});
  const face=new T.Mesh(crop(geom,(x,y)=>y> -1.15),skin);
  face.position.y=.060;face.scale.setScalar(.051);head.add(face);
  // Cut the hood opening per pixel so its edge follows the face between scan vertices.
  const hoodMaterial=neoprene.clone();
  hoodMaterial.onBeforeCompile=shader=>{
    shader.vertexShader="varying vec3 hoodPoint;\n"+shader.vertexShader.replace("#include <begin_vertex>",
      "#include <begin_vertex>\nhoodPoint=position;transformed+=normal*.055;");
    shader.fragmentShader="varying vec3 hoodPoint;\n"+shader.fragmentShader.replace("#include <clipping_planes_fragment>",
      `#include <clipping_planes_fragment>
       float edge=pow(hoodPoint.x/1.43,2.)+pow((hoodPoint.y-1.)/1.80,2.);
       if(hoodPoint.y < -1.16 || (hoodPoint.z > .60 && edge < 1.)) discard;`);
  };
  const hood=new T.Mesh(geom,hoodMaterial);hood.position.copy(face.position);hood.scale.copy(face.scale);head.add(hood);
  const contacts=[];
  const arms=[buildArm(torso,-1,contacts),buildArm(torso,1,contacts)];
  const legs=[buildLeg(torso,-1,contacts),buildLeg(torso,1,contacts)];
  const paddle=new T.Quaternion(), bladeAngle=new T.Euler();
  const locator=v(.145,.180,.104), switchPoint=v(.09,.120,.145);
  const liner=v(.012,.052,.179), pocket=v(.161,-.143,.248);
  oval(torso,seals,switchPoint.toArray(),[.018,.024,.009]);
  const lens=oval(torso,new T.MeshStandardMaterial({color:0xc6894b,emissive:0xffaa38}),[.09,.128,.155],[.010,.010,.006]);
  const pouch=new T.Group();torso.add(pouch);
  const packet=new T.Mesh(new T.BoxGeometry(.078,.099,.026),mat(0xcbc49e,.86));pouch.add(packet);
  const binding=new T.Mesh(new T.BoxGeometry(.080,.015,.028),fabric);pouch.add(binding);
  const tubeStart=v(-.112,-.047,.205), clip=v(-.091,.143,.141);
  const hoseCurve=new T.QuadraticBezierCurve3(tubeStart,v(),v());
  const segments=14, segmentGeometry=new T.CylinderGeometry(.005,.005,1,8);
  const hose=new T.InstancedMesh(segmentGeometry,seals,segments);hose.frustumCulled=false;torso.add(hose);
  const link=new T.Object3D(),start=v(),end=v();
  const mouthpiece=oval(torso,mat(0xae7841),[0,0,0],[.010,.012,.017]);
  const bite=v(),tip=v(),focus=v();
  const inverseTorso=new T.Quaternion();
  const neutralPitch=1.32;
  let lastKey=null;
  const hands=[v(-.27,0,.28),v(.27,0,.28)];
  function pose(key,time,delta,snap,stroke,reach) {
    const swim=key==="swim", float=key==="flotation", drift=Math.sin(time*1.6);
    const blend=snap || lastKey===null?1:1-Math.exp(-delta*7);
    const pitch=swim?stroke[3]:float?-.10-.53*reach:.01;
    torso.rotation.x=T.MathUtils.lerp(torso.rotation.x,pitch,blend);
    const rise=swim?stroke[4]+.45*swell(0,root.position.z,time):float?.030-.038*reach:.155;
    root.position.y=T.MathUtils.lerp(root.position.y,rise+drift*(swim?.002:.005),blend);
    root.rotation.z=drift*(swim?.014:.008);
    inverseTorso.copy(torso.quaternion).invert();
    const load=swim?neutralPitch-stroke[3]:0;
    vest.scene.rotation.x=T.MathUtils.lerp(vest.scene.rotation.x,-load*.30,blend);
    vest.scene.position.z=T.MathUtils.lerp(vest.scene.position.z,.063+load*.038,blend);
    head.position.set(0,.256-(float?.025*reach:0),.010-(float?.039*reach:0));
    head.rotation.x=float?.14-.23*reach:-torso.rotation.x*(swim?.69:.86)-.055;
    head.rotation.y=(swim?.038:.022)*Math.sin(time*.84);
    bite.set(0,.064,.106).applyQuaternion(head.quaternion).add(head.position);
    tip.copy(clip).lerp(bite,reach);tip.z+=.056*Math.sin(Math.PI*reach);
    pouch.visible=key==="supplies";
    pouch.position.copy(pocket);pouch.position.y+=.138*reach;pouch.position.z+=.047*reach;
    pouch.rotation.set(.12-.30*reach,-.22,.10);
    const rest=v(),target=v();
    for(const [i,side] of [-1,1].entries()){
      rest.set(side*.25,-.215,.109);
      target.copy(rest);
      if(swim){
        const x=side*stroke[0],z=stroke[2];
        target.set(x,swimLevel+swell(x,root.position.z+z,time)+stroke[1]-root.position.y,z).applyQuaternion(inverseTorso);
        const catchWeight=T.MathUtils.smoothstep(stroke[0],.12,.36);
        bladeAngle.set(Math.PI*.5+1.10*catchWeight,side*.25*catchWeight,0,"YXZ");
        paddle.setFromEuler(bladeAngle).premultiply(inverseTorso);
      }else{
        bladeAngle.set(.14,.10*side,side*.42);
        if(float)target.set(side*(.20+.15*reach),.035-.24*reach,.17-.11*reach);
        if(key==="beacon" && side===1)target.copy(locator).add(v(.064,-.075,.025)).lerp(rest,1-reach);
        if(key==="signal" && side===1)target.copy(switchPoint).add(v(.048,-.096,.029)).lerp(rest,1-reach);
        if(key==="sensing" && side===1){
          target.copy(liner).add(v(.096,-.033,.012)).lerp(rest,1-reach);bladeAngle.z=1.07;
        }
        if(key==="hydration" && side===-1){
          target.copy(tip).add(v(-.071,-.052,.004));bladeAngle.z=-.93;
        }
        if(key==="supplies" && side===1){
          target.copy(pouch.position).add(v(.079,-.055,-.011));bladeAngle.z=.71;
        }
        paddle.setFromEuler(bladeAngle);
      }
      const gripping=(key==="supplies" && side===1) || (key==="hydration" && side===-1);
      const pointing=(key==="signal" || key==="beacon") && side===1;
      hands[i].lerp(target,blend);
      arms[i](hands[i],paddle,gripping?.78:pointing?.65*reach:0);
      legs[i](stroke[5],swim?1:0,time);
    }
    const lit=key==="signal" && reach>.92;
    lens.material.emissiveIntensity=lit?2.8:.04;
    hose.visible=mouthpiece.visible=key==="hydration";
    if(hose.visible){
      hoseCurve.v1.set(-.245,.041+.046*reach,.31);
      hoseCurve.v2.copy(tip);mouthpiece.position.copy(tip);
      for(let i=0;i<segments;i++){
        hoseCurve.getPoint(i/segments,start);hoseCurve.getPoint((i+1)/segments,end);
        link.position.addVectors(start,end).multiplyScalar(.5);
        end.sub(start);link.scale.y=end.length()+.001;
        link.quaternion.setFromUnitVectors(up,end.normalize());
        link.updateMatrix();hose.setMatrixAt(i,link.matrix);
      }
      hose.instanceMatrix.needsUpdate=true;
    }
    if(!swim){
      if(float)focus.set(-.088,.237,-.057);
      if(key==="beacon")focus.copy(locator);
      if(key==="signal")focus.copy(lens.position);
      if(key==="sensing")focus.copy(liner);
      if(key==="hydration")focus.copy(tip);
      if(key==="supplies")focus.copy(pouch.position);
      torso.localToWorld(focus);
    }
    lastKey=key;
  }
  return {root,pose,contacts,focus};
}
