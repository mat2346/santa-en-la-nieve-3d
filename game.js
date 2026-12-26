import * as T from 'three';
import {GLTFLoader} from '/node_modules/three/examples/jsm/loaders/GLTFLoader.js';
import {MeshoptDecoder} from '/node_modules/three/examples/jsm/libs/meshopt_decoder.module.js';
const scene=new T.Scene(), camera=new T.PerspectiveCamera(57,innerWidth/innerHeight,.1,220);
scene.background=new T.Color(0xbacbe0);scene.fog=new T.FogExp2(0xbacbe0,.013);
const renderer=new T.WebGLRenderer({antialias:true});renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;document.body.prepend(renderer.domElement);
scene.add(new T.HemisphereLight(0xe4ecff,0x9187a9,.75));
const sun=new T.DirectionalLight(0xffe7d4,.9);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-22,right:22,top:22,bottom:-22,far:90});sun.shadow.normalBias=.04;scene.add(sun,sun.target);
let seed=1234;function rand(){seed=seed*16807%2147483647;return(seed-1)/2147483646}
function mesh(geo,color,x,y,z){let m=new T.Mesh(geo,new T.MeshStandardMaterial({color,flatShading:true}));scene.add(m);m.position.set(x,y,z);m.receiveShadow=true;return m}
function box(color,x,y,z,w,h,d){return mesh(new T.BoxGeometry(w,h,d),color,x,y,z)}
function rock(color,x,y,z,a,b,c){let m=mesh(new T.IcosahedronGeometry(1,1),color,x,y,z);m.scale.set(a,b,c);return m}
// Each island has a walkable top and a location in the horizontal plane.
const islands=[
[0,0,20,18,0],[20,0,13,14,0],[36,-5,15,13,1],[51,-17,14,14,2],
[51,-34,15,14,2],[39,-47,14,14,3],[22,-47,16,14,3],[7,-39,13,13,4],
[-6,-26,13,13,3],[-20,-15,14,14,2],[-36,-15,15,15,2],[-48,-2,14,15,3],
[-48,16,15,15,4],[-35,30,15,15,4],[-17,35,17,16,5],[3,35,17,17,5],[23,28,17,17,6],[36,14,14,15,7],
[3,0,7,7,2.6],[23,1,6,6,2.5],[51,-18,7,7,4.7],[22,-47,7,7,5.5],[-35,30,7,7,6.5],[3,35,8,8,7.5],[23,28,7,7,8.5]
].map(([x,z,w,d,h])=>({x,z,w,d,h}));
// A stepped light ramp gives the scene a painted, illustrated look.
const rampData=new Uint8Array([45,45,45,255, 85,85,85,255, 170,170,170,255, 245,245,245,255]);
const ramp=new T.DataTexture(rampData,4,1,T.RGBAFormat);
ramp.minFilter=ramp.magFilter=T.NearestFilter;ramp.needsUpdate=true;
function toonMaterial(color,options={}){
 return new T.MeshToonMaterial({color,gradientMap:ramp,...options});
}
// A quiet, hand drawn snow texture, tiled across the walkable surfaces.
const paper=document.createElement('canvas');paper.width=paper.height=512;
const ctx=paper.getContext('2d');ctx.fillStyle='#ffffff';ctx.fillRect(0,0,512,512);
for(let i=0;i<2100;i++){
 let x=rand()*512,y=rand()*512;
 ctx.fillStyle=i%3?'rgba(100,112,156,.13)':'rgba(100,112,156,.25)';
 ctx.fillRect(x,y,1+rand()*2,1+rand());
}
ctx.strokeStyle='rgba(100,112,156,.22)';ctx.lineWidth=1.3;
for(let i=0;i<32;i++){
 let x=rand()*480,y=rand()*512;ctx.beginPath();ctx.moveTo(x,y);
 ctx.quadraticCurveTo(x+9,y-3,x+18+rand()*12,y);ctx.stroke();
}
const snowTexture=new T.CanvasTexture(paper);
snowTexture.wrapS=snowTexture.wrapT=T.RepeatWrapping;
// A single height field connects the terraces with slopes and snow valleys.
function terrainHeight(x,z){
 let h=-7.1+.23*Math.sin(x*.12)*Math.cos(z*.14)+.14*Math.sin(z*.19+x*.08);
 for(let p of islands){
  let r=Math.min(2,p.w/5,p.d/5);
  let qx=Math.abs(x-p.x)-(p.w/2-r),qz=Math.abs(z-p.z)-(p.d/2-r);
  let d=Math.max(0,Math.hypot(Math.max(qx,0),Math.max(qz,0))+Math.min(Math.max(qx,qz),0)-r);
  let elevation=p.h-1.6*(Math.sqrt(d*d+1.5)-Math.sqrt(1.5));
  h=Math.max(h,elevation);
 }
 return h;
}
const landGeo=new T.PlaneGeometry(300,300,360,360);landGeo.rotateX(-Math.PI/2);
const landPos=landGeo.attributes.position,landUV=landGeo.attributes.uv,landColors=[];
const snowColor=new T.Color(0xe1dfee),rockColor=new T.Color(0x7385ae);
for(let i=0;i<landPos.count;i++){
 let x=landPos.getX(i),z=landPos.getZ(i),h=terrainHeight(x,z);
 landPos.setY(i,h);landUV.setXY(i,x/8,z/8);
 let slope=Math.hypot(terrainHeight(x+.4,z)-h,terrainHeight(x,z+.4)-h)/.4;
 let rockMix=T.MathUtils.smoothstep(slope,.8,1.5)*.8;
 let c=snowColor.clone().lerp(rockColor,rockMix);
 c.multiplyScalar(1-rockMix*.08*(.5+.5*Math.sin(h*9+x*.2)));
 landColors.push(c.r,c.g,c.b);
}
landGeo.setAttribute('color',new T.Float32BufferAttribute(landColors,3));
landGeo.computeVertexNormals();
const land=new T.Mesh(landGeo,toonMaterial(0xffffff,{map:snowTexture,vertexColors:true}));
land.receiveShadow=true;scene.add(land);
// Ink contours on steep snow and rock faces.
const contour=[];
for(let x=-72;x<72;x+=1.5)for(let z=-72;z<72;z+=1.5){
 let corners=[[x,z],[x+1.5,z],[x+1.5,z+1.5],[x,z+1.5]];
 let heights=corners.map(([a,b])=>terrainHeight(a,b));
 if(Math.max(...heights)-Math.min(...heights)<1.05)continue;
 for(let level of [-5.5,-3.5,-1.5,.5,2.5,4.5,6.5]){
  let hits=[];
  for(let k=0;k<4;k++){
   let j=(k+1)%4,ha=heights[k],hb=heights[j];
   if((ha<level)===(hb<level))continue;
   let f=(level-ha)/(hb-ha),a=corners[k],b=corners[j];
   hits.push([a[0]+(b[0]-a[0])*f,level+.055,a[1]+(b[1]-a[1])*f]);
  }
  if(hits.length>=2)contour.push(...hits[0],...hits[1]);
 }
}
let inkLand=new T.BufferGeometry();inkLand.setAttribute('position',new T.Float32BufferAttribute(contour,3));
scene.add(new T.LineSegments(inkLand,new T.LineBasicMaterial({color:0x586689,transparent:true,opacity:.5})));
const marks=[];
for(let i=0;i<1700;i++){
 let x=(rand()-.5)*140,z=(rand()-.5)*140,len=.16+rand()*.55;
 for(let k=0;k<2;k++){
  let a=x+len*k/2,b=x+len*(k+1)/2;
  let za=z+Math.sin(k/2*Math.PI)*.045,zb=z+Math.sin((k+1)/2*Math.PI)*.045;
  marks.push(a,terrainHeight(a,za)+.035,za,b,terrainHeight(b,zb)+.035,zb);
 }
}
let marksGeo=new T.BufferGeometry();marksGeo.setAttribute('position',new T.Float32BufferAttribute(marks,3));
scene.add(new T.LineSegments(marksGeo,new T.LineBasicMaterial({color:0x8791b2,transparent:true,opacity:.36})));
// Tripo models are shared across instances.
const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
function load(name){return new Promise(resolve=>loader.load('/assets/'+name+'.glb',g=>resolve(g),undefined,()=>resolve(null)))}
function fitted(model,height,copy=true){
 let clone=copy?model.clone(true):model,b=new T.Box3().setFromObject(clone),sz=b.getSize(new T.Vector3()),c=b.getCenter(new T.Vector3()),s=height/Math.max(.001,sz.y);
 let root=new T.Group();clone.scale.multiplyScalar(s);clone.position.set(-c.x*s,-b.min.y*s,-c.z*s);root.add(clone);return root
}
function place(model,x,y,z,h,rotation=0){if(!model)return;let o=fitted(model,h);o.position.set(x,y>=-1?terrainHeight(x,z):y,z);o.rotation.y=rotation;scene.add(o);return o}
const windPlants=[],gifts=[],player=new T.Group();scene.add(player);
let mixer=null,actions={},active=null,avatar=null;
const shadow=mesh(new T.CircleGeometry(.48,24),0x62658a,0,0,0);shadow.rotation.x=-Math.PI/2;shadow.material.transparent=true;shadow.material.opacity=.28;
const models=await Promise.all(['santa-animated','gift','pine','decor','cliff','house','shop','tower'].map(load));
const [santa,gift,pine,decor,cliff,house,shop,tower]=models;
const buildings=[
 [-7,-4,house,4.2],[-7,4,shop,4.4],[0,-6,tower,7],
 [18,-4,house,4.4],[34,-9,shop,4.5],[41,-6,house,4.1],
 [54,-31,house,4.4],[47,-38,shop,4.3],[37,-51,house,4.3],
 [-23,-19,shop,4.4],[-31,-19,house,4.3],[-49,14,house,4.3],
 [-36,34,shop,4.4],[-20,39,house,4.3],[0,40,shop,4.4],
 [20,32,house,4.3],[40,17,house,4.3]
];
function nearBuilding(x,z,margin=0){
 return buildings.some(([bx,bz,m,h])=>Math.hypot(x-bx,z-bz)<h*.52+margin);
}
for(let [x,z,model,h] of buildings){
 if(model)place(model.scene,x,terrainHeight(x,z)-.12,z,h,Math.floor(rand()*4)*Math.PI/2);
}
if(santa){
 avatar=fitted(santa.scene,1.95,false);avatar.rotation.y=-Math.PI/2;player.add(avatar);avatar.traverse(o=>{if(o.isMesh)o.castShadow=true});
 mixer=new T.AnimationMixer(santa.scene);
 for(let clip of santa.animations){
  let name=clip.name.toLowerCase(),key=['idle','run','jump'].find(k=>name.includes(k));
  if(key)actions[key]=mixer.clipAction(clip);
 }
 active=actions.idle||Object.values(actions)[0];if(active)active.play();
}
// Place scenery around the edges of each island, leaving the route clear.
for(let i=0;i<islands.length;i++){
 let p=islands[i];
 for(let j=0;j<3;j++){
  let angle=(j/3+i*.39)*Math.PI*2;
  let xx=p.x+Math.cos(angle)*(p.w/2-1.2),zz=p.z+Math.sin(angle)*(p.d/2-1.2);
  if(nearBuilding(xx,zz,1.2))continue;
  if(j===0&&decor)place(decor.scene,xx,p.h,zz,2.1,angle);
  else if(pine){let plant=place(pine.scene,xx,p.h,zz,2.8+rand()*1.5,angle);
   windPlants.push({plant,phase:rand()*6.28,amount:.025+rand()*.025});}
 }
 if(cliff&&i%2===0){
  let xx=p.x+15,zz=p.z-14;
  for(let tries=0;tries<12&&islands.some(q=>Math.abs(xx-q.x)<q.w/2+8&&Math.abs(zz-q.z)<q.d/2+8);tries++)zz-=12;
  place(cliff.scene,xx,-7,zz,6+rand()*7,rand()*6.28);
 }
 if(gift){
  let xx=p.x,zz=p.z;
  for(let attempt=0;attempt<40;attempt++){
   xx=p.x+(rand()-.5)*p.w*.65;zz=p.z+(rand()-.5)*p.d*.65;
   if(!nearBuilding(xx,zz,1.1)&&!islands.some(q=>q.h>p.h+.2&&Math.abs(xx-q.x)<q.w/2+.7&&Math.abs(zz-q.z)<q.d/2+.7))break;
  }
  let o=place(gift.scene,xx,p.h+.05,zz,.8);
  gifts.push({x:xx,z:zz,y:terrainHeight(xx,zz),object:o,got:false,island:i});
 }
}
if(!santa){
 let m=mesh(new T.CylinderGeometry(.32,.42,1.2,12),0xc32c39,0,.65,0);player.add(m);
 let head=mesh(new T.SphereGeometry(.32,12,8),0xf2e6d6,0,1.4,0);player.add(head);
 player.add(mesh(new T.ConeGeometry(.36,.55,12),0xc32c39,0,1.8,0));
}
let end=new T.Group();scene.add(end);end.position.set(36,terrainHeight(36,14),14);
function endPart(g,c,x,y,z){let m=new T.Mesh(g,new T.MeshStandardMaterial({color:c}));end.add(m);m.position.set(x,y,z)}
endPart(new T.CylinderGeometry(.06,.06,3,8),0x8a6044,0,1.5,0);
endPart(new T.BoxGeometry(1.25,.7,.09),0xc43543,.62,2.5,0);
// Small evergreen shrubs and winter berries along the edges of the islands.
const shrubGeo=new T.IcosahedronGeometry(1,1);
for(let p of islands){
 for(let j=0;j<5;j++){
  let a=rand()*Math.PI*2,xx=p.x+Math.cos(a)*(p.w/2-.7),zz=p.z+Math.sin(a)*(p.d/2-.7);
  if(nearBuilding(xx,zz,.5))continue;
  let shrub=new T.Group();scene.add(shrub);shrub.position.set(xx,terrainHeight(xx,zz),zz);
  for(let k=0;k<3;k++){
   let leaf=new T.Mesh(shrubGeo,new T.MeshStandardMaterial({color:k===1?0x416b62:0x30564f,flatShading:true}));
   leaf.position.set((k-1)*.22,.23,0);leaf.scale.set(.28,.36+rand()*.15,.28);shrub.add(leaf);
  }
  let berry=new T.Mesh(shrubGeo,new T.MeshStandardMaterial({color:0xc83e48}));
  berry.position.set(.09,.42,.23);berry.scale.setScalar(.09);shrub.add(berry);
  windPlants.push({plant:shrub,phase:rand()*6.28,amount:.05+rand()*.04});
 }
}
// Snow follows the player in a volume, wrapping at its edges.
const snowLayers=[];
for(let layer=0;layer<2;layer++){
 let n=layer?420:900,positions=new Float32Array(n*3),speeds=new Float32Array(n);
 for(let i=0;i<n;i++){
  positions[i*3]=(rand()-.5)*52;positions[i*3+1]=rand()*22-7;positions[i*3+2]=(rand()-.5)*52;
  speeds[i]=.65+rand()*1.15;
 }
 let geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(positions,3));
 let points=new T.Points(geo,new T.PointsMaterial({color:0xffffff,size:layer?.105:.052,transparent:true,opacity:layer?.72:.8,depthWrite:false}));
 points.frustumCulled=false;scene.add(points);snowLayers.push({geo,positions,speeds,points});
}
function animateWeather(dt,t){
 for(let {plant,phase,amount} of windPlants){
  plant.rotation.z=Math.sin(t*1.6+phase)*amount+Math.sin(t*.55)*amount*.5;
  plant.rotation.x=Math.cos(t*1.2+phase)*amount*.45;
 }
 for(let {geo,positions,speeds,points} of snowLayers){
  points.position.set(pos.x,pos.y,pos.z);
  for(let i=0;i<speeds.length;i++){
   let j=i*3;
   positions[j]+=dt*(1.15+Math.sin(t*1.5+i*.17)*.55);
   positions[j+1]-=dt*speeds[i];
   positions[j+2]+=dt*.23;
   if(positions[j]>26)positions[j]=-26;
   if(positions[j+1]<-7)positions[j+1]=15;
   if(positions[j+2]>26)positions[j+2]=-26;
  }
  geo.attributes.position.needsUpdate=true;
 }
}
const count=document.querySelector('#count'),message=document.querySelector('#message');
let keys=new Set(),pos=new T.Vector3(),velocity=new T.Vector3(),heading=Math.PI/2,yaw=Math.PI/2,pitch=.36;
let vy=0,grounded=true,coyote=.1,buffer=0,boost=0,boostReady=true,score=0,checkpoint=0,won=false,notice=0,gameStarted=false;
let boostDir=new T.Vector3(1,0,0);
function note(s){message.textContent=s;message.style.display='block';notice=2}
function spawn(i){let p=islands[i];let xx=p.x,zz=p.z;
 for(let [dx,dz] of [[0,0],[-.35,0],[.35,0],[0,-.35],[0,.35],[-.35,-.35],[.35,.35]]){
  xx=p.x+dx*p.w;zz=p.z+dz*p.d;
  if(!islands.some(q=>q.h>p.h+.2&&Math.abs(xx-q.x)<q.w/2+.5&&Math.abs(zz-q.z)<q.d/2+.5))break;
 }
 pos.set(xx,terrainHeight(xx,zz),zz);velocity.set(0,0,0);vy=0;grounded=true;coyote=.1;boost=0;boostReady=true
}
function reset(){score=0;checkpoint=0;won=false;yaw=Math.PI/2;heading=yaw;pitch=.36;gifts.forEach(g=>{g.got=false;if(g.object)g.object.visible=true});spawn(0);count.textContent='Regalos 0 / '+gifts.length;message.style.display='none';keys.clear()}
document.querySelector('#reset').onclick=reset;window.beginGameplay=()=>{gameStarted=true;keys.clear();document.querySelector("#exitGame").style.display="inline-block"};window.exitGameplay=()=>{gameStarted=false;reset();document.querySelector("#exitGame").style.display="none";document.querySelector("#startGame").disabled=false;document.querySelector("#startGame").textContent="JUGAR";document.querySelector("#countdown").textContent="¿Listo?";document.querySelector("#startScreen").style.display="grid"};
function press(k){if(!keys.has(k)){
 if(k==='Space')buffer=.14;
 if(k==='ShiftLeft'||k==='ShiftRight')if(boostReady){boost=.32;boostReady=false}
}keys.add(k)}
addEventListener('keydown',e=>{if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();press(e.code)});
addEventListener('keyup',e=>keys.delete(e.code));addEventListener('blur',()=>keys.clear());
document.querySelectorAll('[data-key]').forEach(b=>{b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);press(b.dataset.key)};b.onpointerup=b.onpointercancel=()=>keys.delete(b.dataset.key)});
let dragging=false,lastX=0,lastY=0;
renderer.domElement.addEventListener('pointerdown',e=>{if(e.button!==0)return;dragging=true;lastX=e.clientX;lastY=e.clientY;renderer.domElement.setPointerCapture(e.pointerId)});
renderer.domElement.addEventListener('pointermove',e=>{if(!dragging)return;yaw-=(e.clientX-lastX)*.006;pitch=T.MathUtils.clamp(pitch-(e.clientY-lastY)*.005,.08,1.05);lastX=e.clientX;lastY=e.clientY});
renderer.domElement.addEventListener('pointerup',()=>dragging=false);renderer.domElement.addEventListener('pointercancel',()=>dragging=false);
let custom=null;
document.querySelector('#model').onchange=e=>{
 let f=e.target.files[0];if(!f)return;let url=URL.createObjectURL(f);
 loader.load(url,g=>{if(avatar)player.remove(avatar);if(custom)player.remove(custom);mixer=null;custom=fitted(g.scene,1.95);custom.rotation.y=-Math.PI/2;custom.traverse(o=>{if(o.isMesh){o.material=Array.isArray(o.material)?o.material.map(asToon):asToon(o.material);if(o.isSkinnedMesh){o.material=o.material.clone();o.material.skinning=true}}});player.add(custom);note('Personaje cargado');URL.revokeObjectURL(url)},undefined,()=>{URL.revokeObjectURL(url);note('No se pudo abrir el GLB')})
};
// Snow displaced by boots and landings.
const prints=[],puffs=[];
for(let i=0;i<72;i++){
 let m=new T.Mesh(new T.CircleGeometry(1,12),toonMaterial(0x8f98bb,{transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide}));
 m.rotation.x=-Math.PI/2;scene.add(m);prints.push({mesh:m,life:0});
}
for(let i=0;i<80;i++){
 let m=new T.Mesh(new T.IcosahedronGeometry(1,0),toonMaterial(0xe9e6f4,{transparent:true,opacity:0,depthWrite:false}));
 scene.add(m);puffs.push({mesh:m,life:0,v:new T.Vector3()});
}
let printIndex=0,puffIndex=0,stepDistance=0,foot=1,wasGrounded=true;
function snowBurst(x,y,z,count,strength){
 for(let i=0;i<count;i++){
  let p=puffs[puffIndex++%puffs.length],a=rand()*Math.PI*2;
  p.life=.45+rand()*.4;p.mesh.position.set(x,y+.1,z);
  p.v.set(Math.cos(a)*strength*(.3+rand()*.7),.6+rand()*strength,Math.sin(a)*strength*(.3+rand()*.7));
  p.mesh.scale.setScalar(.045+rand()*.085);
 }
}
function snowTracks(dt){
 if(grounded){
  stepDistance+=velocity.length()*dt;
  if(stepDistance>.72){
   stepDistance=0;foot*=-1;
   let p=prints[printIndex++%prints.length],sx=Math.cos(heading)*foot*.16,sz=-Math.sin(heading)*foot*.16;
   p.life=12;p.mesh.position.set(pos.x+sx,pos.y+.035,pos.z+sz);
   p.mesh.rotation.order='YXZ';p.mesh.rotation.y=heading;p.mesh.rotation.x=-Math.PI/2;
   p.mesh.scale.set(.13,.25,1);
   if(velocity.length()>4)snowBurst(pos.x,pos.y,pos.z,3,.8);
  }
  if(!wasGrounded)snowBurst(pos.x,pos.y,pos.z,16,2.2);
 }
 wasGrounded=grounded;
 for(let p of prints){
  p.life=Math.max(0,p.life-dt);p.mesh.visible=p.life>0;
  p.mesh.material.opacity=Math.min(.48,p.life*.12);
 }
 for(let p of puffs){
  p.life=Math.max(0,p.life-dt);p.mesh.visible=p.life>0;
  if(p.life>0){p.v.y-=dt*5;p.mesh.position.addScaledVector(p.v,dt);p.mesh.material.opacity=Math.min(.85,p.life*2)}
 }
}
// Keep the Tripo textures while applying the same lighting bands everywhere.
const toonCache=new Map(),outlined=[];
function asToon(m){
 if(m.isMeshToonMaterial)return m;
 if(toonCache.has(m))return toonCache.get(m);
 let t=toonMaterial(m.color?m.color.clone():0xffffff,{
  map:m.map||null,normalMap:m.normalMap||null,
  side:m.side,transparent:m.transparent,opacity:m.opacity,
  vertexColors:m.vertexColors||false
 });
 toonCache.set(m,t);return t;
}
scene.traverse(o=>{
 if(!o.isMesh)return;
 if(Array.isArray(o.material))o.material=o.material.map(asToon);else o.material=asToon(o.material);
 if(o.isSkinnedMesh){
  const enableSkin=m=>{let copy=m.clone();copy.skinning=true;copy.needsUpdate=true;return copy};
  o.material=Array.isArray(o.material)?o.material.map(enableSkin):enableSkin(o.material);
 }
});
const ink=new T.MeshBasicMaterial({color:0x34334b,side:T.BackSide});
ink.onBeforeCompile=shader=>{
 shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',
  '#include <begin_vertex>\n transformed += normal * 0.018;');
};
if(avatar)avatar.traverse(o=>{if(o.isMesh)outlined.push(o)});
for(let m of outlined){
 let outline;
 if(m.isSkinnedMesh){
  let skinInk=ink.clone();skinInk.skinning=true;skinInk.onBeforeCompile=ink.onBeforeCompile;
  outline=new T.SkinnedMesh(m.geometry,skinInk);outline.bind(m.skeleton,m.bindMatrix);
  outline.bindMode=m.bindMode;
 }else outline=new T.Mesh(m.geometry,ink);
 outline.position.copy(m.position);outline.quaternion.copy(m.quaternion);outline.scale.copy(m.scale);
 outline.frustumCulled=m.frustumCulled;m.parent.add(outline);
}
const clock=new T.Clock(),cam=new T.Vector3(),target=new T.Vector3(),forward=new T.Vector3(),right=new T.Vector3(),wish=new T.Vector3();
function angleStep(a,b,f){return a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*f}
function frame(){
 requestAnimationFrame(frame);let dt=Math.min(clock.getDelta(),.04),t=clock.elapsedTime;
 if(keys.has('KeyQ'))yaw-=dt*2;if(keys.has('KeyE'))yaw+=dt*2;
 forward.set(Math.sin(yaw),0,-Math.cos(yaw));right.set(Math.cos(yaw),0,Math.sin(yaw));
 let f=(keys.has('KeyW')||keys.has('ArrowUp')?1:0)-(keys.has('KeyS')||keys.has('ArrowDown')?1:0);
 let r=(keys.has('KeyD')||keys.has('ArrowRight')?1:0)-(keys.has('KeyA')||keys.has('ArrowLeft')?1:0);
 wish.copy(forward).multiplyScalar(f).addScaledVector(right,r);if(wish.lengthSq()>1)wish.normalize();
 if(!won&&gameStarted){
  if(boost>0&&boost>=.319){boostDir.copy(wish.lengthSq()?wish:forward)}
  if(boost>0){boost-=dt;velocity.copy(boostDir).multiplyScalar(18)}
  else{let desired=wish.clone().multiplyScalar(keys.has('ShiftLeft')||keys.has('ShiftRight')?13:9),delta=desired.sub(velocity),acc=(grounded?32:17)*dt;if(delta.length()>acc)delta.setLength(acc);velocity.add(delta);if(!f&&!r&&grounded)velocity.multiplyScalar(Math.exp(-7*dt))}
  if(velocity.lengthSq()>.15)heading=angleStep(heading,Math.atan2(velocity.x,velocity.z),1-Math.exp(-16*dt));
  coyote=grounded?.11:Math.max(0,coyote-dt);buffer=Math.max(0,buffer-dt);
  if(buffer>0&&coyote>0){vy=12;grounded=false;buffer=coyote=0}
  let oldY=pos.y;
  pos.x+=velocity.x*dt;pos.z+=velocity.z*dt;
  for(let [bx,bz,m,h] of buildings){
   if(!m||Math.abs(pos.y-terrainHeight(bx,bz))>h)continue;
   let dx=pos.x-bx,dz=pos.z-bz,d=Math.hypot(dx,dz),r=h*.40+.3;
   if(d<r&&d>.001){pos.x=bx+dx/d*r;pos.z=bz+dz/d*r;velocity.multiplyScalar(.55)}
  }
  let floor=terrainHeight(pos.x,pos.z);
  if(grounded&&floor>=oldY-.8){pos.y=floor;vy=0;grounded=true;boostReady=true}
  else{
   vy-=24*dt;pos.y+=vy*dt;grounded=false;
   if(pos.y<=floor&&vy<=0){pos.y=floor;vy=0;grounded=true;boostReady=true}
  }
  if(Math.abs(pos.x)>140||Math.abs(pos.z)>140){spawn(checkpoint);note('De vuelta al último regalo')}
  for(let g of gifts)if(!g.got&&Math.hypot(pos.x-g.x,pos.z-g.z)<1.25&&Math.abs(pos.y-g.y)<1.25){
   g.got=true;if(g.object)g.object.visible=false;score++;checkpoint=g.island;count.textContent='Regalos '+score+' / '+gifts.length;note('¡Regalo recogido!')
  }
  if(score===gifts.length&&Math.hypot(pos.x-36,pos.z-14)<3){won=true;note('¡Navidad salvada!')}
 }
 animateWeather(dt,t);snowTracks(dt);
 player.position.copy(pos);player.rotation.y=heading;
 if(mixer){let next=!grounded?actions.jump:velocity.length()> .7?actions.run:actions.idle;
  if(next&&next!==active){next.reset().play();if(active)next.crossFadeFrom(active,.12,true);active=next}
  if(actions.run)actions.run.timeScale=Math.max(.65,velocity.length()/7);mixer.update(dt)
 }
 shadow.visible=grounded;shadow.position.set(pos.x,pos.y+.025,pos.z);
 target.copy(pos).add(new T.Vector3(0,1.2,0)).addScaledVector(forward,1.5);
 cam.copy(pos).addScaledVector(forward,-Math.cos(pitch)*8);cam.y+=2.2+Math.sin(pitch)*8;
 camera.position.lerp(cam,1-Math.exp(-7*dt));camera.lookAt(target);
 sun.position.copy(pos).add(new T.Vector3(10,25,12));sun.target.position.copy(pos);
 if(notice>0){notice-=dt;if(notice<=0&&!won)message.style.display='none'}
 renderer.render(scene,camera)
}
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});
reset();camera.position.copy(pos).add(new T.Vector3(-8,5,0));document.querySelector('#loading').remove();document.querySelector('#startScreen').style.display='grid';frame();
