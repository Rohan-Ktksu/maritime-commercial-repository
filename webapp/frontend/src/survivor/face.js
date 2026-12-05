import * as T from "three";

// The eyelid aperture is expressed in scan coordinates so it follows head rotation and the skin UVs.
export function fitGaze(skin) {
  const gaze={value:0},opening={value:1},down={value:0};
  skin.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{gaze,opening,down});
    shader.vertexShader="varying vec3 facePoint;\n"+shader.vertexShader.replace("#include <begin_vertex>",
      "#include <begin_vertex>\nfacePoint=position;");
    shader.fragmentShader="varying vec3 facePoint;uniform float gaze,opening,down;\n"+shader.fragmentShader.replace("#include <map_fragment>",`
      #include <map_fragment>
      if(facePoint.z>1.25 && facePoint.y>1.40 && facePoint.y<1.90){
        float side=sign(facePoint.x);
        vec2 p=facePoint.xy-vec2(side<0.?-.76:.55,1.65);
        float u=p.x/.278;
        float arch=max(0.,1.-u*u);
        float seam=-.019+side*.018*u-.45*down;
        float lo=seam-.028*arch*opening;
        float hi=seam+.108*arch*opening;
        float aa=max(fwidth(p.y),.003);
        float mask=smoothstep(lo-aa,lo+aa,p.y)*(1.-smoothstep(hi-aa,hi+aa,p.y))*(1.-smoothstep(.91,1.,abs(u)))*opening;
        vec2 iris=p-vec2(gaze,.040-down);
        float radius=length(iris);
        vec3 eye=mix(vec3(.19,.16,.14),vec3(.39,.34,.29),smoothstep(lo,hi,p.y));
        float spokes=.5+.5*sin(atan(iris.y,iris.x)*36.+radius*37.);
        vec3 pigment=mix(vec3(.038,.040,.023),vec3(.105,.088,.048),spokes);
        eye=mix(eye,pigment,1.-smoothstep(.104-aa,.112+aa,radius));
        eye=mix(eye,vec3(.008,.009,.007),1.-smoothstep(.043,.053,radius));
        eye*=.72+.28*smoothstep(0.,.052,hi-p.y);
        eye+=vec3(.31)*(1.-smoothstep(.008,.017,length(iris-vec2(-.033,.032))));
        diffuseColor.rgb=mix(diffuseColor.rgb,eye,mask);
      }
    `);
  };
  return (time,direction,attention)=>{
    const beat=time%4.7;
    opening.value=1-Math.exp(-((beat-.30)**2)/.0038);
    const forward=Math.max(.036,direction.z);
    const yaw=Math.atan2(direction.x,forward), pitch=Math.atan2(-direction.y,Math.hypot(direction.x,forward));
    gaze.value=.005*Math.sin(time*.63)+.142*T.MathUtils.clamp(yaw,-.85,.85)*attention;
    down.value=.11*T.MathUtils.clamp(pitch,-.50,.85)*attention;
  };
}

export function fitMouth(geometry) {
  const pos=geometry.attributes.position, jaw=pos.clone(), seal=pos.clone();
  // Local scan coordinates. The recessed lip seam sits at y=.44 just below the upper lip.
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
    const front=T.MathUtils.smoothstep(z,1.45,1.98);
    const width=1-T.MathUtils.smoothstep(Math.abs(x),.22,1.02);
    const lower=(1-T.MathUtils.smoothstep(y,.403,.458))*T.MathUtils.smoothstep(y,-1.2,-.50);
    const w=width*front*lower;
    jaw.setXYZ(i,x,y-.235*w,z-.058*w);
    const lip=front*width*Math.exp(-((y-.45)**2)/.041);
    seal.setXYZ(i,x*(1-.22*lip),y+(y-.45)*.13*lip,z+.082*lip);
  }
  geometry.morphAttributes.position=[jaw,seal];
}
