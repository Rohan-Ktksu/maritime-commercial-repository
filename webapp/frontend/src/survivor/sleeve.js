import * as T from "three";

const columns=40, rows=101, rowStart=-.114, rowSpacing=.0037;
const bend=.072;

export async function loadSleeveFabric(textures,path) {
  const [response,knit,face]=await Promise.all([
    fetch(path+"sleeve-folds.bin"),textures.loadAsync(path+"sleeve-knit.png"),textures.loadAsync(path+"sleeve-face.jpg")
  ]);
  if(!response.ok)throw new Error("Sleeve folds unavailable");
  // Signed radial offsets in 1/12000 metre units: elbow compression, then opposing cuff twists.
  const folds=new Int8Array(await response.arrayBuffer());
  if(folds.length!==rows*columns*3)throw new Error("Invalid sleeve fold field");
  knit.wrapS=knit.wrapT=T.RepeatWrapping;
  knit.repeat.set(4,9);
  knit.anisotropy=face.anisotropy=4;
  face.colorSpace=T.SRGBColorSpace;face.wrapS=T.RepeatWrapping;
  const material=new T.MeshStandardMaterial({
    color:0x354247,roughness:.76,map:face,bumpMap:knit,bumpScale:.00045,vertexColors:true
  });
  return {folds,material};
}

export function buildSleeve(group,side,upperLength,lowerLength,{folds,material}) {
  const profile=[[-upperLength-.064,.004],[-upperLength-.057,.032],[-upperLength-.042,.052],
    [-upperLength-.017,.066],[-upperLength+.018,.074],[-upperLength+.065,.074],
    [-upperLength+.104,.069],[-upperLength+.153,.062],[-bend,.052],[bend,.052],
    [.098,.05],[.133,.047],[.166,.041],[.203,.036],[lowerLength,.029]];
  // Extra rings resolve narrow folded edges only along the working part of the sleeve.
  const rings=profile.filter(([along])=>along<rowStart).map(([along,radius])=>({along,radius,row:-1}));
  for(let row=0;row<rows;row++){
    const along=rowStart+row*rowSpacing;
    const end=profile.findIndex(([position])=>position>=along);
    const [a,ra]=profile[end-1],[b,rb]=profile[end];
    rings.push({along,radius:T.MathUtils.lerp(ra,rb,(along-a)/(b-a)),row});
  }
  rings.push({along:lowerLength,radius:.029,row:-1});
  const stride=columns+1,count=rings.length*stride;
  const geometry=new T.BufferGeometry();
  function attribute(size,dynamic){
    const attr=new T.BufferAttribute(new Float32Array(count*size),size);
    if(dynamic)attr.setUsage(T.DynamicDrawUsage);
    return attr;
  }
  const pos=attribute(3,true),normals=attribute(3,true),shading=attribute(3,true),uv=attribute(2,false);
  geometry.setAttribute("position",pos);geometry.setAttribute("normal",normals);
  geometry.setAttribute("color",shading);geometry.setAttribute("uv",uv);
  const circle=Array.from({length:stride},(_,i)=>{
    const col=i%columns,theta=2*Math.PI*col/columns;
    return {c:Math.cos(theta),s:Math.sin(theta),field:side>0?col:(columns-col)%columns};
  });
  const indices=[];
  for(let j=0;j<rings.length;j++)for(let i=0;i<stride;i++){
    const n=j*stride+i;
    uv.setXY(n,i/columns,(rings[j].along+upperLength+.064)/(upperLength+lowerLength+.064));
    if(j<rings.length-1 && i<columns)indices.push(n,n+stride,n+1,n+1,n+stride,n+stride+1);
  }
  geometry.setIndex(indices);
  const mesh=new T.Mesh(geometry,material);mesh.frustumCulled=false;group.add(mesh);
  const center=new T.Vector3(),axis=new T.Vector3(),radial=new T.Vector3(),depth=new T.Vector3();
  return (shoulder,elbow,upper,lower,hinge,roll,wristBend)=>{
    const elbowAngle=upper.angleTo(lower);
    const flex=T.MathUtils.smoothstep(elbowAngle,.30,2.15);
    const sinBend=Math.sin(elbowAngle);
    const twist=T.MathUtils.clamp(side*roll/1.36,-1,1);
    const cuff=.15+.50*Math.abs(twist)+.38*T.MathUtils.smoothstep(wristBend,.10,1.03);
    const positive=cuff*(.5+.5*twist),negative=cuff-positive;
    let index=0;
    for(const {along,radius,row} of rings){
      let insideLimit=Infinity;
      if(along<=-bend){axis.copy(upper);center.copy(shoulder).addScaledVector(upper,along+upperLength);}
      else if(along>=bend){axis.copy(lower);center.copy(elbow).addScaledVector(lower,along);}
      else{
        const t=(along+bend)/(2*bend);
        axis.lerpVectors(upper,lower,t);
        // Limit the inside of a deep crease to the local bend radius before it can fold through itself.
        insideLimit=2*bend*axis.length()**3/Math.max(.001,sinBend);
        axis.normalize();
        center.copy(elbow).addScaledVector(upper,-bend*(1-t)**2).addScaledVector(lower,bend*t*t);
      }
      const angle=roll*T.MathUtils.smoothstep(along,bend,lowerLength);
      radial.copy(hinge).applyAxisAngle(axis,angle);depth.crossVectors(radial,axis);
      for(const {c,s,field} of circle){
        const k=3*(row*columns+field);
        const relief=row<0?0:(flex*folds[k]+negative*folds[k+1]+positive*folds[k+2])/12000;
        const x=c*(radius+relief),fullDepth=s*(.90*radius+relief);
        const z=side*fullDepth>0?side*Math.min(side*fullDepth,.92*insideLimit):fullDepth;
        pos.setXYZ(index,center.x+x*radial.x+z*depth.x,center.y+x*radial.y+z*depth.y,center.z+x*radial.z+z*depth.z);
        const occlusion=1+Math.min(0,relief)*65;
        shading.setXYZ(index++,occlusion,occlusion,occlusion);
      }
    }
    pos.needsUpdate=true;shading.needsUpdate=true;geometry.computeVertexNormals();
    // Share lighting across the duplicated UV seam.
    for(let n=0;n<count;n+=stride){
      axis.fromBufferAttribute(normals,n);radial.fromBufferAttribute(normals,n+columns);
      axis.add(radial).normalize();
      normals.setXYZ(n,axis.x,axis.y,axis.z);normals.setXYZ(n+columns,axis.x,axis.y,axis.z);
    }
    normals.needsUpdate=true;
  };
}
