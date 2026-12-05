import * as T from "three";

const lengths=[[32,23,18],[34,25,19],[32,24,18],[27,19,16],[27,21,16]];
const bases=[[-24,62,0],[-8,66,0],[8,64,0],[24,60,0],[-36,30,0]];
// Unit directions of the three phalanges at contact, fitted against the sleeve and the folded pack.
const contactDirections={
  tube: [
    [[0.0,0.9481,-0.31798],[-0.0,-0.27951,-0.96014],[-0.0,-0.96626,-0.25756]],
    [[0.0,0.91187,-0.41049],[-0.0,-0.52345,-0.85206],[-0.0,-0.99987,-0.0164]],
    [[0.0,0.93785,-0.34705],[-0.0,-0.35427,-0.93514],[-0.0,-0.98726,-0.1591]],
    [[0.0,0.96284,-0.27007],[0.0,0.16153,-0.98687],[-0.0,-0.77632,-0.63034]],
    [[0.57435,0.60191,0.55482],[0.44762,0.50427,-0.73848],[-0.05613,-0.02167,-0.99819]],
  ],
  pack: [
    [[-0.18303,0.47554,-0.86044],[0.19489,-0.57604,-0.79385],[0.46339,-0.88601,0.0159]],
    [[0.01392,0.52284,-0.85232],[0.0138,-0.63591,-0.77164],[0.00788,-0.9928,0.11952]],
    [[0.01979,0.60998,-0.79217],[0.01009,-0.53255,-0.84634],[0.00546,-0.99996,0.00647]],
    [[0.0,0.69428,-0.7197],[-0.0,-0.08714,-0.9962],[-0.0,-0.8177,-0.57564]],
    [[0.63575,0.27353,0.72181],[0.3056,0.6206,-0.72212],[-0.47326,-0.33802,-0.81349]],
  ],
};
const up=new T.Vector3(0,1,0);

export function articulateGlove(palm,side,oval,rubber,backing) {
  const digits=bases.map(([x,y,z],finger)=>{
    const base=new T.Vector3(side*x,y,z).multiplyScalar(.001);
    const links=lengths[finger].map((mm,j)=>{
      const length=mm*.001, radius=(finger===4?.008:.0072)-j*.0007;
      const link=new T.Group();palm.add(link);
      oval(link,rubber,[0,length*.48,0],[radius,length*.60,radius]);
      if(j<2)oval(link,backing,[0,length*.53,radius*.65],[radius*.77,length*.29,radius*.44]);
      return {link,length,pad:new T.Vector3()};
    });
    return {base,links};
  });
  const next=new T.Vector3(),direction=new T.Vector3(),closed=new T.Vector3();
  const pads=digits.flatMap(digit=>digit.links.map(link=>link.pad));
  return {pads, pose(item,grasp,grip,pointing,approach){
    const shape=contactDirections[item];
    for(const [finger,{base,links}] of digits.entries()){
      const thumb=finger===4;
      // The thumb plants early on the pack and closes opposite the index on the tube.
      const delay=thumb?(item==="pack"?0:.11):.04+.085*finger;
      next.copy(base);
      for(const [j,{link,length,pad}] of links.entries()){
        const bend=pointing && finger===0?0:grip;
        const angle=shape ? .06+.11*j : .06+[.95,1.80,2.18][j]*bend;
        const spread=thumb?(-.84+.98*(shape?0:grip)):(finger-1.5)*.068;
        direction.set(side*Math.sin(spread)*Math.cos(angle),Math.cos(spread)*Math.cos(angle),-Math.sin(angle));
        if(shape){
          closed.fromArray(shape[finger][j]);closed.x*=side;
          // A slight pre-shape starts on approach, then each successive joint takes up the load.
          const weight=.12*approach+.88*T.MathUtils.smoothstep(grasp,delay+.07*j,.71+.07*j+.12*(finger/4));
          direction.lerp(closed,weight).normalize();
        }
        link.position.copy(next);link.quaternion.setFromUnitVectors(up,direction);
        next.addScaledVector(direction,length);pad.copy(next);
      }
    }
  }};
}
