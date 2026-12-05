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
  for(let i=0;i<4;i++){
    const finger=oval(palm,seals,[(i-1.5)*.016,.086-Math.abs(i-1)*.007,.005],[.009,.036-Math.abs(i-1)*.003,.009]);
    finger.rotation.z=(1.5-i)*.055;
  }
  const thumb=oval(palm,seals,[-side*.04,.042,.007],[.012,.035,.011]);thumb.rotation.z=side*.55;
  const shoulder=v(side*.207,.167,0);
  oval(group,neoprene,shoulder.toArray(),[.084,.082,.079]);
  return (hand,paddle)=>{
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
  return (bend,swimming)=>{
    leg.rotation.x=-.18+swimming*(.23-.30*bend);
    leg.rotation.z=side*swimming*(.045+.38*bend);
    knee.rotation.x=-.18+swimming*(.18+1.18*bend);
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
  const glint=oval(torso,new T.MeshBasicMaterial({color:0xffedbb}),[.108,.242,.115],[.012,.008,.005]);
  const pouch=oval(torso,mat(0xb5b49a),[.165,-.15,.255],[.027,.046,.015]);
  const tube=new T.Mesh(new T.TubeGeometry(new T.LineCurve3(v(0,0,0),v(0,1,0)),1,.004,8,false),seals);torso.add(tube);
  const mouthpiece=oval(torso,seals,[0,0,0],[.009,.014,.009]);
  const tubeStart=v(-.102,-.036,.206);
  const activeHand=v(0,0,0);
  const inverseTorso=new T.Quaternion();
  const neutralPitch=1.32;
  let lastKey=null;
  const hands=[v(-.27,0,.28),v(.27,0,.28)];
  function pose(key,time,delta,snap,stroke) {
    const swim=key==="swim", drift=Math.sin(time*1.6);
    const blend=snap || lastKey===null?1:1-Math.exp(-delta*6);
    torso.rotation.x=T.MathUtils.lerp(torso.rotation.x,swim?stroke[3]:key==="flotation"?-.22:.01,blend);
    root.position.y=T.MathUtils.lerp(root.position.y,(swim?stroke[4]:key==="flotation"?-.005:.155)+drift*(swim?.003:.009),blend);
    root.rotation.z=drift*(swim?.014:.012);
    inverseTorso.copy(torso.quaternion).invert();
    // The vest stays strapped at the chest. Flotation lets its collar lag the pitch of the shoulders slightly.
    const load=swim?neutralPitch-stroke[3]:0;
    vest.scene.rotation.x=T.MathUtils.lerp(vest.scene.rotation.x,-load*.30,blend);
    vest.scene.position.z=T.MathUtils.lerp(vest.scene.position.z,.063+load*.038,blend);
    head.rotation.x=-torso.rotation.x*(swim?.69:.86)-.055;head.rotation.y=(swim?.038:.065)*Math.sin(time*.84);
    const reach=.5-.5*Math.cos(time*2.30);
    for(const [i,side] of [-1,1].entries()){
      const target=swim?v(side*stroke[0],stroke[1],stroke[2]).applyQuaternion(inverseTorso):
        v(side*(.275+.024*drift),-.22,.13);
      if(!swim){
        if(key==="flotation")target.set(side*.114,.16+.016*reach,.226);
        if(key==="beacon" && side===1)target.set(.14,.18+.045*reach,.153);
        if(key==="signal" && side===1)target.set(.119,.215+.019*reach,.15);
        if(key==="sensing" && side===1)target.set(.056,.002+.012*reach,.252);
        if(key==="hydration" && side===-1)target.set(-.095+.057*reach,.04+.245*reach,.239-.088*reach);
        if(key==="supplies" && side===1)target.set(.165,-.127+.104*reach,.270);
      }
      if(swim){
        // Present the palm to the backward sweep, then turn it flat during recovery.
        const catchWeight=T.MathUtils.smoothstep(stroke[0],.12,.36);
        bladeAngle.set(Math.PI*.5+1.10*catchWeight,side*.25*catchWeight,0,"YXZ");
        paddle.setFromEuler(bladeAngle).premultiply(inverseTorso);
      }
      hands[i].lerp(target,blend);arms[i](hands[i],swim?paddle:null);legs[i](stroke[5],swim?1:0);
    }
    pouch.visible=key==="supplies";pouch.position.y=-.115+.105*reach;
    glint.visible=key==="signal" && reach>.68;
    activeHand.copy(tubeStart);
    if(key==="hydration")activeHand.copy(hands[0]).add(v(-.015,.009,-.01));
    along(tube,tubeStart,activeHand,1);tube.visible=key==="hydration";mouthpiece.position.copy(activeHand);mouthpiece.visible=tube.visible;
    lastKey=key;
  }
  return {root,pose,contacts};
}
