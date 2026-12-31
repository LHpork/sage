/* Playing together. One player starts a room and gets a short code. The others join with it, and their browsers connect straight to that player.
   The player who started the room runs the animals and passes everything on. Everyone looks after their own body, health and buildings.
   Messages come from other people's computers, so every number is checked before it is used. */
const VERSION=1,MOST=8,LETTERS='BCDFGHJKLMNPQRSTVWXZ',NAME='stone-age-gorilla-room-';
const COLOURS=[[.95,.95,.95],[.7,1.2,2.6],[1,2.3,.8],[2.5,1.9,.5],[2,.8,2.4],[.7,2.2,2.2],[2.7,1.2,.6],[2.6,2.5,2.4]];
export function create(c){
  const {THREE,V,scene,life,harvest,made,P,hands,limbs,headPos,headQuat}=c,{clamp}=THREE.MathUtils,herd=life.herd,Q=()=>new THREE.Quaternion();
  let peer=null,code='',host=false,me=0,next=2,timer=0,beat=0,waiting=null,tries=0;const links=new Map(),folk=new Map();   // links: open connections by player number
  const num=(v,m=500)=>Number.isFinite(v)&&Math.abs(v)<=m,vec=(a,m)=>Array.isArray(a)&&a.length==3&&a.every(v=>num(v,m)),quat=a=>Array.isArray(a)&&a.length==4&&a.every(v=>num(v,1.01)),r3=v=>Math.round(v*1000)/1000,arr=v=>[v.x,v.y,v.z].map(r3),arq=q=>[q.x,q.y,q.z,q.w].map(r3);
  const say=(text,bad=false)=>c.changed({text,bad,code,host,on:!!me,count:folk.size+1});
  const send=(conn,m)=>{try{if(conn.open)conn.send(m)}catch{}},all=(m,not)=>{for(const[i,l]of links)if(i!==not)send(l.conn,m)};
  /* anything everyone should hear about. A guest tells the host, who passes it on */
  const tell=m=>{if(me)all(m)};

  /* ---------- other players ---------- */
  function meet(i){let f=folk.get(i);if(!f){f={n:herd.player(i,COLOURS[(i-1)%COLOURS.length]),to:null,tool:null,held:null,at:performance.now()};folk.set(i,f);say('')}return f}
  function part(i){const f=folk.get(i);if(!f)return;folk.delete(i);herd.players.splice(herd.players.indexOf(f.n),1);if(f.tool)scene.remove(f.tool);made?.gone(i);say('')}
  function state(){const out=life.out>0,t=made?.held;return{k:'st',p:arr(headPos()),q:arq(headQuat()),y:r3(c.yaw()),h:hands.map(h=>arr(h.p)),r:limbs.map(l=>arq(l.q)),o:limbs.map(l=>l.open),e:Math.round(life.hp),d:out?1:0,a:c.active()?1:0,t:t||'',tq:t?arq(made.toolQ):null}}
  function moved(i,m){if(!vec(m.p)||!quat(m.q)||!num(m.y,7)||!Array.isArray(m.h)||!m.h.every(h=>vec(h))||m.h.length!=2||!Array.isArray(m.r)||m.r.length!=2||!m.r.every(quat)||!num(m.e,100))return;const f=meet(i);f.at=performance.now();f.to=m;const n=f.n;
    if(n.out||n.head.distanceTo(V(...m.p))>6){n.head.set(...m.p);m.h.forEach((h,j)=>n.hands[j].set(...h));n.yaw=m.y;n.v=0}
    n.hp=m.e;n.out=n.aim.out=!!m.d;n.aim.active=!!m.a;n.aim.torch=m.t==='torch';n.open=[m.o?.[0]?1:0,m.o?.[1]?1:0];
    if(f.held!==m.t){f.held=m.t;if(f.tool)scene.remove(f.tool);f.tool=typeof m.t=='string'&&['hammer','axe','torch'].includes(m.t)?made?.prop(m.t):null;if(f.tool)scene.add(f.tool)}}
  const was=V(),q0=Q();
  function follow(dt){const k=1-Math.exp(-14*dt);for(const f of folk.values()){const m=f.to,n=f.n;if(!m)continue;was.copy(n.head);n.head.lerp(V(...m.p),k);n.hq.slerp(q0.set(...m.q).normalize(),k);n.yaw+=Math.atan2(Math.sin(m.y-n.yaw),Math.cos(m.y-n.yaw))*k;
      m.h.forEach((h,j)=>{n.hands[j].lerp(V(...h),1-Math.exp(-20*dt));n.hqs[j].slerp(q0.set(...m.r[j]).normalize(),k)});const sp=Math.hypot(n.head.x-was.x,n.head.z-was.z)/Math.max(dt,.001);n.v+=(Math.min(sp,9)-n.v)*(1-Math.exp(-6*dt));n.ph=(n.ph+dt*n.v*.4)%1;n.p.set(n.head.x,n.head.y-1.02,n.head.z);
      if(f.tool){f.tool.visible=!n.out;f.tool.position.copy(n.hands[1]);if(quat(m.tq))f.tool.quaternion.set(...m.tq).normalize()}}}

  /* ---------- messages ---------- */
  const dirOf=a=>vec(a,2)?V(...a):V(0,0,-1),pieces=()=>[...(made?.mine()||[]).map(b=>[me,b]),...(made?.built||[]).filter(b=>b.from).map(b=>[b.from,[b.id,b.kind,b.x,b.z,b.yaw]])];
  const lose=l=>{if(Array.isArray(l))for(const id of l.slice(0,4000))if(typeof id=='string')harvest?.theirs(id,null)};
  function hear(m,from){if(!m||typeof m!='object')return;
    switch(m.k){
      case'st':return moved(from,m);
      case'brk':if(typeof m.id=='string')harvest?.theirs(m.id,dirOf(m.d));break;
      case'gone':lose(m.l);break;
      case'put':if(Array.isArray(m.b))made?.theirs(from,m.b);break;
      case'rm':if(num(m.id,1e6))made?.gone(from,m.id);break;
      case'tap':if(m.to===me&&num(m.id,1e6)&&made)made.hitMine(m.id);break;
      case'pvp':{const f=folk.get(m.to),d=dirOf(m.d),w=clamp(num(m.w,999)?m.w:20,5,100);if(m.to===me)life.harm(w*.38,{p:headPos().sub(d),kind:'ape'});else if(f)herd.bleed(f.n,d,.5);break}
      case'fell':{const f=folk.get(from);if(f){herd.corpse(f.n,dirOf(m.d));f.n.out=f.n.aim.out=true}break}
      case'hit':if(host&&num(m.id,1e6)&&vec(m.p)){const n=herd.find(m.id);if(n)life.strike(n,clamp(num(m.w,999)?m.w:20,1,110),dirOf(m.d),V(...m.p),from)}return;
    }
    if(host){m.f=from;all(m,from)}}   // pass it on
  function fromHost(m){if(!m||typeof m!='object')return;switch(m.k){
      case'wel':if(m.v!==VERSION||!num(m.i,1e6))return quit('This room uses a different version of the game. Reload the page and try again.',true);clearTimeout(waiting);me=m.i;api.guest=true;herd.join();lose(m.gone);for(const e of Array.isArray(m.built)?m.built.slice(0,400):[])if(Array.isArray(e)&&num(e[0],1e6)&&e[0]!==me&&Array.isArray(e[1]))made?.theirs(e[0],e[1]);c.arrive(me);return say('');
      case'no':return quit(m.why=='full'?'That room is full.':'This room uses a different version of the game. Reload the page and try again.',true);
      case'zoo':if(me&&Array.isArray(m.l))herd.follow(m.l.slice(0,60));return;
      case'see':if(me&&num(m.id,1e6)&&vec(m.p)&&num(m.w,999))herd.seen(m.id,m.w,dirOf(m.d),V(...m.p),m.s===me,!!m.x);return;
      case'harm':if(num(m.w,60))life.harm(Math.max(0,m.w),{p:vec(m.p)?V(...m.p):headPos(),kind:m.a?'ape':'raptor'});return;
      case'bye':return part(m.i);
      case'all':if(me&&Array.isArray(m.l))for(const e of m.l.slice(0,MOST))if(Array.isArray(e)&&num(e[0],1e6)&&e[0]!==me&&e[1])moved(e[0],e[1]);return}
    if(me&&num(m.f,1e6))hear(m,m.f)}

  /* ---------- connecting ---------- */
  let loading;const library=()=>loading??=new Promise((ok,no)=>{if(globalThis.Peer)return ok();const s=document.createElement('script');s.src=new URL('lib/peerjs.min.js',import.meta.url);s.onload=ok;s.onerror=()=>{loading=null;no(new Error('library'))};document.head.append(s)});
  const NOPE='Could not reach the connection service. Check your internet, and open the game at its own web address, not in a preview.';
  function run(){clearInterval(timer);timer=setInterval(()=>{const now=performance.now();beat++;
      if(host){const l=[[me,state()],...[...folk].filter(([,f])=>f.to).map(([i,f])=>[i,f.to])];all({k:'all',l});if(beat%2==0)all({k:'zoo',l:herd.snapshot()});for(const[i,l]of [...links])if(now-l.at>20000)lost(i)}
      else if(me){all(state());if(now-links.get(1)?.at>20000)quit('Lost the connection to the room.',true)}},70)}
  function lost(i){const l=links.get(i);if(!l)return;links.delete(i);try{l.conn.close()}catch{}part(i);all({k:'bye',i})}
  const fresh=()=>{const a=crypto.getRandomValues(new Uint32Array(5));return[...a].map(v=>LETTERS[v%LETTERS.length]).join('')};
  async function start(){if(peer)return;say('Starting a room…');try{await library()}catch{return quit(NOPE,true)}
    code=fresh();const p=peer=new Peer(NAME+code,globalThis.peerOptions);
    p.on('open',()=>{if(peer!=p||me)return;host=true;me=1;api.guest=false;run();say('')});
    p.on('connection',conn=>{let i=0;conn.on('open',()=>{if(links.size+1>=MOST){send(conn,{k:'no',why:'full'});setTimeout(()=>conn.close(),500)}});
      conn.on('data',m=>{if(peer!=p)return;if(!i){if(m?.k!='hi'||links.size+1>=MOST)return;if(m.v!==VERSION){send(conn,{k:'no',why:'version'});setTimeout(()=>conn.close(),500);return}
          i=next++;links.set(i,{conn,at:performance.now()});send(conn,{k:'wel',v:VERSION,i,gone:harvest?.ids()||[],built:pieces()});lose(m.gone);all({k:'gone',l:Array.isArray(m.gone)?m.gone.slice(0,4000):[],f:i},i);
          for(const b of Array.isArray(m.built)?m.built.slice(0,40):[])if(Array.isArray(b)){made?.theirs(i,b);all({k:'put',b,f:i},i)}meet(i);return}
        const l=links.get(i);if(l){l.at=performance.now();hear(m,i)}});
      conn.on('close',()=>i&&lost(i));conn.on('error',()=>i&&lost(i))});
    p.on('disconnected',()=>{if(peer==p&&!p.destroyed)setTimeout(()=>{if(peer==p&&p.disconnected&&!p.destroyed)p.reconnect()},3000)});   // the room goes on without it, but nobody new could join
    p.on('error',e=>{if(peer!=p)return;if(e.type=='unavailable-id'&&!me&&tries++<4){peer=null;p.destroy();return start()}if(!me)quit(NOPE,true)})}
  async function join(text){if(peer)return;const want=String(text).toUpperCase().replace(/[^A-Z]/g,'');if(want.length!=5)return say('A room code has five letters.',true);say('Joining '+want+'…');try{await library()}catch{return quit(NOPE,true)}
    code=want;const p=peer=new Peer(globalThis.peerOptions);waiting=setTimeout(()=>{if(!me)quit('Could not connect to that room. One of the networks may be blocking it.',true)},20000);
    p.on('open',()=>{if(peer!=p||links.size)return;const conn=p.connect(NAME+want,{reliable:true});links.set(1,{conn,at:performance.now()});
      conn.on('open',()=>{send(conn,{k:'hi',v:VERSION,gone:harvest?.ids()||[],built:made?.mine()||[]});run()});conn.on('data',m=>{if(peer!=p)return;const l=links.get(1);if(l)l.at=performance.now();fromHost(m)});
      conn.on('close',()=>{if(peer==p)quit('The room has closed. You can carry on by yourself.',true)})});
    p.on('error',e=>{if(peer!=p||me)return;quit(e.type=='peer-unavailable'?`There is no room called ${want}. Check the letters with your friend.`:NOPE,true)})}
  function quit(text='',bad=false){clearInterval(timer);clearTimeout(waiting);const p=peer,inside=me;peer=null;me=0;host=false;api.guest=false;code='';tries=0;next=2;links.clear();for(const i of [...folk.keys()])part(i);if(inside)herd.leave();try{p?.destroy()}catch{}say(text,bad)}
  addEventListener('pagehide',()=>{try{peer?.destroy()}catch{}});

  /* ---------- what the rest of the game tells us ---------- */
  const api={guest:false,start,join,quit,update(dt){if(me)follow(dt)},get code(){return code},get on(){return!!me},get host(){return host},folk,
    harm(i,v,n){const l=links.get(i);if(l)send(l.conn,{k:'harm',w:Math.round(v),p:arr(n.p),a:n.kind=='ape'?1:0})},
    strike(n,w,d,p){tell({k:'hit',id:n.id,w:Math.round(w),d:arr(d),p:arr(p)})},
    struck(n,w,d,p,s,x){if(host)all({k:'see',id:n.id,w:Math.round(w),d:arr(d),p:arr(p),s,x:x?1:0})},
    pvp(to,w,d){tell({k:'pvp',to,w:Math.round(w),d:arr(d),f:me})},fell(d){tell({k:'fell',d:arr(d),f:me})},
    broke(id,d){tell({k:'brk',id,d:arr(d),f:me})},placed(b){tell({k:'put',b:[b.id,b.kind,b.x,b.z,b.yaw],f:me})},removed(b){tell({k:'rm',id:b.id,f:me})},hitPiece(b){tell({k:'tap',to:b.from,id:b.id,f:me})}};
  life.net=api;if(made)made.net=api;if(harvest)harvest.net=api;return api}
