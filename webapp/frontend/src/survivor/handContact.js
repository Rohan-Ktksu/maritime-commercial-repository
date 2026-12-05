import * as T from "three";

// Front surface rasterized from the worn Hybrid mesh, sampled every 12 mm in torso space.
export async function loadClearance() {
  const res=await fetch("/survivor/vest-clearance.bin");
  if(!res.ok)throw new Error("Vest clearance map unavailable");
  const map=new Uint8Array(await res.arrayBuffer());
  if(map.length!==49*65)throw new Error("Invalid vest clearance map");
  return (x,y)=>{
    const col=(x+.288)/.012,row=(y+.384)/.012;
    if(col<0 || row<0 || col>=48 || row>=64)return -.08;
    const i=Math.floor(col),j=Math.floor(row),k=j*49+i;
    return T.MathUtils.lerp(T.MathUtils.lerp(map[k],map[k+1],col-i),
      T.MathUtils.lerp(map[k+49],map[k+50],col-i),row-j)/600-.08;
  };
}
