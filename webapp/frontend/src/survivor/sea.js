import {swimLevel} from "./stroke.js";
import * as T from "three";
import { addStrokeWater } from "./strokeWater.js";
import { Water } from "three/addons/objects/Water.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

function rippleMap() {
  const size=256,data=new Uint8Array(size*size*4);
  for(let y=0;y<size;y++) for(let x=0;x<size;x++) {
    const a=x*2*Math.PI/size,b=y*2*Math.PI/size;
    const dx=.33*Math.cos(3*a+2*b+.65*Math.sin(4*b))+.23*Math.cos(7*a-3*b)+.12*Math.sin(13*a+9*b);
    const dy=.39*Math.cos(4*b+a)+.21*Math.cos(9*b-3*a)+.15*Math.sin(14*b+5*a);
    const n=new T.Vector3(dx,dy,1).normalize(),i=(y*size+x)*4;
    data.set([127+n.x*126,127+n.y*126,127+n.z*126,255],i);
  }
  const texture=new T.DataTexture(data,size,size);texture.wrapS=texture.wrapT=T.RepeatWrapping;
  texture.magFilter=T.LinearFilter;texture.minFilter=T.LinearMipmapLinearFilter;texture.generateMipmaps=true;texture.needsUpdate=true;return texture;
}
export async function ocean(scene,renderer,contacts) {
  scene.fog=new T.FogExp2(0xbccace,.056);
  scene.background=new T.Color(0xb6c8cc);
  const room=new RoomEnvironment(),pmrem=new T.PMREMGenerator(renderer);
  scene.environment=pmrem.fromScene(room,.04).texture;scene.environmentIntensity=.62;room.dispose();pmrem.dispose();
  const sky=new T.Mesh(new T.SphereGeometry(54,36,18),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    vertexShader:"varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader:`varying vec3 ray;
    float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
    void main(){vec3 d=normalize(ray);float h=max(d.y,0.);vec2 uv=d.xz/(.20+h)*3.;
    float cloud=noise(uv)*.52+noise(uv*2.2)*.3+noise(uv*5.1)*.18;
    vec3 col=mix(vec3(.48,.60,.66),vec3(.18,.30,.40),smoothstep(0.,.85,h));
    col+=(cloud-.48)*.28*smoothstep(0.,.14,h);gl_FragColor=vec4(col,1.);
    #include <colorspace_fragment>
    }`
  }));scene.add(sky);
  scene.add(new T.HemisphereLight(0xf0f5ff,0x788b8d,1.55));
  const sun=new T.DirectionalLight(0xffedd1,2.0);sun.position.set(-2,3,2);scene.add(sun);
  const rim=new T.DirectionalLight(0xd1e9ff,1.6);rim.position.set(2,2,-2);scene.add(rim);
  // Concentrate surface vertices around the body so the visible waterline tracks the rig.
  const grid=new T.PlaneGeometry(76,76,220,220);
  const points=grid.attributes.position;
  const concentrate=value=>value*(.2+.8*(value/38)**2);
  for(let i=0;i<points.count;i++)points.setXY(i,concentrate(points.getX(i)),concentrate(points.getY(i)));
  const water=new Water(grid,{
    textureWidth:400,textureHeight:400,waterNormals:rippleMap(),sunDirection:sun.position.clone().normalize(),
    waterColor:0x16484c,sunColor:0xe3e8dc,distortionScale:.36,fog:true,
  });
  water.rotation.x=-Math.PI/2;
  water.material.uniforms.size.value=33;
  water.material.vertexShader=water.material.vertexShader.replace("mirrorCoord = modelMatrix * vec4( position, 1.0 );",
    `vec3 swell=position;
    swell.z += .036*sin(3.3*(swell.y-modelMatrix[3].z)+1.2*swell.x+time*1.6)+.023*sin(5.1*swell.x-2.1*(swell.y-modelMatrix[3].z)+time*1.25);
    mirrorCoord=modelMatrix*vec4(swell,1.0);`).replace("modelViewMatrix * vec4( position, 1.0 )","modelViewMatrix * vec4( swell, 1.0 )");
  water.material.fragmentShader=water.material.fragmentShader.replace("vec3 outgoingLight = albedo;",`
    vec2 p=worldPosition.xz-vec2(0.,swimmerDistance);
    float aft=max(0.,.36-p.y);
    float spread=.20+.19*aft;
    float line=abs(abs(p.x)-spread);
    float arms=exp(-line*line/(.0025+.004*aft))*exp(-1.20*aft)*smoothstep(0.,.20,aft);
    float crest=.5+.5*cos(18.*aft-6.*time+noise.x*9.);
    float broken=smoothstep(.25,.78,crest+.30*noise.z);
    float foam=swimWake*arms*(.12+.22*broken);
    float fresnel=.09+.57*pow(1.-theta,3.);
    vec3 body=vec3(.012,.064,.072)+waterColor*(.28+.72*max(0.,dot(surfaceNormal,sunDirection)));
    vec3 deep=mix(body,reflectionSample,fresnel)+specularLight*.20;
    vec3 outgoingLight=mix(deep,vec3(.61,.72,.70),clamp(foam,0.,.40));`);
  water.material.uniforms.swimmerDistance={value:0};
  water.material.uniforms.swimWake={value:0};
  water.material.fragmentShader="uniform float swimWake; uniform float swimmerDistance;\n"+water.material.fragmentShader;
  scene.add(water);
  const moveStrokeWater=await addStrokeWater(scene,water,contacts);
  // Mooring floats stay fixed along the course so forward travel remains visible in a tracking shot.
  const buoyGeometry=new T.SphereGeometry(.12,20,16);
  const floatMaterial=new T.MeshStandardMaterial({color:0xbc562b,roughness:.68});
  const stripeMaterial=new T.MeshStandardMaterial({color:0xefead3,roughness:.76});
  const stripeGeometry=new T.CylinderGeometry(.112,.119,.032,24);
  const floats=Array.from({length:3},()=>{
    const buoy=new T.Mesh(buoyGeometry,floatMaterial);
    buoy.scale.y=1.28;
    const stripe=new T.Mesh(stripeGeometry,stripeMaterial);
    stripe.position.y=.025;buoy.add(stripe);scene.add(buoy);
    return buoy;
  });
  return (time,key,blend,distance,spacing,speed,dt,bend)=>{
    const nearest=Math.round(distance/spacing);
    floats.forEach((buoy,i)=>{
      buoy.visible=key==="swim";
      const z=(nearest+i-1)*spacing;
      buoy.position.set(-1.45,.006+.024*Math.sin(-3.3*z+time*1.6),z);
    });
    water.material.uniforms.swimWake.value=T.MathUtils.lerp(water.material.uniforms.swimWake.value,key==="swim"?speed:0,blend);
    sky.position.z=distance;water.position.z=distance;water.material.uniforms.swimmerDistance.value=distance;
    water.material.uniforms.time.value=time;
    water.position.y=T.MathUtils.lerp(water.position.y,key==="swim"?swimLevel:key==="flotation"?-.045:-.19,blend);
    moveStrokeWater(key,time,dt,distance,bend);
  };
}
