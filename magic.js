// Animated candy-cane prop and effects for Santa.
export function createCandyMagic(T,scene,player,caneModel,terrainHeight,floaters,teleport,blocked){
 const held=new T.Group(),flying=new T.Group();
 player.add(held);scene.add(flying);
 function cane(){
  const root=new T.Group();
  if(caneModel){
   const model=caneModel.clone(true);
   // The imported cane bends in the YZ plane. Turn the hook toward the camera.
   model.rotation.y=-Math.PI/2;
   root.add(model);
  }
  return root;
 }
 held.add(cane());flying.add(cane());flying.visible=false;

 // A short, tapered trail around the tip keeps the swing readable.
 const samples=8,trailGeo=new T.BufferGeometry();
 const trailPos=new Float32Array(samples*2*3);
 const trailAttr=new T.BufferAttribute(trailPos,3);
 trailGeo.setAttribute('position',trailAttr);
 const idx=[];
 for(let i=0;i<samples-1;i++){let a=i*2;idx.push(a,a+1,a+2,a+1,a+3,a+2)}
 trailGeo.setIndex(idx);trailGeo.setDrawRange(0,0);
 const trail=new T.Mesh(trailGeo,new T.MeshBasicMaterial({
  color:0xffd695,transparent:true,opacity:.34,side:T.DoubleSide,depthWrite:false
 }));
 trail.frustumCulled=false;scene.add(trail);trail.visible=false;
 const sparks=[];
 for(let i=0;i<36;i++){
  let m=new T.Mesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial({color:i%2?0xffdf96:0xfff4e6,transparent:true,depthWrite:false}));
  scene.add(m);m.visible=false;sparks.push({m,v:new T.Vector3(),life:0});
 }
 let sparkIndex=0,attack=-1,elapsed=0,queued=false,flight=0,trailTime=0,state='held';
 const loc=new T.Vector3(),launch=new T.Vector3(),destination=new T.Vector3(),candidate=new T.Vector3();
 let flightDuration=1,arc=1;
 const handPos=new T.Vector3(),tip=new T.Vector3(),low=new T.Vector3();
 const axis=new T.Vector3(),parentQ=new T.Quaternion(),playerQ=new T.Quaternion(),turn=new T.Quaternion();
 let trailHistory=[],bones=[],saved=[],hand=null,spine=null;
 const durations=[.32,.32,.44];
 function findRig(){
  bones=[];hand=null;spine=null;
  player.traverse(o=>{
   if(!o.isBone)return;
   if(/R_Hand$/i.test(o.name))hand=o;
   if(/^Spine1?$/i.test(o.name)&&!spine)spine=o;
   if(/R_Upperarm$|R_Forearm$/i.test(o.name))bones.push(o);
  });
  bones.sort((a,b)=>Number(/Forearm/i.test(a.name))-Number(/Forearm/i.test(b.name)));
 }
 findRig();
 function burst(at,n,power){
  for(let i=0;i<n;i++){
   let p=sparks[sparkIndex++%sparks.length];p.life=.35+Math.random()*.35;
   p.m.position.copy(at);p.m.scale.setScalar(.035+Math.random()*.055);
   p.v.set((Math.random()-.5)*power,Math.random()*power,(Math.random()-.5)*power);
  }
 }
 function start(n){attack=n;elapsed=0;queued=false;trailHistory=[]}
 function hit(){
  if(state!=='held')return;
  if(attack<0)start(0);else if(elapsed>durations[attack]*.25)queued=true;
 }
 function throwOrTeleport(target){
  if(state==='held'){
   player.updateMatrixWorld(true);held.getWorldPosition(loc);
   launch.copy(loc);destination.copy(target);
   const distance=launch.distanceTo(destination);
   if(distance>32)destination.sub(launch).setLength(32).add(launch);
   flightDuration=T.MathUtils.clamp(launch.distanceTo(destination)/17,.25,1.9);
   arc=Math.min(2,launch.distanceTo(destination)*.10);
   flying.position.copy(loc);flying.quaternion.copy(held.getWorldQuaternion(new T.Quaternion()));
   flying.visible=true;held.visible=false;state='flight';flight=0;
   attack=-1;queued=false;trailHistory=[];
  }else{
   const dest=flying.position.clone();
   if(!teleport(dest.x,dest.y,dest.z))return;
   burst(player.getWorldPosition(new T.Vector3()).add(new T.Vector3(0,1,0)),20,4);
   burst(player.getWorldPosition(new T.Vector3()).add(new T.Vector3(0,.8,0)),24,5);
   state='held';held.visible=true;flying.visible=false;flight=0;
  }
 }
 function beforePose(){
  for(const pose of saved)pose.bone.quaternion.copy(pose.rotation);
  saved=[];
 }
 // Rotate around the player's lateral axis, expressed in each bone's parent
 // space. Imported rigs do not necessarily share local bone axes.
 function bend(bone,angle,x,y,z){
  bone.parent.getWorldQuaternion(parentQ);
  player.getWorldQuaternion(playerQ);
  axis.set(x,y,z).applyQuaternion(playerQ).applyQuaternion(parentQ.invert()).normalize();
  turn.setFromAxisAngle(axis,angle);
  bone.quaternion.premultiply(turn);
 }
 function update(dt,t){
  trailTime+=dt;
  let swing=0,twist=0;
  if(attack>=0){
   elapsed+=dt;
   if(elapsed>=durations[attack]){
    if(queued&&attack<2)start(attack+1);
    else {attack=-1;queued=false;trailHistory=[]}
   }
  }
  if(attack>=0){
   let u=Math.min(1,elapsed/durations[attack]),ease=u*u*(3-2*u);
   swing=Math.sin(ease*Math.PI);
   twist=(attack===1?-1:1)*swing;
   const posed=spine?[spine,...bones]:bones;
   saved=posed.map(bone=>({bone,rotation:bone.quaternion.clone()}));
   player.updateMatrixWorld(true);
   const side=attack===1?-1:1;
   if(spine){
    bend(spine,side*swing*.24,0,1,0);
    spine.updateWorldMatrix(true,true);
   }
   for(let i=0;i<bones.length;i++){
    bend(bones[i],-swing*side*(i===0?.55:.25),1,0,0);
    bones[i].updateWorldMatrix(true,true);
   }
  }
  // Follow the animated hand in player space instead of a fixed offset.
  player.updateMatrixWorld(true);
  if(hand){
   hand.getWorldPosition(handPos);
   player.worldToLocal(handPos);
   held.position.copy(handPos);
  }else held.position.set(.39,.99,.12);
  held.rotation.order='YXZ';
  const side=attack===1?-1:1;
  held.rotation.set(.26+swing*.85,twist*.30,.55-side*swing*1.25);
  if(state==='flight'){
   flight+=dt;
   const u=Math.min(1,flight/flightDuration);
   candidate.copy(launch).lerp(destination,u);
   candidate.y+=4*arc*u*(1-u);
   // Sweep between frames so the candy cane cannot pass through a wall.
   const steps=Math.max(1,Math.ceil(flying.position.distanceTo(candidate)/.15));
   const previous=flying.position.clone();
   let stopped=false;
   for(let i=1;i<=steps;i++){
    const sample=previous.clone().lerp(candidate,i/steps);
    if(blocked(sample.x,sample.y,sample.z,.10,.15)){stopped=true;break}
    flying.position.copy(sample);
   }
   flying.rotateX(dt*15);flying.rotateZ(dt*9);
   if(stopped||u>=1){state='landed';burst(flying.position,12,2)}
  }
  if(attack>=0&&state==='held'&&swing>.16){
   held.updateWorldMatrix(true,true);
   tip.set(0,1.5,0).applyMatrix4(held.matrixWorld);
   low.set(0,1.22,0).applyMatrix4(held.matrixWorld);
   if(trailHistory.length&&tip.distanceTo(trailHistory[0][1])>.65)trailHistory=[];
   trailHistory=trailHistory.filter(pair=>trailTime-pair[2]<.09);
   trailHistory.unshift([low.clone(),tip.clone(),trailTime]);
   if(trailHistory.length>samples)trailHistory.pop();
  }else trailHistory=[];
  trail.visible=trailHistory.length>2;
  if(trail.visible){
   for(let i=0;i<trailHistory.length;i++){
    let pair=trailHistory[i];
    trailPos.set([pair[0].x,pair[0].y,pair[0].z,pair[1].x,pair[1].y,pair[1].z],i*6);
   }
   trailGeo.setDrawRange(0,(trailHistory.length-1)*6);
   trailAttr.needsUpdate=true;
  }
  for(let p of sparks){
   p.life=Math.max(0,p.life-dt);p.m.visible=p.life>0;
   if(p.life){p.v.y-=dt*4;p.m.position.addScaledVector(p.v,dt);p.m.material.opacity=Math.min(1,p.life*3)}
  }
 }
 function reset(){
  beforePose();attack=-1;queued=false;state='held';flight=0;held.visible=true;
  flying.visible=false;trailHistory=[];trail.visible=false;findRig();
 }
 return {hit,throwOrTeleport,beforePose,update,reset,refreshRig:findRig};
}
