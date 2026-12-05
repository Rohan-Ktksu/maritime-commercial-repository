import {articulateGlove} from "./glove.js";
import {RoundedBoxGeometry} from "three/addons/geometries/RoundedBoxGeometry.js";
import {fitGaze,fitMouth} from "./face.js";
import {loadClearance} from "./handContact.js";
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
// Build one continuous neoprene surface from the shoulder cap to the wrist seal.
function buildSleeve(group,upperLength,lowerLength) {
  const bend=.072;
  const upperProfile=[[-.064,.004],[-.057,.032],[-.042,.052],[-.017,.066],[.018,.074],[.065,.074],[.104,.069],[.153,.062],[upperLength-bend,.052]];
  const lowerProfile=[[bend,.052],[.098,.050],[.133,.047],[.166,.041],[.203,.036],[lowerLength,.029]];
  const bendSteps=8,count=upperProfile.length+bendSteps+lowerProfile.length,around=24;
  const geometry=new T.BufferGeometry(),positions=new T.BufferAttribute(new Float32Array(count*around*3),3);
  positions.setUsage(T.DynamicDrawUsage);geometry.setAttribute("position",positions);
  const indices=[],circle=Array.from({length:around},(_,i)=>[Math.cos(2*Math.PI*i/around),Math.sin(2*Math.PI*i/around)]);
  for(let j=0;j<count-1;j++)for(let i=0;i<around;i++){
    const a=j*around+i,b=j*around+(i+1)%around;
    indices.push(a,a+around,b,b,a+around,b+around);
  }
  geometry.setIndex(indices);
  const mesh=new T.Mesh(geometry,neoprene);mesh.frustumCulled=false;group.add(mesh);
  const center=v(),axis=v(),radial=v(),depth=v();
  return (shoulder,elbow,upper,lower,hinge,roll)=>{
    let index=0;
    function ring(radius,angle){
      radial.copy(hinge).applyAxisAngle(axis,angle);
      depth.crossVectors(radial,axis);
      for(const [c,s] of circle){
        const x=c*radius,z=s*.9*radius;
        positions.setXYZ(index++,center.x+x*radial.x+z*depth.x,center.y+x*radial.y+z*depth.y,center.z+x*radial.z+z*depth.z);
      }
    }
    axis.copy(upper);
    for(const [along,radius] of upperProfile){center.copy(shoulder).addScaledVector(upper,along);ring(radius,0);}
    // A quadratic centerline rounds the bent elbow and carries its hinge plane through the joint.
    for(let i=1;i<=bendSteps;i++){
      const t=i/(bendSteps+1);
      center.copy(elbow).addScaledVector(upper,-bend*(1-t)**2).addScaledVector(lower,bend*t*t);
      axis.lerpVectors(upper,lower,t).normalize();ring(.052-.003*Math.sin(Math.PI*t),0);
    }
    axis.copy(lower);
    for(const [along,radius] of lowerProfile){
      center.copy(elbow).addScaledVector(lower,along);
      ring(radius,roll*T.MathUtils.smoothstep(along,bend,lowerLength));
    }
    positions.needsUpdate=true;geometry.computeVertexNormals();
  };
}
function buildArm(group,side,contacts,surface) {
  const upperLength=.295, lowerLength=.26;
  const sleeve=buildSleeve(group,upperLength,lowerLength);
  const lower=new T.Group();group.add(lower);
  const cuff=oval(lower,seals,[0,lowerLength*.96,0],[.033,.018,.031]);
  cuff.rotation.z=.035;
  const palm=new T.Group();group.add(palm);
  contacts.push(oval(palm,seals,[0,.030,0],[.035,.048,.017]));
  const glove=articulateGlove(palm,side,oval,seals,fabric);
  const shoulder=v(side*.207,.167,0);
  const sample=v(),candidate=v(),best=v(),oldRadial=v(),radial=v(),upperAxis=v(),lowerAxis=v();
  const hinge=v(),cross=v(),handAxis=v(),palmNormal=v(),across=v(),waterUp=v();
  const matrix=new T.Matrix4(),relaxed=new T.Quaternion();
  let roll=0,initialized=false;
  return (hand,paddle,grip,pointing,avoid,socket,contact,item,grasp,approach,lock,torsoInverse,dt,snap)=>{
    glove.pose(item,grasp,grip,pointing,approach);
    // Lift the palm and finger pads clear of the sampled shell during the entire approach.
    if(avoid){
      sample.set(0,.030,0).applyQuaternion(paddle).add(hand);
      let correction=Math.max(0,surface(sample.x,sample.y)+.024-sample.z);
      for(const pad of glove.pads){
        sample.copy(pad).applyQuaternion(paddle).add(hand);
        correction=Math.max(correction,surface(sample.x,sample.y)+.006-sample.z);
      }
      hand.z+=avoid*correction;
    }
    const axis=hand.clone().sub(shoulder);
    const distance=T.MathUtils.clamp(axis.length(),.14,upperLength+lowerLength-.003);
    axis.normalize();
    const wrist=shoulder.clone().addScaledVector(axis,distance);
    // The elbow stays on the two-link IK circle. Transport its bend direction between frames.
    const a=(upperLength**2-lowerLength**2+distance**2)/(2*distance);
    const radius=Math.sqrt(Math.max(0,upperLength**2-a*a));
    const center=shoulder.clone().addScaledVector(axis,a);
    const pole=v(side*(1-.66*avoid),-.48-.69*avoid,-.22-.12*avoid);
    pole.addScaledVector(axis,-pole.dot(axis)).normalize();
    oldRadial.copy(radial).addScaledVector(axis,-radial.dot(axis));
    if(oldRadial.lengthSq()<.0001 || snap)oldRadial.copy(pole);
    oldRadial.normalize();
    handAxis.copy(up).applyQuaternion(paddle);
    let lowest=Infinity;
    for(let step=-8;step<=8;step++){
      const angle=step*Math.PI/10;
      sample.copy(pole).applyAxisAngle(axis,angle);
      candidate.copy(center).addScaledVector(sample,radius);
      lowerAxis.subVectors(wrist,candidate).normalize();
      // Prefer a low elbow, a straight working wrist and clearance from the vest.
      let cost=.021*(1-sample.dot(pole))+.012*(1-sample.dot(oldRadial));
      cost+=avoid*(1.1*Math.max(0,candidate.y-shoulder.y+.035)
        +.8*Math.max(0,.19-side*candidate.x)+lock*.18*Math.max(0,.90-lowerAxis.dot(handAxis)));
      if(avoid)for(const u of [.15,.35,.55,.75,.90]){
        sample.lerpVectors(candidate,wrist,u);
        cost+=avoid*Math.max(0,surface(sample.x,sample.y)+.046-sample.z);
      }
      if(cost<lowest){lowest=cost;best.subVectors(candidate,center).normalize();}
    }
    const change=Math.atan2(cross.crossVectors(oldRadial,best).dot(axis),oldRadial.dot(best));
    const turn=snap || !initialized?change:T.MathUtils.clamp(change,-5.2*dt,5.2*dt);
    radial.copy(oldRadial).applyAxisAngle(axis,turn);
    const joint=center.addScaledVector(radial,radius);
    upperAxis.subVectors(joint,shoulder).normalize();lowerAxis.subVectors(wrist,joint).normalize();
    hinge.crossVectors(upperAxis,lowerAxis).normalize().multiplyScalar(side);
    lower.position.copy(joint);
    lower.quaternion.setFromRotationMatrix(matrix.makeBasis(hinge,lowerAxis,cross.crossVectors(hinge,lowerAxis)));
    waterUp.copy(up).applyQuaternion(torsoInverse);
    // Let the resting palm follow the forearm with a small bend toward the surface.
    handAxis.copy(lowerAxis).addScaledVector(waterUp,-.42*lowerAxis.dot(waterUp)).normalize();
    across.crossVectors(handAxis,waterUp);
    if(across.lengthSq()<.0001)across.copy(hinge);
    across.normalize();palmNormal.crossVectors(across,handAxis).normalize();
    relaxed.setFromRotationMatrix(matrix.makeBasis(across,handAxis,palmNormal)).slerp(paddle,lock);
    if(avoid<1){
      handAxis.copy(up).applyQuaternion(relaxed);
      const bend=handAxis.angleTo(lowerAxis);
      if(bend>.73){
        const correction=new T.Quaternion().setFromUnitVectors(handAxis,lowerAxis);
        relaxed.premultiply(new T.Quaternion().slerp(correction,(1-avoid)*(1-.73/bend)));
      }
    }
    palm.position.copy(wrist);
    // Limit the turning rate even when the shortest interpolation arc changes at a half turn.
    if(snap || !initialized)palm.quaternion.copy(relaxed);
    else palm.quaternion.rotateTowards(relaxed,Math.min(7.8*dt,palm.quaternion.angleTo(relaxed)*(1-Math.exp(-dt*24))));
    across.set(1,0,0).applyQuaternion(palm.quaternion);
    const projected=across.addScaledVector(lowerAxis,-across.dot(lowerAxis));
    if(projected.lengthSq()>.001){
      projected.normalize();
      const demand=Math.atan2(cross.crossVectors(hinge,projected).dot(lowerAxis),hinge.dot(projected));
      const difference=Math.atan2(Math.sin(demand-roll),Math.cos(demand-roll));
      const next=T.MathUtils.clamp(roll+difference,-1.36,1.36);
      roll=snap || !initialized?next:T.MathUtils.damp(roll,next,10,dt);
    }
    sleeve(shoulder,joint,upperAxis,lowerAxis,hinge,roll);cuff.rotation.y=roll;initialized=true;
    contact.copy(socket).applyQuaternion(palm.quaternion).add(wrist);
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
    knee.rotation.x=T.MathUtils.lerp(-.18,knee.rotation.x,swimming);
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
  const [vest,scan,color,normal,surface]=await Promise.all([loader.loadAsync(hybridVestUrl),
    loader.loadAsync(path+"LeePerrySmith.glb"),textures.loadAsync(path+"Map-COL.jpg"),
    textures.loadAsync(path+"Infinite-Level_02_Tangent_SmoothUV.jpg"),loadClearance()]);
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
  const gaze=fitGaze(skin);
  const faceGeometry=crop(geom,(x,y)=>y> -1.15);
  fitMouth(faceGeometry);
  const face=new T.Mesh(faceGeometry,skin);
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
  const arms=[buildArm(torso,-1,contacts,surface),buildArm(torso,1,contacts,surface)];
  const legs=[buildLeg(torso,-1,contacts),buildLeg(torso,1,contacts)];
  const paddle=new T.Quaternion(), bladeAngle=new T.Euler();
  const locator=v(.145,.180,.104), switchPoint=v(.09,.120,.145);
  const liner=v(.012,.052,.179), pocket=v(.161,-.159,.227);
  oval(torso,seals,switchPoint.toArray(),[.018,.024,.009]);
  const lens=oval(torso,new T.MeshStandardMaterial({color:0xc6894b,emissive:0xffaa38}),[.09,.128,.155],[.010,.010,.006]);
  oval(torso,fabric,[.100,.108,.159],[.014,.014,.022]);
  const pushButton=oval(torso,seals,[.100,.108,.158],[.009,.009,.011]);
  const pouch=new T.Group();torso.add(pouch);
  const packet=new T.Mesh(new RoundedBoxGeometry(.078,.099,.026,3,.003),mat(0xcbc49e,.86));pouch.add(packet);
  const binding=new T.Mesh(new T.BoxGeometry(.080,.015,.028),fabric.clone());pouch.add(binding);
  // The scanned pocket has a single-sided interior. Hide the part of the pack below its rim.
  const pocketSpace={value:pouch.matrix};
  for(const layer of [packet,binding]){
    layer.material.onBeforeCompile=shader=>{
      shader.uniforms.pocketSpace=pocketSpace;
      shader.vertexShader="uniform mat4 pocketSpace;varying float rimHeight;\n"+shader.vertexShader.replace("#include <begin_vertex>",
        "#include <begin_vertex>\nrimHeight=(pocketSpace*vec4(position,1.)).y;");
      shader.fragmentShader="varying float rimHeight;\n"+shader.fragmentShader.replace("#include <clipping_planes_fragment>",
        "#include <clipping_planes_fragment>\nif(rimHeight<-.121)discard;");
    };
  }
  const tubeStart=v(-.112,-.047,.205), clip=v(-.091,.143,.141);
  const hoseCurve=new T.CubicBezierCurve3(tubeStart,v(),v(),v());
  const segments=14, segmentGeometry=new T.CylinderGeometry(.005,.005,1,8);
  const hose=new T.InstancedMesh(segmentGeometry,seals,segments);hose.frustumCulled=false;torso.add(hose);
  const link=new T.Object3D(),start=v(),end=v();
  const mouthpiece=oval(torso,mat(0xae7841),[0,0,0],[.010,.012,.017]);
  const nozzle=new T.Group();torso.add(nozzle);
  nozzle.attach(mouthpiece);
  mouthpiece.position.set(.042,.001,-.004);mouthpiece.scale.set(.023,.009,.009);
  const sleeve=new T.Mesh(new T.CapsuleGeometry(.0105,.054,5,18),mat(0x505c58,.71));
  sleeve.rotation.z=Math.PI/2;nozzle.add(sleeve);
  for(const x of [-.026,.026]){
    const ridge=new T.Mesh(new T.TorusGeometry(.0104,.0012,6,24),fabric);
    ridge.rotation.y=Math.PI/2;ridge.position.x=x;nozzle.add(ridge);
  }
  const beaconGuard=new T.Group();torso.add(beaconGuard);beaconGuard.position.copy(locator);
  oval(beaconGuard,fabric,[0,.015,.017],[.016,.023,.011]);
  oval(beaconGuard,mat(0xc08c4f),[0,.030,.028],[.011,.012,.006]);
  const bite=v(),tip=v(),focus=v(),anchor=v(),socket=v(),rest=v(),target=v(),strokeHand=v();
  const packGripTurn=new T.Quaternion().setFromEuler(new T.Euler(0,Math.PI,Math.PI/2,"ZXY"));
  const inverseTorso=new T.Quaternion(),swimPalm=new T.Quaternion();
  const eyeOffset=v(-.005,.144,.092), eyes=v(),sight=v(),attentionTarget=v(),guide=v();
  function biteGuide(){
    return guide.set(-.080,.049,.182).add(head.position);
  }
  const neutralPitch=1.32, smooth=T.MathUtils.smoothstep, mix=T.MathUtils.lerp;
  let lastKey=null;
  const hands=[v(-.27,0,.28),v(.27,0,.28)], pads=[v(),v()];
  const lastTube=v();
  const wrists=[new T.Quaternion(),new T.Quaternion()];
  // stage advances through reach, grasp and use, then retraces them to stow and release.
  function pose(key,time,delta,snap,stroke,stage,drive=key==="swim"?1:0) {
    const swim=key==="swim",float=key==="flotation",drift=Math.sin(time*1.6);
    const approach=smooth(stage,.10,.40),grasp=smooth(stage,.39,.65),use=smooth(stage,.66,.94);
    const blend=snap || lastKey===null?1:1-Math.exp(-delta*12);
    const bob=swell(0,root.position.z,time);
    const pitched=-.89+.052*Math.sin(time*1.2)+.12*use*(key==="supplies" || key==="hydration");
    torso.rotation.x=mix(pitched,stroke[3],drive);
    const balancing=(key==="hydration"?-1:1)*approach*(float?0:.025);
    root.rotation.z=mix(.035*Math.sin(time*.91)+balancing,drift*.014,drive);
    root.position.y=mix(.034+.65*bob+.004*Math.sin(time*2.2),stroke[4]+.45*bob+.002*drift,drive);
    inverseTorso.copy(torso.quaternion).invert();
    const load=drive*(neutralPitch-stroke[3]);
    vest.scene.rotation.x=-load*.30;vest.scene.position.z=.063+load*.038;
    const breathing=.5+.5*Math.sin(time*2.2);
    const attention=!swim && !float?(1-drive)*smooth(stage,0,.10):0;
    head.position.set(0,mix(.234,.256,drive)+.024*attention,mix(-.024,.010,drive)+.036*attention);
    pouch.position.copy(pocket);
    if(key==="supplies"){pouch.position.x-=.043*use;pouch.position.y+=.14*use;pouch.position.z+=.091*use;}
    pouch.rotation.set(.12-.30*(key==="supplies"?use:0),-.22+.37*(key==="supplies"?use:0),.10);
    const packetEdge=v(.015,-.006,0).applyQuaternion(pouch.quaternion);
    attentionTarget.copy(key==="hydration"?clip:key==="supplies"?pouch.position:key==="beacon"?locator:key==="signal"?pushButton.position:liner);
    if(key==="hydration"){
      // Follow the approaching sleeve, keeping the fixation a little outboard at the lips.
      attentionTarget.lerp(biteGuide(),use);
      if(!snap && lastKey===key){
        attentionTarget.lerp(lastTube,.9*use);
        attentionTarget.x-=.016*use;
      }
    }
    if(key==="supplies")attentionTarget.addScaledVector(packetEdge,1-.65*use);
    eyes.copy(eyeOffset).add(head.position);
    sight.subVectors(attentionTarget,eyes);
    const yaw=T.MathUtils.clamp(Math.atan2(sight.x,Math.max(.028,sight.z)),-.72,.72);
    const pitch=T.MathUtils.clamp(Math.atan2(-sight.y,Math.hypot(sight.x,sight.z)),0,.79);
    const neutral=mix(.18,-torso.rotation.x*.69-.055,drive);
    const follow=snap || lastKey===null?1:1-Math.exp(-5.5*delta);
    head.rotation.order="YXZ";
    head.rotation.x=mix(head.rotation.x,mix(neutral,mix(pitch,.31,key==="hydration"?use:0),attention),follow);
    head.rotation.y=mix(head.rotation.y,mix(.025*Math.sin(time*.84),yaw*.84*(1-(key==="hydration"?.61*use:0)),attention),follow);
    eyes.copy(eyeOffset).applyQuaternion(head.quaternion).add(head.position);
    sight.subVectors(attentionTarget,eyes).applyQuaternion(head.quaternion.clone().invert());
    gaze(time,sight,attention);
    const sip=key==="hydration"?smooth(use,.78,.99):0;
    face.morphTargetInfluences[0]=mix(.13+.29*breathing+.47*(key==="hydration"?Math.sin(Math.PI*use):0),.10+.035*breathing,sip);
    face.morphTargetInfluences[1]=sip*(.83+.14*Math.sin(time*4.2));
    bite.set(-.003,.060+.44*.051,2.25*.051).applyQuaternion(head.quaternion).add(head.position);
    tip.copy(clip);
    if(key==="hydration"){
      tip.lerp(bite.clone().add(v(-.064,-.001,.004)),use);
      tip.z+=.066*Math.sin(Math.PI*use);
    }
    beaconGuard.rotation.x=key==="beacon"?-.58*use:0;
    pushButton.position.z=.180-(key==="signal"?.003*use:0);
    for(const [i,side] of [-1,1].entries()){
      const active=!swim && !float && side===(key==="hydration"?-1:1);
      const grip=active?grasp*(key==="sensing"?.12:.87):.11*(1-drive);
      const pointing=key==="signal" && active;
      // Scull beside the hips in water coordinates, with the elbows held below the shoulders.
      const sweep=Math.sin(time*1.15+side*.34);
      rest.set(side*(.305+.038*sweep),0,.327+.034*Math.cos(time*1.15+side*.34));
      rest.y=swimLevel+swell(rest.x,rest.z+root.position.z,time)-root.position.y-.007;
      rest.applyQuaternion(inverseTorso);
      target.copy(rest);
      bladeAngle.set(.27,.12*side,side*.52);
      socket.set(0,.070,-.025);
      if(active){
        if(key==="beacon"){anchor.set(0,.032,.035).applyQuaternion(beaconGuard.quaternion).add(locator);bladeAngle.set(-.46,.12,.72);}
        if(key==="signal"){anchor.copy(pushButton.position);anchor.z+=.018-.007*use;socket.set(-.024,.135,-.004);bladeAngle.set(-.15,.10,.88);}
        if(key==="sensing"){anchor.copy(liner);anchor.z+=.024-.006*use;socket.set(0,.038,-.018);bladeAngle.z=1.23;}
        if(key==="hydration"){anchor.copy(tip);socket.set(0,.072,-.020);bladeAngle.set(-.34-.41*use,0,0);}
        if(key==="supplies"){anchor.copy(pouch.position).add(packetEdge);socket.set(0,.069,-.027);bladeAngle.setFromQuaternion(paddle.copy(pouch.quaternion).multiply(packGripTurn));}
        paddle.setFromEuler(bladeAngle);
        target.copy(anchor).sub(socket.clone().applyQuaternion(paddle)).lerp(rest,1-approach);
        // Travel outside the chest before turning inward towards the hardware.
        const arc=Math.sin(Math.PI*approach);
        target.x+=side*.052*arc;target.z+=.094*arc;
      }
      const x=side*stroke[0],z=stroke[2];
      strokeHand.set(x,swimLevel+swell(x,root.position.z+z,time)+stroke[1]-root.position.y,z).applyQuaternion(inverseTorso);
      target.lerp(strokeHand,drive);
      paddle.setFromEuler(bladeAngle);
      const scull=new T.Quaternion().setFromEuler(new T.Euler(Math.PI*.47,.35*side*drift,side*.48)).premultiply(inverseTorso);
      paddle.slerp(scull,active?1-approach:1);
      const catchWeight=smooth(stroke[0],.12,.36);
      bladeAngle.set(Math.PI*.5+1.10*catchWeight,side*.25*catchWeight,0,"YXZ");
      swimPalm.setFromEuler(bladeAngle).premultiply(inverseTorso);
      paddle.slerp(swimPalm,drive);
      wrists[i].slerp(paddle,blend);hands[i].lerp(target,blend);
      const item=active && key==="hydration"?"tube":active && key==="supplies"?"pack":null;
      arms[i](hands[i],wrists[i],grip,pointing,1-drive,socket,pads[i],item,grasp,approach,drive+(1-drive)*(active?approach:0),inverseTorso,delta,snap);
      legs[i](stroke[5],drive,time);
    }
    // Once grasped, the carried item follows the solved hand, including contact corrections.
    if(key==="supplies")pouch.position.lerp(pads[1].clone().sub(packetEdge),grasp);
    if(key==="hydration")tip.lerp(pads[0],grasp);
    const pressed=key==="signal" && use>.72 && pads[1].distanceTo(pushButton.position)<.021;
    lens.material.emissiveIntensity=pressed?2.8:.04;
    lastTube.copy(tip);nozzle.position.copy(tip);
    const lift=key==="hydration"?use:0;
    hoseCurve.v1.set(-.21,.035,.275);
    // Lead the hose in below the grip from the chest side, clear of the working forearm.
    hoseCurve.v2.copy(tip).add(v(-.066+.125*lift,-.065-.043*lift,.065));
    hoseCurve.v3.copy(tip);hoseCurve.v3.x-=.036;
    for(let i=0;i<segments;i++){
      hoseCurve.getPoint(i/segments,start);hoseCurve.getPoint((i+1)/segments,end);
      link.position.addVectors(start,end).multiplyScalar(.5);
      end.sub(start);link.scale.y=end.length()+.001;
      link.quaternion.setFromUnitVectors(up,end.normalize());
      link.updateMatrix();hose.setMatrixAt(i,link.matrix);
    }
    hose.instanceMatrix.needsUpdate=true;
    if(!swim){
      if(float)focus.set(.2614,.7024,-.0189); // On the raised collar, directly under the hood.
      if(key==="beacon")focus.set(0,.032,.035).applyQuaternion(beaconGuard.quaternion).add(locator);
      if(key==="signal")focus.copy(lens.position);
      if(key==="sensing")focus.copy(liner);
      if(key==="hydration")focus.copy(tip);
      if(key==="supplies")focus.copy(pouch.position);
      (float?vest.scene:torso).localToWorld(focus);
    }
    lastKey=key;
  }
  return {root,pose,contacts,focus};
}
