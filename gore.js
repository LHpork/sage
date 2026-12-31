/* Blood and flesh: splashes, flying drops, stains that dry, pools, and lumps that tumble. Pictures and lumps are made by tools/blood.py. */
export function create({THREE,V,scene,height,dist,normalAt,sweep,touch}){
  const {clamp,lerp}=THREE.MathUtils,rr=(a,b)=>a+Math.random()*(b-a),UP=V(0,1,0),time={value:0},M=new THREE.Matrix4(),Q=new THREE.Quaternion(),Q2=new THREE.Quaternion(),S=V(),T=V(),D=V();
  const blank=new THREE.DataTexture(new Uint8Array([128,128,0,255]),1,1);blank.needsUpdate=true;
  const pic=name=>{const u={value:blank};new THREE.TextureLoader().load('textures/'+name,t=>{t.anisotropy=4;u.value=t},undefined,()=>console.warn(name+' could not load'));return u};
  const LIGHT=`uniform sampler2D tB;vec3 wet(vec3 n,vec3 v,float thick,float dry){vec3 S=normalize(vec3(-.55,.42,-.65)),h=normalize(S+v);float d=max(dot(n,S),0.);
    vec3 c=mix(vec3(.15,.006,.004),vec3(.085,.002,.002),thick);c=mix(c,vec3(.075,.018,.010),dry*.8);float gl=1.-dry*.85,f=pow(1.-max(dot(n,v),0.),4.);
    return c*(.45+1.5*d)+gl*(vec3(1.,.8,.62)*pow(max(dot(n,h),0.),240.)*.2+vec3(.42,.5,.6)*(.02+.13*f));}`, END='\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}';

  /* ---------- stains: they spread, then dry brown ---------- */
  const ND=touch?200:600,info=new THREE.InstancedBufferAttribute(new Float32Array(ND*4),4),quad=new THREE.PlaneGeometry(2,2).rotateX(-Math.PI/2);quad.setAttribute('d',info);
  const stains=new THREE.InstancedMesh(quad,new THREE.ShaderMaterial({transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-6,polygonOffsetUnits:-12,uniforms:{tB:pic('blood_splat.webp'),uT:time},
    vertexShader:'attribute vec4 d;uniform float uT;varying vec2 u;varying float dry;varying vec3 w;varying mat3 B;void main(){float a=uT-d.y;vec2 t=vec2(mod(d.x,2.),1.-floor(d.x/2.));u=(uv*.98+.01+t)*.5;dry=smoothstep(8.,70.,a);float g=mix(.35,1.,1.-exp(-a/d.z));vec4 p=instanceMatrix*vec4(position*vec3(g,1.,g),1.);w=p.xyz;B=mat3(normalize(instanceMatrix[0].xyz),normalize(instanceMatrix[1].xyz),normalize(instanceMatrix[2].xyz));gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader:LIGHT+'varying vec2 u;varying float dry;varying vec3 w;varying mat3 B;void main(){vec3 t=texture2D(tB,u).rgb;float a=smoothstep(.1,.32,t.b);if(a<.02)discard;vec2 n=(t.rg*2.-1.)*(1.-dry*.5);vec3 v=cameraPosition-w;float far=length(v);v/=far;vec3 N=normalize(B*vec3(n.x*1.3,1.,-n.y*1.3));gl_FragColor=vec4(wet(N,v,smoothstep(.3,.95,t.b),dry),a*mix(.94,.8,dry)*smoothstep(70.,45.,far));'+END}),ND);
  stains.frustumCulled=false;stains.count=0;stains.renderOrder=1;scene.add(stains);let si=0,sn=0;
  function stain(p,n,r,tile,grow=.05,face=null){const X=S.set(1,0,0);if(face){X.copy(face).addScaledVector(n,-face.dot(n));if(X.lengthSq()<1e-4)X.set(1,0,0);X.normalize()}else X.set(Math.cos(tile*7+p.x*9),0,Math.sin(p.z*13)).addScaledVector(n,-X.dot(n)).normalize();
    const Z=D.crossVectors(X,n).normalize();M.makeBasis(X.clone().multiplyScalar(r),n,Z.multiplyScalar(r));M.setPosition(p.x+n.x*.022,p.y+n.y*.022,p.z+n.z*.022);
    stains.setMatrixAt(si,M);info.setXYZW(si,tile,time.value,grow,0);si=(si+1)%ND;sn=Math.min(ND,sn+1);stains.count=sn;stains.instanceMatrix.needsUpdate=info.needsUpdate=true}
  const ground=(x,z,e=.3)=>V(height(x-e,z)-height(x+e,z),2*e,height(x,z-e)-height(x,z+e)).normalize();

  /* ---------- the splash: sixteen pictures played once, always facing you ---------- */
  const NB=12,fr=new THREE.InstancedBufferAttribute(new Float32Array(NB*2),2),card=new THREE.PlaneGeometry(2,2);card.setAttribute('f',fr);const bursts=Array.from({length:NB},()=>({t:9,p:V(),r:1,a:0,v:V()}));let bi=0;
  const splash=new THREE.InstancedMesh(card,new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{tB:pic('blood_burst.webp')},
    vertexShader:'attribute vec2 f;varying vec2 u;varying float fr;varying vec2 rot;varying vec3 vv;void main(){u=uv;fr=f.x;rot=vec2(cos(f.y),sin(f.y));vec4 c=viewMatrix*vec4(instanceMatrix[3].xyz,1.);vec2 q=position.xy*instanceMatrix[0].x;c.xy+=vec2(q.x*rot.x-q.y*rot.y,q.x*rot.y+q.y*rot.x);vv=-c.xyz;gl_Position=projectionMatrix*c;}',
    fragmentShader:LIGHT+'varying vec2 u;varying float fr;varying vec2 rot;varying vec3 vv;vec3 at(float i){return texture2D(tB,(u*.98+.01+vec2(mod(i,4.),3.-floor(i/4.)))*.25).rgb;}void main(){if(fr>15.)discard;vec3 t=mix(at(floor(fr)),at(floor(fr)+1.),fract(fr));float a=smoothstep(.08,.3,t.b);if(a<.02)discard;vec2 n=t.rg*2.-1.;n=vec2(n.x*rot.x-n.y*rot.y,n.x*rot.y+n.y*rot.x);vec3 N=normalize((vec4(n,sqrt(max(.05,1.-dot(n,n))),0.)*viewMatrix).xyz),v=normalize((vec4(vv,0.)*viewMatrix).xyz);gl_FragColor=vec4(wet(N,v,smoothstep(.3,.9,t.b)*.8,0.),a);'+END}),NB);
  splash.frustumCulled=false;splash.renderOrder=5;scene.add(splash);

  /* ---------- drops: stretched along their flight, each leaves a mark where it lands ---------- */
  const N=touch?150:420,drops=Array.from({length:N},()=>({on:false,p:V(),v:V(),r:.01}));let di=0;
  const red=new THREE.MeshPhongMaterial({color:'#8f0f09',emissive:'#2a0201',specular:'#ffe2c8',shininess:110}),beads=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,1),red,N);beads.frustumCulled=false;beads.count=0;scene.add(beads);
  function spray(p,dir,n,speed,spread){for(let i=0;i<n;i++){const d=drops[di=(di+1)%N];d.on=true;d.p.copy(p).add(T.set(rr(-.05,.05),rr(-.05,.05),rr(-.05,.05)));d.r=.006+.02*Math.random()**2.5;d.v.copy(dir).multiplyScalar(speed*rr(.25,1.1)).add(T.set(rr(-1,1),rr(-.5,1.3),rr(-1,1)).multiplyScalar(spread))}}

  /* ---------- lumps ---------- */
  const flesh=new THREE.MeshPhongMaterial({vertexColors:true,specular:'#ffd9c0',shininess:70}),plain=new THREE.IcosahedronGeometry(.055,1);plain.setAttribute('color',new THREE.BufferAttribute(new Float32Array(plain.attributes.position.count*3).fill(0).map((_,i)=>i%3?.01:.24),3));
  const PER=touch?9:18,kinds=Array.from({length:4},()=>{const m=new THREE.InstancedMesh(plain,flesh,PER);m.count=0;m.frustumCulled=false;m.receiveShadow=true;scene.add(m);return m}),lumps=[];let li=0;
  function chunks(p,dir,n,speed){for(let i=0;i<n;i++){const id=li++%(PER*4);let g=lumps[id];if(!g)lumps[id]=g={k:id%4,i:id>>2,p:V(),v:V(),q:new THREE.Quaternion(),w:V()};g.p.copy(p);g.v.copy(dir).multiplyScalar(speed*rr(.3,1)).add(T.set(rr(-1.6,1.6),rr(1,3.2),rr(-1.6,1.6)));g.w.set(rr(-12,12),rr(-12,12),rr(-12,12));g.s=rr(.75,1.25);g.rest=0;g.marks=0;kinds[g.k].count=Math.max(kinds[g.k].count,g.i+1)}}

  /* a blow: where, which way, and how hard from 0 to 1 */
  function hit(p,dir,power){const d=V().copy(dir).setY(0);d.lengthSq()>1e-6?d.normalize():d.set(0,0,1);
    const b=bursts[bi=(bi+1)%NB];b.t=0;b.p.copy(p);b.r=.45+.55*power;b.a=rr(-.6,.6);b.v.copy(d).multiplyScalar(.9);spray(p,d.clone().setY(.35),Math.round((touch?14:28)+power*(touch?30:70)),3.2+2.6*power,.9+power);
    // the spray behind the wound marks whatever is there
    const s=sweep(p.clone(),d.clone().setY(-.55).multiplyScalar(2.6),.03);if(s)stain(s.p.clone().addScaledVector(s.n,-.03),s.n,.35+.45*power,2,.06,d.clone().applyAxisAngle(UP,-.9))}
  const pool=(p,r)=>stain(V(p.x,height(p.x,p.z),p.z),ground(p.x,p.z,r*.7),r,3,4.5);
  function drip(p,r=.12){const y=height(p.x,p.z);if(p.y-y<3)stain(V(p.x+rr(-.1,.1),y,p.z+rr(-.1,.1)),ground(p.x,p.z),r*rr(.6,1.3),Math.random()<.5?0:1)}

  /* ---------- torn ends: raw flesh with the bone showing. Drawn afresh every frame by whoever has them ---------- */
  const NK=touch?40:90,capF=new THREE.InstancedMesh(plain,flesh,NK),capB=new THREE.InstancedMesh(new THREE.CylinderGeometry(1,.9,1,9),new THREE.MeshPhongMaterial({color:'#d9c6a0',specular:'#ffffff',shininess:60}),NK);for(const m of[capF,capB]){m.count=0;m.frustumCulled=false;m.receiveShadow=true;scene.add(m)}let nk=0;
  function cap(p,dir,r,bone=true){if(nk>=NK)return;Q.setFromUnitVectors(UP,T.copy(dir).normalize());capF.setMatrixAt(nk,M.compose(p,Q,S.set(r*13,r*8,r*13)));const l=bone?r*1.1:.0001;capB.setMatrixAt(nk,M.compose(T.multiplyScalar(r*.75).add(p),Q,S.set(bone?r*.3:.0001,l,bone?r*.3:.0001)));nk++}
  /* blood pumping out of a torn end, weaker with every beat */
  const jets=[];function jet(at,secs=7){jets.push({at,t:0,secs});if(jets.length>8)jets.shift()}
  function runJets(dt){for(const j of [...jets]){j.t+=dt;const a=j.t<j.secs&&j.at();if(!a){jets.splice(jets.indexOf(j),1);continue}const left=1-j.t/j.secs,beat=Math.max(0,Math.sin(j.t*8.5))**2;if(Math.random()<dt*70*beat*(.3+left))spray(a.p,a.d,touch?1:3,1+3*left*beat,.35);if(Math.random()<dt*3)drip(a.p,.16)}}
  /* ---------- guts: a wet rope that stays tied to the belly and trails behind ---------- */
  const NG=5,LG=touch?15:24,tube=new THREE.InstancedMesh(new THREE.SphereGeometry(1,10,8),new THREE.MeshPhongMaterial({color:'#8c3a34',specular:'#ffd9c8',shininess:95}),NG*LG),ropes=[];tube.frustumCulled=false;tube.castShadow=tube.receiveShadow=true;tube.count=0;scene.add(tube);tube.setColorAt(0,new THREE.Color());
  function guts(at,dir){const a=at();if(!a)return;const r={at,t:0,still:0,pts:[]};for(let i=0;i<LG;i++){const p=a.clone().addScaledVector(dir,i*.012).add(T.set(rr(-.03,.03),rr(-.03,.03),rr(-.03,.03)));r.pts.push({p,o:p.clone().addScaledVector(dir,-rr(.02,.05)*(i/LG))})}ropes.push(r);if(ropes.length>NG)ropes.shift()}
  function runGuts(dt){const h=Math.min(dt,.03);for(const r of [...ropes]){const a=r.at();if(!a){ropes.splice(ropes.indexOf(r),1);continue}if(r.pts[0].p.distanceToSquared(a)>4e-4)r.still=0;if(r.still>1)continue;r.t+=dt;let mv=0;
      for(const q of r.pts){T.copy(q.p).sub(q.o).multiplyScalar(.97).clampLength(0,.12);q.o.copy(q.p);q.p.add(T);q.p.y-=9.8*h*h}
      for(let k=0;k<8;k++){r.pts[0].p.copy(a);for(let i=1;i<LG;i++){const A=r.pts[i-1].p,B=r.pts[i].p,v=T.copy(B).sub(A),l=v.length()||1e-4,f=(l-.062)/l*.5;if(i>1)A.addScaledVector(v,f);B.addScaledVector(v,i>1?-f:-2*f)}
        for(let i=2;i<LG;i++){const A=r.pts[i-2].p,B=r.pts[i].p,v=T.copy(B).sub(A),l=v.length()||1e-4;if(l<.075){const f=(l-.075)/l*.5;A.addScaledVector(v,f);B.addScaledVector(v,-f)}}}
      for(const q of r.pts){const y=height(q.p.x,q.p.z)+.035;if(q.p.y<y){q.p.y=y;q.o.lerp(q.p,.6)}mv=Math.max(mv,q.p.distanceToSquared(q.o))}r.still=mv<4e-6?r.still+dt:0;if(r.t<3&&Math.random()<dt*5)drip(r.pts[(Math.random()*LG)|0].p,.13)}
    let n=0;for(const r of ropes)for(let i=0;i<LG;i++){const p=r.pts[i].p,b=r.pts[Math.min(LG-1,i+1)].p,a=r.pts[Math.max(0,i-1)].p;T.copy(b).sub(a);const w=.032+.007*Math.sin(i*1.9);tube.setMatrixAt(n,M.compose(p,Q.setFromUnitVectors(UP,T.normalize()),S.set(w,.05,w)));tube.setColorAt(n++,tint.setRGB(1,.8+.35*Math.sin(i*2.7),.8+.3*Math.sin(i*2.7)))}
    tube.count=n;tube.visible=n>0;if(n)tube.instanceMatrix.needsUpdate=tube.instanceColor.needsUpdate=true}
  const tint=new THREE.Color();
  const begin=()=>{nk=0},end=()=>{for(const m of[capF,capB]){m.count=nk;m.visible=nk>0;if(nk)m.instanceMatrix.needsUpdate=true}};
  function update(dt){time.value+=dt;runJets(dt);runGuts(dt);let n=0;
    for(const d of drops)if(d.on){d.v.y-=9.8*dt;d.p.addScaledVector(d.v,dt);const h=dist(d.p.x,d.p.y,d.p.z);
      if(h<.015){d.on=false;if(d.r>.0085||Math.random()<.3){const k=d.p.y-height(d.p.x,d.p.z)<.12?ground(d.p.x,d.p.z):normalAt(d.p);stain(d.p.clone().addScaledVector(k,-h),k,d.r*rr(5,10),Math.random()<.5?0:1)}continue}
      if(d.p.y<-80){d.on=false;continue}
      const v=d.v.length();M.compose(d.p,Q.setFromUnitVectors(UP,T.copy(d.v).divideScalar(v||1)),S.set(d.r,d.r*(1+v*.45),d.r));beads.setMatrixAt(n++,M)}
    beads.count=n;beads.visible=n>0;if(n)beads.instanceMatrix.needsUpdate=true;
    let live=0;bursts.forEach((b,i)=>{b.t+=dt;if(b.t<.55){live++;b.p.addScaledVector(b.v,dt)}fr.setXY(i,b.t/.5*15,b.a);M.makeScale(b.r,b.r,b.r);M.setPosition(b.p);splash.setMatrixAt(i,M)});splash.visible=live>0;if(live)splash.instanceMatrix.needsUpdate=fr.needsUpdate=true;
    const moved=new Set();for(const g of lumps)if(g&&g.rest<.5){g.v.y-=9.8*dt;g.p.addScaledVector(g.v,dt);const h=dist(g.p.x,g.p.y,g.p.z)-.032;
      if(h<0){const k=normalAt(g.p),v=g.v.dot(k);g.p.addScaledVector(k,-h);if(v<0){g.v.addScaledVector(k,-1.3*v).multiplyScalar(.55);g.w.multiplyScalar(.5)}if(g.marks<3&&v<-.8){g.marks++;stain(g.p.clone().addScaledVector(k,-.032),k,rr(.1,.24),g.marks%2)}}
      g.rest=g.v.lengthSq()<.06&&h<.01?g.rest+dt:0;const w=g.w.length();if(w>.01)g.q.premultiply(Q2.setFromAxisAngle(T.copy(g.w).divideScalar(w),w*dt));
      kinds[g.k].setMatrixAt(g.i,M.compose(g.p,g.q,S.setScalar(g.s)));moved.add(g.k)}
    for(const k of moved)kinds[k].instanceMatrix.needsUpdate=true}
  return{cap,jet,guts,begin,end,get ropes(){return ropes},hit,spray,chunks,pool,drip,stain,update,shapes(list){list.forEach((g,i)=>kinds[i].geometry=g);capF.geometry=list[0]},get stains(){return sn}}
}
