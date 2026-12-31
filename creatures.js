/* Other gorillas and raptors: what they want, how they move, fighting, and their sounds.
   index.html owns the player. graphics.js later swaps the plain shapes for the sculpted ones through dress(). */
export function create(c){
  const {THREE,V,scene,P,rig,height,dist,normalAt,bend,sweep,headPos,hands,sound,CRATER,WATER,VOLCANO,LAKES,STONES,PILLARS,GROVE,gore}=c, {clamp,lerp,smoothstep}=THREE.MathUtils;
  const rr=(a,b)=>a+Math.random()*(b-a), UP=V(0,1,0), ease=(r,dt)=>1-Math.exp(-r*dt), wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));

  /* ---------- who lives where ---------- */
  const KIND={
    ape:{hp:100,walk:1.3,run:5.4,see:15,leash:55,reach:1.55,wind:.42,rest:1.15,hurt:13,r:.5,mid:.75,tall:1.3},
    raptor:{hp:60,walk:1.6,run:7,see:26,leash:80,reach:1.75,wind:.34,rest:1.3,hurt:9,r:.5,mid:.95,tall:1.6}};
  const list=[];
  const wet=(x,z)=>{const h=height(x,z);return Math.hypot(x,z)>425||Math.hypot(x-VOLCANO.x,z-VOLCANO.z)<34||Math.hypot(x-CRATER.x,z-CRATER.z)<20&&h<WATER+.15||LAKES.some(l=>h<l.y+.05&&Math.hypot(x-l.x,z-l.z)<l.r*1.4)};
  const free=(x,z)=>!wet(x,z)&&dist(x,height(x,z)+.75,z)>.55&&Math.hypot(height(x+1,z)-height(x-1,z),height(x,z+1)-height(x,z-1))<1.6;
  const near=(x,z,r)=>{for(let i=0;i<60;i++){const a=rr(0,6.283),q=Math.sqrt(Math.random())*r*(1+i/30),u=x+Math.cos(a)*q,v=z+Math.sin(a)*q;if(free(u,v))return[u,v]}return[x,z]};
  let uid=0;function add1(kind,side,x,z,r,u,v,i){const K=KIND[kind],n={id:++uid,tg:0,kind,K,side,home:[x,z],r,p:V(u,height(u,v),v),yaw:rr(0,6.28),v:0,ph:Math.random(),hp:K.hp,s:kind=='ape'?(i?rr(.84,1):1.08):rr(.9,1.08),mode:'calm',t:rr(0,4),goal:null,cool:0,angry:0,peace:0,flash:0,show:0,down:0,rear:0,look:0,tw:0,jaw:0,hit:0,arm:0,kick:V(),tone:rr(.85,1.15)};list.push(n);return n}
  function group(kind,side,n,x,z,r=9){for(let i=0;i<n;i++)add1(kind,side,x,z,r,...near(x,z,r),i)}
  group('ape','friend',6,-9,-15,8);group('ape','friend',5,140,-95,10);
  group('ape','rival',3,48,52,7);group('ape','rival',5,GROVE.x+20,GROVE.z+15,16);group('ape','rival',4,STONES.x,STONES.z,13);group('ape','rival',4,PILLARS.x+10,PILLARS.z-20,16);
  group('raptor','hunter',3,LAKES[0].x-40,LAKES[0].z+75,10);group('raptor','hunter',3,LAKES[1].x-50,LAKES[1].z-35,10);group('raptor','hunter',3,15,165,10);group('raptor','hunter',3,-60,-190,12);

  /* ---------- thinking and moving ---------- */
  let hp=100,hurtAt=99,out=0,flash=0;const self=V(),players=[];   // self: this player. me: whoever the animal being thought about is after
  const world={id:0,p:self,out:false,torch:false,active:false};let whom=world;const me=V(),d=V(),tmp=V();
  const fighting=n=>n.mode=='chase'||n.mode=='wind'||n.mode=='rest';
  function set(n,mode,t=0){n.mode=mode;n.t=t;if(mode!='chase'&&mode!='calm')n.goal=null}
  /* is something solid between this animal and the player? */
  function walled(n){for(const k of[.3,.5,.7]){const x=lerp(n.p.x,me.x,k),z=lerp(n.p.z,me.z,k);if(dist(x,Math.max(height(x,z)+.9,lerp(n.p.y+.9,me.y-.1,k)),z)<.05)return true}return false}
  function think(n,dt,active){
    if(n.mode=='dead'){n.show=0;n.flash=0;return}
    const K=n.K,dx=me.x-n.p.x,dz=me.z-n.p.z,far=Math.hypot(dx,dz),rise=me.y-1-n.p.y,toMe=Math.atan2(-dx,-dz),strayed=Math.hypot(n.p.x-n.home[0],n.p.z-n.home[1]);
    n.t-=dt;n.cool-=dt;n.peace-=dt;n.angry-=dt;n.flash=Math.max(0,n.flash-dt*5);n.show-=dt;n.gap=far;active=whom.active;
    let want=0,yaw=n.yaw;const hostile=active&&!whom.out&&n.peace<=0&&(n.side!='friend'||n.angry>0)&&!(n.kind=='raptor'&&api.fires.some(p=>Math.hypot(p.x-me.x,p.z-me.z)<7))&&!(n.kind=='raptor'&&whom.torch&&n.angry<=0);   // raptors fear fire
    if(n.mode=='calm'){
      if(hostile&&far<K.see&&Math.abs(rise)<9){set(n,'warn',n.kind=='ape'?1.7:.7);sound(n.kind=='ape'?'roar':'screech',n.p,n.tone)}
      else if(n.goal){const gx=n.goal[0]-n.p.x,gz=n.goal[1]-n.p.z;yaw=Math.atan2(-gx,-gz);want=K.walk;if(Math.hypot(gx,gz)<1||n.t<0){n.goal=null;n.t=rr(2,8)}}
      else if(far<7&&active)yaw=far>2.5?toMe:n.yaw;
      else if(n.t<0){n.goal=near(n.home[0],n.home[1],n.kind=='ape'?14:28);n.t=20}
    }else if(n.mode=='warn'){yaw=toMe;if(!hostile)set(n,'calm',2);else if(n.t<0)set(n,'chase',12)}
    else if(n.mode=='chase'){yaw=toMe;
      if(!hostile||strayed>K.leash||far>K.see*2.4||n.t<0){n.peace=Math.max(n.peace,5);n.angry=0;n.goal=[...n.home];set(n,'calm',25)}
      else{ // only two may close in at once, the rest circle
        const ahead=list.filter(o=>o!=n&&o.tg==n.tg&&fighting(o)&&o.gap<far).length,ring=ahead<2?K.reach*.72:4.2+ahead*.4;
        if(ahead>=2&&far<ring+1){yaw=toMe+1.25*(n.tone>1?1:-1);want=K.walk*1.6}
        else if(far>ring)want=K.run*clamp((far-ring)/1.5+.25,.25,1);
        if(rise<2.2)n.t=Math.max(n.t,8);
        if(far<K.reach&&Math.abs(rise)<1.7&&n.cool<0&&ahead<2){set(n,'wind',K.wind);n.arm^=1;n.hit=0;if(n.kind=='raptor')sound('hiss',n.p,n.tone)}}
    }else if(n.mode=='wind'){yaw=toMe;if(n.kind=='raptor'&&n.t<.16)want=5;
      if(n.t<0){set(n,'rest',K.rest);n.hit=1;n.cool=K.rest+rr(0,.6);if(far<K.reach+.35&&Math.abs(rise)<1.7&&hostile&&!walled(n)){const v=K.hurt*rr(.8,1.2);n.tg?api.net?.harm(n.tg,v,n):harm(v,n)}}}
    else if(n.mode=='rest'){yaw=toMe;if(far<1.5)want=-1.2;if(n.t<0)set(n,'chase',12)}
    else if(n.mode=='hurt'){if(n.t<0){set(n,'chase',12);n.cool=.25}}
    // turn, walk, and slide round whatever is in the way
    const turn=clamp(wrap(yaw-n.yaw),-1,1)*(n.mode=='hurt'?0:fighting(n)?7:3)*dt;n.yaw+=turn;n.tw+=(turn/Math.max(dt,.001)-n.tw)*ease(5,dt);
    n.v+=(want*(Math.abs(wrap(yaw-n.yaw))>1.2?.3:1)-n.v)*ease(want>n.v?5:8,dt);
    d.set(-Math.sin(n.yaw)*n.v,0,-Math.cos(n.yaw)*n.v).add(n.kick).multiplyScalar(dt);n.kick.multiplyScalar(Math.exp(-4.5*dt));
    let x=n.p.x+d.x,z=n.p.z+d.z;
    for(const o of list)if(o!=n&&o.mode!='dead'){const a=x-o.p.x,b=z-o.p.z,q=Math.hypot(a,b),w=1.15;if(q<w&&q>.01){x+=a/q*(w-q)*.3;z+=b/q*(w-q)*.3}}
    for(const p of api.fires){const a=x-p.x,b=z-p.z,q=Math.hypot(a,b);if(q<1.2&&q>.01){x+=a/q*(1.2-q);z+=b/q*(1.2-q)}}
    n.spike=(n.spike||0)-dt;if(fighting(n)&&n.spike<0)for(const b of api.spikes){const a=n.p.x-b.x,e=n.p.z-b.z,cs=Math.cos(b.yaw),sn=Math.sin(b.yaw),u=a*cs-e*sn,w=a*sn+e*cs;if(Math.abs(u)<1.2&&Math.abs(w)<1.05){n.spike=1.6;strike(n,22,V(sn*Math.sign(w),0,cs*Math.sign(w)),null,-1);break}}
    if(far<.85&&Math.abs(rise)<1.4&&far>.01){x-=dx/far*(.85-far);z-=dz/far*(.85-far)}
    tmp.set(x,height(x,z)+K.mid,z);const gap=dist(tmp.x,tmp.y,tmp.z)-K.r;if(gap<0){const s=normalAt(tmp);if(s.y<.75){const h=Math.hypot(s.x,s.z)||1;x-=s.x/h*gap;z-=s.z/h*gap;const side=n.tone>1?1:-1;x+=-s.z/h*side*Math.abs(n.v)*dt*.5;z+=s.x/h*side*Math.abs(n.v)*dt*.5}}
    if(!wet(x,z)||wet(n.p.x,n.p.z)){n.p.x=x;n.p.z=z}else{n.v=0;if(n.mode=='calm')n.goal=null}
    settle(n,dt,far,toMe)}
  function settle(n,dt,far,toMe){n.p.y+=(height(n.p.x,n.p.z)-n.p.y)*ease(18,dt);
    n.ph=(n.ph+dt*(n.kind=='ape'?.35+Math.abs(n.v)*.32:Math.abs(n.v)*.36))%1;
    n.rear+=((n.kind=='ape'&&n.mode=='warn'?1:0)-n.rear)*ease(6,dt);
    n.look+=((far<20?clamp(wrap(toMe-n.yaw),-1.1,1.1):0)-n.look)*ease(5,dt);
    n.jaw+=((n.mode=='wind'||n.mode=='warn'?1:n.mode=='rest'?0:.12)-n.jaw)*ease(n.mode=='rest'?22:10,dt);
    if(n.kind=='ape'&&n.mode=='warn'&&n.rear>.6){const b=Math.floor(n.t*7);if(b!=n.beat){n.beat=b;sound('chest',n.p,n.tone)}}
  }

  /* ---------- fighting ---------- */
  function harm(v,n){if(out)return;hp-=v;hurtAt=0;flash=1;const q=me.clone().sub(n.p).setY(0).normalize();c.shove(q.multiplyScalar(n.kind=='ape'?4.2:2.6).setY(2.2));sound('smack',me,.8);if(n.kind!='fire'){gore.hit(me.clone().setY(me.y-.35).addScaledVector(q.clone().setY(0).normalize(),-.2),q,.3);sound('squelch',me,1.1)}
    if(hp<=0){hp=0;out=2;for(const o of list)if(!o.tg&&fighting(o)){o.peace=15;o.goal=[...o.home];set(o,'calm',25)}api.net?.fell(q);c.knockedOut(true)}}
  const chestOf=n=>n.head?n.head.clone().setY(n.head.y-.42):n.rag?n.rag.b.p.clone():tmp.set(n.p.x,n.p.y+n.K.mid*n.s,n.p.z).clone();
  /* src: 0 is this player, -1 the world itself, anything else another player */
  function strike(n,power,dir,at,src=0){const mine=src===0,dead=n.mode=='dead',d=dir.clone().setY(0).normalize(),force=clamp(power/75,.2,1),p=at?at.clone():chestOf(n).addScaledVector(d,-.22);
    n.flash=dead?0:.6;gore.hit(p,d,force);sound('squelch',p,n.tone);if(mine)bloody=Math.min(1,bloody+.3);if(!dead&&power>40&&near2(p))c.splat?.(force*.5);if(n.player){n.show=5;api.net?.pvp(n.player,power,d);return true}wound(n,p,force);const guest=api.net?.guest;if(mine&&guest)api.net.strike(n,power,d,p);
    if(dead){if(!guest)api.net?.struck(n,power,d,p,src,false);push(n,p,d,2+power*.05);gore.chunks(p,d,1+(power>45?2:0),2.4);if(near2(p))c.splat?.(force);if(Math.random()<.4+power/200)tear(n,d,p);else if(!n.gutted&&Math.random()<.5)spill(n,d);return true}
    if(guest){n.show=5;return true}
    n.hp-=power;n.show=5;api.net?.struck(n,power,d,p,src,n.hp<=0);n.kick.copy(d).multiplyScalar(2.5+power*.09);n.angry=20;n.peace=0;sound('smack',n.p,n.tone);
    for(const o of list)if(o.side=='rival'&&n.side=='rival'&&o.mode=='calm'&&o.p.distanceTo(n.p)<18)o.peace=0;
    if(n.hp<=0){die(n,p,d,power);return true}
    if(!(n.kind=='ape'&&(n.mode=='wind'||Math.random()<.45))){set(n,'hurt',.38)}else if(n.mode!='wind'){n.arm^=1;n.hit=0;set(n,'wind',n.K.wind)}   // a tough one swings back through the blow
    sound(n.kind=='ape'?'grunt':'screech',n.p,n.tone*1.2);return true}

  /* ---------- wounds, kept in the body's own space so they stay where they were made ---------- */
  let bloody=0;
  function wound(n,p,force){n.spat=Math.min(1,(n.spat||0)+.12+.2*force);if(!n.Q)return;const l=p.clone().sub(n.E).applyQuaternion(n.Q.clone().invert()).divideScalar(n.s),ape=n.kind=='ape',head=Math.random()<.3,r=.07+.09*force;
    if(head){l.set(rr(-.09,.09),rr(-.03,.1),ape?rr(-.08,.05):rr(-.2,-.02));(n.wh??=[]).unshift([l.x,l.y,l.z,r*.75]);n.wh.length=Math.min(2,n.wh.length);return}
    const c=ape?V(rr(-.06,.06),rr(-.5,-.3),.14):V(0,rr(-.05,.05),clamp(l.z,-.62,.1));l.sub(c);if(l.lengthSq()<.001)l.set(0,0,-1);l.normalize().multiplyScalar(ape?.23:.2).add(c);(n.wb??=[]).unshift([l.x,l.y,l.z,r*1.2]);n.wb.length=Math.min(2,n.wb.length)}

  /* ---------- ragdolls: weighted points joined by fixed lengths, solved several times a step ---------- */
  const LINKS={ape:{ // point: radius
      r:{s0:.17,s1:.17,h0:.16,h1:.16,b:.2,hd:.13,e0:.07,e1:.07,w0:.055,w1:.055,k0:.075,k1:.075,f0:.045,f1:.045},
      body:['s0','s1','h0','h1','b'],bones:[['s0','e0'],['s1','e1'],['e0','w0'],['e1','w1'],['h0','k0'],['h1','k1'],['k0','f0'],['k1','f1'],['hd','s0'],['hd','s1']],
      apart:[['s0','w0',.3],['s1','w1',.3],['h0','f0',.2],['h1','f1',.2],['e0','b',.33],['e1','b',.33],['k0','b',.27],['k1','b',.27],['w0','b',.27],['w1','b',.27],['w0','w1',.14],['k0','k1',.16],['f0','f1',.12],['hd','b',.42]],reach:[['hd','b',.57]]},
    raptor:{r:{h0:.13,h1:.13,b:.19,c:.19,n:.08,hd:.07,t:.045,k0:.09,k1:.09,a0:.045,a1:.045,f0:.03,f1:.03},
      body:['h0','h1','b','c','n'],bones:[['h0','k0'],['h1','k1'],['k0','a0'],['k1','a1'],['a0','f0'],['a1','f1'],['hd','n'],['t','b']],
      apart:[['h0','a0',.32],['h1','a1',.32],['k0','f0',.3],['k1','f1',.3],['k0','k1',.2],['f0','f1',.14],['hd','c',.55],['t','c',1.45],['k0','b',.3],['k1','b',.3]],reach:[['hd','c',.98]]}};
  /* a while after a rival or raptor dies, a new one walks in from far off to take its place. Old bodies are cleared once you are well away */
  const BODIES=12;let check=1;
  function newcomers(){if(!api.net?.guest)for(const n of [...list]){if(n.mode!='dead'||n.side=='friend'||n.heir||clock<n.due)continue;const[x,z]=n.home;let spot=null;
      if(Math.hypot(x-me.x,z-me.z)>150)spot=near(x,z,n.r);
      else for(let i=0;i<40&&!spot;i++){const a=rr(0,6.283),q=rr(45,110),u=x+Math.cos(a)*q,v=z+Math.sin(a)*q,far=Math.hypot(u-me.x,v-me.z),side=Math.abs(wrap(Math.atan2(me.x-u,me.z-v)-P.yaw));if(free(u,v)&&far>75&&far<145&&(side>1.3||far>125))spot=[u,v]}
      if(!spot||players.some(q=>Math.hypot(q.p.x-spot[0],q.p.z-spot[1])<50))continue;n.heir=true;const m=add1(n.kind,n.side,x,z,n.r,...spot,Math.random()<.2?0:1);m.goal=near(x,z,n.r);m.yaw=Math.atan2(m.p.x-m.goal[0],m.p.z-m.goal[1]);m.t=90}
    const dead=list.filter(n=>n.mode=='dead');for(let i=0;i<dead.length-BODIES;i++){const n=dead.find(n=>n.far>50&&(n.heir||n.side=='friend'||api.net?.guest)&&!n.cleared);if(!n)break;n.cleared=true;list.splice(list.indexOf(n),1)}}
  function die(n,p,d,power){n.hp=0;n.due=clock+rr(75,140);set(n,'dead');n.goal=null;n.down=1;n.rear=0;n.spat=1;sound('thump',n.p,1);sound(n.kind=='ape'?'grunt':'screech',n.p,.62);gore.chunks(p,d,power>300?16:power>45?8:4,3.6);if(near2(p))c.splat?.(1);gore.hit(p.clone().add(V(0,.15,0)),d,1);
    const J=n.J;if(!J){n.gone=true;return}const L=LINKS[n.kind],P=n.rag={};for(const k in L.r)P[k]={p:J[k].clone(),o:V(),v:V(-Math.sin(n.yaw)*n.v,0,-Math.cos(n.yaw)*n.v),r:L.r[k]*n.s};
    const len=(a,b)=>P[a].p.distanceTo(P[b].p);n.links=[];for(let i=0;i<L.body.length;i++)for(let j=0;j<i;j++)n.links.push([P[L.body[i]],P[L.body[j]],len(L.body[i],L.body[j]),0]);
    for(const[a,b]of L.bones)n.links.push([P[a],P[b],len(a,b),0]);for(const[a,b,l]of L.apart)n.links.push([P[a],P[b],l*n.s,1]);for(const[a,b,l]of L.reach)n.links.push([P[a],P[b],l*n.s,2]);
    n.still=0;n.age=0;n.pooled=false;push(n,p,d,3.2+Math.min(power,110)*.045);
    if(power>300){for(let i=0;i<3;i++)tear(n,d);spill(n,d)}else{if(Math.random()<.4+(power-34)/70)tear(n,d,p);if(Math.random()<.35)spill(n,d)}}
  function push(n,p,d,speed){if(!n.rag)return;n.still=0;n.age=Math.min(n.age,4);for(const k in n.rag){const o=n.rag[k],f=Math.exp(-o.p.distanceToSquared(p)*3.2);o.v.addScaledVector(d,speed*(.25+.9*f));o.v.y+=speed*(.16+.4*f)}}
  const g1=V(),g2=V(),near2=p=>!P.xr&&p.distanceTo(self)<2.3;
  /* ---------- tearing: a limb, head or tail comes away and falls on its own, with raw ends that pump blood ---------- */
  const PART={ape:{e0:['w0'],e1:['w1'],k0:['f0'],k1:['f1'],hd:['hd']},raptor:{k0:['a0','f0'],k1:['a1','f1'],hd:['hd'],t:['t']}};
  function tear(n,d,near=null){const R=n.rag;if(!R)return false;n.cut??={};const all=PART[n.kind],left=Object.keys(all).filter(k=>!n.cut[k]);if(!left.length)return false;
    left.sort((a,b)=>near?R[a].p.distanceToSquared(near)-R[b].p.distanceToSquared(near):Math.random()-.5);const k=left[near&&Math.random()<.5?0:(Math.random()*left.length)|0],s=n.s,own=all[k].map(o=>R[o]),joint=/^[ek]/.test(k)?R[k]:null;
    const base=joint?joint.p.clone():k=='hd'?(n.kind=='ape'?R.hd.p.clone().lerp(mid(R.s0.p,R.s1.p),.5):R.n.p.clone()):R.t.p.clone().sub(R.b.p).setLength(.3*s).add(R.b.p);
    const x={p:base.clone().lerp(own[0].p,.12),o:V(),v:own[0].v.clone(),r:joint?joint.r*.8:.06*s},key='x'+k;R[key]=x;
    n.links=n.links.filter(([a,b])=>own.includes(a)==own.includes(b));n.links.push([x,own[0],x.p.distanceTo(own[0].p),0]);
    const kick=d.clone().multiplyScalar(rr(1.5,3.5)).add(V(rr(-1.5,1.5),rr(2.2,4.2),rr(-1.5,1.5)));for(const o of[x,...own])o.v.add(kick);own[0].v.add(V(rr(-2,2),rr(-1,2),rr(-2,2)));
    n.cut[k]=1;n.still=0;n.age=Math.min(n.age,4);n.links.age=0;gore.hit(base,kick.clone().setY(0),.9);gore.chunks(base,d,3,2.6);sound('squelch',base,.7);sound('smack',base,.6);
    const alive=()=>!n.cleared&&n.rag,from=joint?R[k=='e0'?'s0':k=='e1'?'s1':k=='k0'?'h0':'h1']:null;gore.jet(()=>alive()&&{p:joint?joint.p:k=='hd'?(n.neck||base):(n.tailAt||base),d:(joint?joint.p.clone().sub(from.p):k=='hd'?(n.neck||base).clone().sub(R.b.p):base.clone().sub(R.b.p)).normalize().setY(.55).normalize()},k=='hd'?9:6);return true}
  function spill(n,d){if(!n.rag||n.gutted)return;n.gutted=true;gore.guts(()=>!n.cleared&&n.rag&&(n.belly||n.rag.b.p),d.clone().setY(.2).normalize());gore.chunks(n.rag.b.p,d,3,1.6)}
  function ragdoll(n,dt){const P=n.rag;if(!P)return;const near=n.far<4;
    if(near){g1.copy(me);g1.y-=.55;for(const k in P){const o=P[k],q=g2.copy(o.p).sub(g1),l=q.length();if(l<.36+o.r&&l>.01){if(n.still>.6)n.still=0;n.age=Math.min(n.age,8);o.p.addScaledVector(q.divideScalar(l),(.36+o.r-l)*.35)}}}
    if(n.still>.6||n.age>14)return;n.age+=dt;const steps=Math.max(1,Math.ceil(dt/.011)),h=dt/steps;let fast=0;
    for(let s=0;s<steps;s++){
      for(const k in P){const o=P[k];o.v.y-=9.8*h;o.v.multiplyScalar(1-.5*h).clampLength(0,11);o.o.copy(o.p);o.p.addScaledVector(o.v,h)}
      for(let it=0;it<7;it++)for(const[a,b,l,type]of n.links){const x=b.p.x-a.p.x,y=b.p.y-a.p.y,z=b.p.z-a.p.z,q=Math.sqrt(x*x+y*y+z*z)||1e-4;if(type==1&&q>=l||type==2&&q<=l)continue;const f=(q-l)/q*.5;a.p.x+=x*f;a.p.y+=y*f;a.p.z+=z*f;b.p.x-=x*f;b.p.y-=y*f;b.p.z-=z*f}
      for(const k in P){const o=P[k],gap=dist(o.p.x,o.p.y,o.p.z)-o.r;if(gap<0){const m=normalAt(o.p);o.p.addScaledVector(m,Math.min(-gap,.12));g1.copy(o.p).sub(o.o);g1.addScaledVector(m,-g1.dot(m));o.p.addScaledVector(g1,-.45)}   // rub along the ground
        o.v.copy(o.p).sub(o.o).divideScalar(h);if(s==steps-1)fast=Math.max(fast,o.v.lengthSq())}}
    n.still=fast<.09?n.still+dt:0;const b=P.b.p;n.p.set(b.x,height(b.x,b.z),b.z);
    if(!n.pooled&&n.age>.8&&P.b.v.lengthSq()<.5){n.pooled=true;gore.pool(b,n.kind=='ape'?1.35:1.4);gore.pool(P.hd.p,.5)}
    if(!n.pooled&&Math.random()<dt*22)gore.drip(b,.16)}

  /* best target in front of the player, for the keyboard and touch punch */
  function aim(yaw,range=2.9,dead=false){let best=null,score=9;for(const n of[...list,...players]){if((n.mode=='dead')!=dead||n.out)continue;const m=chestOf(n).sub(me),far=Math.hypot(m.x,m.z),a=Math.abs(wrap(Math.atan2(-m.x,-m.z)-yaw));if(far<range&&Math.abs(m.y)<1.9&&(a<1||far<1)&&far+a<score){score=far+a;best=n}}return best}
  function punch(n,power,dir){if(!n)return false;const m=chestOf(n).sub(me);if(Math.hypot(m.x,m.z)>1.95||Math.abs(m.y)>1.9)return false;return strike(n,power,m,me.clone().addScaledVector(m,.75))}
  /* a real swing in VR: a fast free hand that meets a body */
  const coolH=[0,0];function swing(i,p,vel,dt){coolH[i]-=dt;const s=vel.length();if(s<2.4||coolH[i]>0)return 0;
    for(const n of[...list,...players]){if(n.out)continue;const m=chestOf(n).sub(p);if(m.length()<.62*n.s+.1&&m.dot(vel)>0&&strike(n,clamp(s*9,20,55),vel.clone(),p.clone())){coolH[i]=.35;return s}}return 0}

  /* ---------- dust ---------- */
  const DN=70,dp=new Float32Array(DN*3).fill(-999),da=new Float32Array(DN),dv=Array.from({length:DN},()=>V());let di=0;
  const dg=new THREE.BufferGeometry();dg.setAttribute('position',new THREE.BufferAttribute(dp,3));dg.setAttribute('a',new THREE.BufferAttribute(da,1));
  const dust=new THREE.Points(dg,new THREE.ShaderMaterial({transparent:true,depthWrite:false,vertexShader:'attribute float a;varying float k;void main(){k=a;vec4 v=modelViewMatrix*vec4(position,1.);gl_PointSize=projectionMatrix[1][1]*(420.-260.*a)*.42/max(.3,-v.z);gl_Position=projectionMatrix*v;}',
    fragmentShader:'varying float k;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(.62,.5,.36,k*.42*smoothstep(1.,.1,r));}'}));dust.frustumCulled=false;scene.add(dust);
  function puff(p,n){for(let i=0;i<n;i++){di=(di+1)%DN;dp.set([p.x+rr(-.1,.1),p.y+rr(-.1,.1),p.z+rr(-.1,.1)],di*3);da[di]=1;dv[di].set(rr(-1.6,1.6),rr(-.2,1.8),rr(-1.6,1.6))}}
  function runDust(dt){for(let i=0;i<DN;i++)if(da[i]>0){da[i]=Math.max(0,da[i]-dt*1.7);dv[i].multiplyScalar(Math.exp(-3*dt));dp[i*3]+=dv[i].x*dt;dp[i*3+1]+=dv[i].y*dt;dp[i*3+2]+=dv[i].z*dt;if(!da[i])dp[i*3+1]=-999}dg.attributes.position.needsUpdate=dg.attributes.a.needsUpdate=true}

  /* ---------- drawing: every body part is one batch shared by all animals of a kind ---------- */
  const SHOW=26;   // most animals drawn at once
  /* a plain stand-in shape from stretched balls: x,y,z,width,height,depth,colour */
  function mould(parts){const pos=[],nor=[],colr=[],k=new THREE.Color(),b=new THREE.IcosahedronGeometry(1,2),q=b.attributes.position,nn=V();for(const[x,y,z,w,h,l,col]of parts){k.set(col);for(let i=0;i<q.count;i++){pos.push(x+q.getX(i)*w/2,y+q.getY(i)*h/2,z+q.getZ(i)*l/2);nn.set(q.getX(i)/w,q.getY(i)/h,q.getZ(i)/l).normalize();nor.push(nn.x,nn.y,nn.z);colr.push(k.r,k.g,k.b)}}
    const g=new THREE.BufferGeometry();for(const[n,a]of[['position',pos],['normal',nor],['color',colr]])g.setAttribute(n,new THREE.Float32BufferAttribute(a,3));return g}
  const F='#4a4446',S='#a29b94',K='#54443d',Y='#8d6b47',W='#d0ba94',one=col=>mould([[0,0,0,2,2,2,col]]);
  const plain=new THREE.MeshLambertMaterial({vertexColors:true}),parts={};
  const add=(name,per,geo)=>{const m=new THREE.InstancedMesh(geo,plain,SHOW*per);m.count=0;m.frustumCulled=false;m.receiveShadow=true;m.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(SHOW*per*3).fill(1),3);if(/L$/.test(name))m.scale.x=-1;scene.add(m);parts[name]={m,per}};
  add('body',1,mould([[0,-.34,.14,.56,.48,.44,F],[0,-.4,.25,.48,.46,.34,S],[0,-.54,.22,.48,.48,.44,F],[0,-.62,.36,.4,.3,.36,F]]));add('head',1,mould([[0,.03,.06,.26,.28,.29,F],[0,.15,.09,.14,.2,.24,F],[0,-.01,-.07,.2,.17,.12,K],[0,.045,-.09,.21,.055,.09,K],[0,-.065,-.1,.17,.13,.15,K]]));
  for(const n of['joint','upper_arm','forearm','thigh','shin'])add(n,n=='joint'?4:2,one(F));for(const s of'LR'){add('hand'+s,1,mould([[0,0,0,.13,.09,.17,K]]));add('palm'+s,1,mould([[0,0,-.02,.13,.05,.22,K]]));add('foot'+s,1,mould([[0,0,0,.11,.065,.21,K]]))}
  add('r_body',1,mould([[0,0,0,.42,.44,.6,Y],[0,-.02,-.4,.4,.42,.6,Y],[0,.25,-.8,.17,.5,.2,Y]]));add('r_tail',1,mould([[0,0,.4,.2,.2,1,Y],[0,.04,1.1,.09,.09,1.2,'#3a2a20']]));add('r_head',1,mould([[0,.04,-.08,.15,.16,.24,Y],[0,.02,-.27,.09,.08,.3,K]]));add('r_jaw',1,mould([[0,-.05,-.2,.07,.045,.36,W]]));
  add('r_thigh',2,one(Y));add('r_shin',2,one(Y));add('r_meta',2,one(K));for(const s of'LR')add('r_foot'+s,1,mould([[0,.03,-.08,.1,.05,.24,K]]));
  const eyes=(x,y,z,r,col)=>mould([-1,1].flatMap(s=>[[s*x,y,z,r*2,r*2,r*2,col],r>.015?[s*(x+r*.62),y,z-r*.35,r*.5,r*1.3,r*.8,'#080504']:[s*x,y,z-r*.5,r*1.25,r*1.25,r*1.25,'#080504']]));
  add('eyes',1,eyes(.041,.007,-.087,.0118,'#7e451f'));add('r_eyes',1,eyes(.047,.062,-.135,.0185,'#e39a1c'));
  const glossy=new THREE.MeshPhongMaterial({vertexColors:true,specular:'#ffffff',shininess:120});parts.eyes.m.material=parts.r_eyes.m.material=glossy;
  const M=new THREE.Matrix4(),Q=new THREE.Quaternion(),Q2=new THREE.Quaternion(),T=V(),one3=V(1,1,1),tint=new THREE.Color();let slot=0,slotR=0,scaleN=1;
  const put=(name,i,p,q,s=one3)=>{const o=parts[name];M.compose(p,q,T.copy(s).multiplyScalar(scaleN));if(/L$/.test(name)){const e=M.elements;for(const k of[1,2,4,8,12])e[k]*=-1}o.m.setMatrixAt(i,M);o.m.instanceColor.setXYZ(i,tint.r,tint.g,tint.b);if(o.sp){o.sp.setX(i,cur.spat||0);const w=name.endsWith('body')?cur.wb:name.endsWith('head')?cur.wh:null;w?.[0]?o.w0.setXYZW(i,...w[0]):o.w0.setW(i,0);w?.[1]?o.w1.setXYZW(i,...w[1]):o.w1.setW(i,0)}};let cur=null;
  const bone=(name,i,a,b,w)=>{const v=b.clone().sub(a),l=Math.max(v.length(),.001);put(name,i,a.clone().add(b).multiplyScalar(.5),Q2.setFromUnitVectors(UP,v.divideScalar(l)),V(w/2,l/2/scaleN+w*.3,w/2))};
  const ax=V(1,0,0),az=V(0,0,1),turnQ=(y,x,z=0)=>new THREE.Quaternion().setFromAxisAngle(UP,y).multiply(Q.setFromAxisAngle(ax,x)).multiply(Q2.setFromAxisAngle(az,z)).clone();
  const speck=V(.001,.001,.001),noPalms=(i,p,q)=>{put('palmL',i,p,q,speck);put('palmR',i,p,q,speck)};
  /* another player: head and hands where theirs really are, the rest worked out from those */
  function drawPlayer(n,i){scaleN=1;const e=n.head,q=turnQ(n.yaw,0),at=(x,y,z)=>V(x,y,z).applyQuaternion(q).add(e),dir=(x,y,z)=>V(x,y,z).applyQuaternion(q),g=height(e.x,e.z),air=e.y-g>1.45,go=clamp(n.v/2,0,1);
    tint.setRGB(...n.col);if(n.flash>0)tint.multiplyScalar(1+n.flash*1.6);n.E=e.clone();n.Q=q;const J=n.J={b:at(0,-.46,.2),hd:V(0,.03,.05).applyQuaternion(n.hq).add(e)};put('body',i,e,q);put('head',i,e,n.hq);put('eyes',i,e,n.hq);
    for(const a of[0,1]){const sd=a?1:-1,sh=at(.21*sd,-.24,.08),h=n.hands[a].clone().sub(sh).clampLength(0,1.3).add(sh),r=Math.max(.42,h.distanceTo(sh)*.503),el=bend(sh,h,r,r,dir(sd,-.15,.5)),L=a?'R':'L';
      J['s'+a]=sh.clone();J['e'+a]=el.clone();J['w'+a]=h.clone();put('joint',i*4+a*2,sh,q,V(.105,.105,.105));put('joint',i*4+a*2+1,el,q,V(.066,.066,.066));bone('upper_arm',i*2+a,sh,el,.17);bone('forearm',i*2+a,el,h,.145);put('hand'+L,i,h,n.hqs[a],n.open[a]?speck:one3);put('palm'+L,i,h,n.hqs[a],n.open[a]?one3:speck);
      const fp=(n.ph+a*.5+.25)%1,fz=fp<.5?lerp(-.16,.16,fp*2):lerp(.16,-.16,fp*2-1),top=at(.12*sd,-.67,.36),f=at(.17*sd,-1,.36+fz*go);if(air)f.copy(at(.15*sd,-1.0,.33));else f.y=height(f.x,f.z)+.035+(fp<.5?0:.09*go*Math.sin((fp*2-1)*Math.PI));f.sub(top).clampLength(0,.41).add(top);
      const kn=bend(top,f,.21,.21,dir(.4*sd,0,-1));J['h'+a]=top.clone();J['k'+a]=kn.clone();J['f'+a]=f.clone();bone('thigh',i*2+a,top,kn,.17);bone('shin',i*2+a,kn,f,.115);put('foot'+L,i,f.addScaledVector(dir(0,0,-.05),1),q)}}
  function drawApe(n,i,t){const s=scaleN=n.s,k=n.down,f0=-Math.sin(n.yaw),f1=-Math.cos(n.yaw),slope=(height(n.p.x+f0*.5,n.p.z+f1*.5)-height(n.p.x-f0*.5,n.p.z-f1*.5)),go=clamp(Math.abs(n.v)/2,0,1);
    const bob=Math.sin(n.ph*12.566)*.035*go+Math.sin(t*1.8+n.tone*20)*.008,q=turnQ(n.yaw,Math.atan(slope)*(1-k)+n.rear*.75+(n.mode=='hurt'?.25:0),k*1.45*(n.tone>1?1:-1)),e=V(0,(lerp(.98,.42,k)+bob+n.rear*.22)*s,-.12*(1-n.rear)*s).applyAxisAngle(UP,n.yaw).add(n.p);
    const at=(x,y,z)=>V(x*s,y*s,z*s).applyQuaternion(q).add(e),dir=(x,y,z)=>V(x,y,z).applyQuaternion(q),yq=turnQ(n.yaw,0),gnd=(x,z,up)=>{const g=V(x*s,0,z*s).applyQuaternion(yq).add(n.p);g.y=height(g.x,g.z)+up;return g};
    const c1=n.side=='friend'?.95*n.tone:1;n.side=='friend'?tint.setRGB(c1,c1,c1):tint.setRGB(2.1*n.tone,1.02,.62);if(n.flash>0)tint.multiplyScalar(1+n.flash*1.6);
    n.E=e.clone();n.Q=q;const J=n.J={b:at(0,-.46,.2),hd:null};noPalms(i,e,q);put('body',i,e,q);const hq=turnQ(n.yaw+n.look*.8,n.mode=='warn'?.15:k*.3-.05,k*1.2);put('head',i,e,hq);put('eyes',i,e,hq);J.hd=V(0,.03*s,.05*s).applyQuaternion(hq).add(e);
    for(const a of[0,1]){const sd=a?1:-1,p=(n.ph+a*.5)%1,sw=p<.5?lerp(-.42,.3,p*2):lerp(.3,-.42,p*2-1),lift=p<.5?0:.22*Math.sin((p*2-1)*Math.PI);
      let h=gnd(.23*sd,lerp(-.3+.04*sd,sw,go),.055+lift*go);
      if(n.rear>.05){const b=Math.sin(n.t*22+a*Math.PI);h.lerp(at(.11*sd,-.44,-.08-.16*Math.max(0,b)),n.rear)}
      if(a==n.arm){if(n.mode=='wind'){const u=1-clamp(n.t/n.K.wind,0,1);h.lerp(u<.72?at(.38,.12,.1).lerp(at(.38*sd,.15,.15),1):at(0,-.2,-.95),smoothstep(u,0,.35))}else if(n.mode=='rest'&&n.t>n.K.rest-.3)h.lerp(at(0,-.25,-.9),(n.t-n.K.rest+.3)/.3)}
      h.lerp(at(.45*sd,-.75,-.25),k);const sh=at(.21*sd,-.24,.08);h.sub(sh).clampLength(0,1.12*s).add(sh);const r=Math.max(.42*s,h.distanceTo(sh)*.503),el=bend(sh,h,r,r,dir(sd*(1-.35*n.rear),-.15-n.rear,.5));
      J['s'+a]=sh.clone();J['e'+a]=el.clone();J['w'+a]=h.clone();put('joint',i*4+a*2,sh,q,V(.105,.105,.105));put('joint',i*4+a*2+1,el,q,V(.066,.066,.066));bone('upper_arm',i*2+a,sh,el,.17);bone('forearm',i*2+a,el,h,.145);put(a?'handR':'handL',i,h,k>.5?q:yq);
      const fp=(n.ph+a*.5+.25)%1,fz=fp<.5?lerp(-.16,.16,fp*2):lerp(.16,-.16,fp*2-1),top=at(.12*sd,-.67,.36),f=gnd(.17*sd,.36+fz*go,.035+(fp<.5?0:.09*go*Math.sin((fp*2-1)*Math.PI))).lerp(at(.2*sd,-1.02,.42),k);
      f.sub(top).clampLength(0,.41*s).add(top);const kn=bend(top,f,.21*s,.21*s,dir(.4*sd,0,-1));J['h'+a]=top.clone();J['k'+a]=kn.clone();J['f'+a]=f.clone();bone('thigh',i*2+a,top,kn,.17);bone('shin',i*2+a,kn,f,.115);put(a?'footR':'footL',i,f.addScaledVector(V(0,0,-.05).applyQuaternion(yq),1),k>.5?q:yq)}}
  function drawRaptor(n,i,t){const s=scaleN=n.s,k=n.down,go=clamp(Math.abs(n.v)/3,0,1),run=clamp((Math.abs(n.v)-2)/4,0,1),lunge=n.mode=='wind'?smoothstep(1-n.t/n.K.wind,.5,1):n.mode=='rest'?clamp((n.t-n.K.rest+.3)/.3,0,1):0,coil=n.mode=='wind'?1-lunge:0;
    const f0=-Math.sin(n.yaw),f1=-Math.cos(n.yaw),slope=height(n.p.x+f0*.5,n.p.z+f1*.5)-height(n.p.x-f0*.5,n.p.z-f1*.5),side=n.tone>1?1:-1;
    const q=turnQ(n.yaw,Math.atan(slope)*.5*(1-k)-run*.1-lunge*.22+coil*.12+(n.mode=='hurt'?.25:0)+Math.sin(t*1.5+n.tone*9)*.012,k*1.45*side-n.tw*.05),e=V(0,(lerp(.98-run*.05,.24,k)+Math.sin(n.ph*12.566)*.04*go)*s,(-.35*lunge+.12*coil)*s).applyAxisAngle(UP,n.yaw).add(n.p);
    const at=(x,y,z)=>V(x*s,y*s,z*s).applyQuaternion(q).add(e),dir=(x,y,z)=>V(x,y,z).applyQuaternion(q),yq=turnQ(n.yaw,0);
    const v=.92*n.tone;tint.setRGB(v,v,v);if(n.flash>0)tint.multiplyScalar(1+n.flash*1.6);n.E=e.clone();n.Q=q;const J=n.J={b:at(0,0,.02),c:at(0,-.05,-.5),n:at(0,.5,-.88)};put('r_body',i,e,q);
    put('r_tail',i,at(0,.04,.27),q.clone().multiply(turnQ(clamp(-n.tw*.12,-.5,.5)+Math.sin(t*1.7+n.tone*12)*.09,.03+Math.sin(n.ph*12.566)*.05*go-k*.1)));
    const hq=q.clone().multiply(turnQ(n.look*.8*(1-k),(-.12+Math.sin(t*.9+n.tone*30)*.05+run*.1+(n.mode=='warn'?.2:0))*(1-k))),neck=at(0,.5,-.88);put('r_head',i,neck,hq);put('r_eyes',i,neck,hq);J.hd=V(0,.04*s,-.22*s).applyQuaternion(hq).add(neck);J.t=at(0,.1,1.5);put('r_jaw',i,V(0,-.01*s,-.05*s).applyQuaternion(hq).add(neck),hq.clone().multiply(turnQ(0,-.5*n.jaw)));
    for(const a of[0,1]){const sd=a?1:-1,p=(n.ph+a*.5)%1,L=.22+.3*run,z=p<.5?lerp(-L,L*.9,p*2):lerp(L*.9,-L,p*2-1),lift=p<.5?0:Math.sin((p*2-1)*Math.PI);
      const g=V(.14*sd*s,0,(lerp(.06*sd,z,go)-.02)*s).applyQuaternion(yq).add(n.p);g.y=height(g.x,g.z)+lift*go*(.16+.16*run);g.lerp(at(.2*sd,-.72,.28-.3*a),k);
      const back=V(0,.33*s,(.13+.08*lift*go)*s).applyQuaternion(k>.5?q:yq).add(g),hip=at(.13*sd,-.03,-.02);back.sub(hip).clampLength(0,.86*s).add(hip);const kn=bend(hip,back,.43*s,.45*s,dir(.12*sd,0,-1));
      J['h'+a]=hip.clone();J['k'+a]=kn.clone();J['a'+a]=back.clone();J['f'+a]=g.clone().setY(g.y+.03*s);bone('r_thigh',i*2+a,hip,kn,.27);bone('r_shin',i*2+a,kn,back,.14);bone('r_meta',i*2+a,back,g.clone().setY(g.y+.045*s),.075);put(a?'r_footR':'r_footL',i,g,k>.5?q:turnQ(n.yaw,-lift*go*.6))}}

  /* a dead animal is drawn from its ragdoll's points */
  const bx=V(),by=V(),bz=V(),mA=new THREE.Matrix4(),mB=new THREE.Matrix4(),turnTo=(q,rest,to)=>new THREE.Quaternion().setFromUnitVectors(V(...rest).normalize().applyQuaternion(q),to.clone().normalize()).multiply(q);
  function frame(right,along,rest){bx.copy(right).normalize();by.copy(along).addScaledVector(bx,-along.dot(bx)).normalize();bz.crossVectors(bx,by);mA.makeBasis(bx,by,bz);const r=V(...rest).normalize();mB.makeBasis(V(1,0,0),r,V(1,0,0).cross(r));return new THREE.Quaternion().setFromRotationMatrix(mA.multiply(mB.transpose()))}
  const mid=(a,b)=>a.clone().add(b).multiplyScalar(.5);
  function drawDead(n,i){const s=scaleN=n.s,R=n.rag,P=k=>R[k].p,ape=n.kind=='ape',H=mid(P('h0'),P('h1'));
    if(ape){n.col?tint.setRGB(...n.col):n.side=='friend'?tint.setScalar(.95*n.tone):tint.setRGB(2.1*n.tone,1.02,.62);const Sh=mid(P('s0'),P('s1')),q=frame(P('s1').clone().sub(P('s0')).add(P('h1')).sub(P('h0')),Sh.clone().sub(H),[0,.43,-.28]),e=mid(Sh,H).sub(V(0,-.455*s,.22*s).applyQuaternion(q)),at=(x,y,z)=>V(x*s,y*s,z*s).applyQuaternion(q).add(e);n.E=e;n.Q=q;noPalms(i,e,q);put('body',i,e,q);
      const X=k=>R['x'+k]?.p,cut=(k,b,to,r)=>{if(!X(k))return;gore.cap(b,b.clone().sub(to),r*s);gore.cap(X(k),X(k).clone().sub(own[k]),r*s)},own={e0:P('w0'),e1:P('w1'),k0:P('f0'),k1:P('f1'),hd:P('hd')},hq=turnTo(q,[0,.19,-.05],P('hd').clone().sub(X('hd')||at(0,-.16,.1))),hp=P('hd').clone().sub(V(0,.03*s,.05*s).applyQuaternion(hq));put('head',i,hp,hq);n.belly=at(rr(-.002,.002),-.52,-.08);n.neck=at(0,-.02,-.03);if(X('hd'))cut('hd',n.neck,at(0,-.4,.1),.1);
      for(const a of[0,1]){const sh=P('s'+a),el=P('e'+a),h=P('w'+a),top=P('h'+a),kn=P('k'+a),f=P('f'+a);put('joint',i*4+a*2,sh,q,V(.105,.105,.105));put('joint',i*4+a*2+1,el,q,V(.066,.066,.066));bone('upper_arm',i*2+a,sh,el,.17);const e2=X('e'+a)||el,k2=X('k'+a)||kn;cut('e'+a,el,sh,.055);cut('k'+a,kn,top,.062);bone('forearm',i*2+a,e2,h,.145);put(a?'handR':'handL',i,h,turnTo(q,[0,-1,0],h.clone().sub(e2)));bone('thigh',i*2+a,top,kn,.17);bone('shin',i*2+a,k2,f,.115);put(a?'footR':'footL',i,f,turnTo(q,[0,-1,0],f.clone().sub(k2)))}
      scaleN=.001;put('eyes',i,hp,hq);return}   // closed eyes
    tint.setScalar(.92*n.tone);const q=frame(P('h1').clone().sub(P('h0')),P('c').clone().sub(H),[0,-.02,-.48]),e=H.sub(V(0,-.03*s,-.02*s).applyQuaternion(q)),at=(x,y,z)=>V(x*s,y*s,z*s).applyQuaternion(q).add(e);n.E=e;n.Q=q;put('r_body',i,e,q);
    const X=k=>R['x'+k]?.p,cut=(k,b,to,own,r)=>{if(!X(k))return;gore.cap(b,b.clone().sub(to),r*s);gore.cap(X(k),X(k).clone().sub(own),r*s)};n.belly=at(0,-.14,-.15);n.neck=at(0,.5,-.88);n.tailAt=at(0,.04,.3);cut('hd',n.neck,at(0,.3,-.8),P('hd'),.06);cut('t',n.tailAt,at(0,0,0),P('t'),.1);const tl=X('t')||at(0,.04,.27);put('r_tail',i,tl,turnTo(q,[0,.05,1],P('t').clone().sub(tl)));const neck=X('hd')||n.neck,hq=turnTo(q,[0,.04,-.22],P('hd').clone().sub(neck));put('r_head',i,neck,hq);put('r_eyes',i,neck,hq);put('r_jaw',i,V(0,-.01*s,-.05*s).applyQuaternion(hq).add(neck),hq.clone().multiply(turnQ(0,-.32)));
    for(const a of[0,1]){const f=P('f'+a),an=P('a'+a);bone('r_thigh',i*2+a,P('h'+a),P('k'+a),.27);cut('k'+a,P('k'+a),P('h'+a),an,.06);bone('r_shin',i*2+a,X('k'+a)||P('k'+a),an,.14);bone('r_meta',i*2+a,an,f,.075);put(a?'r_footR':'r_footL',i,f,turnTo(q,[0,-1,.35],f.clone().sub(an)))}}

  /* soft shadows stretched away from the sun, and strength bars over anyone you have hit */
  const quad=new THREE.PlaneGeometry(2,2).rotateX(-Math.PI/2),shades=new THREE.InstancedMesh(quad,new THREE.ShaderMaterial({transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-8,vertexShader:'varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 u;void main(){gl_FragColor=vec4(.05,.04,.03,.5*smoothstep(1.,.25,length(u)));}'}),SHOW);shades.frustumCulled=false;scene.add(shades);
  const bars=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1),new THREE.ShaderMaterial({transparent:true,depthWrite:false,vertexShader:'varying vec2 u;varying float h;void main(){u=uv;h=instanceMatrix[0].x;vec4 v=viewMatrix*vec4(instanceMatrix[3].xyz,1.);v.xy+=position.xy*vec2(.8,.075);gl_Position=projectionMatrix*v;}',fragmentShader:'varying vec2 u;varying float h;void main(){vec3 c=u.x<h?mix(vec3(.85,.16,.08),vec3(.95,.62,.16),h):vec3(.1,.07,.05);float e=step(.02,u.x)*step(u.x,.98)*step(.16,u.y)*step(u.y,.84);gl_FragColor=vec4(mix(vec3(.05,.03,.02),c,e),.9);}'}),SHOW);bars.frustumCulled=false;bars.count=0;scene.add(bars);
  const SH=V(.55,0,.65).normalize(),sx=V(),nz=V(),ny=V();
  function draw(t,limit){const seen=[...players.filter(n=>n.far<limit&&!n.out),...list.filter(n=>n.far<limit&&!n.gone).sort((a,b)=>a.far-b.far)].slice(0,SHOW);slot=slotR=0;let b=0;
    seen.forEach((n,i)=>{cur=n;n.player?drawPlayer(n,slot++):n.rag?drawDead(n,n.kind=='ape'?slot++:slotR++):n.kind=='ape'?drawApe(n,slot++,t):drawRaptor(n,slotR++,t);
      const L=(n.kind=='ape'?1.25:1.7)*n.s*(1-.4*n.down),x=n.p.x+SH.x*L*.55,z=n.p.z+SH.z*L*.55,y=height(x,z);ny.set(height(x-.4,z)-height(x+.4,z),.8,height(x,z-.4)-height(x,z+.4)).normalize();nz.copy(SH).addScaledVector(ny,-SH.dot(ny)).normalize();sx.crossVectors(ny,nz);
      M.makeBasis(sx.multiplyScalar(.55*n.s),ny,nz.multiplyScalar(L));M.setPosition(x,y+.05,z);shades.setMatrixAt(i,M);
      if(n.show>0&&n.mode!='dead'){M.identity();M.elements[0]=n.hp/n.K.hp;M.setPosition(n.p.x,n.p.y+(n.K.tall+.45)*n.s,n.p.z);bars.setMatrixAt(b++,M)}});
    shades.count=seen.length;bars.count=b;shades.instanceMatrix.needsUpdate=bars.instanceMatrix.needsUpdate=true;
    for(const[name,o]of Object.entries(parts)){o.m.count=(name.startsWith('r_')?slotR:slot)*o.per;o.m.visible=o.m.count>0;o.m.instanceMatrix.needsUpdate=o.m.instanceColor.needsUpdate=true;if(o.sp)o.w0.needsUpdate=o.w1.needsUpdate=o.sp.needsUpdate=true;
      if(o.fur){const close=seen.filter(n=>(n.kind=='raptor')==name.startsWith('r_')&&n.far<30).length;o.fur.count=Math.min(o.near,close)*o.per*o.layers;o.fur.visible=o.fur.count>0}}}

  /* the sculpted look: shapes by name, one skin material, and fur in layers for the nearest few */
  function dress({shape,skin,fur,near,layers}){for(const[name,o]of Object.entries(parts)){const g0=shape[name]||shape[name.slice(0,-1)];if(!g0)continue;
      // each batch carries its own wounds: two spots and an overall spatter
      const own=(step,from)=>{const g=new THREE.BufferGeometry();g.index=g0.index;for(const k in g0.attributes)g.setAttribute(k,g0.attributes[k]);for(const[k,z]of[['w0',4],['w1',4],['sp',1]])g.setAttribute(k,new THREE.InstancedBufferAttribute(from?from.attributes[k].array:new Float32Array(SHOW*o.per*z),z,false,step));return g},g=own(1);Object.assign(o,{w0:g.attributes.w0,w1:g.attributes.w1,sp:g.attributes.sp});o.m.geometry=g;o.m.material=skin;
      const u=g.attributes.fur;let most=0;for(let i=0;i<u.count;i++)most=Math.max(most,u.getX(i));if(most<.1)continue;
      const f=new THREE.InstancedMesh(own(layers,g),fur,0);f.instanceMatrix=new THREE.InstancedBufferAttribute(o.m.instanceMatrix.array,16,false,layers);f.instanceColor=new THREE.InstancedBufferAttribute(o.m.instanceColor.array,3,false,layers);f.frustumCulled=false;f.receiveShadow=true;scene.add(f);Object.assign(o,{fur:f,near,layers})}}

  let clock=0;
  function update(dt,active){clock+=dt;self.copy(headPos());me.copy(self);world.out=out>0;world.torch=!!api.torch;world.active=active;const folk=[world,...players.map(q=>q.aim)];hurtAt+=dt;flash=Math.max(0,flash-dt*2.2);
    if(out>0){out-=dt;if(out<=0){out=0;hp=100;hurtAt=99;c.knockedOut(false);self.copy(headPos())}}else if(hurtAt>5)hp=Math.min(100,hp+14*dt);
    for(const q of players){q.far=Math.hypot(q.p.x-self.x,q.p.z-self.z);q.show-=dt;q.flash=Math.max(0,q.flash-dt*5)}
    for(const n of list){n.far=Math.hypot(n.p.x-self.x,n.p.z-self.z);
      if(api.net?.guest){if(n.mode!='dead')puppet(n,dt)}
      else{let best=1e9;whom=world;for(const w of folk){const q=Math.hypot(n.p.x-w.p.x,n.p.z-w.p.z)+(w.out||!w.active?300:0)-(w.id==n.tg?2:0);if(q<best){best=q;whom=w}}n.tg=whom.id;me.copy(whom.p);if(best<450&&Math.hypot(n.p.x-me.x,n.p.z-me.z)<150)think(n,dt,active);me.copy(self);whom=world}
      if(n.rag)ragdoll(n,dt);else if(n.hp<n.K.hp*.7&&n.far<40&&Math.random()<dt*2.5)gore.drip(n.p,.07)}if((check-=dt)<0){check=1;newcomers()}gore.update(dt);
    runDust(dt);gore.begin();draw(clock,P.xr?90:140);gore.end();
    // bloody hands leave prints
    if(bloody>.12)hands.forEach((h,i)=>{if(h.on&&!wasOn[i]&&h.p.y-height(h.p.x,h.p.z)<.2&&Math.random()<bloody*1.3)gore.drip(h.p,.09+.06*bloody);wasOn[i]=h.on});for(const o of Object.values(parts))if(o.fur){o.fur.instanceMatrix.needsUpdate=o.fur.instanceColor.needsUpdate=true;for(const k of['w0','w1','sp'])o.fur.geometry.attributes[k].needsUpdate=true}
    if(bloody>0){bloody=Math.max(0,bloody-dt*.006);if(wet(me.x,me.z)&&me.y-height(me.x,me.z)<2.2)bloody=Math.max(0,bloody-dt*.6)}}
  const wasOn=[false,false];
  /* ---------- playing together. One player's game runs the animals and tells the others, whose copies follow along ---------- */
  const MODES=['calm','warn','chase','wind','rest','hurt'],SIDES=['friend','rival','hunter'],r2=v=>Math.round(v*100)/100;
  function puppet(n,dt){const w=n.wire;if(!w)return;n.t-=dt;n.flash=Math.max(0,n.flash-dt*5);n.show-=dt;w.x-=Math.sin(w.yaw)*w.v*dt;w.z-=Math.cos(w.yaw)*w.v*dt;const k=ease(9,dt);if(Math.hypot(w.x-n.p.x,w.z-n.p.z)>8){n.p.x=w.x;n.p.z=w.z}
    n.p.x+=(w.x-n.p.x)*k;n.p.z+=(w.z-n.p.z)*k;const turn=wrap(w.yaw-n.yaw)*k;n.yaw+=turn;n.tw+=(turn/Math.max(dt,.001)-n.tw)*ease(5,dt);n.v+=(w.v-n.v)*k;settle(n,dt,n.far,Math.atan2(n.p.x-self.x,n.p.z-self.z))}
  const drop=n=>{n.cleared=true;list.splice(list.indexOf(n),1)};
  const herd={
    snapshot:()=>list.filter(n=>n.mode!='dead').map(n=>[n.id,n.kind=='ape'?0:1,SIDES.indexOf(n.side),r2(n.s),r2(n.tone),r2(n.p.x),r2(n.p.z),r2(wrap(n.yaw)),r2(n.v),MODES.indexOf(n.mode),r2(clamp(n.t,-1,30)),Math.round(n.hp),n.arm]),
    follow(l){const seen=new Set();for(const a of l){if(!Array.isArray(a)||a.length!=13||!a.every(Number.isFinite))continue;const[id,k,sd,s,tone,x,z,yaw,v,m,t,h,arm]=a;if(!SIDES[sd]||!MODES[m]||Math.hypot(x,z)>480)continue;seen.add(id);let n=list.find(n=>n.id==id);if(n?.mode=='dead')continue;
        if(!n){n=add1(k?'raptor':'ape',SIDES[sd],x,z,10,x,z,0);n.id=id;n.yaw=yaw;n.s=clamp(s,.5,1.5);n.tone=clamp(tone,.5,1.5)}
        n.wire={x,z,yaw,v:clamp(v,-9,9)};n.hp=h;n.arm=arm?1:0;const mode=MODES[m];if(mode!=n.mode){if(mode=='warn')sound(n.kind=='ape'?'roar':'screech',n.p,n.tone);if(mode=='wind'&&n.kind=='raptor')sound('hiss',n.p,n.tone);n.mode=mode;n.t=t}else if(Math.abs(n.t-t)>.25)n.t=t}
      for(const n of [...list])if(n.mode!='dead'&&!seen.has(n.id))drop(n)},
    find:id=>list.find(n=>n.id==id),
    /* what the host says happened to an animal. Your own blows were already shown when you made them */
    seen(id,power,d,p,own,died){const n=list.find(n=>n.id==id);if(!n)return;if(!own)strike(n,power,d,p,-1);if(died&&n.mode!='dead')die(n,p,d,power)},
    join(){for(const n of [...list])drop(n)},
    leave(){uid=list.reduce((m,n)=>Math.max(m,n.id),uid);for(const n of list){n.tg=0;n.home=[n.p.x,n.p.z];n.r=10;n.wire=null;if(n.mode!='dead')set(n,'calm',3)}players.length=0},
    player(id,col){const n={player:id,col,kind:'ape',K:KIND.ape,side:'friend',s:1,tone:1,mode:'calm',p:V(0,-99,0),head:V(0,-99,0),hq:new THREE.Quaternion(),hands:[V(),V()],hqs:[new THREE.Quaternion(),new THREE.Quaternion()],open:[0,0],yaw:0,v:0,ph:0,hp:100,out:true,down:0,flash:0,show:0,far:999};n.aim={id,p:n.head,out:true,torch:false,active:false};players.push(n);return n},
    /* another player was knocked out: their body stays behind */
    corpse(q,d){if(!q.J||q.far>140)return;const n=add1('ape','friend',q.p.x,q.p.z,5,q.p.x,q.p.z,0);n.id=-n.id;n.p.copy(q.p);n.yaw=q.yaw;n.s=1;n.tone=1;n.col=q.col;n.J=q.J;n.E=q.E;n.Q=q.Q;n.far=q.far;n.heir=true;die(n,chestOf(q),d,60)},
    players,bleed(n,d,f){n.flash=.6;gore.hit(chestOf(n).addScaledVector(d,-.2),d,f);sound('squelch',n.p,1);sound('smack',n.p,1)}};
  const api={net:null,herd,tear,spill,list,fires:[],spikes:[],torch:null,harm,heal(v){if(!out)hp=Math.min(100,hp+v)},update,aim,punch,swing,puff,dress,strike,calm(){hp=100;out=0;for(const n of list)if(fighting(n)||n.mode=='warn'){n.peace=8;n.goal=[...n.home];set(n,'calm',25)}},get hp(){return hp},get out(){return out},get flash(){return flash},get bloody(){return bloody}};return api
}
