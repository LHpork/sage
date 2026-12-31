/* Breaking things for materials. Every tree, rock, aloe and log has its own toughness, pays out once when it gives way, and is then gone for good.
   Trees topple and leave a stump, rocks burst into rubble. What is gone is kept in the browser. */
export function create(c){
  const {THREE,V,scene,look,height,dist,normalAt,trees,rocks,cones,leaves,props,grid,solid,unsolid,shadows,sound,touch,hands}=c,{clamp}=THREE.MathUtils;
  const rr=(a,b)=>a+Math.random()*(b-a),UP=V(0,1,0),SAVE='stone-age-gorilla-gone',M=new THREE.Matrix4(),M2=new THREE.Matrix4(),Q=new THREE.Quaternion(),S=V(),T=V(),ZERO=new THREE.Matrix4().makeScale(0,0,0),K=new THREE.Color();
  const byId=new Map(),idOf=new Map();[[trees,'t'],[rocks,'r'],[props,'p']].forEach(([l,k])=>l.forEach((s,i)=>{byId.set(k+i,s);idOf.set(s,k+i)}));
  const isTree=s=>s.h!==undefined,isRock=s=>!!s.rock,mean=s=>Math.cbrt(s.s.x*s.s.y*s.s.z);
  /* blows needed with bare fists, and what it pays */
  const tough=s=>Math.round(isTree(s)?20+s.h*1.2:isRock(s)?clamp(24+mean(s)*10,28,120):s.kind=='log'?26:14+s.size*2);
  const pays=s=>isTree(s)?(s.h<12?2:s.h<20?3:6):isRock(s)?(mean(s)<1.2?1:mean(s)<2.2?2:mean(s)<4?4:8):s.kind=='log'?2:s.size>3.2?2:1;
  const left=new Map(),gone=new Set(),lent=new Set();   // lent: broken by other players, so not kept in your own save

  /* ---------- taking something out of the world ---------- */
  const partsOf=s=>isTree(s)?[...cones.filter(k=>k.tree==s),...leaves.filter(l=>l[2]==s)]:isRock(s)?[s]:[s,s.cone];
  function pieces(s){const l=[];for(const o of partsOf(s)){if(look.trunks.parent&&o.ab)l.push({m:look.trunks,i:cones.indexOf(o),o,near:0});if(look.leaves.parent&&Array.isArray(o))l.push({m:look.leaves,i:leaves.indexOf(o),o,near:0});if(look.rocks.parent&&o.rock)l.push({m:look.rocks,i:rocks.indexOf(o),o,near:0});for(const r of o.on||[])l.push({...r,o})}return l}
  function hide(s){for(const r of pieces(s))if(r.n){r.m.geometry.index.array.fill(0,r.i,r.i+r.n);r.m.geometry.index.needsUpdate=true}else{r.m.setMatrixAt(r.i,ZERO);r.m.instanceMatrix.needsUpdate=true}}
  function clear(list){const dead=new Set();for(const s of list){if(isTree(s))for(const k of cones){if(k.tree==s)dead.add(k)}else dead.add(isRock(s)?s:s.cone)}for(const[k,l]of grid)if(l.some(s=>dead.has(s)))grid.set(k,l.filter(s=>!dead.has(s)))}

  /* ---------- stumps ---------- */
  const NS=400,bark=new THREE.CylinderGeometry(1,1.35,1,14,1,true).translate(0,.5,0);bark.setAttribute('color',new THREE.BufferAttribute(new Float32Array(bark.attributes.position.count*3).fill(.62),3));
  const top=new THREE.CircleGeometry(1,28).rotateX(-Math.PI/2);{const g=new THREE.RingGeometry(0,1,28,9).rotateX(-Math.PI/2),p=g.attributes.position,k=[];for(let i=0;i<p.count;i++){const r=Math.hypot(p.getX(i),p.getZ(i)),ring=Math.round(r*9)%2?1:.72,e=r>.93?.4:1;k.push(.62*ring*e,.43*ring*e,.23*ring*e)}g.setAttribute('color',new THREE.Float32BufferAttribute(k,3));top.copy(g)}
  const cut=new THREE.MeshLambertMaterial({vertexColors:true}),mk=(g,m,n)=>{const o=new THREE.InstancedMesh(g,m,n);o.setColorAt(0,K.set('#fff'));o.count=0;o.frustumCulled=false;o.castShadow=o.receiveShadow=true;scene.add(o);return o};
  const stumpB=mk(bark,look.bark,NS),stumpT=mk(top,cut,NS);let ns=0;const CUT=.42;
  const trunkOf=s=>cones.find(k=>k.tree==s&&k.kind=='trunk');
  function stump(s){const t=trunkOf(s),i=ns++%NS,y=height(s.x,s.z),r=t.r0*1.02;M.compose(T.set(s.x,y-.25,s.z),Q.identity(),S.set(r,CUT+.25,r));stumpB.setMatrixAt(i,M);stumpB.setColorAt(i,K.set('#a08468'));M.compose(T.set(s.x,y+CUT,s.z),Q.identity(),S.set(r,1,r));stumpT.setMatrixAt(i,M);stumpT.setColorAt(i,K.set('#fff'));
    for(const o of[stumpB,stumpT]){o.count=Math.min(NS,ns);o.instanceMatrix.needsUpdate=o.instanceColor.needsUpdate=true}solid(V(s.x,y-.2,s.z),V(s.x,y+CUT-r*.5,s.z),r)}

  /* ---------- toppling ---------- */
  const pole=new THREE.CylinderGeometry(.45,1,1,18,10,true).translate(0,.5,0);pole.setAttribute('color',new THREE.BufferAttribute(new Float32Array(pole.attributes.position.count*3).fill(.9),3));   // a trunk without its roots
  const falls=[];
  function topple(s,dir){const tree=isTree(s),t=tree?trunkOf(s):s.cone,y=height(s.x,s.z)+(tree?CUT:0),g=new THREE.Group(),L=Math.sqrt(t.l2),off=tree?CUT+.3:0;g.position.set(s.x,y,s.z);
    for(const r of pieces(s)){if(r.near>0||r.o.kind=='root')continue;r.m.getMatrixAt(r.i,M);if(tree&&r.o.kind=='trunk'){M.decompose(T,Q,S);T.addScaledVector(V(0,1,0).applyQuaternion(Q),off);S.y*=1-off/L;M.compose(T,Q,S)}
      const o=new THREE.InstancedMesh(tree&&r.o.kind=='trunk'?pole:r.m.geometry,r.m.material,1);o.setMatrixAt(0,M2.makeTranslation(-s.x,-y,-s.z).multiply(M));if(r.m.instanceColor){r.m.getColorAt(r.i,K);o.setColorAt(0,K)}o.castShadow=o.receiveShadow=true;o.frustumCulled=false;g.add(o)}
    if(tree){const o=new THREE.Mesh(top,cut);o.rotation.x=Math.PI;o.scale.set(t.r0*.99,1,t.r0*.99);g.add(o)}
    scene.add(g);const d=dir.clone().setY(0);d.lengthSq()>1e-6?d.normalize():d.set(1,0,0);falls.push({g,s,tree,d,axis:V().crossVectors(UP,d),L:L-off,r:t.r1,a:.03,w:tree?.12:.6,t:0,down:false,wood:null});if(falls.length>7)drop(falls[0]);if(tree)sound('timber',g.position)}
  function drop(f){falls.splice(falls.indexOf(f),1);scene.remove(f.g);f.g.traverse(o=>{if(o.isInstancedMesh)o.dispose()});if(f.wood)unsolid(f.wood);shadows()}
  const along=(f,k)=>f.g.position.clone().addScaledVector(f.d,Math.sin(f.a)*f.L*k).addScaledVector(UP,Math.cos(f.a)*f.L*k);
  function fall(f,dt){f.t+=dt;if(f.down){const rest=f.tree?22:9;if(f.t>rest){if(f.wood){unsolid(f.wood);f.wood=null}f.g.position.y-=dt*(f.tree?.35:.15);if(f.t>rest+5)drop(f)}return}
    const steps=Math.max(1,Math.ceil(dt/.012)),h=dt/steps;for(let i=0;i<steps;i++){f.w+=Math.sin(f.a)*(f.tree?26:30)/Math.max(f.L,1.5)*h;f.a+=f.w*h;
      const hit=f.a>2.5||f.a>.5&&[.35,.6,.85,1].some(k=>{const p=along(f,k);return p.y-f.r-height(p.x,p.z)<.02});
      if(hit){f.a-=f.w*h;if(f.w>.35&&!f.hit){f.hit=true;land(f);f.w*=-.13}else if(f.w>0){f.down=true;f.t=0;f.g.quaternion.setFromAxisAngle(f.axis,f.a);if(f.tree)f.wood=solid(along(f,.03),along(f,.97),f.r*1.3);shadows();return}}}
    f.g.quaternion.setFromAxisAngle(f.axis,f.a);if((f.sh=(f.sh||0)+dt)>.09){f.sh=0;shadows()}}
  function land(f){if(!f.tree){sound('chest',f.g.position,.7);return}const life=c.life();sound('crash',along(f,.6));for(let k=.15;k<1;k+=.14){const p=along(f,k);life?.puff(p,6);chip(p,'wood',3)}
    // anything standing under it is crushed
    if(life&&!life.net?.guest)for(const n of [...life.list])if(n.mode!='dead')for(let k=.08;k<=1;k+=.04){const p=along(f,k);if(Math.hypot(p.x-n.p.x,p.z-n.p.z)<1&&Math.abs(p.y-n.p.y)<2.2){life.strike(n,400,f.d,n.p.clone().setY(n.p.y+.8));break}}}

  /* ---------- rubble and chips ---------- */
  const lump=new THREE.IcosahedronGeometry(1,2);{const p=lump.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),k=.86+.16*Math.sin(x*4+y*3)+.13*Math.sin(z*5-x*2.6)-.1*Math.sin(y*6+z*3);p.setXYZ(i,x*k,y*k,z*k)}lump.computeVertexNormals();lump.setAttribute('color',new THREE.BufferAttribute(new Float32Array(p.count*3).fill(.8),3))}
  const NR=touch?50:110,rub=mk(lump,look.stone,NR),bits=[];let bi=0;
  const NC=90,chipM=mk(new THREE.BoxGeometry(.09,.02,.04),new THREE.MeshLambertMaterial(),NC),chips=[];let ci=0;
  function chip(p,what,n){for(let i=0;i<n;i++){const j=ci++%NC;chips[j]={p:p.clone(),v:V(rr(-1.8,1.8),rr(.6,3),rr(-1.8,1.8)),w:rr(-14,14),a:rr(0,6),t:0,s:rr(.5,1.4)};chipM.setColorAt(j,K.set(what=='wood'?'#c79a62':what=='stone'?'#8f877b':'#7d8f4a').multiplyScalar(rr(.7,1.1)));chipM.instanceColor.needsUpdate=true}}
  function burst(s,dir){const m=mean(s),n=Math.round(clamp(9+m*7,12,touch?28:55));for(let i=0;i<n;i++){const j=bi++%NR,a=rr(0,6.283),q=Math.sqrt(Math.random())*.75,r=clamp(m*rr(.12,.36),.09,1.5),x=s.p.x+Math.cos(a)*q*s.s.x,z=s.p.z+Math.sin(a)*q*s.s.z,y=Math.max(height(x,z)+r,s.p.y+rr(-.6,.8)*s.s.y*Math.sqrt(1-q*q));
      bits[j]={p:V(x,y,z),v:V(rr(-1,1),rr(0,1.5),rr(-1,1)).multiplyScalar(1+m*.25).addScaledVector(dir,rr(0,1.2)),q:new THREE.Quaternion().random(),w:V(rr(-5,5),rr(-5,5),rr(-5,5)),r,k:V(rr(.7,1.2),rr(.6,1),rr(.7,1.2)),t:rr(0,3),rest:0};rub.setColorAt(j,K.set('#94897b').multiplyScalar(rr(.75,1.1)))}
    rub.instanceColor.needsUpdate=true;const life=c.life();for(let i=0;i<8;i++)life?.puff(V(s.p.x+rr(-.6,.6)*s.s.x,Math.max(s.p.y,height(s.p.x,s.p.z))+rr(0,.6)*s.s.y,s.p.z+rr(-.6,.6)*s.s.z),6);sound('rubble',s.p,m>3?.7:1)}
  let still=true;
  function runBits(dt){let live=0;bits.forEach((b,i)=>{if(!b)return;b.t+=dt;if(b.t>17){bits[i]=null;rub.setMatrixAt(i,ZERO);live++;return}live++;
      if(b.rest<.5){b.v.y-=9.8*dt;b.p.addScaledVector(b.v,dt);const y=height(b.p.x,b.p.z)+b.r*.6;if(b.p.y<y){b.p.y=y;const n=T.set(height(b.p.x-.3,b.p.z)-height(b.p.x+.3,b.p.z),.6,height(b.p.x,b.p.z-.3)-height(b.p.x,b.p.z+.3)).normalize(),v=b.v.dot(n);if(v<0)b.v.addScaledVector(n,-1.25*v);b.v.multiplyScalar(.72);b.w.multiplyScalar(.7);b.rest=b.v.lengthSq()<.3?b.rest+dt:0}const w=b.w.length();if(w>.05)b.q.premultiply(Q.setFromAxisAngle(T.copy(b.w).divideScalar(w),w*dt))}
      const k=clamp((17-b.t)/3,0,1);rub.setMatrixAt(i,M.compose(T.copy(b.p).setY(b.p.y-(1-k)*b.r*1.6),b.q,S.copy(b.k).multiplyScalar(b.r)))});
    rub.count=bits.length;rub.visible=live>0;if(live)rub.instanceMatrix.needsUpdate=true;let on=0;
    chips.forEach((b,i)=>{b.t+=dt;if(b.t<1.6){on++;b.v.y-=9.8*dt;b.p.addScaledVector(b.v,dt);const y=height(b.p.x,b.p.z)+.02;if(b.p.y<y){b.p.y=y;b.v.set(0,0,0);b.w=0}b.a+=b.w*dt}M.compose(b.p,Q.setFromAxisAngle(T.set(.6,.5,.62),b.a),S.setScalar(b.t<1.3?b.s:Math.max(0,b.s*(1.6-b.t)/.3)));chipM.setMatrixAt(i,M)});chipM.count=chips.length;chipM.visible=on>0;if(on)chipM.instanceMatrix.needsUpdate=true}

  /* the notch that grows where a tree is being hit */
  const gashes=new Map(),gashG=new THREE.SphereGeometry(1,14,10),gashM=new THREE.MeshLambertMaterial({color:'#8f6638'});
  function notch(s,p,k){let g=gashes.get(s);const t=trunkOf(s);if(!t)return;if(!g){g=new THREE.Mesh(gashG,gashM);const h=clamp((p.y-t.a.y)/Math.sqrt(t.l2),0,1),mid=t.a.clone().addScaledVector(t.ab,h),r=t.r0+(t.r0*.45-t.r0)*h,d=p.clone().sub(mid).setY(0).normalize();if(!d.lengthSq())return;g.position.copy(mid).addScaledVector(d,r*.89);g.quaternion.setFromUnitVectors(V(0,0,1),d);g.userData.r=r;g.receiveShadow=true;scene.add(g);gashes.set(s,g);if(gashes.size>10){const[k0,g0]=gashes.entries().next().value;scene.remove(g0);gashes.delete(k0)}}
    const r=g.userData.r;g.scale.set(r*(.16+.3*k),r*(.1+.35*k),r*.17)}

  function smash(s,dir){const g=gashes.get(s);if(g){scene.remove(g);gashes.delete(s)}
      if(isRock(s))burst(s,dir);else if(s.kind!='log')topple(s,dir);else{for(let k=0;k<1;k+=.12)chip(s.a.clone().lerp(s.b,k),'wood',5);sound('crash',V(s.x,height(s.x,s.z),s.z))}
      hide(s);clear([s]);if(isTree(s))stump(s);for(const h of hands)if(h.on&&dist(h.p.x,h.p.y,h.p.z)>.3)h.on=false;shadows()}
  /* one blow. Gives back how much came out if it broke, otherwise null */
  const api={net:null,part:0,get gone(){return gone},tough,pays,id:s=>idOf.get(s),falls,bits,
    hit(s,what,power,p,dir){api.part=0;if(!s||s.fixed||gone.has(s))return null;const all=tough(s),l=(left.get(s)??all)-power;chip(p,what,isTree(s)?5:6);
      if(l>0){left.set(s,l);api.part=1-l/all;if(isTree(s))notch(s,p,api.part);return null}
      left.delete(s);api.part=1;gone.add(s);keep();smash(s,dir);api.net?.broke(idOf.get(s),dir);return pays(s)},
    /* another player broke it, or had broken it before you met */
    theirs(id,dir){const s=byId.get(id);if(!s||s.fixed||gone.has(s))return;gone.add(s);lent.add(s);left.delete(s);if(dir)smash(s,dir);else{hide(s);clear([s]);if(isTree(s))stump(s);shadows()}},ids:()=>[...gone].map(s=>idOf.get(s)),
    update(dt){for(const f of [...falls])fall(f,dt);runBits(dt)},
    /* the detailed scenery arrives later, so take the missing things out of that too */
    sync(){for(const s of gone)hide(s)}};
  const keep=()=>{try{localStorage.setItem(SAVE,JSON.stringify([...gone].filter(s=>!lent.has(s)).map(s=>idOf.get(s))))}catch{}};
  try{const l=JSON.parse(localStorage.getItem(SAVE)||'[]');if(Array.isArray(l))for(const k of l){const s=byId.get(k);if(s&&!s.fixed)gone.add(s)}}catch{}
  if(gone.size){clear([...gone]);api.sync();for(const s of gone)if(isTree(s))stump(s)}
  return api}
