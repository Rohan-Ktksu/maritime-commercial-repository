import * as T from "three";

const lengths=[[24,17,14],[26,19,15],[24,18,14],[21,15,13],[24,19,15]];
const bases=[[-24,62,0],[-8,66,0],[8,64,0],[24,60,0],[-36,30,0]];
// Unit directions of the three phalanges at contact, fitted against the sleeve and the folded pack.
const contactDirections={
  tube: [
    [[0,0.95756,-0.28825],[0,0.27207,-0.96228],[0,-0.63805,-0.76999]],
    [[0,0.93004,-0.36745],[0,0.01224,-0.99993],[0,-0.89537,-0.44533]],
    [[0,0.94933,-0.31429],[0,0.21462,-0.9767],[0,-0.7707,-0.6372]],
    [[0,0.97248,-0.23298],[0,0.62894,-0.77746],[0,-0.32614,-0.94532]],
    [[0.71369,0.64132,0.2817],[0.57122,0.67412,-0.46826],[-0.26464,-0.11369,-0.95762]],
  ],
  pack: [
    [[0,0.72022,-0.69375],[0,-0.05222,-0.99864],[0,-0.52644,-0.85021]],
    [[0,0.54521,-0.8383],[0,-0.10821,-0.99413],[0,-0.90216,-0.43141]],
    [[0,0.63893,-0.76927],[0,-0.03373,-0.99943],[0,-0.69487,-0.71913]],
    [[0,0.7689,-0.63937],[0,-0.04719,-0.99889],[0,-0.13,-0.99151]],
    [[0.74991,0.49507,0.4388],[0.65368,0.72623,-0.21283],[-0.16038,-0.04466,-0.98604]],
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
        const angle=shape?.06+.11*j:(.06+[.95,1.80,2.18][j]*bend);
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
