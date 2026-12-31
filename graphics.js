/* Detailed scenery for Stone Age Gorilla: sky, trees, grass, rocks, water, fur and glow.
   index.html holds the game and a plain look; upgrade() swaps the plain parts for these. */
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js';

const {lerp,clamp,smoothstep}=THREE.MathUtils, UP=new THREE.Vector3(0,1,0);
const time={value:0}, player={value:new THREE.Vector3()}, drag={value:new THREE.Vector3()};
let ape={value:[]};
const WIND=`uniform float uT;
vec3 sway(vec3 w,float k){float g=sin(uT*.7+w.x*.06+w.z*.045)*.5+.5;return vec3(sin(uT*1.9+w.x*.55+w.z*.3),sin(uT*2.7+w.x*.9)*.25,cos(uT*1.6+w.z*.6))*k*(.35+g);}
`;
/* light shining through leaves when you look towards the sun */
const GLOW='float thru=pow(max(dot(normalize(vFar),normalize(vec3(-.55,.35,-.65))),0.),3.);outgoingLight+=diffuseColor.rgb*vec3(1.,.8,.4)*thru*GLOWK;\n#include <opaque_fragment>';
function shade(mat,key,edit){mat.customProgramCacheKey=()=>key;mat.onBeforeCompile=s=>{s.uniforms.uT=time;s.uniforms.uP=player;s.uniforms.ape=ape;edit(s)};return mat}
const swap=(s,part,o,n)=>{if(!s[part].includes(o))throw new Error('shader part missing: '+o);s[part]=s[part].replace(o,n)};
const TWO_SIDED='#include <normal_fragment_begin>\nnormal=normalize(vNormal);';

