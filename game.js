import * as T from 'three';
import {createCandyMagic} from './magic.js?v=20';
import {GLTFLoader} from '/node_modules/three/examples/jsm/loaders/GLTFLoader.js';
import {MeshoptDecoder} from '/node_modules/three/examples/jsm/libs/meshopt_decoder.module.js';
const scene=new T.Scene(), camera=new T.PerspectiveCamera(57,innerWidth/innerHeight,.1,220);
scene.background=new T.Color(0xbacbe0);scene.fog=new T.FogExp2(0xbacbe0,.013);
const renderer=new T.WebGLRenderer({antialias:true});renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.outputEncoding=T.sRGBEncoding;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.86;renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;document.body.prepend(renderer.domElement);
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
[3,0,7,7,2.6],[23,1,6,6,2.5],[51,-18,7,7,4.7],[22,-47,7,7,5.5],[-35,30,7,7,6.5],[3,35,8,8,7.5],[23,28,7,7,8.5],
[63,8,19,18,3],[80,1,18,17,4],[94,-15,18,18,5],[99,-34,18,19,6],
[89,-53,20,18,7],[70,-65,19,17,8],[50,-77,20,18,9],[28,-80,19,18,8],
[-4,58,20,18,6],[-24,65,20,18,7],[-47,61,19,18,6]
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
const landGeo=new T.PlaneGeometry(360,360,400,400);landGeo.rotateX(-Math.PI/2);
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
// Floating snow terraces above the valley.
const floaters=[
 {x:13,z:11,h:4.5,r:3.3},{x:25,z:14,h:7,r:3.1},
 {x:39,z:5,h:9,r:3.5},{x:53,z:-3,h:8,r:3.5},
 {x:39,z:-27,h:9,r:3.2},{x:12,z:-25,h:10,r:3.8},
 {x:-14,z:5,h:9,r:3.4},{x:-34,z:13,h:11,r:3.5},
 {x:-20,z:46,h:12,r:3.8},{x:48,z:35,h:12,r:3.5},
 {x:68,z:-15,h:11,r:4},{x:84,z:-37,h:13,r:4}
];
for(let p of floaters){
 let n=12,verts=[],colors=[],indices=[],radii=[];
 for(let i=0;i<n;i++)radii.push(p.r*(.91+rand()*.12));
 let rings=[[0,1,0xe3dfed],[-.28,1.04,0xc3c5df],[-.7,1,0x8998b9],[-2.1,.72,0x667ba1],[-3.6,.25,0x52668e]];
 for(let k=0;k<rings.length;k++){
  let [dy,sc,col]=rings[k];
  for(let i=0;i<n;i++){
   let a=i/n*Math.PI*2,r=radii[i]*sc;
   verts.push(p.x+Math.cos(a)*r,p.h+dy,p.z+Math.sin(a)*r);
   let c=new T.Color(col);colors.push(c.r,c.g,c.b);
   if(k){let b=(k-1)*n+i,d=(k-1)*n+(i+1)%n,e=k*n+i,f=k*n+(i+1)%n;indices.push(b,d,e,d,f,e)}
  }
 }
 for(let i=1;i<n-1;i++)indices.push(0,i+1,i);
 let g=new T.BufferGeometry();g.setIndex(indices);
 g.setAttribute('position',new T.Float32BufferAttribute(verts,3));
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 g=g.toNonIndexed();g.computeVertexNormals();
 let m=new T.Mesh(g,toonMaterial(0xffffff,{vertexColors:true,side:T.DoubleSide}));
 scene.add(m);m.receiveShadow=true;
 let edge=radii.map((r,i)=>new T.Vector3(p.x+Math.cos(i/n*Math.PI*2)*r*1.03,p.h-.35,p.z+Math.sin(i/n*Math.PI*2)*r*1.03));
 scene.add(new T.LineLoop(new T.BufferGeometry().setFromPoints(edge),new T.LineBasicMaterial({color:0x66728f,transparent:true,opacity:.6})));
}
// A softly graded winter sky.
scene.background=new T.Color(0xc1cbdc);scene.fog=new T.FogExp2(0xc1cbdc,.012);
const skyMat=new T.ShaderMaterial({
 side:T.BackSide,depthWrite:false,fog:false,
 uniforms:{top:{value:new T.Color(0x829bb8)},horizon:{value:new T.Color(0xcbd3e1)},bottom:{value:new T.Color(0xd4d5e2)}},
 vertexShader:'varying vec3 vDir; void main(){vDir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
 fragmentShader:[
  'uniform vec3 top; uniform vec3 horizon; uniform vec3 bottom; varying vec3 vDir;',
  'void main(){',
  'float y=normalize(vDir).y; vec3 c=mix(horizon,top,smoothstep(0.0,0.75,y));',
  'c=mix(c,bottom,1.0-smoothstep(-0.7,0.0,y)); gl_FragColor=vec4(c,1.0);',
  '#include <tonemapping_fragment>',
  '#include <encodings_fragment>',
  '}'
 ].join(String.fromCharCode(10))
});
const sky=new T.Mesh(new T.SphereGeometry(165,32,16),skyMat);sky.renderOrder=-10;scene.add(sky);
for(let i=0;i<30;i++){
 let a=i/30*Math.PI*2,x=Math.cos(a)*95,z=Math.sin(a)*95,y=20+rand()*17;
 for(let j=0;j<3;j++){
  let cloud=mesh(new T.IcosahedronGeometry(1,1),0xcbd1df,x+j*3,y+Math.sin(j)*.7,z);
  cloud.scale.set(4+rand()*3,1+rand()*1.2,3+rand()*2);
 }
}
// Tripo models are shared across instances.
const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
function load(name){return new Promise(resolve=>loader.load('/assets/'+name+'.glb',g=>resolve(g),undefined,()=>resolve(null)))}
function fitted(model,height,copy=true){
 let clone=copy?model.clone(true):model,b=new T.Box3().setFromObject(clone),sz=b.getSize(new T.Vector3()),c=b.getCenter(new T.Vector3()),s=height/Math.max(.001,sz.y);
 let root=new T.Group();clone.scale.multiplyScalar(s);clone.position.set(-c.x*s,-b.min.y*s,-c.z*s);root.add(clone);return root
}
function place(model,x,y,z,h,rotation=0){if(!model)return;let o=fitted(model,h);o.position.set(x,y>=-1?groundHeight(x,z):y,z);o.rotation.y=rotation;scene.add(o);return o}
// Match collision height to the triangles of the rendered terrain.
function groundHeight(x,z){
 const size=400,cell=360/size;
 const gx=T.MathUtils.clamp((x+180)/cell,0,size-.00001);
 const gz=T.MathUtils.clamp((z+180)/cell,0,size-.00001);
 const ix=Math.floor(gx),iz=Math.floor(gz),fx=gx-ix,fz=gz-iz;
 const i=iz*(size+1)+ix;
 const a=landPos.getY(i),b=landPos.getY(i+size+1);
 const c=landPos.getY(i+size+2),d=landPos.getY(i+1);
 return fx+fz<=1 ? a+(d-a)*fx+(b-a)*fz : c+(b-c)*(1-fx)+(d-c)*(1-fz);
}
const windPlants=[],gifts=[],buildingBounds=[],sceneryBounds=[],player=new T.Group();scene.add(player);
let mixer=null,actions={},active=null,avatar=null;
const shadow=mesh(new T.CircleGeometry(.48,24),0x62658a,0,0,0);shadow.rotation.x=-Math.PI/2;shadow.material.transparent=true;shadow.material.opacity=.28;
const models=await Promise.all(['santa-animated','gift','pine','decor','cliff','house','shop','tower','candy-cane'].map(load));
const [santa,gift,pine,decor,cliff,house,shop,tower,candyCane]=models;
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
 if(model){
  const instance=place(model.scene,x,groundHeight(x,z)-.12,z,h,Math.floor(rand()*4)*Math.PI/2);
  instance.updateMatrixWorld(true);
  buildingBounds.push(new T.Box3().setFromObject(instance));
 }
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
  if(j===0&&decor){
   const prop=place(decor.scene,xx,p.h,zz,2.1,angle);
   sceneryBounds.push({x:xx,z:zz,y:prop.position.y,h:2.1,r:.20});
  }else if(pine){
   let plant=place(pine.scene,xx,p.h,zz,2.8+rand()*1.5,angle);
   sceneryBounds.push({x:xx,z:zz,y:plant.position.y,h:2.4,r:.36});
   windPlants.push({plant,phase:rand()*6.28,amount:.025+rand()*.025});
  }
 }
 if(cliff&&i%2===0){
  let xx=p.x+15,zz=p.z-14;
  for(let tries=0;tries<12&&islands.some(q=>Math.abs(xx-q.x)<q.w/2+8&&Math.abs(zz-q.z)<q.d/2+8);tries++)zz-=12;
  const rock=place(cliff.scene,xx,-7,zz,6+rand()*7,rand()*6.28);
  rock.updateMatrixWorld(true);buildingBounds.push(new T.Box3().setFromObject(rock));
 }

}
// Seven gifts along the main route.
const giftSpots=[[5,5],[22,5],[38.5,-4],[54,-15],[54,-35.5],[40,-48],[22,-46]];
for(let i=0;i<giftSpots.length;i++){
 const [x,z]=giftSpots[i],y=groundHeight(x,z);
 let object=null;
 if(gift){object=fitted(gift.scene,.8);object.position.set(x,y+.04,z);scene.add(object)}
 gifts.push({x,z,y,object,got:false,island:i});
}
if(!santa){
 let m=mesh(new T.CylinderGeometry(.32,.42,1.2,12),0xc32c39,0,.65,0);player.add(m);
 let head=mesh(new T.SphereGeometry(.32,12,8),0xf2e6d6,0,1.4,0);player.add(head);
 player.add(mesh(new T.ConeGeometry(.36,.55,12),0xc32c39,0,1.8,0));
}
let end=new T.Group();scene.add(end);end.position.set(24,groundHeight(24,-46),-46);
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
function candyFallback(){
 let points=[new T.Vector3(0,0,0),new T.Vector3(0,.9,0),new T.Vector3(0,1.3,0),new T.Vector3(.22,1.5,0),new T.Vector3(.42,1.3,0)];
 let g=new T.TubeGeometry(new T.CatmullRomCurve3(points),64,.09,8,false);
 for(let i=0;i<64;i++)g.addGroup(i*8*6,8*6,Math.floor(i/3)%2);
 return new T.Mesh(g,[toonMaterial(0xf2e4d4),toonMaterial(0xc33d48)]);
}
const count=document.querySelector('#count'),message=document.querySelector('#message');
const timer=document.querySelector('#timer'),screen=document.querySelector('#startScreen');
const startButton=document.querySelector('#startGame'),aimButton=document.querySelector('#aim');
const reticle=document.querySelector('#reticle'),exitButton=document.querySelector('#exitGame');
const music=document.querySelector('#musicTrack'),musicButton=document.querySelector('#music');
const ROUND_SECONDS=90,PLAYER_HEIGHT=1.85,PLAYER_RADIUS=.30;
let keys=new Set(),pos=new T.Vector3(),velocity=new T.Vector3(),heading=Math.PI/2,yaw=Math.PI/2,pitch=.36;
let vy=0,grounded=true,coyote=.1,buffer=0,boost=0,boostReady=true,score=0,checkpoint=-1,won=false,notice=0;
let gameStarted=false,deadline=0,remaining=ROUND_SECONDS,starting=false,aiming=false,aimPitch=-.12;
let boostDir=new T.Vector3(1,0,0),dragging=false,dragAim=false,temporaryAim=false,lastX=0,lastY=0,dragDistance=0;
function note(s){message.textContent=s;message.style.display='block';notice=2}
function overlapsXZ(x,z,r,box){
 const dx=x-T.MathUtils.clamp(x,box.min.x,box.max.x);
 const dz=z-T.MathUtils.clamp(z,box.min.z,box.max.z);
 return dx*dx+dz*dz<r*r;
}
function platformRadius(p,y){
 const depth=p.h-y;
 if(depth<0||depth>3.6)return 0;
 return p.r*(depth<.7?1.02:depth<2.1?1-(depth-.7)*.2:.72-(depth-2.1)*.31);
}
function solidAt(x,y,z,r=.1,half=.1,includeScenery=true){
 for(const box of buildingBounds){
  if(y+half>box.min.y&&y-half<box.max.y&&overlapsXZ(x,z,r,box))return true;
 }
 if(includeScenery)for(const p of sceneryBounds){
  if(y+half>p.y&&y-half<p.y+p.h&&Math.hypot(x-p.x,z-p.z)<r+p.r)return true;
 }
 for(const p of floaters){
  const lo=Math.max(p.h-3.6,y-half),hi=Math.min(p.h-.015,y+half);
  if(lo<=hi&&Math.hypot(x-p.x,z-p.z)<platformRadius(p,hi)+r)return true;
 }
 return false;
}
function blocked(x,y,z,r=.1,half=.1){
 return Math.abs(x)>160||Math.abs(z)>160||y-half<groundHeight(x,z)||solidAt(x,y,z,r,half);
}
function supportHeight(x,z,fromY){
 let floor=groundHeight(x,z);
 for(const p of floaters)if(fromY>=p.h-.06&&Math.hypot(x-p.x,z-p.z)<p.r*.94)floor=Math.max(floor,p.h);
 for(const box of buildingBounds)if(fromY>=box.max.y-.06&&overlapsXZ(x,z,PLAYER_RADIUS*.7,box))floor=Math.max(floor,box.max.y);
 return floor;
}
function bodyClear(x,y,z){
 return !solidAt(x,y+PLAYER_HEIGHT/2,z,PLAYER_RADIUS,PLAYER_HEIGHT/2-.06);
}
function safeTeleport(x,y,z){
 for(let i=0;i<33;i++){
  const a=i*2.39996,dist=i===0?0:.32*Math.sqrt(i);
  const xx=x+Math.cos(a)*dist,zz=z+Math.sin(a)*dist;
  if(Math.abs(xx)>145||Math.abs(zz)>145)continue;
  const floor=supportHeight(xx,zz,y+.2);
  if(!bodyClear(xx,floor,zz))continue;
  pos.set(xx,floor+.02,zz);velocity.set(0,0,0);vy=0;grounded=true;coyote=.1;boost=0;return true;
 }
 note('No hay espacio para volver aquí');return false;
}
let caneAsset=candyCane?fitted(candyCane.scene,1.55):candyFallback();
let magic=createCandyMagic(T,scene,player,caneAsset,groundHeight,floaters,safeTeleport,blocked);
function spawn(i=-1){
 const spot=i>=0&&gifts[i]?gifts[i]:{x:0,z:0,y:groundHeight(0,0)};
 if(!safeTeleport(spot.x,spot.y,spot.z))pos.set(0,groundHeight(0,0),0);
 velocity.set(0,0,0);vy=0;grounded=true;coyote=.1;boost=0;boostReady=true;
}
function showTime(){
 const seconds=Math.max(0,Math.ceil(remaining));
 timer.textContent=String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');
}
function setAim(on){
 if(on&&!aiming)aimPitch=-.12;
 aiming=on;aimButton.classList.toggle('active',on);aimButton.textContent=on?'Salir de mira':'Apuntar';
 reticle.style.display=gameStarted&&aiming?'block':'none';
}
function releaseAim(){
 if(document.pointerLockElement===renderer.domElement)document.exitPointerLock();
 dragAim=dragging=false;setAim(false);
}
function reset(){
 score=0;checkpoint=-1;won=false;yaw=Math.PI/2;heading=yaw;pitch=.36;remaining=ROUND_SECONDS;
 deadline=performance.now()+ROUND_SECONDS*1000;
 gifts.forEach(g=>{g.got=false;if(g.object)g.object.visible=true});
 spawn();magic.reset();count.textContent='Regalos 0 / 7';message.style.display='none';keys.clear();showTime();
}
function finish(success){
 gameStarted=false;won=true;keys.clear();releaseAim();reticle.style.display='none';
 screen.style.display='grid';
 document.querySelector('#screenTitle').textContent=success?'¡Navidad salvada!':'Se acabó el tiempo';
 document.querySelector('#screenDescription').textContent=success?'Recogiste los 7 regalos.':'Recogiste '+score+' de 7 regalos.';
 document.querySelector('#countdown').textContent=timer.textContent;
 startButton.textContent='JUGAR DE NUEVO';exitButton.style.display='none';
}
document.querySelector('#reset').onclick=()=>{reset();if(gameStarted)reticle.style.display=aiming?'block':'none'};
exitButton.onclick=()=>{
 gameStarted=false;starting=false;releaseAim();reset();screen.style.display='grid';
 document.querySelector('#screenTitle').textContent='Santa en la nieve';
 document.querySelector('#screenDescription').textContent='Recoge los 7 regalos antes de que termine el tiempo.';
 document.querySelector('#countdown').textContent='90 segundos';startButton.textContent='JUGAR';exitButton.style.display='none';
};
startButton.onclick=async()=>{
 if(starting)return;starting=true;startButton.disabled=true;
 if(musicEnabled&&music.paused)music.play().catch(()=>{});
 for(const label of ['3','2','1','¡LISTO!']){
  document.querySelector('#countdown').textContent=label;
  await new Promise(resolve=>setTimeout(resolve,500));
 }
 reset();gameStarted=true;starting=false;startButton.disabled=false;screen.style.display='none';
 exitButton.style.display='inline-block';reticle.style.display='none';
};
let musicEnabled=true;
musicButton.onclick=()=>{
 musicEnabled=!musicEnabled;
 if(musicEnabled)music.play().catch(()=>{});else music.pause();
 musicButton.textContent=musicEnabled?'♫ Música':'♫ Silencio';
};
function aimPoint(){
 const ray=new T.Ray(camera.position.clone(),camera.getWorldDirection(new T.Vector3()));
 const last=ray.origin.clone(),sample=new T.Vector3();
 for(let d=.5;d<=45;d+=.2){
  ray.at(d,sample);
  if(blocked(sample.x,sample.y,sample.z,.04,.04))return last;
  last.copy(sample);
 }
 return last;
}
function throwCandy(){if(gameStarted)magic.throwOrTeleport(aimPoint())}
function press(k){
 if(!keys.has(k)&&gameStarted){
  if(k==='Space')buffer=.14;
  if(k==='KeyJ')magic.hit();
  if(k==='KeyK')throwCandy();
  if((k==='ShiftLeft'||k==='ShiftRight')&&boostReady){boost=.32;boostReady=false}
 }
 keys.add(k);
}
addEventListener('keydown',e=>{if(gameStarted&&['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();press(e.code)});
addEventListener('keyup',e=>keys.delete(e.code));addEventListener('blur',()=>keys.clear());
document.querySelectorAll('[data-key]').forEach(b=>{b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);press(b.dataset.key)};b.onpointerup=b.onpointercancel=()=>keys.delete(b.dataset.key)});
aimButton.onclick=()=>{
 if(!gameStarted)return;
 if(aiming){releaseAim();return}
 setAim(true);
 if(matchMedia('(pointer:fine)').matches){
  try{const result=renderer.domElement.requestPointerLock();if(result&&result.catch)result.catch(()=>{});}catch{}
 }
};
document.addEventListener('pointerlockchange',()=>{
 if(document.pointerLockElement!==renderer.domElement&&!dragAim)setAim(false);
});
renderer.domElement.addEventListener('contextmenu',e=>e.preventDefault());
renderer.domElement.addEventListener('pointerdown',e=>{
 if(!gameStarted)return;
 if(document.pointerLockElement===renderer.domElement){
  if(e.button===0)magic.hit();else if(e.button===2)throwCandy();return;
 }
 if(e.button===2||e.button===1||e.altKey||e.pointerType==='touch'){
  dragging=true;dragAim=e.button===2||e.pointerType==='touch';dragDistance=0;
  temporaryAim=e.button===2&&!aiming;
  if(dragAim)setAim(true);
  lastX=e.clientX;lastY=e.clientY;renderer.domElement.setPointerCapture(e.pointerId);return;
 }
 if(e.button===0)magic.hit();
});
renderer.domElement.addEventListener('pointermove',e=>{
 if(document.pointerLockElement===renderer.domElement){
  yaw+=e.movementX*.003;aimPitch=T.MathUtils.clamp(aimPitch-e.movementY*.003,-1.2,1.2);return;
 }
 if(!dragging)return;
 const dx=e.clientX-lastX,dy=e.clientY-lastY;dragDistance+=Math.hypot(dx,dy);
 yaw+=dx*.006;
 if(dragAim)aimPitch=T.MathUtils.clamp(aimPitch-dy*.005,-1.2,1.2);
 else pitch=T.MathUtils.clamp(pitch+dy*.005,.08,1.05);
 lastX=e.clientX;lastY=e.clientY;
});
renderer.domElement.addEventListener('pointerup',e=>{
 if(!dragging)return;
 const shouldThrow=e.button===2;
 dragging=false;dragAim=false;if(shouldThrow)throwCandy();
 if(shouldThrow&&temporaryAim)setAim(false);temporaryAim=false;
});
renderer.domElement.addEventListener('pointercancel',()=>{dragging=dragAim=false;setAim(false)});
document.querySelector('#attack').onclick=()=>{if(gameStarted)magic.hit()};
document.querySelector('#throw').onclick=throwCandy;
let custom=null;
document.querySelector('#model').onchange=e=>{
 let f=e.target.files[0];if(!f)return;let url=URL.createObjectURL(f);
 loader.load(url,g=>{if(avatar)player.remove(avatar);if(custom)player.remove(custom);mixer=null;custom=fitted(g.scene,1.95);custom.rotation.y=-Math.PI/2;custom.traverse(o=>{if(o.isMesh){o.material=Array.isArray(o.material)?o.material.map(asToon):asToon(o.material);if(o.isSkinnedMesh){o.material=o.material.clone();o.material.skinning=true}}});player.add(custom);magic.reset();magic.refreshRig();note('Personaje cargado');URL.revokeObjectURL(url)},undefined,()=>{URL.revokeObjectURL(url);note('No se pudo abrir el GLB')})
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
const toonCache=new Map();
function asToon(m){
 if(m.isMeshToonMaterial||m.isMeshBasicMaterial||m.isShaderMaterial)return m;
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
// Shade the animated surface itself. Duplicating a skinned mesh for an
// inverted hull can expose back faces as the skeleton moves.
if(avatar)avatar.traverse(o=>{
 if(!o.isMesh)return;
 const shade=m=>{
  let copy=m.clone();
  copy.onBeforeCompile=shader=>{
   shader.fragmentShader=shader.fragmentShader.replace(
    'gl_FragColor = vec4( outgoingLight, diffuseColor.a );',
    'float rim = 1.0 - max(dot(normalize(normal), normalize(vViewPosition)), 0.0);\n'+
    'outgoingLight = mix(outgoingLight, outgoingLight * vec3(0.65, 0.68, 0.80), 0.30 * smoothstep(0.55, 0.95, rim));\n'+
    'gl_FragColor = vec4( outgoingLight, diffuseColor.a );');
  };
  return copy;
 };
 o.material=Array.isArray(o.material)?o.material.map(shade):shade(o.material);
});
const clock=new T.Clock(),cam=new T.Vector3(),target=new T.Vector3(),forward=new T.Vector3(),right=new T.Vector3(),wish=new T.Vector3();
function angleStep(a,b,f){return a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*f}
function movePlayer(dt){
 if(boost>0&&boost>=.319)boostDir.copy(wish.lengthSq()?wish:forward);
 if(boost>0){boost-=dt;velocity.copy(boostDir).multiplyScalar(18)}
 else{
  const desired=wish.clone().multiplyScalar(keys.has('ShiftLeft')||keys.has('ShiftRight')?13:9);
  const delta=desired.sub(velocity),acc=(grounded?32:17)*dt;
  if(delta.length()>acc)delta.setLength(acc);
  velocity.add(delta);
  if(!wish.lengthSq()&&grounded)velocity.multiplyScalar(Math.exp(-7*dt));
 }
 if(velocity.lengthSq()>.15)heading=angleStep(heading,Math.atan2(velocity.x,velocity.z),1-Math.exp(-16*dt));
 coyote=grounded?.11:Math.max(0,coyote-dt);buffer=Math.max(0,buffer-dt);
 if(buffer>0&&coyote>0){vy=12;grounded=false;buffer=coyote=0}
 // Sweep small horizontal steps, sliding along each axis at walls.
 const steps=Math.max(1,Math.ceil(velocity.length()*dt/.16));
 const dx=velocity.x*dt/steps,dz=velocity.z*dt/steps;
 function moveAxis(x,z){
  const floor=groundHeight(x,z),step=grounded?.30:.025;
  if(floor>pos.y+step)return false;
  const y=grounded?Math.max(pos.y,floor):pos.y;
  if(!bodyClear(x,y,z))return false;
  pos.x=x;pos.z=z;pos.y=y;return true;
 }
 for(let i=0;i<steps;i++){
  if(dx&&!moveAxis(pos.x+dx,pos.z))velocity.x=0;
  if(dz&&!moveAxis(pos.x,pos.z+dz))velocity.z=0;
 }
 const oldY=pos.y,floor=supportHeight(pos.x,pos.z,oldY);
 if(grounded&&oldY-floor<=.30&&vy<=0){
  pos.y=floor;vy=0;boostReady=true;
 }else{
  grounded=false;vy-=24*dt;
  let next=oldY+vy*dt;
  if(vy>0){
   let ceiling=Infinity;
   for(const box of buildingBounds){
    if(overlapsXZ(pos.x,pos.z,PLAYER_RADIUS,box)&&oldY+PLAYER_HEIGHT<=box.min.y&&next+PLAYER_HEIGHT>=box.min.y)
     ceiling=Math.min(ceiling,box.min.y-PLAYER_HEIGHT);
   }
   for(const p of floaters){
    const bottom=p.h-3.6;
    if(Math.hypot(pos.x-p.x,pos.z-p.z)<p.r*.25+PLAYER_RADIUS&&oldY+PLAYER_HEIGHT<=bottom&&next+PLAYER_HEIGHT>=bottom)
     ceiling=Math.min(ceiling,bottom-PLAYER_HEIGHT);
   }
   if(next>ceiling){next=ceiling;vy=0}
  }
  pos.y=next;
  if(pos.y<=floor&&vy<=0){pos.y=floor;vy=0;grounded=true;boostReady=true}
 }
 if(Math.abs(pos.x)>145||Math.abs(pos.z)>145||pos.y<-20){spawn(checkpoint);note('De vuelta al último regalo')}
 for(let i=0;i<gifts.length;i++){
  const g=gifts[i];
  if(!g.got&&Math.hypot(pos.x-g.x,pos.z-g.z)<1.15&&Math.abs(pos.y-g.y)<1.25){
   g.got=true;if(g.object)g.object.visible=false;score++;checkpoint=i;
   count.textContent='Regalos '+score+' / 7';
   if(score===7){finish(true);return}
   note('¡Regalo recogido!');
  }
 }
}
function frame(){
 requestAnimationFrame(frame);let dt=Math.min(clock.getDelta(),.04),t=clock.elapsedTime;
 if(gameStarted&&keys.has('KeyQ'))yaw-=dt*2;if(gameStarted&&keys.has('KeyE'))yaw+=dt*2;
 forward.set(Math.sin(yaw),0,-Math.cos(yaw));right.set(Math.cos(yaw),0,Math.sin(yaw));
 let f=(keys.has('KeyW')||keys.has('ArrowUp')?1:0)-(keys.has('KeyS')||keys.has('ArrowDown')?1:0);
 let r=(keys.has('KeyD')||keys.has('ArrowRight')?1:0)-(keys.has('KeyA')||keys.has('ArrowLeft')?1:0);
 wish.copy(forward).multiplyScalar(f).addScaledVector(right,r);if(wish.lengthSq()>1)wish.normalize();
 if(gameStarted){
  remaining=Math.max(0,(deadline-performance.now())/1000);showTime();
  if(remaining<=0){finish(false);velocity.set(0,0,0)}
  else movePlayer(dt);
 }
 animateWeather(dt,t);snowTracks(dt);
 player.position.copy(pos);player.rotation.y=heading;
 magic.beforePose();
 if(mixer){let next=!grounded?actions.jump:velocity.length()> .7?actions.run:actions.idle;
  if(next&&next!==active){next.reset().play();if(active)next.crossFadeFrom(active,.12,false);active=next}
  if(actions.run)actions.run.timeScale=Math.max(.65,velocity.length()/7);mixer.update(dt)
 }
 magic.update(dt,t);sky.position.copy(camera.position);
 shadow.visible=grounded;shadow.position.set(pos.x,pos.y+.025,pos.z);
 // Keep the camera between the player and any nearby solid surface.
 const anchor=pos.clone().add(new T.Vector3(0,1.55,0));
 if(aiming){
  cam.copy(anchor).addScaledVector(forward,-4.5).addScaledVector(right,.55);
 }else{
  cam.copy(pos).addScaledVector(forward,-Math.cos(pitch)*8);cam.y+=2.2+Math.sin(pitch)*8;
 }
 const desiredCam=cam.clone(),safeCam=anchor.clone();
 const distance=anchor.distanceTo(desiredCam),steps=Math.max(1,Math.ceil(distance/.2));
 for(let i=1;i<=steps;i++){
  const sample=anchor.clone().lerp(desiredCam,i/steps);
  if(Math.abs(sample.x)>160||Math.abs(sample.z)>160||sample.y-.16<groundHeight(sample.x,sample.z)||solidAt(sample.x,sample.y,sample.z,.16,.16,false))break;
  safeCam.copy(sample);
 }
 camera.position.copy(safeCam);
 if(aiming){
  target.set(Math.sin(yaw)*Math.cos(aimPitch),Math.sin(aimPitch),-Math.cos(yaw)*Math.cos(aimPitch)).multiplyScalar(15).add(camera.position);
 }else target.copy(pos).add(new T.Vector3(0,1.2,0)).addScaledVector(forward,1.5);
 camera.lookAt(target);
 sun.position.copy(pos).add(new T.Vector3(10,25,12));sun.target.position.copy(pos);
 if(notice>0){notice-=dt;if(notice<=0&&!won)message.style.display='none'}
 renderer.render(scene,camera)
}
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});
reset();camera.position.copy(pos).add(new T.Vector3(-8,5,0));document.querySelector('#loading').remove();document.querySelector('#startScreen').style.display='grid';frame();
