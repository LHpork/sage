/* Building and crafting: materials, recipes, tools, the see-through preview, placing, taking down, fire, and the hammer in your hand.
   index.html owns the player and the buttons. */
export function create(c){
  const {THREE,V,scene,look,life,height,dist,headPos,headQuat,hand,solid,unsolid,shadows,sound,puff,touch,CRATER,WATER,VOLCANO,LAKES}=c, {clamp,lerp,smoothstep}=THREE.MathUtils;
  const UP=V(0,1,0), time={value:0}, SAVE='stone-age-gorilla-built', MOST=40;
  const rough=(w,h,f)=>{const k=document.createElement('canvas');k.width=w;k.height=h;f(k.getContext('2d'));const t=new THREE.CanvasTexture(k);t.colorSpace=THREE.SRGBColorSpace;return t};
  let q=7;const rnd=()=>(q=q*16807%2147483647)/2147483647, R=(a,b)=>a+rnd()*(b-a);

  /* ---------- materials and shapes ---------- */
  const grain=rough(256,128,x=>{x.fillStyle='#a97c4d';x.fillRect(0,0,256,128);for(let i=0;i<170;i++){const y=R(0,128),d=R(-5,5);x.strokeStyle=`rgba(${rnd()<.6?'70,42,20':'214,172,118'},${R(.08,.34)})`;x.lineWidth=R(.5,2);x.beginPath();x.moveTo(0,y);x.bezierCurveTo(80,y+d,170,y-d,256,y+d*.5);x.stroke()}for(let i=0;i<3;i++){const a=R(20,236),b=R(15,113);for(let r=9;r>1;r-=1.6){x.strokeStyle=`rgba(60,34,16,${.5-r*.03})`;x.beginPath();x.ellipse(a,b,r*1.7,r*.8,0,0,7);x.stroke()}}});
  const rings=rough(128,128,x=>{x.fillStyle='#b98d5c';x.fillRect(0,0,128,128);for(let r=62;r>2;r-=R(2,5)){x.strokeStyle=`rgba(84,50,24,${R(.2,.55)})`;x.lineWidth=R(.8,2);x.beginPath();x.ellipse(64+R(-1,1),64+R(-1,1),r,r*R(.95,1),0,0,7);x.stroke()}for(let i=0;i<7;i++){const a=R(0,6.28);x.strokeStyle='rgba(50,28,12,.4)';x.beginPath();x.moveTo(64+Math.cos(a)*12,64+Math.sin(a)*12);x.lineTo(64+Math.cos(a)*62,64+Math.sin(a)*62);x.stroke()}});
  const wood=new THREE.MeshLambertMaterial({map:grain}),cut=new THREE.MeshLambertMaterial({map:rings}),cord=new THREE.MeshLambertMaterial({color:'#b59a68'}),char=new THREE.MeshLambertMaterial({color:'#1d1714'}),ash=new THREE.MeshLambertMaterial({color:'#4b4540',polygonOffset:true,polygonOffsetFactor:-2});
  const white=(g,v)=>g.setAttribute('color',new THREE.BufferAttribute(new Float32Array(g.attributes.position.count*3).fill(v),3));
  const logG=white(new THREE.CylinderGeometry(.92,1,1,12,1,true).translate(0,.5,0),.85),endG=new THREE.CircleGeometry(1,14),box=new THREE.BoxGeometry(1,1,1,10,1,2),torus=new THREE.TorusGeometry(1,.22,6,16);
  {const p=box.attributes.position;for(let i=0;i<p.count;i++)if(p.getY(i)>0||Math.abs(p.getZ(i))>.4)p.setXYZ(i,p.getX(i),p.getY(i)-(p.getY(i)>0?.12*Math.abs(Math.sin(p.getX(i)*9+p.getZ(i)*3)):0),p.getZ(i)*(1+.05*Math.sin(p.getX(i)*13)));box.computeVertexNormals()}
  const stoneG=white(new THREE.IcosahedronGeometry(1,3),.62);{const p=stoneG.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),k=1+.09*Math.sin(x*3.1+y*2.3+1)+.07*Math.sin(z*4.3-y*3.7)-.05*Math.sin(x*6+z*5);p.setXYZ(i,x*k,y*k,z*k)}stoneG.computeVertexNormals()}
  const M=new THREE.Matrix4(),Q=new THREE.Quaternion();
  const mesh=(g,m,p,s,rot=[0,0,0])=>{const o=new THREE.Mesh(g,m);o.position.set(...p);o.scale.set(...s);o.rotation.set(...rot);o.castShadow=o.receiveShadow=true;return o};
  /* logs share the trees' bark: [from,to,radius] */
  function logs(g,list,mat=look.bark,shade='#9a7c5c'){const m=new THREE.InstancedMesh(logG,mat,list.length),k=new THREE.Color(shade);list.forEach(([a,b,r],i)=>{const d=V(...b).sub(V(...a)),l=d.length();Q.setFromUnitVectors(UP,d.divideScalar(l));m.setMatrixAt(i,M.compose(V(...a),Q,V(r,l,r)));m.setColorAt(i,k);
      for(const[p,s,w]of[[b,1,.92],[a,-1,1]]){const e=new THREE.Mesh(endG,cut);e.position.set(...p);e.quaternion.setFromUnitVectors(V(0,0,1),d.clone().multiplyScalar(s));e.scale.setScalar(r*w);e.receiveShadow=true;g.add(e)}});m.castShadow=m.receiveShadow=true;m.frustumCulled=false;g.add(m)}
  function stones(g,list){const m=new THREE.InstancedMesh(stoneG,look.stone,list.length),k=new THREE.Color();list.forEach(([p,s,y],i)=>{m.setMatrixAt(i,M.compose(V(...p),Q.setFromAxisAngle(UP,y),V(...s)));m.setColorAt(i,k.set('#8b8175').multiplyScalar(.8+.35*((i*7)%5)/5))});m.castShadow=m.receiveShadow=true;m.frustumCulled=false;g.add(m)}

  /* ---------- the crafting table ---------- */
  const LEG=[[-.62,-.3],[.62,-.3],[-.62,.3],[.62,.3]];
  function table(g){
    logs(g,[...LEG.map(([x,z])=>[[x*1.06,-.45,z*1.12],[x,.62,z],.07]),[[-.62,.2,-.42],[-.62,.2,.42],.042],[[.62,.2,-.42],[.62,.2,.42],.042],[[-.76,.22,0],[.76,.22,0],.045],[[-.62,.6,-.44],[-.62,.6,.44],.05],[[.62,.6,-.44],[.62,.6,.44],.05]]);
    for(let i=0;i<4;i++)g.add(mesh(box,wood,[(i%2-.5)*.05,.69,-.345+i*.23],[1.62+.05*(i%3),.085,.215],[0,(i-1.5)*.008,0]));
    for(const[x,z]of LEG)for(const y of[.55,.585])g.add(mesh(torus,cord,[x,y,z],[.076,.076,.07],[Math.PI/2+.06,0,0]));
    stones(g,[[[-.42,.78,.1],[.15,.07,.12],.4],[[-.1,.755,-.2],[.085,.028,.045],1.1],[[.08,.76,.18],[.05,.035,.07],2.2],[[.5,.755,-.12],[.045,.03,.045],0]]);
    g.add(mesh(torus,cord,[.42,.75,.16],[.075,.075,.1],[Math.PI/2,0,0]),mesh(torus,cord,[.425,.775,.165],[.06,.06,.1],[Math.PI/2,0,.5]))}
  /* ---------- the campfire ---------- */
  const NOISE='float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}';
  /* a picture that turns to face you but stays upright */
  const FACE='varying vec2 u;varying float id;uniform float uT;void main(){u=uv;vec4 c=modelMatrix*vec4(0.,0.,0.,1.);id=fract(c.x*.37+c.z*.71)*20.;vec3 f=c.xyz-cameraPosition;f.y=0.;f=normalize(f);vec3 r=vec3(-f.z,0.,f.x);';
  const END='\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}';
  const flame=(w,h)=>new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{uT:time,uS:{value:new THREE.Vector2(w,h)}},vertexShader:'uniform vec2 uS;'+FACE+'c.xyz+=r*position.x*uS.x+vec3(0.,.04*uS.y+(position.y+.5)*uS.y,0.)-f*.1*uS.x;gl_Position=projectionMatrix*viewMatrix*c;}',
    fragmentShader:'varying vec2 u;varying float id;uniform float uT;'+NOISE+`void main(){float y=u.y,t=uT*1.5+id;float w=(n(vec2(u.x*3.+id,y*2.4-t*1.4))-.5)*.5*y+(n(vec2(u.x*8.,y*6.-t*2.6))-.5)*.16;float x=(u.x-.5+w)*2.,tongue=.55+.45*n(vec2(u.x*5.+id,t*1.1));
      float body=1.-smoothstep(.0,1.,abs(x)/(.62*pow(1.-min(y/tongue,1.),.62)+.001));float k=body*smoothstep(0.,.07,y)*(.65+.5*n(vec2(u.x*7.,y*5.-t*3.)));vec3 col=mix(vec3(1.1,.16,.012),vec3(1.7,.62,.09),smoothstep(.25,.8,k));col=mix(col,vec3(2.,1.25,.42),smoothstep(.72,1.05,k)*(1.-y));gl_FragColor=vec4(col*k,1.);`+END});
  const flameM=flame(.95,1.25);
  const smokeM=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{uT:time},vertexShader:FACE+'float a=uv.y;c.xyz+=r*position.x*(.5+a*1.5)+vec3(a*a*.9,.7+a*3.6,a*a*1.1);gl_Position=projectionMatrix*viewMatrix*c;}',
    fragmentShader:'varying vec2 u;varying float id;uniform float uT;'+NOISE+'void main(){float t=uT*.55+id,s=n(vec2(u.x*3.,u.y*3.5-t*1.6))*.6+n(vec2(u.x*7.,u.y*8.-t*2.9))*.4;float a=smoothstep(.32,.85,s)*smoothstep(.5,.1,abs(u.x-.5))*smoothstep(0.,.15,u.y)*smoothstep(1.,.3,u.y)*.3;gl_FragColor=vec4(vec3(.36,.33,.31),a);'+END});
  const emberM=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{uT:time},vertexShader:'uniform float uT;varying float a;void main(){float k=fract(position.x+uT*(.25+position.z*.3));vec3 p=vec3(sin(position.y*40.+uT*2.)*.1+cos(position.z*30.)*.16*(1.+k),.25+k*1.9,sin(position.z*50.+uT*1.7)*.12+k*.25);a=(1.-k)*smoothstep(0.,.1,k);vec4 v=modelViewMatrix*vec4(p,1.);gl_PointSize=clamp(projectionMatrix[1][1]*9./-v.z,1.,7.);gl_Position=projectionMatrix*v;}',
    fragmentShader:'varying float a;void main(){gl_FragColor=vec4(vec3(4.,1.3,.2)*a*smoothstep(1.,.2,length(gl_PointCoord-.5)*2.),1.);'+END});
  const card=new THREE.PlaneGeometry(1,1),emberG=new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(Array.from({length:18*3},()=>rnd()),3));
  function campfire(g,ghost){
    g.add(mesh(new THREE.CircleGeometry(.5,20),ash,[0,.025,0],[1,1,1],[-Math.PI/2,0,0]));
    stones(g,Array.from({length:10},(_,i)=>{const a=i/10*6.283,w=.105+.03*((i*3)%4)/4;return[[Math.cos(a)*.56,.05,Math.sin(a)*.56],[w*1.15,w*.85,w],a*3]}));
    logs(g,Array.from({length:6},(_,i)=>{const a=i/6*6.283+.3;return[[Math.cos(a)*.4,.03,Math.sin(a)*.4],[-Math.cos(a+.5)*.05,.42+.03*(i%3),-Math.sin(a+.5)*.05],.042+.008*(i%2)]}),look.bark,'#54402f');
    g.add(mesh(stoneG,char,[0,.05,0],[.24,.07,.22]));
    if(ghost)return;for(const[geo,m,o]of[[card,smokeM,3],[card,flameM,4]]){const e=new THREE.Mesh(geo,m);e.renderOrder=o;e.frustumCulled=false;g.add(e)}const e=new THREE.Points(emberG,emberM);e.frustumCulled=false;g.add(e)}

  /* ---------- things made at the table ---------- */
  function wall(g){const L=[-.8,-.4,0,.4,.8];logs(g,[...L.map((x,i)=>[[x,-.9,0],[x+.012*(i%2),2.02+.09*((i*3)%4)/2,0],.2]),[[-1,.55,.2],[1,.55,.2],.05],[[-1,1.55,.2],[1,1.55,.2],.05]]);
    for(const x of L)for(const y of[.55,1.55])g.add(mesh(torus,cord,[x,y,.03],[.225,.2,.09],[Math.PI/2,0,0]))}
  function fence(g){const S=[-.8,-.48,-.16,.16,.48,.8];logs(g,[[[-1,.42,0],[1,.42,0],.065],...S.map((x,i)=>i%2?[[x,-.15,.42],[x,.95,-.5],.045]:[[x,-.15,-.42],[x,.95,.5],.045])]);
    for(const x of S)g.add(mesh(torus,cord,[x,.42,0],[.085,.085,.06],[0,Math.PI/2,0]));
    S.forEach((x,i)=>{const s=i%2?-1:1,m=mesh(spike,wood,[x,1.03,.587*s],[.042,.24,.042],[s*.735,0,0]);g.add(m)})}
  const spike=new THREE.ConeGeometry(1,1,9),straw=rough(128,128,x=>{x.fillStyle='#a08a4c';x.fillRect(0,0,128,128);for(let i=0;i<420;i++){const a=R(0,128),b=R(0,128);x.strokeStyle=`rgba(${['214,190,120','98,80,36','150,138,70'][i%3]},${R(.3,.8)})`;x.lineWidth=R(.7,2);x.beginPath();x.moveTo(a,b);x.lineTo(a+R(-30,30),b+R(-5,5));x.stroke()}}),strawM=new THREE.MeshLambertMaterial({map:straw});
  function mat(g){logs(g,[[[-.52,.05,-.95],[-.52,.05,.95],.06],[[.52,.05,-.95],[.52,.05,.95],.06],[[-.58,.05,-.92],[.58,.05,-.92],.055],[[-.58,.05,.92],[.58,.05,.92],.055]]);for(let i=0;i<5;i++)g.add(mesh(stoneG,strawM,[.03*(i%2),.07,-.7+i*.34],[.5,.075+.01*(i%2),.27],[0,i*1.3%.4-.2,0]));g.add(mesh(stoneG,strawM,[0,.15,-.7],[.36,.09,.17]))}

  const KIND={table:{name:'Crafting table',level:1,make:table,r:.95,steep:.42,
      // filled in underneath, so hands cannot catch below the top and throw you
      solid:[...[-.3,-.1,.1,.3].map(z=>[[-.76,.67,z],[.76,.67,z],.065]),...[.52,.34,.16].flatMap(y=>[-.26,0,.26].map(z=>[[-.68,y,z],[.68,y,z],.12]))]},
    campfire:{name:'Campfire',make:campfire,r:.7,steep:.6,solid:[[[-.34,.1,0],[.34,.1,0],.08],[[0,.1,-.34],[0,.1,.34],.08]]},
    wall:{name:'Log wall',level:1,make:wall,r:.95,steep:.9,row:2,solid:[-.8,-.4,0,.4,.8].map(x=>[[x,-.4,0],[x,1.95,0],.2])},
    fence:{name:'Spiked fence',level:1,make:fence,r:.95,steep:.8,row:2,solid:[.12,.42,.7].map(y=>[[-.95,y,0],[.95,y,0],.16])},
    mat:{name:'Sleeping mat',make:mat,r:.85,steep:.45,solid:[-.3,0,.3].map(x=>[[x,.03,-.8],[x,.03,.8],.07])}};
  const EACH=3;   // the most of any one thing you can have at a time
  const RECIPE={
    table:{name:'Crafting table',cost:{wood:4},text:'A log workbench. Stand by it to craft.',place:1,basic:1},
    campfire:{name:'Campfire',cost:{wood:3},text:'Heals you while you stay close, and keeps raptors away.',place:1,basic:1},
    hammer:{name:'Build hammer',cost:{wood:2},text:'Breaks rocks twice as fast. Three blows take down something you built.',tool:1,basic:1},
    axe:{name:'Stone axe',cost:{wood:3,stone:2,fibre:1},text:'Fells trees more than twice as fast and hits hardest.',tool:1},
    torch:{name:'Torch',cost:{wood:2,fibre:2},text:'Lights your way. Raptors keep their distance.',tool:1},
    salve:{name:'Healing salve',cost:{wood:1,fibre:3},text:'Restores half your health whenever you use it.'},
    wall:{name:'Log wall',cost:{wood:4},text:'Tall and solid. Walls line up side by side.',place:1},
    fence:{name:'Spiked fence',cost:{wood:3,fibre:1},text:'Hurts anything that charges into it.',place:1},
    mat:{name:'Sleeping mat',cost:{fibre:4,wood:2},text:'Wake up here after a knockout.',place:1}};

  /* ---------- what you carry ---------- */
  const BAG='stone-age-gorilla-bag',bag={wood:0,stone:0,fibre:0},own=new Set();let salves=0;
  try{const o=JSON.parse(localStorage.getItem(BAG)||'{}'),n=v=>Number.isFinite(v)?clamp(Math.floor(v),0,999):0;for(const k in bag)bag[k]=n(o[k]);salves=n(o.salves);for(const t of['hammer','axe','torch'])if(Array.isArray(o.own)&&o.own.includes(t))own.add(t)}catch{}
  const keep=()=>{try{localStorage.setItem(BAG,JSON.stringify({...bag,salves,own:[...own]}))}catch{}c.changed()};
  const tables=()=>{const me=headPos();return built.some(b=>b.kind=='table'&&Math.hypot(b.x-me.x,b.z-me.z)<3.2&&Math.abs(me.y-1-b.p.y)<2.5)};
  const count=id=>id=='salve'?salves:built.filter(b=>b.kind==id&&!b.from).length;
  /* why something cannot be made, or an empty string */
  function lacks(id){const r=RECIPE[id];if(own.has(id))return'You have one';if(count(id)>=EACH)return`You have ${EACH}, the most you can have`;const m=Object.entries(r.cost).filter(([k,v])=>bag[k]<v).map(([k,v])=>`${v-bag[k]} more ${k}`);return m.length?'Needs '+m.join(', '):''}
  const pay=(id,s=1)=>{for(const[k,v]of Object.entries(RECIPE[id].cost))bag[k]=Math.min(999,bag[k]-v*s)};
  function craft(id){const r=RECIPE[id];if(!r||!r.basic&&!tables()||lacks(id))return false;if(r.place){choose(id);return true}pay(id);sound('chest',null,1.3);if(r.tool){own.add(id);hold(id)}else salves++;keep();return true}
  function useSalve(){if(!salves||!life||life.out||life.hp>=100)return false;salves--;life.heal(50);sound('crackle',null,1.2);puff(headPos().setY(headPos().y-.4),8);keep();return true}
  /* one blow on a tree, rock, aloe or log. It pays only when it breaks */
  function gather({kind,s},p,dir){const what={trunk:'wood',branch:'wood',log:'wood',aloe:'fibre',rock:'stone'}[kind];if(!what||!c.harvest)return null;
    sound(what=='stone'?'smack':'chest',p,what=='stone'?1.3:.8);const n=c.harvest.hit(s,what,what=='wood'&&held=='axe'?2.5:what=='stone'&&held=='hammer'?2:1,p,dir);if(!n)return null;
    bag[what]=Math.min(999,bag[what]+n);keep();return{[what]:n}}
  /* fires share a fixed set of lights, so placing one never makes the picture stutter */
  const lights=Array.from({length:touch?1:2},()=>{const l=new THREE.PointLight('#ff7a2a',0,14,1.7);scene.add(l);return l});

  /* ---------- placing and taking down ---------- */
  const built=[],fires=[];let ghost=null,placing=null,why='',turn=0;
  const okM=new THREE.MeshBasicMaterial({color:'#9fe07a',transparent:true,opacity:.58,depthWrite:false}),badM=new THREE.MeshBasicMaterial({color:'#ff5a3c',transparent:true,opacity:.58,depthWrite:false});
  function pose(g,kind,x,z,yaw){const h=height(x,z);g.position.set(x,h,z);g.quaternion.setFromAxisAngle(UP,yaw);
    if(KIND[kind].level){let m=h;if(kind=='table')for(const[a,b]of LEG){const p=V(a,0,b).applyQuaternion(g.quaternion);m=Math.max(m,height(x+p.x,z+p.z))}g.position.y=m}   // level, with the legs reaching down
    else g.quaternion.premultiply(Q.setFromUnitVectors(UP,V(height(x-.4,z)-height(x+.4,z),.8,height(x,z-.4)-height(x,z+.4)).normalize()));g.updateMatrixWorld(true)}
  function check(kind,x,z){if(RECIPE[kind]&&lacks(kind))return lacks(kind);const K=KIND[kind],h=height(x,z),me=headPos();
    if(built.length>=MOST*8)return'There is no room for more';
    if(me.y-h>2.6||h-me.y>1.2)return'Get closer to the ground';
    if(Math.hypot(x-VOLCANO.x,z-VOLCANO.z)<30||h<WATER+.15&&Math.hypot(x-CRATER.x,z-CRATER.z)<20||LAKES.some(l=>h<l.y+.08&&Math.hypot(x-l.x,z-l.z)<l.r*1.4))return'Not in the water';
    if(Math.max(Math.abs(height(x+K.r,z)-height(x-K.r,z)),Math.abs(height(x,z+K.r)-height(x,z-K.r)))/(2*K.r)>K.steep)return'The ground is too steep here';
    if(built.some(b=>Math.hypot(b.x-x,b.z-z)<K.r+KIND[b.kind].r))return'Too close to something you built';
    for(let i=0;i<8;i++){const a=i/8*6.283;if(K.row&&built.some(b=>KIND[b.kind].row&&Math.hypot(b.x-x-Math.cos(a)*K.r,b.z-z-Math.sin(a)*K.r)<1.3))continue;for(const y of[.35,.8])if(dist(x+Math.cos(a)*K.r*.7,h+y,z+Math.sin(a)*K.r*.7)<.14)return'Something is in the way'}
    if(life?.list.some(n=>n.mode!='dead'&&Math.hypot(n.p.x-x,n.p.z-z)<K.r+.35))return'Someone is standing there';return''}
  let nid=0;function add(kind,x,z,yaw,from=null,id=++nid){const g=new THREE.Group();KIND[kind].make(g);pose(g,kind,x,z,yaw);scene.add(g);
    const b={kind,x,z,yaw,from,id,g,p:g.position,left:3,shake:0,solids:KIND[kind].solid.map(([a,e,r])=>solid(V(...a).applyMatrix4(g.matrixWorld),V(...e).applyMatrix4(g.matrixWorld),r))};
    built.push(b);if(kind=='campfire')fires.push(b.p);if(kind=='fence'&&life)life.spikes.push(b);if(kind=='mat'&&!from)bed=b;shadows();return b}
  let bed=null;
  const save=()=>{try{localStorage.setItem(SAVE,JSON.stringify(built.filter(b=>!b.from).map(b=>[b.kind,...[b.x,b.z,b.yaw].map(v=>+v.toFixed(2))])))}catch{}};
  try{for(const[k,x,z,y]of JSON.parse(localStorage.getItem(SAVE)||'[]').slice(0,MOST))if(KIND[k]&&[x,z,y].every(Number.isFinite)&&Math.hypot(x,z)<440)add(k,x,z,y)}catch{}
  let pin=null,spin=0;
  function choose(kind){pin=null;spin=0;if(ghost)scene.remove(ghost);ghost=placing=null;if(!KIND[kind])return;placing=kind;ghost=new THREE.Group();KIND[kind].make(ghost,true);ghost.traverse(o=>{o.castShadow=o.receiveShadow=false;o.renderOrder=5});scene.add(ghost);aim()}
  function aim(){const f=V(0,0,-1).applyQuaternion(headQuat()),yaw=Math.atan2(-f.x,-f.z),me=headPos();let x=me.x-Math.sin(yaw)*2.1,z=me.z-Math.cos(yaw)*2.1;
    if(pin&&Math.hypot(pin.x-me.x,pin.z-me.z)>11)pin=null;if(pin){x=pin.x;z=pin.z}turn=(pin?pin.yaw:yaw)+spin;
    // walls and fences click onto the end of a neighbour
    if(KIND[placing].row){let best=1.1;const gx=x,gz=z;for(const b of built)if(KIND[b.kind].row)for(const s of[-2,2]){const u=b.x+Math.cos(b.yaw)*s,v=b.z-Math.sin(b.yaw)*s,q=Math.hypot(u-gx,v-gz);if(q<best){best=q;x=u;z=v;turn=b.yaw}}}
    pose(ghost,placing,x,z,turn);why=check(placing,x,z);ghost.traverse(o=>{if(o.isMesh)o.material=why?badM:okM})}
  /* the mouse or a finger moves the piece over the ground, up to nine metres away */
  function drag(from,dir){const me=headPos(),p=from.clone();let hit=false;for(let i=0;i<400&&!hit;i++){p.addScaledVector(dir,.12);hit=p.y<height(p.x,p.z)}
    const dx=p.x-me.x,dz=p.z-me.z,l=Math.hypot(dx,dz)||1,k=Math.min(1,9/l),f=V(0,0,-1).applyQuaternion(headQuat());pin={x:me.x+dx*k,z:me.z+dz*k,yaw:pin?pin.yaw:Math.atan2(-f.x,-f.z)};aim()}
  function place(){if(!placing)return false;aim();if(why)return false;const k=placing,b=add(k,ghost.position.x,ghost.position.z,turn);choose(null);if(RECIPE[k])pay(k);keep();save();puff(b.p.clone().setY(b.p.y+.2),14);sound('thump',b.p,1);if(k=='campfire')sound('whoosh',b.p,.6);api.net?.placed(b);return true}
  function remove(b){scene.remove(b.g);b.g.traverse(o=>{if(o.isInstancedMesh)o.dispose()});b.solids.forEach(unsolid);built.splice(built.indexOf(b),1);const i=fires.indexOf(b.p);if(i>=0)fires.splice(i,1);const j=life?life.spikes.indexOf(b):-1;if(j>=0)life.spikes.splice(j,1);if(bed==b)bed=built.filter(o=>o.kind=='mat'&&!o.from).pop()||null;shadows();if(b.from)return;if(RECIPE[b.kind])pay(b.kind,-1);save();keep();api.net?.removed(b)}
  /* what the hammer would hit: the nearest built thing in front of the player */
  function facing(yaw){const me=headPos();let best=null,s=2.3;for(const b of built){const dx=b.x-me.x,dz=b.z-me.z,far=Math.hypot(dx,dz),a=Math.atan2(-dx,-dz)-yaw;if(far<s&&Math.abs(me.y-1-b.p.y)<1.6&&(far<.9||Math.cos(a)>.55)){s=far;best=b}}return best}
  function hit(b){if(!b||!built.includes(b))return false;b.left--;b.shake=1;puff(b.p.clone().setY(b.p.y+.5),9);sound('smack',b.p,.7);if(b.from){b.left=Math.max(b.left,1);api.net?.hitPiece(b);return true}if(b.left<=0){sound('thump',b.p,1);puff(b.p.clone().setY(b.p.y+.3),16);remove(b)}return true}

  /* ---------- the hammer: a stone head bound to a branch. Its handle runs up from the grip ---------- */
  const hammer=new THREE.Group();logs(hammer,[[[0,-.14,0],[0,.5,0],.021]]);{const h=new THREE.InstancedMesh(stoneG,look.stone,1);h.setMatrixAt(0,M.compose(V(0,.44,-.02),Q.identity(),V(.068,.075,.155)));h.setColorAt(0,new THREE.Color('#9a9084'));h.frustumCulled=false;h.receiveShadow=true;hammer.add(h);
    for(const[y,r]of[[.36,.03],[.385,.032],[.52,.026]])hammer.add(mesh(torus,cord,[0,y,0],[r,r,.05],[Math.PI/2,0,0]));for(const s of[-1,1])hammer.add(mesh(torus,cord,[0,.44,0],[.083,.083,.05],[.0,s*.35+Math.PI/2,0]));for(let i=0;i<4;i++)hammer.add(mesh(torus,cord,[0,-.09+i*.022,0],[.0235,.0235,.045],[Math.PI/2,0,0]))}
  hammer.traverse(o=>o.castShadow=false);hammer.visible=false;scene.add(hammer);let held=null;const tip=V();
  const axe=new THREE.Group();logs(axe,[[[0,-.14,0],[0,.52,.0],.021]]);{const h=new THREE.InstancedMesh(stoneG,look.stone,1);h.setMatrixAt(0,M.compose(V(0,.43,-.085),Q.setFromAxisAngle(V(1,0,0),.12),V(.024,.085,.15)));h.setColorAt(0,new THREE.Color('#8f8b88'));h.frustumCulled=false;axe.add(h);
    for(const y of[.375,.4,.46,.485])axe.add(mesh(torus,cord,[0,y,-.004],[.031,.034,.05],[Math.PI/2,0,0]));for(const s of[-1,1])axe.add(mesh(torus,cord,[0,.43,-.02],[.055,.055,.05],[s*.7,Math.PI/2,0]));for(let i=0;i<4;i++)axe.add(mesh(torus,cord,[0,-.09+i*.022,0],[.0235,.0235,.045],[Math.PI/2,0,0]))}
  const torch=new THREE.Group();logs(torch,[[[0,-.14,0],[0,.46,0],.022]]);for(let i=0;i<5;i++)torch.add(mesh(torus,i>2?char:cord,[0,.36+i*.03,0],[.036,.036,.09],[Math.PI/2+.1*(i%2?1:-1),0,0]));{const e=new THREE.Mesh(card,flame(.3,.42));e.position.y=.47;e.renderOrder=4;e.frustumCulled=false;torch.add(e)}
  for(const t of[axe,torch]){t.traverse(o=>o.castShadow=false);t.visible=false;scene.add(t)}
  const TOOL={hammer:{g:hammer,power:1.6},axe:{g:axe,power:1.9},torch:{g:torch,power:1.2}};
  function hold(t){held=TOOL[t]?t:null;for(const k in TOOL)TOOL[k].g.visible=k==held;c.changed();if(held){sound('chest',null,1.4);puff(hand().p.clone(),5)}}

  let crackle=0,burn=0,near=99;
  function update(dt,swing,xr){time.value+=dt;burn-=dt;const me=headPos();if(placing)aim();
    if(held){const h=hand(),g=TOOL[held].g;g.position.copy(h.p);g.quaternion.copy(h.q).multiply(Q.setFromAxisAngle(V(1,0,0),xr?-Math.PI/2:-swing));tip.set(0,.44,0).applyQuaternion(g.quaternion).add(h.p)}
    for(const b of built)if(b.shake>0){b.shake=Math.max(0,b.shake-dt*4);b.g.rotation.z+=0;pose(b.g,b.kind,b.x,b.z,b.yaw+Math.sin(b.shake*22)*.05*b.shake)}
    const sorted=fires.map(p=>[p.distanceTo(me),p]).sort((a,b)=>a[0]-b[0]);near=sorted[0]?.[0]??99;
    const lit=held=='torch';if(life)life.torch=lit?tip:null;if(lit)sorted.unshift([0,tip]);
    lights.forEach((l,i)=>{const f=sorted[i],t=time.value*9+i*5;if(f&&f[0]<70){l.position.copy(f[1]);l.position.y+=f[1]==tip?.2:.75;l.intensity=(f[1]==tip?.55:1)*5+1.2*Math.sin(t)+.9*Math.sin(t*2.3+1)}else l.intensity=0});
    if(life){life.fires=fires;if(near<4.5)life.heal(dt*9);
      const fire=sorted[lit?1:0];if(burn<0&&fire){const p=fire[1];if(Math.hypot(me.x-p.x,me.z-p.z)<.5&&me.y-p.y<1.5){burn=.8;life.harm(7,{p:p.clone().add(V(.01,0,0)),kind:'fire'})}}}
    crackle-=dt;if(near<16&&crackle<0){crackle=.05+Math.random()*.22;sound('crackle',sorted[lit?1:0][1],.7+Math.random()*.9)}}
  const api={
    /* other players' pieces: solid and working like yours, but theirs to keep */
    mine:()=>built.filter(b=>!b.from).map(b=>[b.id,b.kind,...[b.x,b.z,b.yaw].map(v=>+v.toFixed(2))]),
    theirs(from,[id,kind,x,z,yaw]){if(!Object.hasOwn(KIND,kind)||![id,x,z,yaw].every(Number.isFinite)||Math.hypot(x,z)>440||built.some(b=>b.from==from&&b.id==id)||built.filter(b=>b.from==from&&b.kind==kind).length>=MOST)return;add(kind,x,z,yaw,from,id)},
    gone(from,id){for(const b of built.filter(b=>b.from==from&&(id==null||b.id==id)))remove(b)},hitMine(id){const b=built.find(b=>!b.from&&b.id==id);if(b)hit(b)},
    prop(k){if(!TOOL[k])return null;const g=TOOL[k].g.clone();g.visible=true;return g},EACH,count,net:null,get toolQ(){return TOOL[held]?.g.quaternion},drag,rotate(a){spin+=a},RECIPE,bag,own,built,craft,lacks,gather,useSalve,get salves(){return salves},get atTable(){return tables()},get bed(){return bed},get power(){return held?TOOL[held].power:1},choose,place,hold,hit,facing,update,remove,tip,get placing(){return placing},get name(){return KIND[placing]?.name},get why(){return why},get held(){return held},get nearFire(){return near},get ghost(){return ghost}};return api
}