export async function upgrade(c){
  const {V,look,scene,R3,cam,P,sun,water,cones,rocks,leaves,height,noise,noise3,bump,CRATER,WATER,FALL,VOLCANO,LAKES,STONES,EDGE,groundTile,groundAt,rnd}=c;
  ape=look.ape;const tex=new THREE.TextureLoader(), glb=new GLTFLoader();
  // read the models' pictures as plain images, because some hosts block fetching them any other way
  glb.register(p=>{p.textureLoader=new THREE.TextureLoader(p.options.manager);return{name:'plain_images'}});
  const [skyT,frondT,nature,apeModel,ptera,rap,meat,handModel]=await Promise.all([tex.loadAsync('textures/sky.jpg'),tex.loadAsync('textures/fronds.webp'),glb.loadAsync('models/nature.glb'),glb.loadAsync('models/gorilla.glb'),glb.loadAsync('models/pteranodon.glb'),glb.loadAsync('models/raptor.glb'),glb.loadAsync('models/gore.glb'),glb.loadAsync('models/hands.glb')]);
  skyT.colorSpace=frondT.colorSpace=THREE.SRGBColorSpace;frondT.anisotropy=4;
  const model=(g,n)=>{const o=g.scene.getObjectByName(n);if(!o)throw new Error('no model '+n);return o};
  const O=new THREE.Object3D(), col=new THREE.Color(), rows=[];
  /* many copies of one shape, split into squares. Each square is drawn only between two distances from the player */
  function scatter(geo,mat,list,place,{tint,size=50,cast=false,near=0,far=1e4}={}){
    const cells=new Map();for(const s of list){const k=Math.floor(s.x/size)+','+Math.floor(s.z/size);cells.has(k)?cells.get(k).push(s):cells.set(k,[s])}
    for(const[k,items]of cells){const m=new THREE.InstancedMesh(geo,mat,items.length),[a,b]=k.split(',').map(Number);
      items.forEach((s,i)=>{O.rotation.set(0,0,0);O.scale.setScalar(1);place(O,s);O.updateMatrix();m.setMatrixAt(i,O.matrix);if(tint)m.setColorAt(i,tint(col,s));const own=s.own||s;(own.on??=[]).push({m,i,near})});   // so one can be taken out later
      m.castShadow=cast;m.receiveShadow=true;m.computeBoundingSphere();m.visible=false;m.matrixAutoUpdate=false;scene.add(m);rows.push({m,near,far,x:(a+.5)*size,z:(b+.5)*size})}}
  /* small plants are made on the spot around the player, always the same ones in the same place */
  const streams=[];
  function stream(size,far,cap,make,kinds){const per=Math.ceil(Math.PI*((far+size)/size)**2)+6;streams.push({size,far,make,live:new Map(),free:Array.from({length:per},()=>kinds.map(({geo,mat,cast})=>{const m=new THREE.InstancedMesh(geo,mat,cap);m.setColorAt(0,col.set('#fff'));m.castShadow=!!cast;m.receiveShadow=true;m.visible=false;m.matrixAutoUpdate=false;m.boundingSphere=new THREE.Sphere();scene.add(m);return m}))})}
  const seeded=(i,j,k)=>{let q=Math.abs(Math.imul(i,73856093)^Math.imul(j,19349663)^Math.imul(k,83492791))%2147483646+1;const f=()=>(q=q*16807%2147483647)/2147483647;f();f();return f};
  function runStreams(p,share,budget,vr){for(const S of streams){const{size,live,free}=S,far=S.far*(vr?.75:1),ci=Math.floor(p.x/size),cj=Math.floor(p.z/size),R=Math.ceil(far/size);
      for(const[k,q]of live)if(Math.hypot((q.i+.5)*size-p.x,(q.j+.5)*size-p.z)>S.far+size){q.ms.forEach(m=>m.visible=false);free.push(q.ms);live.delete(k)}
      const want=[];for(let i=ci-R;i<=ci+R;i++)for(let j=cj-R;j<=cj+R;j++){const d=Math.hypot((i+.5)*size-p.x,(j+.5)*size-p.z);if(d<far+size*.4&&!live.has(i+','+j))want.push([d,i,j])}
      want.sort((a,b)=>a[0]-b[0]);for(const[,i,j]of want.slice(0,budget)){const ms=free.pop();if(!ms)break;const f=seeded(i,j,size),n=ms.map(()=>0);let lo=1e9,hi=-1e9;
        S.make(i*size,j*size,size,f,(kind,place,tint)=>{const m=ms[kind];if(n[kind]>=m.instanceMatrix.count)return;O.rotation.set(0,0,0);O.scale.setScalar(1);place(O);O.updateMatrix();lo=Math.min(lo,O.position.y);hi=Math.max(hi,O.position.y);m.setMatrixAt(n[kind],O.matrix);m.setColorAt(n[kind]++,tint)});
        ms.forEach((m,k)=>{m.userData.n=n[k];m.instanceMatrix.needsUpdate=m.instanceColor.needsUpdate=true;m.boundingSphere.center.set((i+.5)*size,(lo+hi)/2,(j+.5)*size);m.boundingSphere.radius=size*.75+(hi-lo)/2+1});live.set(i+','+j,{i,j,ms})}
      for(const q of live.values())for(const m of q.ms){m.count=Math.ceil(m.userData.n*share);m.visible=m.count>0}}}

  /* ---------- sky and light ---------- */
  skyT.wrapS=THREE.RepeatWrapping;skyT.minFilter=THREE.LinearFilter;skyT.generateMipmaps=false;
  const skyMat=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,uniforms:{m:{value:skyT},turn:{value:0},s:{value:new THREE.Vector3(-.55,.35,-.65).normalize()},h:{value:new THREE.Color('#c9b7a0')},gain:{value:1.25}},
    vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec3 d;uniform sampler2D m;uniform vec3 s,h;uniform float turn,gain;void main(){vec3 n=normalize(d);float e=asin(clamp(n.y,-1.,1.))/3.14159265;
      float v=clamp((.5-max(e-.035,0.)*1.05)/.53125,0.,1.);vec2 uv=vec2(atan(n.z,n.x)/6.2831853+turn,1.-v);vec3 c=texture2D(m,uv).rgb;c=pow(c,vec3(1.12))*gain;
      float k=max(dot(n,s),0.);c+=vec3(1.,.66,.32)*(pow(k,10.)*.28+pow(k,120.)*.8+pow(k,2600.)*14.);vec3 hz=mix(h,vec3(1.15,.72,.4),.65*pow(k,5.));c=mix(hz,c,smoothstep(.0,.085,e));
      gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`});
  { // turn the picture so its own bright patch sits where the game's sun is
    const k=document.createElement('canvas');k.width=128;k.height=34;const x=k.getContext('2d');x.drawImage(skyT.image,0,0,128,34);const px=x.getImageData(0,0,128,34).data;let best=-1,at=0;
    for(let i=0;i<128;i++){let v=0;for(let y=14;y<32;y++)for(let q=-3;q<4;q++){const j=(y*128+(i+q+128)%128)*4;v+=(px[j]+px[j+1]+px[j+2])**2}if(v>best){best=v;at=i}}
    skyMat.uniforms.turn.value=(at+.5)/128-Math.atan2(-.65,-.55)/6.2831853}
  look.sky.material=skyMat;
  const pm=new THREE.PMREMGenerator(R3),box=new THREE.Scene();box.add(new THREE.Mesh(look.sky.geometry,skyMat));const env=pm.fromScene(box,0,1,900).texture;
  scene.fog.color.set('#c9b7a0');scene.fog.density=.0029;
  look.sky.scale.setScalar(4.6);sun.color.set('#ffdcb4');sun.intensity=4.2;sun.shadow.bias=-.0004;
  look.hemi.color.set('#c3d3e6');look.hemi.groundColor.set('#857a62');look.hemi.intensity=2.5;R3.toneMappingExposure=1;

  const rockT=await tex.loadAsync('textures/rock.jpg');rockT.wrapS=rockT.wrapT=THREE.RepeatWrapping;rockT.colorSpace=THREE.SRGBColorSpace;rockT.anisotropy=8;
  /* rock seen from far away: the photo at three sizes, laid from the sides */
  const farRock=m=>shade(m,'far',s=>{s.uniforms.tR={value:rockT};swap(s,'vertexShader','#include <common>','#include <common>\nvarying vec3 wq;varying vec3 wn;');swap(s,'vertexShader','#include <begin_vertex>','#include <begin_vertex>\nwq=(modelMatrix*vec4(position,1.)).xyz;wn=abs(normal);');
    swap(s,'fragmentShader','#include <common>','#include <common>\nuniform sampler2D tR;varying vec3 wq;varying vec3 wn;vec3 rk(float k){vec3 p=wq*k,w=wn*wn/dot(wn,wn);return texture2D(tR,p.zy).rgb*w.x+texture2D(tR,p.xz).rgb*w.y+texture2D(tR,p.xy).rgb*w.z;}');
    swap(s,'fragmentShader','#include <color_fragment>','#include <color_fragment>\nvec3 rr=rk(.005)*.5+rk(.014)*.3+rk(.04)*.2;float rl=dot(rr,vec3(.33))/.154;diffuseColor.rgb*=mix(1.,rl,.85)*mix(vec3(1.),rr/dot(rr,vec3(.33)),.25);')});

  /* ---------- mountains: three rings of ridges fading into the haze ---------- */
  look.far.forEach(m=>scene.remove(m));
  [[640,150,'#7c8470',3],[860,250,'#8d9694',8],[1150,360,'#a3adb8',15]].forEach(([r,h,tone,s])=>{const N=420,pos=[],idx=[],colr=[],base=new THREE.Color(tone),hz=new THREE.Color('#c9b7a0');
    for(let i=0;i<=N;i++){const a=i%N/N*6.2832,cx=Math.cos(a)*10+s,cz=Math.sin(a)*10+s;let y=0,amp=1,f=1;for(let o=0;o<6;o++){y+=amp*(1-Math.abs(noise(cx*f+40,cz*f+40)*2-1));amp*=.5;f*=2.1}y=h*(.35+.75*(y/1.95)**1.5);
      for(let j=0;j<5;j++){const k=j/4,q=r+k*-.17*r*(1+.6*noise(cx*7,j+cz*7));pos.push(Math.cos(a)*q,lerp(y,-40,k)+(j&&j<4?(noise(cx*9+j,cz*9)-.5)*h*.22:0),Math.sin(a)*q);col.copy(base).lerp(hz,.38+k*.5);colr.push(col.r,col.g,col.b)}
      if(i<N)for(let j=0;j<4;j++){const b=i*5+j;idx.push(b,b+5,b+1,b+1,b+5,b+6)}}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(colr,3));g.setIndex(idx);g.computeVertexNormals();
    scene.add(new THREE.Mesh(g,farRock(new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide,fog:false}))))});
  let smoke;{
    smoke=new THREE.Mesh(new THREE.PlaneGeometry(130,190),new THREE.ShaderMaterial({transparent:true,depthWrite:false,fog:false,uniforms:{uT:time},vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:`varying vec2 u;uniform float uT;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
        void main(){float y=u.y,x=(u.x-.32-y*y*.38)/(.1+y*.3);vec2 q=vec2(u.x*5.,u.y*6.-uT*.05);float f=n(q)*.5+n(q*2.1+3.)*.3+n(q*4.3)*.2;float a=smoothstep(1.,.1,abs(x)+(f-.5)*1.3)*smoothstep(0.,.08,y)*smoothstep(1.,.35,y);
        gl_FragColor=vec4(mix(vec3(.42,.35,.33),vec3(.95,.8,.68),f+.15*x),a*.75);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`}));
    smoke.position.set(VOLCANO.x,VOLCANO.lava+84,VOLCANO.z);smoke.renderOrder=3;scene.add(smoke);
    c.lava.material=new THREE.ShaderMaterial({fog:false,uniforms:{uT:time},vertexShader:'varying vec2 u;void main(){u=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:`varying vec2 u;uniform float uT;vec2 h(vec2 p){return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i).x,h(i+vec2(1,0)).x,f.x),mix(h(i+vec2(0,1)).x,h(i+vec2(1,1)).x,f.x),f.y);}
        void main(){vec2 p=u*.42+vec2(n(u*.3+uT*.06),n(u*.3-uT*.05+7.))*1.6,i=floor(p),f=fract(p);float a=9.,b=9.;for(int x=-1;x<2;x++)for(int y=-1;y<2;y++){vec2 g=vec2(x,y),o=h(i+g);o=.5+.38*sin(uT*.22+6.28*o);float d=length(g+o-f);if(d<a){b=a;a=d;}else if(d<b)b=d;}
        float crack=smoothstep(.24,.0,b-a),heat=n(u*.9+uT*.12)*.6+.4;vec3 c=mix(vec3(.045,.02,.015),vec3(5.,1.15,.13),crack*heat);c+=vec3(1.4,.2,.02)*pow(n(u*.22-uT*.1),3.);c=mix(c,vec3(5.5,1.6,.25),smoothstep(13.,16.5,length(u))*.7);gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`});
    const glow=new THREE.PointLight('#ff5a1e',900,70,1.9);glow.position.set(VOLCANO.x,VOLCANO.lava+5,VOLCANO.z);scene.add(glow)}

  /* ---------- ground: fine squares near the player, coarse ones far away ---------- */
  scene.remove(look.ground);const gm=look.ground.material,TILE=50,tiles=[];look.ground.geometry.dispose();
  {const mk=(x,z,n,sk)=>{const m=new THREE.Mesh(groundTile(x,z,TILE,n,sk),gm);m.receiveShadow=true;m.visible=false;m.matrixAutoUpdate=false;scene.add(m);return m};
    for(let x=-450;x<450;x+=TILE)for(let z=-450;z<450;z+=TILE){if(Math.hypot(x+25,z+25)>EDGE+45)continue;tiles.push({x,z,mid:mk(x,z,17,1.2),low:mk(x,z,6,6),fine:null})}
    look.tile=mk}
  function runTiles(p,all){let made=0;for(const t of tiles){const d=Math.hypot(Math.max(t.x-p.x,0,p.x-t.x-TILE),Math.max(t.z-p.z,0,p.z-t.z-TILE));
      if(d<62&&!t.fine&&(all||d<4||made<1)){t.fine=look.tile(t.x,t.z,50,.6);made++}if(d>140&&t.fine){scene.remove(t.fine);t.fine.geometry.dispose();t.fine=null}
      const f=d<62&&t.fine;if(t.fine)t.fine.visible=!!f;t.mid.visible=!f&&d<190;t.low.visible=!f&&d>=190}}

  /* ---------- rocks, shaped by the same bumps the hands feel ---------- */
  scene.remove(look.rocks);
  {const geos=new Map(),e=V(),nn=V();
   const carve=(list,rough)=>{const pos=[],parts=[],shadeC=[],idx=[];let n=0;
    for(const s of list){const home=Math.hypot(s.p.x,s.p.z)<100,big=Math.max(s.s.x,s.s.y,s.s.z),d=rough?(big>5?5:big>2?3:2):s.s.y>4?(home?24:17):big>2?14:9;
      if(!geos.has(d)){const g=new THREE.IcosahedronGeometry(1,d),p=g.attributes.position,map=new Map(),pts=[],ix=[];for(let i=0;i<p.count;i++){const k=[p.getX(i),p.getY(i),p.getZ(i)].map(v=>Math.round(v*1e4)).join();if(!map.has(k)){map.set(k,pts.length);pts.push([p.getX(i),p.getY(i),p.getZ(i)])}ix.push(map.get(k))}geos.set(d,{pts,ix})}
      const {pts,ix}=geos.get(d),keep=[],tone=.82+.3*noise(s.p.x,s.p.z);
      for(let[x,y,z]of pts){if(s.col){const A=x*x+z*z,k=(A*A+y**4)**.25;x/=k;y/=k;z/=k;const Q=x*x+z*z;nn.set(Q*x/s.s.x,y**3/s.s.y,Q*z/s.s.z).normalize()}else nn.set(x/s.s.x,y/s.s.y,z/s.s.z).normalize();const X=x*s.s.x,Z=z*s.s.z;e.set(X*s.c+Z*s.n+s.p.x,y*s.s.y+s.p.y,-X*s.n+Z*s.c+s.p.z);const b=bump(s,e.x,e.y,e.z);
        const wx=nn.x*s.c+nn.z*s.n,wz=-nn.x*s.n+nn.z*s.c;e.x+=wx*b;e.y+=nn.y*b;e.z+=wz*b;pos.push(e.x,e.y,e.z);
        const crack=clamp(.78+b/s.amp*.55,.42,1.15),low=lerp(.6,1,smoothstep(e.y-height(e.x,e.z),-.1,1.1)),top=smoothstep(nn.y+(noise3(e.x*.6,e.y*.6,e.z*.6)-.5)*.9,.62,.95)*.55;
        col.set('#948a7c').multiplyScalar(tone*crack*low).lerp(new THREE.Color('#6d7a35'),top);shadeC.push(col.r,col.g,col.b);
        keep.push(e.y>height(e.x,e.z)-1.2)}
      const from=idx.length;for(let i=0;i<ix.length;i+=3)if(keep[ix[i]]||keep[ix[i+1]]||keep[ix[i+2]])idx.push(n+ix[i],n+ix[i+1],n+ix[i+2]);parts.push([s,from,idx.length-from]);n+=pts.length}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(shadeC,3));g.setIndex(idx);g.computeVertexNormals();g.userData.parts=parts;return g};
    const m=look.stone;m.vertexColors=true;m.flatShading=false;const old=m.onBeforeCompile;if(m.customProgramCacheKey()=='rock'){m.customProgramCacheKey=()=>'rock2';m.onBeforeCompile=s=>{old(s);s.fragmentShader=s.fragmentShader.replace('vec3 fn=faceN()','vec3 fn=normalize((vec4(normalize(vNormal),0.)*viewMatrix).xyz)')}}
    m.needsUpdate=true;let breath=performance.now();const cells=new Map(),Q=80;for(const q of rocks){const k=Math.floor(q.p.x/Q)+','+Math.floor(q.p.z/Q);cells.has(k)?cells.get(k).push(q):cells.set(k,[q])}
    for(const[k,list]of cells){const[x,z]=k.split(',').map(Number);for(const low of[false,true]){const r=new THREE.Mesh(carve(list,low),m);for(const[s,i,n]of r.geometry.userData.parts)(s.on??=[]).push({m:r,i,n,near:low?170:0});r.castShadow=!low;r.receiveShadow=true;r.visible=false;r.matrixAutoUpdate=false;scene.add(r);rows.push({m:r,near:low?170:0,far:low?1e4:170,x:(x+.5)*Q,z:(z+.5)*Q})}
      if(performance.now()-breath>250){await new Promise(f=>setTimeout(f));breath=performance.now()}}}

  /* ---------- trees ---------- */
  scene.remove(look.trunks,look.leaves);
  const lean=(o,s)=>{o.position.copy(s.a);o.quaternion.setFromUnitVectors(UP,s.ab.clone().normalize());o.scale.set(s.r0,Math.sqrt(s.l2),s.r0)};
  const stem=(sides,rings,flare)=>{const g=new THREE.CylinderGeometry(.45,1,1,sides,rings,true).translate(0,.5,0),p=g.attributes.position,k=new Float32Array(p.count*3);
    for(let i=0;i<p.count;i++){const y=p.getY(i),x=p.getX(i),z=p.getZ(i),a=Math.atan2(z,x),f=flare?1+Math.max(0,1-y/.11)**2*(.5+.35*Math.cos(a*5+1)):1;p.setX(i,x*f);p.setZ(i,z*f);k.fill(flare?lerp(.5,1,smoothstep(y,0,.12)):.85,i*3,i*3+3)}
    g.computeVertexNormals();g.setAttribute('color',new THREE.BufferAttribute(k,3));return g};
  const barkTint=(k,s)=>k.set('#a08468').multiplyScalar(.8+.4*noise(s.a.x*3,s.a.z*3));
  const at=s=>Object.assign(s,{x:s.tree.x,z:s.tree.z}),NEAR=125;
  scatter(stem(16,14,true),look.bark,cones.filter(s=>s.kind=='trunk').map(at),lean,{tint:barkTint,cast:true,far:NEAR});
  scatter(stem(6,2,false),look.bark,cones.filter(s=>s.kind=='trunk'),lean,{tint:barkTint,near:NEAR});
  scatter(stem(8,1,false),look.bark,cones.filter(s=>s.kind=='branch').map(at),lean,{tint:barkTint,cast:true,far:NEAR});
  /* one clump of leaves: fronds growing out of a middle point and drooping */
  function clump(count,seed,wide=.34,steps=3){let q=seed;const R=()=>(q=q*16807%2147483647)/2147483647,pos=[],uv=[],nor=[],idx=[],colr=[];
    const cards=[[.15,.27,1,.27,.25],[1,.77,.24,.80,.21]]; // stem end and tip of two fronds in the picture, and half their width
    for(let i=0;i<count;i++){const y=1-1.45*(i+.5)/count,a=i*2.39996+R()*.5,r=Math.sqrt(1-y*y),d=V(Math.cos(a)*r,y*.8,Math.sin(a)*r).normalize(),side=V().crossVectors(d,UP).normalize();if(side.lengthSq()<.1)side.set(1,0,0);
      side.applyAxisAngle(d,(R()-.5)*1.1);const len=.85+R()*.4,w=len*wide,card=cards[i%2],b=pos.length/3;
      for(let j=0;j<=steps;j++){const k=j/steps,p=d.clone().multiplyScalar(.1+len*k);p.y-=k*k*.42*len;for(const e of[-1,1]){const v=p.clone().addScaledVector(side,e*w);pos.push(v.x,v.y,v.z);const nn=v.clone();nn.y+=.35;nn.normalize();nor.push(nn.x,nn.y,nn.z);
          uv.push(lerp(card[0],card[2],k),1-(lerp(card[1],card[3],k)+e*card[4]));const s=lerp(.34,1.06,k)*lerp(.72,1.05,clamp(v.y+.5,0,1));colr.push(s,s,s)}
        if(j<steps){const n=b+j*2;idx.push(n,n+2,n+1,n+1,n+2,n+3)}}}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setAttribute('color',new THREE.Float32BufferAttribute(colr,3));g.setIndex(idx);return g}
  const leafMat=shade(new THREE.MeshLambertMaterial({map:frondT,alphaTest:.42,side:THREE.DoubleSide,vertexColors:true}),'frond',s=>{
    swap(s,'vertexShader','#include <common>','#include <common>\n'+WIND);
    swap(s,'vertexShader','#include <begin_vertex>','#include <begin_vertex>\nvec3 root=(instanceMatrix*vec4(0.,0.,0.,1.)).xyz;transformed+=sway(root+position*2.,.055)*length(position)+sway(root,.05);');
    swap(s,'fragmentShader','#include <normal_fragment_begin>',TWO_SIDED);swap(s,'fragmentShader','#include <opaque_fragment>',GLOW.replace('GLOWK','1.5'))});
  const puffs=leaves.map((own,i)=>({own,p:own[0],r:own[1],x:own[2].x,z:own[2].z,i}));
  const leafAt=(o,s)=>{o.position.copy(s.p);o.rotation.set(0,s.i*1.9,0);o.scale.set(s.r*1.12,s.r*.95,s.r*1.12)},gold=new THREE.Color('#c7a45c'),lush=new THREE.Color('#83a066');
  const leafTint=(q,s)=>{const n=noise(s.x*.05+3,s.z*.05+3);return q.set('#a3b578').lerp(n>.62?gold:lush,n>.62?.7:n).multiplyScalar(1.15+.35*noise(s.p.x,s.p.z))};
  [clump(46,7),clump(40,99)].forEach((g,k)=>scatter(g,leafMat,puffs.filter(s=>s.i%2==k),leafAt,{cast:true,far:NEAR,tint:leafTint}));
  scatter(clump(11,31,.62,1),leafMat,puffs,leafAt,{near:NEAR,tint:leafTint});

  /* ---------- grass that bends in the wind and round the gorilla ---------- */
  scene.remove(look.tufts);
  const open=(x,z,steep=.32)=>{const y=height(x,z);return (y>-4.6||x*x+z*z>8000)&&LAKES.every(l=>y>l.y+.12||Math.hypot(x-l.x,z-l.z)>l.r*1.5)&&Math.hypot(x-VOLCANO.x,z-VOLCANO.z)>62&&Math.hypot(x,z)<400&&Math.abs(height(x+.5,z)-y)<steep&&Math.abs(height(x,z+.5)-y)<steep};
  {const pos=[],nor=[],k=[],idx=[];let q=5;const R=()=>(q=q*16807%2147483647)/2147483647;
    for(let i=0;i<13;i++){const a=i*2.4+R(),bx=Math.cos(a)*.24*R(),bz=Math.sin(a)*.24*R(),h=.26+R()*.34,w=.0045+R()*.004,l=.06+R()*.2,sx=-Math.sin(a+.6),sz=Math.cos(a+.6),b=pos.length/3;
      for(const[t,ww]of[[0,1],[.5,.8]])for(const e of[-1,1]){pos.push(bx+sx*w*ww*e+Math.cos(a)*l*t*t,h*t,bz+sz*w*ww*e+Math.sin(a)*l*t*t);nor.push(Math.cos(a)*.25,1,Math.sin(a)*.25);const s=lerp(.42,1,t);k.push(s,s,s)}
      pos.push(bx+Math.cos(a)*l,h*.96,bz+Math.sin(a)*l);nor.push(0,1,0);k.push(1.35,1.3,1.1);idx.push(b,b+1,b+2,b+1,b+3,b+2,b+2,b+3,b+4)}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));g.setAttribute('color',new THREE.Float32BufferAttribute(k,3));g.setIndex(idx);
    const mat=shade(new THREE.MeshLambertMaterial({side:THREE.DoubleSide,vertexColors:true}),'grass',s=>{
      swap(s,'vertexShader','#include <common>','#include <common>\nuniform vec3 uP;\n'+WIND);
      swap(s,'vertexShader','#include <project_vertex>',`vec4 gw=instanceMatrix*vec4(transformed,1.);vec3 g0=instanceMatrix[3].xyz;float up=max(position.y,0.);gw.xyz+=sway(g0,.16)*up*vec3(1.,.2,1.);
        vec3 away=g0-uP;float near=smoothstep(.95,.2,length(away.xz))*smoothstep(2.2,1.,abs(away.y));gw.xz+=normalize(away.xz+.001)*near*up*.9;gw.y-=near*up*.6;
        gw.xyz=mix(gw.xyz,g0,smoothstep(34.,46.,distance(g0,cameraPosition)));vec4 mvPosition=viewMatrix*gw;gl_Position=projectionMatrix*mvPosition;`);
      swap(s,'fragmentShader','#include <normal_fragment_begin>',TWO_SIDED);swap(s,'fragmentShader','#include <opaque_fragment>',GLOW.replace('GLOWK','.6'))});
    const A=new THREE.Color('#66793c'),B=new THREE.Color('#a39a6a'),per=c.touch?95:235;
    stream(13,46,per,(x0,z0,w,f,add)=>{for(let i=0;i<per*1.5;i++){const x=x0+f()*w,z=z0+f()*w,d=noise(x*.13,z*.13)*.7+noise(x*.6,z*.6)*.3,u=f(),v=f(),r=f()*6.3;if(d>.44+.3*u||Math.hypot(x,z)<3+3*v||!open(x,z))continue;const y=height(x,z);
        if(Math.hypot(x,z)>85&&groundAt(x,z,y,1/Math.hypot(1,(height(x+.5,z)-y)*2,(height(x,z+.5)-y)*2))>.75)continue;const s=(.65+.7*f())*lerp(1.25,.75,d);
        add(0,o=>{o.position.set(x,y-.02,z);o.rotation.y=r;o.scale.set(s*1.25,s,s*1.25)},col.copy(A).lerp(B,smoothstep(d+(s-1)*.2,.3,.7)).multiplyScalar(.85+.35*s))}},[{geo:g,mat}])}

  /* ---------- plants, logs and aloe trees from the nature models ---------- */
  const plain=(o,leafy)=>{const m=new THREE.MeshLambertMaterial({map:o.material.map,normalMap:o.material.normalMap,side:leafy?THREE.DoubleSide:THREE.FrontSide});if(!leafy)return m;
    return shade(m,'plant',s=>{swap(s,'vertexShader','#include <common>','#include <common>\n'+WIND);swap(s,'vertexShader','#include <begin_vertex>','#include <begin_vertex>\n#ifdef USE_INSTANCING\ntransformed+=sway(instanceMatrix[3].xyz+position,.06)*position.y;\n#endif');swap(s,'fragmentShader','#include <opaque_fragment>',GLOW.replace('GLOWK','.8'))})};
  {const near=new Map();for(const t of c.trees){const k=Math.floor(t.x/26)+','+Math.floor(t.z/26);near.has(k)?near.get(k).push(t):near.set(k,[t])}
    const names=['fern_a','fern_b','shrub_a','shrub_b'],size=[1.5,1.25,1.7,1.8],ok=(x,z)=>open(x,z,.45)&&c.dist(x,height(x,z)+.35,z)>.12;
    const plant=(add,k,x,z,f,big=1)=>{const s=(.8+.7*f())*size[k]*big,r=f()*6.3;if(ok(x,z))add(k,o=>{o.position.set(x,height(x,z)-.03,z);o.rotation.y=r;o.scale.setScalar(s)},col.setScalar(1.05+.45*noise(x,z)))};
    stream(26,58,c.touch?14:26,(x0,z0,w,f,add)=>{for(const t of near.get(Math.round(x0/26)+','+Math.round(z0/26))||[]){const huge=t.h>20,n=huge?6:2+Math.floor(f()*2.5);for(let i=0;i<n;i++){const a=f()*6.3,q=huge?1.8+f()*2.6:.7+f()*1.8;plant(add,f()<.5?0:1,t.x+Math.cos(a)*q,t.z+Math.sin(a)*q,f,huge?1.7:1)}}
      for(let i=0;i<16;i++){const x=x0+f()*w,z=z0+f()*w;if(noise(x*.09+60,z*.09)>.6)plant(add,f()<.55?2:3,x,z,f)}},names.map(n=>{const o=model(nature,n);return{geo:o.geometry,mat:plain(o,true),cast:false}}))}
  {const o=model(nature,'log'),g=o.geometry.clone();g.computeBoundingBox();const b=g.boundingBox,mid=b.getCenter(V());g.translate(-mid.x,-mid.y,-mid.z);
    scatter(g,plain(o),c.props.filter(p=>p.kind=='log'),(m,s)=>{m.position.copy(s.a).add(s.b).multiplyScalar(.5);m.quaternion.setFromUnitVectors(V(1,0,0),s.b.clone().sub(s.a).normalize());m.scale.setScalar(s.size)},{cast:true,far:260,tint:q=>q.setRGB(4.2,3.9,3.7)});
    const a=model(nature,'aloe');scatter(a.geometry,plain(a),c.props.filter(p=>p.kind=='aloe'),(m,s)=>{m.position.set(s.x,s.y,s.z);m.rotation.y=s.yaw;m.scale.setScalar(s.size)},{cast:true,far:230,tint:q=>q.setScalar(2.3)})}


  /* ---------- water ---------- */
  scene.remove(water,...look.lakes);let wet;for(const L of[{x:CRATER.x,z:CRATER.z,y:WATER,r:11.6,N:96,M:22},...LAKES.map(l=>({...l,N:200,M:64}))]){const pos=[0,0,0],idx=[],deep=[1],{N,M}=L;
    for(let j=1;j<=M;j++)for(let i=0;i<N;i++){const a=i/N*6.2832,r=j/M*L.r*1.25,x=Math.cos(a)*r,z=Math.sin(a)*r;pos.push(x,0,z);deep.push(L.y-height(L.x+x,L.z+z))}
    for(let i=0;i<N;i++){const n=(i+1)%N;idx.push(0,1+n,1+i);for(let j=0;j<M-1;j++){const a=1+j*N+i,b=1+j*N+n;idx.push(a,b,a+N,b,b+N,a+N)}}
    const w=new THREE.BufferGeometry();w.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));w.setAttribute('deep',new THREE.Float32BufferAttribute(deep,1));w.setAttribute('normal',new THREE.Float32BufferAttribute(pos.map((_,i)=>i%3==1?1:0),3));w.setIndex(idx);
    const m=wet??=shade(new THREE.MeshStandardMaterial({color:'#12474a',roughness:.07,metalness:0,envMap:env,envMapIntensity:1.5,transparent:true}),'water',s=>{
      swap(s,'vertexShader','#include <common>','#include <common>\nattribute float deep;varying float vDeep;varying vec2 vW;');swap(s,'vertexShader','#include <begin_vertex>','#include <begin_vertex>\nvDeep=deep;vW=(modelMatrix*vec4(position,1.)).xz-vec2('+CRATER.x.toFixed(1)+','+CRATER.z.toFixed(1)+');');
      swap(s,'fragmentShader','#include <common>',`#include <common>\nvarying float vDeep;varying vec2 vW;uniform float uT;uniform vec3 uP;
        vec2 wave(vec2 p){vec2 g=vec2(0.);float a=.05,f=1.1;for(int i=0;i<6;i++){float t=float(i)*2.1+.6;vec2 d=vec2(cos(t),sin(t));g+=d*a*cos(dot(p,d)*f+uT*(.7+f*.35)+sin(dot(p,d.yx)*f*.4)*1.3);f*=1.75;a*=.86;}return g;}`);
      swap(s,'fragmentShader','#include <normal_fragment_begin>','#include <normal_fragment_begin>\nvec2 wv=wave(vW)/(1.+length(vFar)*length(vFar)*.0007);{vec2 rd=vW-vec2(0.,-11.6);float rl=length(rd);wv+=rd/max(rl,.1)*cos(rl*4.-uT*6.)*.22*exp(-rl*.22);}normal=normalize(mat3(viewMatrix)*vec3(-wv.x,1.,-wv.y));');
      swap(s,'fragmentShader','#include <color_fragment>','#include <color_fragment>\nfloat hit=length(vW-vec2(0.,-11.6))-.5*sin(uT*3.+vW.x*4.);float foam=max(smoothstep(3.4,.6,hit)*(.65+.35*sin(vW.x*9.+uT*7.)*sin(vW.y*8.-uT*9.)),smoothstep(.16,.02,vDeep+.05*sin(uT*1.3+vW.x*2.+sin(vW.y*3.)))*smoothstep(-.02,.03,vDeep));diffuseColor.rgb=mix(mix(vec3(.12,.34,.3),diffuseColor.rgb,smoothstep(.1,.8,vDeep)),vec3(.85,.9,.85),foam*.4);diffuseColor.a=max(smoothstep(-.01,.55,vDeep)*.6+.3*smoothstep(0.,.1,vDeep),foam*.45);');
      swap(s,'fragmentShader','#include <lights_fragment_end>','#include <lights_fragment_end>\nreflectedLight.directSpecular=min(reflectedLight.directSpecular*.35,vec3(1.6));')});
    const q=new THREE.Mesh(w,m);q.position.set(L.x,L.y,L.z);q.receiveShadow=true;scene.add(q)}

  /* ---------- waterfall: sheets of water sliding over the ledge, with mist where they land ---------- */
  {const top=c.sweep(V(FALL.x,20,FALL.z-3.2),V(0,-40,0),.05).p.y,land=V(FALL.x,WATER,FALL.z+3.6);
    const mat=k=>new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,uniforms:{uT:time,k:{value:k},fogC:{value:scene.fog.color}},vertexShader:'varying vec2 u;varying vec3 w;void main(){u=uv;w=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:`varying vec2 u;varying vec3 w;uniform float uT,k;uniform vec3 fogC;float h(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
        void main(){float v=u.y*(1.+u.y*.5),t=uT*(1.5+k*.35);vec2 q=vec2(u.x*17.+k*7.,v*7.-t*2.4);float s=n(q)*.45+n(q*vec2(2.7,1.7)+9.)*.33+n(q*vec2(6.,3.)+3.)*.22;float edge=smoothstep(0.,.16,u.x+(s-.5)*.2)*smoothstep(1.,.84,u.x+(s-.5)*.2);
        float a=smoothstep(.30,.74,s+u.y*.16)*.88+.16;a*=edge*smoothstep(0.,.05,u.y)*(1.-k*.38);vec3 c=mix(vec3(.38,.55,.58),vec3(1.02,1.02,.98),smoothstep(.35,.72,s+u.y*.12));c=mix(c,fogC,.12);gl_FragColor=vec4(c*1.05,a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`});
    // each strand runs along the top, over the lip, then falls; it never cuts back into the rock
    for(const k of[0,1]){const N=34,M=14,lip=FALL.z-1.2,pos=[],uv=[],idx=[],strands=[];
      for(let j=0;j<=M;j++){const s=j/M-.5,l=[];let x,y=top,far=-1e9;for(let i=0;i<=N;i++){const t=i/N;x=FALL.x+s*(FALL.w-k*.5)*(1+t*.22)+Math.sin(j*1.7+k)*.04;let z;
          if(i<=8){z=lerp(FALL.z-4.2,lip,i/8);const hit=c.sweep(V(x,16,z),V(0,-30,0),.02);y=Math.min(y+.03,(hit?hit.p.y:top)+.06+k*.05)}
          else{const q=(i-8)/(N-8),y0=l[8][1];y=lerp(y0,WATER-.05,q**1.25);const hit=c.sweep(V(x,y,FALL.z+9),V(0,0,-16),.02);far=Math.max(far,(hit?hit.p.z:-1e9)+.1+k*.12,lip+.62*Math.sqrt(Math.max(0,y0-y)));z=far+Math.sin(j*2.1+i*.5)*.05}
          l.push([x,y,z])}strands.push(l)}
      for(let i=0;i<=N;i++)for(let j=0;j<=M;j++){const at=j=>strands[clamp(j,0,M)][i],p=at(j),z=(at(j-1)[2]+p[2]*2+at(j+1)[2])/4;pos.push(p[0],p[1],Math.max(p[2]-.05,z));uv.push(j/M,i/N);if(i<N&&j<M){const b=i*(M+1)+j;idx.push(b,b+M+1,b+1,b+1,b+M+1,b+M+2)}}
      const end=strands[M>>1][N][2];if(!k)land.z=end;
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);const m=new THREE.Mesh(g,mat(k));m.renderOrder=2+k;scene.add(m)}
    const N=c.touch?26:54,p=[];for(let i=0;i<N;i++)p.push(rnd(-1,1),rnd(0,1),rnd(-1,1));const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
    const m=new THREE.Points(g,new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{uT:time,o:{value:land}},vertexShader:'uniform float uT;uniform vec3 o;varying float a;void main(){float t=fract(position.y+uT*(.16+.08*fract(position.x*7.)));vec3 q=o+vec3(position.x*(1.9+t*2.2),.1+t*2.6*(.5+fract(position.z*5.)),position.z*(.6+t*1.6)+t*1.2);vec4 v=viewMatrix*vec4(q,1.);a=(1.-t)*smoothstep(0.,.15,t)*.13*smoothstep(1.,4.,-v.z);gl_PointSize=min(projectionMatrix[1][1]*(700.+900.*t)/-v.z,420.);gl_Position=projectionMatrix*v;}',
      fragmentShader:'varying float a;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vec3(.93,.94,.9),a*smoothstep(1.,.1,d));}'}));m.frustumCulled=false;m.renderOrder=5;scene.add(m)}

  /* ---------- wildflowers in loose patches ---------- */
  {const pos=[],nor=[],colr=[],idx=[];const add=(x,y,z,s)=>{pos.push(x,y,z);nor.push(0,1,0);colr.push(...s);return pos.length/3-1};const green=[.10,.17,.05];
    let a=add(-.006,0,0,green),b=add(.006,0,0,green),d=add(0,.34,.02,green);idx.push(a,b,d);a=add(0,0,-.006,green);b=add(0,0,.006,green);idx.push(a,b,d);
    const m=add(0,.352,.02,[1,.62,.08]);for(let i=0;i<6;i++){const q=i/6*6.283,e=.3;const l=add(Math.cos(q-e)*.03,.35,.02+Math.sin(q-e)*.03,[.9,.9,.9]),r=add(Math.cos(q+e)*.03,.35,.02+Math.sin(q+e)*.03,[.9,.9,.9]),t=add(Math.cos(q)*.062,.338,.02+Math.sin(q)*.062,[1.1,1.1,1.1]);idx.push(m,r,l,l,r,t)}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));g.setAttribute('color',new THREE.Float32BufferAttribute(colr,3));g.setIndex(idx);
    const mat=shade(new THREE.MeshLambertMaterial({side:THREE.DoubleSide,vertexColors:true}),'flower',s=>{swap(s,'vertexShader','#include <common>','#include <common>\n'+WIND);swap(s,'vertexShader','#include <begin_vertex>','#include <begin_vertex>\ntransformed+=sway(instanceMatrix[3].xyz,.2)*position.y;');
      swap(s,'vertexShader','#include <color_vertex>','#include <color_vertex>\nif(position.y<.33)vColor=color;');swap(s,'fragmentShader','#include <normal_fragment_begin>',TWO_SIDED);swap(s,'fragmentShader','#include <opaque_fragment>',GLOW.replace('GLOWK','.6'))});
    const hues=['#e9e4d2','#e3bb3a','#8d6fc0','#d9826a'];
    stream(16,42,c.touch?40:100,(x0,z0,w,f,add)=>{for(let i=0;i<(c.touch?60:150);i++){const x=x0+f()*w,z=z0+f()*w,u=f(),r=f()*6.3,s=.8+f()*.7;if(noise(x*.11+90,z*.11+20)<.6-.12*u||!open(x,z))continue;
        add(0,o=>{o.position.set(x,height(x,z)-.01,z);o.rotation.set(.15*Math.sin(r),r,.1);o.scale.setScalar(s)},col.set(hues[Math.floor(noise(x*.05+7,z*.05)*7.99)%4]))}},[{geo:g,mat}])}

  /* ---------- pteranodons: the wings bend at the shoulder and the wrist, and glide between beats ---------- */
  const flock=new THREE.InstancedMesh(model(ptera,'pteranodon').geometry,null,9),beat=new THREE.InstancedBufferAttribute(new Float32Array(18),2);flock.geometry.setAttribute('beat',beat);
  flock.material=shade(new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}),'ptera',s=>{
    swap(s,'vertexShader','#include <common>',`#include <common>\nattribute vec2 beat;varying float vThin;
      void fold(inout vec2 p,inout vec2 n,float at,float a){float x=abs(p.x),g=sign(p.x);if(x>at){float k=a*smoothstep(at,at+.28,x),c=cos(k),q=sin(k);vec2 d=vec2(x-at,p.y);p=vec2(g*(at+d.x*c-d.y*q),d.x*q+d.y*c);n=vec2(n.x*c-g*n.y*q,g*n.x*q+n.y*c);}}`);
    swap(s,'vertexShader','#include <beginnormal_vertex>',`#include <beginnormal_vertex>\nvec3 pt=position;{float a=beat.y*.62*sin(beat.x)+.1,b=beat.y*.55*sin(beat.x-1.1)-.1;fold(pt.xy,objectNormal.xy,1.15,b);fold(pt.xy,objectNormal.xy,.12,a);pt.y-=beat.y*.12*sin(beat.x);
      pt.y+=.018*sin(uT*9.+position.x*7.+position.z*9.)*uv.x*smoothstep(.1,.6,position.z);}`);
    swap(s,'vertexShader','#include <common>','uniform float uT;\n#include <common>');swap(s,'vertexShader','#include <begin_vertex>','#include <begin_vertex>\ntransformed=pt;vThin=uv.x;');
    swap(s,'fragmentShader','#include <common>','#include <common>\nvarying float vThin;');swap(s,'fragmentShader','#include <opaque_fragment>','outgoingLight+=diffuseColor.rgb*vec3(1.5,.75,.4)*vThin*(.25+1.6*pow(max(dot(normalize(vFar),normalize(vec3(-.55,.35,-.65))),0.),2.));\n#include <opaque_fragment>')});
  flock.frustumCulled=false;scene.add(flock);
  const PT=[{r:34,x:2,z:-38,h:19,v:.17,p:0,s:1.25},{r:52,x:-8,z:-14,h:27,v:-.12,p:2.4,s:1.1},{r:60,x:6,z:-22,h:35,v:.105,p:4.4,s:1.35},{r:55,x:205,z:-75,h:26,v:.12,p:1,s:1.3},{r:70,x:190,z:-60,h:36,v:-.1,p:3,s:1.2},{r:62,x:70,z:-285,h:96,v:.11,p:0,s:1.6},{r:80,x:70,z:-285,h:80,v:.09,p:3,s:1.4},{r:60,x:-90,z:250,h:52,v:-.11,p:2,s:1.3},{r:75,x:-215,z:-100,h:66,v:.09,p:5,s:1.5}],pa=V(),pb=V(),look4=new THREE.Matrix4();
  const where=(f,t,o)=>{const a=f.p+t*f.v;return o.set(f.x+Math.cos(a)*f.r*(1+.16*Math.sin(a*2.)),f.h+Math.sin(a*3.+f.p)*4.2+Math.sin(t*.5+f.p)*.8,f.z+Math.sin(a)*f.r)};
  look.ptera=PT;
  function fly(dt,t){PT.forEach((f,i)=>{where(f,t,pa);where(f,t+.25,pb);const climb=(pb.y-pa.y)*4;f.a??=.3;f.a+=(clamp(.35+climb*.42,0,1)-f.a)*(1-Math.exp(-1.6*dt));f.w=(f.w??f.p)+dt*(3.2+2.6*f.a);
      O.position.copy(pa);O.quaternion.setFromRotationMatrix(look4.lookAt(pa,pb,UP));O.rotateZ(-Math.sign(f.v)*-.38);O.scale.setScalar(f.s);O.updateMatrix();flock.setMatrixAt(i,O.matrix);beat.setXY(i,f.w,Math.max(.06,f.a))});flock.instanceMatrix.needsUpdate=beat.needsUpdate=true}

  /* ---------- drifting pollen, bursts and birds ---------- */
  function dot(){const k=document.createElement('canvas');k.width=k.height=64;const x=k.getContext('2d'),g=x.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.3,'rgba(255,255,255,.5)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,64,64);return new THREE.CanvasTexture(k)}
  {const N=c.touch?120:300,p=new Float32Array(N*3);for(let i=0;i<N*3;i++)p[i]=rnd(0,24);const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));
    const m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{uT:time,uP:player},
      vertexShader:'uniform float uT;uniform vec3 uP;varying float a;void main(){vec3 q=position+vec3(sin(uT*.3+position.y)*.8+uT*.25,sin(uT*.5+position.x*2.)*.4,cos(uT*.27+position.x));vec3 c=uP+vec3(0.,3.,0.);q=mod(q-c+12.,24.)-12.;q.y*=.45;vec4 v=viewMatrix*vec4(q+c,1.);a=smoothstep(12.,5.,length(q))*(.45+.55*sin(uT*1.4+position.z*9.))*smoothstep(.6,1.6,-v.z);gl_PointSize=clamp(projectionMatrix[1][1]*16./-v.z,1.,5.);gl_Position=projectionMatrix*v;}',
      fragmentShader:'varying float a;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vec3(1.,.82,.45)*max(a,0.)*smoothstep(1.,0.,d),1.);}'});const q=new THREE.Points(g,m);q.frustumCulled=false;scene.add(q)}
  const birds=new THREE.InstancedMesh(new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute([0,0,-.5,0,0,.35,-1.5,0,.25,0,0,-.5,1.5,0,.25,0,0,.35],3)),new THREE.MeshBasicMaterial({color:'#2c2a30',side:THREE.DoubleSide}),13);
  shade(birds.material,'bird',s=>swap(s,'vertexShader','#include <begin_vertex>','#include <begin_vertex>\ntransformed.y+=abs(position.x)*sin(uT*7.+float(gl_InstanceID)*1.7)*.38;')).onBeforeCompile=(f=>s=>{f(s);s.vertexShader='uniform float uT;\n'+s.vertexShader})(birds.material.onBeforeCompile);birds.frustumCulled=false;scene.add(birds);

  /* ---------- the gorilla: sculpted shapes with layered fur ---------- */
  /* blood on the other animals: two wounds with torn flesh inside, and spatter over everything */
  const WV='attribute vec4 w0,w1;attribute float sp;varying vec4 vW0,vW1;varying float vS;varying vec3 vG,vN3;',WV2='vW0=w0;vW1=w1;vS=sp;vG=position;vN3=position*vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));',
    WF=`varying vec4 vW0,vW1;varying float vS;varying vec3 vG,vN3;vec2 gash(){float a=n3(vN3*34.),k=a*.6+n3(vN3*85.)*.4,g=vS>.01?smoothstep(.8-.3*vS,.87-.3*vS,k):0.,c=0.;for(int i=0;i<2;i++){vec4 w=i==0?vW0:vW1;if(w.w<=0.)continue;vec3 q=vG-w.xyz;q.y*=q.y<0.?.62:1.;float d=length(q)+(a-.5)*.075;g=max(g,smoothstep(w.w,w.w*.62,d));c=max(c,smoothstep(w.w*.5,w.w*.36,d));}return vec2(g,c);}`,
    WC='vec2 gs=gash();diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.13,.005,.004),mix(vec3(.05,.001,.001),vec3(.42,.035,.025),n3(vN3*vec3(140.,60.,140.))),gs.y),gs.x*.95);';
  const makeSkin=(key,crowd)=>shade(new THREE.MeshPhongMaterial({vertexColors:true,specular:'#4a4038',shininess:22}),key,s=>{
    swap(s,'vertexShader','#include <common>','#include <common>\nattribute vec2 fur;varying vec2 vF;varying vec3 vB;');swap(s,'vertexShader','#include <begin_vertex>','#include <begin_vertex>\nvF=fur;vB=position;');
    swap(s,'fragmentShader','#include <common>',`#define NO_APE\n#include <common>\nvarying vec2 vF;varying vec3 vB;float h3(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
      // leathery skin: long creases plus fine pores
      float hide(vec3 p){vec3 w=p+.006*vec3(n3(p*60.),n3(p*60.+9.),n3(p*60.+17.));float a=abs(n3(w*vec3(120.,330.,150.))*2.-1.),b=abs(n3(w*520.)*2.-1.);return smoothstep(0.,.4,a)*.00045+smoothstep(0.,.5,b)*.00025+n3(p*1100.)*.0001;}`);
    swap(s,'fragmentShader','#include <normal_fragment_maps>','#include <normal_fragment_maps>\nfloat hd=hide(vB);{vec3 px=dFdx(vViewPosition),py=dFdy(vViewPosition),r1=cross(py,normal),r2=cross(normal,px);float dt=dot(px,r1);vec3 gr=sign(dt)*(dFdx(hd)*r1+dFdy(hd)*r2);normal=normalize(abs(dt)*normal+gr*clamp(1.6-length(vViewPosition)*.25,0.,1.));}');
    swap(s,'fragmentShader','#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb*=(.8+.28*smoothstep(.0002,.001,hide(vB)))*mix(1.,.45,smoothstep(.1,.5,vF.x))*mix(.35,1.,vF.y);');
    if(crowd){s.vertexShader=WV+'\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n'+WV2);s.fragmentShader=s.fragmentShader.replace('void main() {',WF+'\nvoid main() {').replace('#include <specularmap_fragment>',WC+'\n#include <specularmap_fragment>\nspecularStrength+=gs.x*5.;')}}),skinM=makeSkin('skin',false),handM=makeSkin('skin',false);
  const LAYERS=c.touch?9:18,layers=[],count={value:LAYERS};
  const makeFur=(key,count,drag,crowd)=>shade(new THREE.MeshLambertMaterial({vertexColors:true}),key,s=>{s.uniforms.uN=count;s.uniforms.uD=drag;
    swap(s,'vertexShader','#include <common>','#include <common>\nattribute vec2 fur;uniform float uN;uniform vec3 uD;varying vec2 vF;varying vec3 vB;varying float vH;');
    swap(s,'vertexShader','#include <project_vertex>',`mat4 B=${crowd?'instanceMatrix':'modelMatrix'};vec3 B2=vec3(length(B[0].xyz),length(B[1].xyz),length(B[2].xyz));vH=(${crowd?'mod(float(gl_InstanceID),uN)':'float(gl_InstanceID)'}+1.)/uN;vF=fur;vB=position*B2;
      vec3 fN=${crowd?'mat3(B)*(objectNormal/(B2*B2))':'objectNormal'};vec4 mvPosition=modelViewMatrix*${crowd?'instanceMatrix*':''}vec4(transformed,1.);float fl=.036*fur.x;mvPosition.xyz+=normalize(normalMatrix*fN)*fl*vH+(viewMatrix*vec4(vec3(0.,-.75,0.)-uD,0.)).xyz*fl*vH*vH;gl_Position=projectionMatrix*mvPosition;`);
    swap(s,'fragmentShader','#include <common>','#define NO_APE\n#include <common>\nvarying vec2 vF;varying vec3 vB;varying float vH;float h3(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}');
    swap(s,'fragmentShader','#include <color_fragment>',`#include <color_fragment>
      if(vF.x<.1)discard;vec3 q=vB*230.,id=floor(q);float r=h3(id+7.),tuft=.6+.4*h3(floor(vB*48.)+3.);float len=(.35+.65*r)*tuft;if(vH>len||length(fract(q)-.5)>.78*(1.-.75*vH/len))discard;
      diffuseColor.rgb*=mix(.45,1.3,vH)*(.85+.3*h3(id+19.))*mix(.5,1.,vF.y);`+(crowd?WC+'if(gs.y>.4&&vH>.12||gs.x>.5&&vH>.75)discard;':''));if(crowd){s.vertexShader=WV+'\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n'+WV2);s.fragmentShader=s.fragmentShader.replace('void main() {','float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}'+WF+'\nvoid main() {')}
    swap(s,'fragmentShader','#include <opaque_fragment>','outgoingLight+=vec3(.10,.10,.105)*vH*pow(1.-abs(dot(normalize(normal),normalize(vViewPosition))),2.5)*(.4+.6*vF.y);\n#include <opaque_fragment>')});
  const furM=makeFur('fur',count,drag,false);
  const shape={};for(const n of['body','head','upper_arm','forearm','thigh','shin','joint','hand','palm','foot']){const g=model(n=='hand'||n=='palm'?handModel:apeModel,n).geometry;g.setAttribute('fur',g.attributes.uv);shape[n]=g}
  if(c.life){for(const n of['r_body','r_tail','r_head','r_jaw','r_thigh','r_shin','r_meta','r_foot']){const g=model(rap,n).geometry;g.setAttribute('fur',g.attributes.uv);shape[n]=g}
    c.gore?.shapes(['flesh_0','flesh_1','flesh_2','bone'].map(k=>model(meat,k).geometry));const layers=c.touch?5:10;c.life.dress({shape,skin:makeSkin('crowd-skin',true),fur:makeFur('crowd-fur',{value:layers},{value:V()},true),near:c.touch?2:5,layers})}
  const I=new THREE.Matrix4();
  function dress(m,name,furry=true){m.geometry=shape[name];m.material=skinM;m.castShadow=false;m.receiveShadow=true;if(furry){const f=new THREE.InstancedMesh(shape[name],furM,LAYERS);for(let i=0;i<LAYERS;i++)f.setMatrixAt(i,I);f.frustumCulled=false;f.receiveShadow=true;m.add(f);layers.push(f)}return m}
  c.limbs.forEach((L,i)=>{dress(L.ball,'joint');L.ball.scale.setScalar(.105);dress(L.elbow,'joint');L.elbow.scale.setScalar(.066);dress(L.up,'upper_arm');dress(L.low,'forearm');dress(L.thigh,'thigh');dress(L.shin,'shin');dress(L.hand,'hand',false);dress(L.palm,'palm',false);L.palm.scale.set(i?1:-1,1,1);dress(L.foot,'foot',false);L.hand.scale.set(i?1:-1,1,1);L.foot.scale.set(i?1:-1,1,1)});
  c.limbs.forEach(L=>L.hand.material=L.palm.material=handM);c.oldBody.forEach(m=>m.visible=false);const trunk=dress(new THREE.Mesh(),'body');scene.add(trunk);
  c.headG.clear();c.headG.add(dress(new THREE.Mesh(),'head'));
  const ball=new THREE.SphereGeometry(1,20,14),lids=[];for(const s of[-1,1]){const e=new THREE.Group();const put=(m,r,x,y,z)=>{const o=new THREE.Mesh(ball,m);o.scale.setScalar(r);o.position.set(x,y,z);e.add(o)};
    put(new THREE.MeshPhongMaterial({color:'#6e3c1b',specular:'#ffffff',shininess:120}),.0118,0,0,0);put(new THREE.MeshPhongMaterial({color:'#080504',specular:'#ffffff',shininess:160}),.0074,0,0,-.0058);e.position.set(s*.041,.007,-.087);c.headG.add(e);lids.push(e)}
  const still=V(),tmp=V();c.blob.material.fragmentShader=c.blob.material.fragmentShader.replace('o*(1.','.6*o*(1.');
  const ball4=(i,p,r)=>ape.value[i].set(p.x,p.y,p.z,r);
  look.pose=(dt,e,q)=>{trunk.position.copy(e);trunk.quaternion.copy(q);const b=Math.sin(time.value*1.9);trunk.scale.set(1+b*.009,1,1+b*.013);
    player.value.copy(e);player.value.y-=.9;still.copy(P.vel).multiplyScalar(.11).clampLength(0,.8);drag.value.lerp(still,1-Math.exp(-6*dt));
    tmp.set(0,-.34,.14).applyQuaternion(q).add(e);ball4(0,tmp,.27);tmp.set(0,-.6,.3).applyQuaternion(q).add(e);ball4(1,tmp,.23);tmp.set(0,.04,.05).applyQuaternion(q).add(e);ball4(2,tmp,.14);
    c.limbs.forEach((L,i)=>[[L.ball.position,.11],[L.elbow.position,.075],[tmp.copy(L.low.position),.075],[L.hand.position,.06],[L.shin.position,.08]].forEach(([p,r],j)=>ball4(3+i*5+j,p,r)));
    const blink=time.value%4.3<.12?.08:1;lids.forEach(l=>l.scale.y=blink)};

  /* ---------- glow, sun rays and colour for the flat screen ---------- */
  let composer,grade;const post=!c.touch;
  if(post){const rt=new THREE.WebGLRenderTarget(4,4,{type:THREE.HalfFloatType,samples:4});composer=new EffectComposer(R3,rt);composer.addPass(new RenderPass(scene,cam));composer.addPass(new UnrealBloomPass(new THREE.Vector2(256,256),.32,.7,1));composer.addPass(new OutputPass());
    grade=new ShaderPass({uniforms:{tDiffuse:{value:null},sunAt:{value:new THREE.Vector3()}},vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader:`varying vec2 u;uniform sampler2D tDiffuse;uniform vec3 sunAt;void main(){vec3 c=texture2D(tDiffuse,u).rgb;if(sunAt.z>0.){vec2 d=(sunAt.xy-u)/22.,p=u+d*fract(sin(dot(gl_FragCoord.xy,vec2(12.9,78.2)))*43758.5);float r=0.,w=1.;for(int i=0;i<20;i++){vec3 s=texture2D(tDiffuse,p).rgb;r+=smoothstep(.8,1.,dot(s,vec3(.3,.5,.2)))*w;w*=.93;p+=d;}c+=vec3(1.,.72,.42)*r*.016*sunAt.z;}
        float l=dot(c,vec3(.25,.6,.15));c=mix(vec3(l),c,.98);c=mix(c,c*c*(3.-2.*c),.18);c*=1.-.32*smoothstep(.35,.95,length(u-.5)*1.25);gl_FragColor=vec4(c,1.);}`});composer.addPass(grade)}
  const fit=()=>{composer?.setPixelRatio(R3.getPixelRatio());composer?.setSize(innerWidth,innerHeight)};addEventListener('resize',fit);fit();
  let slow=0,level=0,seen=0;const sp=V();
  const draw=()=>{if(level<2&&composer){const u=grade.uniforms.sunAt.value;sp.set(-.55,.35,-.65).normalize().multiplyScalar(400).add(cam.position).project(cam);const e=Math.max(Math.abs(sp.x),Math.abs(sp.y));u.set(sp.x*.5+.5,sp.y*.5+.5,sp.z<1?clamp(1.5-e,0,1):0);composer.render()}else R3.render(scene,cam)};
  const roam=V();let first=true;
  look.update=(dt,t)=>{time.value=t;fly(dt,t);const me=c.headPos();roam.lerp(me,1-Math.exp(-.15*dt));smoke.rotation.y=Math.atan2(cam.position.x-smoke.position.x,cam.position.z-smoke.position.z);runTiles(me,first);const vr=R3.xr.isPresenting,e=vr?c.headPos():cam.position,share=vr?.5:level>2?.5:1;runStreams(me,share,first?999:2,vr);first=false;
    const n=vr?Math.min(7,LAYERS):level>1?9:LAYERS;if(count.value!=n){count.value=n;layers.forEach(f=>f.count=n)}
    for(const r of rows){const d=Math.hypot(r.x-me.x,r.z-me.z),k=vr?.7:level>1?.8:1;r.m.visible=d>=r.near*k&&d<(r.far>999?(vr?420:1e4):r.far*k)}
    for(let i=0;i<13;i++){const a=t*.075+(i%2?1:-1)*Math.ceil(i/2)*.045,r=58+Math.ceil(i/2)*2.2;O.position.set(Math.cos(a)*r+roam.x,roam.y+33+Math.sin(t*.4+i)*1.2,Math.sin(a)*r+roam.z);O.rotation.set(0,-a+Math.PI,0);O.scale.setScalar(.62);O.updateMatrix();birds.setMatrixAt(i,O.matrix)}birds.instanceMatrix.needsUpdate=true;
    const bl=c.life?.bloody||0;handM.color.setRGB(1+bl*.7,1-bl*.88,1-bl*.9);
    // if the picture is running slowly, give up detail a step at a time
    if(!vr&&!document.hidden){seen+=dt;if(seen>4){slow=slow*.97+dt*.03;if(slow>1/38&&level<4&&!look.keep){level++;seen=1;slow=1/60;if(level==1||level==3){R3.setPixelRatio(Math.max(.75,R3.getPixelRatio()*.7));R3.setSize(innerWidth,innerHeight,false);fit()}}}else slow=1/60}};
  look.render=draw;look.level=()=>level;
  scene.traverse(o=>{if(o.material)[].concat(o.material).forEach(m=>m.needsUpdate=true)});
}
