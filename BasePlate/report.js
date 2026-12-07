/* Report pages (A4) + drawings + contour plots */
(function(g){
const RP={};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const f0=v=>Math.round(v).toLocaleString('en-US'),f1=v=>(+v).toFixed(1),f2=v=>(+v).toFixed(2),f3=v=>(+v).toFixed(3);
const sig=v=>{const a=Math.abs(v);return a>=100?f0(v):a>=10?f2(v):f3(v)};
const PAL=['#e00000','#ff4a00','#ff9100','#ffd000','#d8f000','#7ee000','#20d040','#00d090','#00d8d8','#00a8ff','#0068ff','#1030e0'];
RP.PAL=PAL;
const colOf=(v,lo,hi)=>{if(hi-lo<1e-12)return PAL[6];let k=Math.floor((v-lo)/(hi-lo)*PAL.length);return PAL[Math.max(0,Math.min(PAL.length-1,k))]};
const colRects=i=>{const d=i.d,bf=i.bf,tf=i.tf,tw=i.tw||tf,sh=i.shape||'H';
 if(sh==='C')return [[-d/2,-bf/2,d,tw],[-d/2,-bf/2,tf,bf],[d/2-tf,-bf/2,tf,bf]];
 if(sh==='L')return [[-d/2,-bf/2,d,tf],[-d/2,-bf/2,tf,bf]];
 return [[-d/2,-bf/2,tf,bf],[d/2-tf,-bf/2,tf,bf],[-d/2+tf,-tw/2,d-2*tf,tw]]};
RP.colRects=colRects;
const ribRects=(i,ribs)=>ribs.map(r=>{const fx=(i.shape==='L')?0:0;if(r.dir==='x'){const a=Math.min(r.a,r.b),b=Math.max(r.a,r.b);return [a,r.c-r.t/2,b-a,r.t]}const a=Math.min(r.a,r.b),b=Math.max(r.a,r.b);return [r.c-r.t/2,a,r.t,b-a]});

// generic frame: returns {s,X,Y,open,close}
function frame(W,H,ext,pad){const s=Math.min((W-2*pad)/ext[0],(H-2*pad)/ext[1]);const cx=W/2,cy=H/2;return {s,X:x=>cx+x*s,Y:y=>cy-y*s}}
function overlay(i,R,F,opt={}){let o='';const N=i.N,B=i.B;
 o+=`<rect x="${F.X(-N/2)}" y="${F.Y(B/2)}" width="${N*F.s}" height="${B*F.s}" fill="none" stroke="#333" stroke-width="1.2"/>`;
 for(const [x,y,w,h] of colRects(i))o+=`<rect x="${F.X(x)}" y="${F.Y(y+h)}" width="${w*F.s}" height="${h*F.s}" fill="${opt.colFill||'none'}" stroke="#555" stroke-width=".8"/>`;
 for(const [x,y,w,h] of ribRects(i,R.ribs))o+=`<rect x="${F.X(x)}" y="${F.Y(y+h)}" width="${w*F.s}" height="${Math.max(h*F.s,1.5)}" fill="${opt.ribFill||'none'}" stroke="#666" stroke-width=".7"/>`;
 if(opt.anc!==false)for(const [x,y] of R.anc)o+=`<circle cx="${F.X(x)}" cy="${F.Y(y)}" r="${Math.max(i.da/2*F.s,3.5)}" fill="#f7b6c8" stroke="none"/>`;
 return o}
function legend(x0,y0,w,lo,hi,dec){const n=PAL.length,bw=w/n;let o='';
 for(let k=0;k<n;k++)o+=`<rect x="${x0+k*bw}" y="${y0}" width="${bw}" height="10" fill="${PAL[k]}" stroke="#fff" stroke-width=".5"/>`;
 for(let k=0;k<=n;k++){const v=lo+(hi-lo)*k/n,x=x0+k*bw;o+=`<text x="${x}" y="${k%2?y0-3:y0+21}" font-size="8.5" text-anchor="middle" fill="#222">${(+v).toFixed(dec)}</text>`}
 return o}
// element contour
RP.contour=function(i,R,key,opt={}){const W=opt.W||420,H=opt.H||440,F=frame(W,H-60,[i.N,i.B],14);
 const val=e=>key==='p'?e.p:e[key]*(opt.scale||1);
 let lo=Infinity,hi=-Infinity;for(const e of R.els){const v=val(e);if(key==='p'&&v<=0)continue;lo=Math.min(lo,v);hi=Math.max(hi,v)}
 if(key==='p')lo=0;if(!isFinite(lo)){lo=0;hi=1}
 let o=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" font-family="Arial,sans-serif">`;
 let best=null;
 for(const e of R.els){const v=val(e);const x0=e.cx-e.dx/2,y1=e.cy+e.dy/2;
  if(key==='p'&&v<=0){o+=`<rect x="${F.X(x0)}" y="${F.Y(y1)}" width="${e.dx*F.s+.3}" height="${e.dy*F.s+.3}" fill="#f4f4f4" stroke="#e2e2e2" stroke-width=".3"/>`;continue}
  o+=`<rect x="${F.X(x0)}" y="${F.Y(y1)}" width="${e.dx*F.s+.3}" height="${e.dy*F.s+.3}" fill="${colOf(v,lo,hi)}" stroke="#fff" stroke-width=".25"/>`;
  if(opt.mark&&(!best||Math.abs(v)>Math.abs(val(best))))best=e}
 o+=overlay(i,R,F,{ribFill:'#bbb'});
 if(opt.mark&&best){const v=val(best),x=F.X(best.cx),y=F.Y(best.cy);o+=`<circle cx="${x}" cy="${y}" r="3" fill="none" stroke="#000"/><rect x="${x+5}" y="${y-9}" width="${(sig(v)+' '+opt.unit).length*5.6+6}" height="13" fill="#fff" stroke="#000" stroke-width=".5"/><text x="${x+8}" y="${y+1}" font-size="9">${sig(v)} ${opt.unit}</text>`}
 o+=legend(20,H-30,W-40,lo,hi,opt.dec??2);
 return o+'</svg>'};
// anchor force plot
RP.anchors=function(i,R,opt={}){const W=opt.W||420,H=opt.H||440,F=frame(W,H-60,[i.N,i.B],14);
 const T=R.T.map(v=>-v/1e3),lo=Math.min(0,...T),hi=0;
 let o=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" font-family="Arial,sans-serif">`;
 for(const e of R.els){o+=`<rect x="${F.X(e.cx-e.dx/2)}" y="${F.Y(e.cy+e.dy/2)}" width="${e.dx*F.s}" height="${e.dy*F.s}" fill="none" stroke="#e6e6e6" stroke-width=".3"/>`}
 o+=overlay(i,R,F,{anc:false});
 R.anc.forEach(([x,y],k)=>{const v=T[k],sz=Math.max(i.da*F.s,9);
  if(v<0)o+=`<rect x="${F.X(x)-sz/2}" y="${F.Y(y)-sz/2}" width="${sz}" height="${sz}" fill="${colOf(v,lo,hi)}" stroke="#c00" stroke-width=".8"/><text x="${F.X(x)}" y="${F.Y(y)-sz/2-4}" font-size="9" text-anchor="middle">${f2(v)}</text>`;
  else o+=`<circle cx="${F.X(x)}" cy="${F.Y(y)}" r="${Math.max(i.da/2*F.s,3.5)}" fill="#f7b6c8"/>`});
 o+=legend(20,H-30,W-40,lo,hi,2);return o+'</svg>'};
// plan drawing with dimensions
RP.plan=function(i,R,opt={}){const W=opt.W||360,H=opt.H||300,ped=i.pmode!=='none'&&i.Lp<4*i.N;const ext=ped?[i.Lp,i.Bp]:[i.N,i.B];const F=frame(W,H,ext,44);const N=i.N,B=i.B;
 let o=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" font-family="Arial,sans-serif" font-size="10">`;
 if(ped)o+=`<rect x="${F.X(-i.Lp/2)}" y="${F.Y(i.Bp/2)}" width="${i.Lp*F.s}" height="${i.Bp*F.s}" fill="none" stroke="#888" stroke-dasharray="5 3"/>`;
 o+=`<rect x="${F.X(-N/2)}" y="${F.Y(B/2)}" width="${N*F.s}" height="${B*F.s}" fill="#c9cfe6" stroke="#222"/>`;
 for(const [x,y,w,h] of ribRects(i,R.ribs))o+=`<rect x="${F.X(x)}" y="${F.Y(y+h)}" width="${w*F.s}" height="${Math.max(h*F.s,1.5)}" fill="#d9d9d9" stroke="#444" stroke-width=".7"/>`;
 for(const [x,y,w,h] of colRects(i))o+=`<rect x="${F.X(x)}" y="${F.Y(y+h)}" width="${w*F.s}" height="${h*F.s}" fill="#f4a9b6" stroke="#333" stroke-width=".8"/>`;
 const r=Math.max(i.da/2*F.s,4);
 for(const [x,y] of R.anc){const X=F.X(x),Y=F.Y(y);o+=`<circle cx="${X}" cy="${Y}" r="${r}" fill="none" stroke="#1030e0" stroke-width="1.2"/><circle cx="${X}" cy="${Y}" r="${r*.55}" fill="none" stroke="#1030e0"/><path d="M${X-r*1.4} ${Y}H${X+r*1.4}M${X} ${Y-r*1.4}V${Y+r*1.4}" stroke="#1030e0" stroke-width=".8"/>`}
 const dimH=(x1,x2,y,txt,off)=>{const Y=F.Y(y)+off;return `<path d="M${F.X(x1)} ${Y}H${F.X(x2)}M${F.X(x1)} ${Y-4}V${Y+4}M${F.X(x2)} ${Y-4}V${Y+4}" stroke="#000" stroke-width=".7"/><text x="${(F.X(x1)+F.X(x2))/2}" y="${Y-3}" text-anchor="middle">${txt}</text>`};
 const dimV=(y1,y2,x,txt,off)=>{const X=F.X(x)+off;return `<path d="M${X} ${F.Y(y1)}V${F.Y(y2)}M${X-4} ${F.Y(y1)}H${X+4}M${X-4} ${F.Y(y2)}H${X+4}" stroke="#000" stroke-width=".7"/><text x="${X-3}" y="${(F.Y(y1)+F.Y(y2))/2}" text-anchor="middle" transform="rotate(-90 ${X-3} ${(F.Y(y1)+F.Y(y2))/2})">${txt}</text>`};
 const top=(ped?i.Bp/2:B/2),left=(ped?-i.Lp/2:-N/2);
 o+=dimH(-N/2,N/2,top,f0(N),-26)+dimH(-i.d/2,i.d/2,top,f0(i.d),-12);
 o+=dimV(-B/2,B/2,left,f0(B),-24)+dimV(-i.bf/2,i.bf/2,left,f0(i.bf),-10);
 const xa=N/2-i.ed;o+=dimH(xa,N/2,-(ped?i.Bp/2:B/2),f0(i.ed),18);
 const ya=B/2-i.eb;o+=dimV(-B/2,-ya,(ped?i.Lp/2:N/2),f0(i.eb),16);
 if(ped)o+=`<text x="${F.X(i.Lp/2)-3}" y="${F.Y(-i.Bp/2)-4}" text-anchor="end" fill="#666" font-size="9">PEDESTAL ${f0(i.Lp)}×${f0(i.Bp)}</text>`;
 return o+'</svg>'};
// elevation
RP.elev=function(i,R,opt={}){const W=opt.W||330,H=opt.H||300,N=i.N,tp=i.tp,gr=i.grt||0,hr=Math.max(i.rib?i.hr:0,i.ribB?i.hB:0),hef=i.hef,colH=Math.max(hr*1.4,i.d*0.5,120);
 const sx=(W-90)/N,sy=Math.min(sx,(H-40)/(colH+tp+gr+hef+40));const s=Math.min(sx,sy),cx=W/2+10,y0=24+(colH)*s; // y0 = plate top
 const X=x=>cx+x*s;let o=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" font-family="Arial,sans-serif" font-size="10">`;
 const tps=Math.max(tp*s,4),grs=Math.max(gr*s,gr>0?3:0);
 // concrete
 const cw=i.pmode!=='none'&&i.Lp<3*N?i.Lp:N*1.3;o+=`<rect x="${X(-cw/2)}" y="${y0+tps+grs}" width="${cw*s}" height="${H-(y0+tps+grs)-6}" fill="#f2f2f2" stroke="#999" stroke-dasharray="4 3"/>`;
 if(grs)o+=`<rect x="${X(-N/2)}" y="${y0+tps}" width="${N*s}" height="${grs}" fill="#bdbdbd" stroke="#777" stroke-width=".5"/>`;
 // column
 o+=`<rect x="${X(-i.d/2)}" y="${y0-colH*s}" width="${i.d*s}" height="${colH*s}" fill="#f4a9b6" stroke="#333" stroke-width=".8"/>`;
 if((i.shape||'H')!=='L')o+=`<path d="M${X(-i.d/2+i.tf)} ${y0-colH*s}V${y0}M${X(i.d/2-i.tf)} ${y0-colH*s}V${y0}" stroke="#333" stroke-width=".5" stroke-dasharray="3 2"/>`;
 o+=`<path d="M${X(-i.d/2)-8} ${y0-colH*s}l8 -6 8 6" fill="none" stroke="#333" stroke-width=".6"/>`;
 // ribs (x-dir) as profiles
 for(const r of R.ribs.filter(r=>r.dir==='x')){const a=Math.min(r.a,r.b),b=Math.max(r.a,r.b);o+=`<rect x="${X(a)}" y="${y0-r.h*s}" width="${(b-a)*s}" height="${r.h*s}" fill="#ffd9e0" stroke="#444" stroke-width=".7" stroke-dasharray="3 2"/>`}
 for(const r of R.ribs.filter(r=>r.dir==='y'))o+=`<rect x="${X(r.c-r.t/2)}" y="${y0-r.h*s}" width="${Math.max(r.t*s,1.5)}" height="${r.h*s}" fill="#ccc" stroke="#444" stroke-width=".6"/>`;
 // plate
 o+=`<rect x="${X(-N/2)}" y="${y0}" width="${N*s}" height="${tps}" fill="#c9cfe6" stroke="#222"/>`;
 // anchors
 const xs=[...new Set(R.anc.map(a=>Math.round(a[0])))];
 for(const x of xs){const X0=X(x),dw=Math.max(i.da*s,3);o+=`<path d="M${X0-dw/2} ${y0-1.2*i.da*s}V${y0+tps+grs+hef*s}M${X0+dw/2} ${y0-1.2*i.da*s}V${y0+tps+grs+hef*s}" stroke="#1030e0" stroke-width=".7" stroke-dasharray="3 2"/><rect x="${X0-dw*0.9}" y="${y0-0.9*i.da*s}" width="${dw*1.8}" height="${0.8*i.da*s}" fill="none" stroke="#1030e0"/><rect x="${X0-dw*1.1}" y="${y0+tps+grs+hef*s-3}" width="${dw*2.2}" height="4" fill="none" stroke="#1030e0"/>`}
 // dims
 const dv=(y1,y2,x,txt)=>`<path d="M${x} ${y1}V${y2}M${x-3} ${y1}H${x+3}M${x-3} ${y2}H${x+3}" stroke="#000" stroke-width=".6"/><text x="${x+4}" y="${(y1+y2)/2+3}">${txt}</text>`;
 const xr=X(N/2)+10;o+=dv(y0,y0+tps,xr,f0(tp));if(grs)o+=dv(y0+tps,y0+tps+grs,xr+24,f0(gr));
 if(hr)o+=dv(y0-hr*s,y0,X(N/2)+10,f0(hr)).replace(`x="${X(N/2)+14}"`,`x="${X(N/2)+14}"`);
 o+=dv(y0+tps+grs,y0+tps+grs+hef*s,X(-N/2)-14,'hef '+f0(hef)).replace(/x="([\d.]+)" y="([\d.]+)">hef/,(m,a,b)=>`x="${+a-60}" y="${b}">hef`);
 return o+'</svg>'};
// column section
RP.sec=function(i,opt={}){const W=opt.W||200,H=opt.H||170,F=frame(W,H,[i.d,i.bf],34);let o=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" font-family="Arial,sans-serif" font-size="9.5">`;
 for(const [x,y,w,h] of colRects(i))o+=`<rect x="${F.X(x)}" y="${F.Y(y+h)}" width="${w*F.s}" height="${h*F.s}" fill="#f4a9b6" stroke="#222" stroke-width=".8"/>`;
 const T=F.Y(i.bf/2)-10,Lx=F.X(-i.d/2)-10;
 o+=`<path d="M${F.X(-i.d/2)} ${T}H${F.X(i.d/2)}M${F.X(-i.d/2)} ${T-3}v6M${F.X(i.d/2)} ${T-3}v6" stroke="#000" stroke-width=".6"/><text x="${W/2}" y="${T-4}" text-anchor="middle">${i.shape==='L'?'A':'d'} = ${i.d}</text>`;
 o+=`<path d="M${Lx} ${F.Y(i.bf/2)}V${F.Y(-i.bf/2)}M${Lx-3} ${F.Y(i.bf/2)}h6M${Lx-3} ${F.Y(-i.bf/2)}h6" stroke="#000" stroke-width=".6"/><text x="${Lx-4}" y="${H/2}" text-anchor="middle" transform="rotate(-90 ${Lx-4} ${H/2})">${i.shape==='L'?'B':'bf'} = ${i.bf}</text>`;
 o+=`<text x="${W/2}" y="${H-6}" text-anchor="middle">${i.shape==='L'?`t = ${i.tf}`:`tw = ${i.tw}, tf = ${i.tf}`}</text>`;
 return o+'</svg>'};
// ratio bars (Midas-like)
RP.bars=function(items,W=560){const H=16*items.length+26,x0=170,w=W-x0-20,sc=w/1.5;let o=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" font-family="Arial,sans-serif" font-size="10">`;
 items.forEach(([lab,v],k)=>{const y=4+k*16;o+=`<text x="4" y="${y+11}">${esc(lab)}</text><rect x="${x0}" y="${y+3}" width="${w*1/1.5*1.5}" height="9" fill="#ececec"/><rect x="${x0}" y="${y+3}" width="${Math.min(v,1.5)*sc}" height="9" fill="${v<=1?'#2f74d0':'#d22'}"/><text x="${x0+Math.min(v,1.5)*sc+3}" y="${y+11}" font-size="8.5">${(+v).toFixed(2)}</text><path d="M0 ${y+15}H${W}" stroke="#999" stroke-dasharray="4 3" stroke-width=".5"/>`});
 const yb=4+items.length*16;for(let k=0;k<=15;k++){const x=x0+k*0.1*sc;o+=`<path d="M${x} 2V${yb}" stroke="#bbb" stroke-dasharray="2 3" stroke-width=".5"/><text x="${x}" y="${yb+12}" font-size="8" text-anchor="middle">${(k/10).toFixed(2)}</text>`}
 return o+'</svg>'};
// rib diagram
RP.ribDiag=function(rb,W=520,H=170){const pts=rb.gov.pts,root=rb.gov.r.root,dist=s=>Math.abs(s-root),L=rb.Lb;
 const M=[],V=[];for(const q of pts){M.push([dist(q.s1),Math.abs(q.M1)/1e6],[dist(q.s2),Math.abs(q.M2)/1e6]);V.push([dist(q.s1),Math.abs(q.V)/1e3],[dist(q.s2),Math.abs(q.V)/1e3])}
 M.sort((a,b)=>a[0]-b[0]);V.sort((a,b)=>a[0]-b[0]);
 const pane=(data,y0,h,lab,col)=>{const mx=Math.max(1e-9,...data.map(d=>d[1])),X=x=>50+x/L*(W-70),Y=v=>y0+h-v/mx*h;let o=`<path d="M50 ${y0+h}H${W-20}" stroke="#555"/><text x="4" y="${y0+12}" font-size="10">${lab}</text>`;
  o+=`<path d="M${X(0)} ${y0+h}${data.map(d=>`L${X(d[0])} ${Y(d[1])}`).join('')}L${X(L)} ${y0+h}Z" fill="${col}33" stroke="${col}" stroke-width="1.2"/>`;
  o+=`<text x="${X(data[0][0])+4}" y="${Y(data[0][1])+12}" font-size="9.5" fill="${col}">${sig(data.reduce((b,d)=>d[1]>b?d[1]:b,0))}</text>`;return o};
 let o=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" font-family="Arial,sans-serif" font-size="9">`;
 o+=pane(M,8,60,'M (kN·m)','#d02040')+pane(V,92,60,'V (kN)','#1050d0');
 o+=`<text x="50" y="${H-2}">기둥면 (고정단)</text><text x="${W-20}" y="${H-2}" text-anchor="end">판 끝 · L = ${f0(L)} mm</text>`;return o+'</svg>'};

// ---------- table helpers
const tb=(head,rows,cls='')=>`<table class="rt ${cls}"><thead>${(Array.isArray(head[0])?head:[head]).map(r=>`<tr>${r.map(c=>typeof c==='object'?`<th colspan="${c.span||1}">${c.t}</th>`:`<th>${c}</th>`).join('')}</tr>`).join('')}</thead><tbody>${rows.map(r=>`<tr>${r.map((c,k)=>`<td${k===0&&r.length>3?' class="l"':''}>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
const rt=v=>v==null?'-':`<span class="${v<=1?'rb':'rr'}">${v<0.1?(+v).toFixed(4):(+v).toFixed(3)}</span>`;

RP.build=function(i,R,D,H,meta){
 const pages=[];const name=esc(meta.member||'BP01'),date=meta.date;
 const P=(body)=>pages.push(body);
 const sec=meta.secName,tags=D.ribs;
 const codeP=i.code==='AISC'?'AISC DG1 / AISC 360-22':'KDS 14 31 10 : 2024',codeA=i.code==='AISC'?'ACI 318-19 Ch.17':'KDS 14 20 54 : 2021';
 const ancType=`Cast-In-Place Anchor Bolt`,ped=i.pmode!=='none';
 const nRibX=i.rib?Math.round(i.nr):0,nRibY=i.ribB?((i.bFl?1:0)+(i.bWeb&&i.shape==='H'?1:0)):0;
 // P1 input
 P(`<h2 class="sq">INPUT DATA</h2>
 <h3>1. General Information</h3>${tb([[{t:'Base Plate',span:2},{t:'Anchor Bolt',span:2}],['Design Code','Code Unit','Design Code','Code Unit']],[[codeP,'N, mm',codeA,'N, mm']])}
 <h3>2. Material</h3>${tb(['Base Plate','Rib / Wing','Anchor Bolt','Concrete'],[[esc(meta.pmat)+` (Fy ${i.Fy}MPa)`,(i.rib||i.ribB)?`Fy ${i.Fyr}MPa`:'-',esc(meta.amat),f2(i.fc)+'MPa']])}
 <h3>3. Section</h3><div class="two"><div>${tb(['Column','Base Plate','Pedestal','Grout'],[[esc(sec),`${f0(i.N)}x${f0(i.B)}x${f2(i.tp)}t ( Rectangle )`,ped?`${f0(i.Lp)}x${f0(i.Bp)}`:'-',f3(i.grt||0)+'mm']])}</div><div class="secd">${RP.sec(i)}</div></div>
 <h3>4. Rib Plate</h3>${tb(['Height','Thickness','No(X)','No(Y)'],[[i.rib?f0(i.hr)+'mm':(i.ribB?f0(i.hB)+'mm':'-'),i.rib?f2(i.trb)+'mm':(i.ribB?f2(i.tB)+'mm':'-'),nRibX+'EA',nRibY+'EA']])}
 <p class="cap">No(X): 플랜지당 N방향(d방향) 리브 수, No(Y): B방향 리브 열 수</p>
 <h3>5. Anchor Bolt</h3><h4>(1) Anchor Bolt</h4>${tb(['Install Type','Anchor Type','Concrete','Dist. of J/L-Bolt'],[[ancType,'Headed Bolt',i.crk?'Cracked Section':'Uncracked Section','-']])}
 ${tb(['No.','Type','Length ( hef )','Position( X )','Position( Y )'],[[R.anc.length+'EA','M'+i.da,f0(i.hef)+'mm',f2(i.ed)+'mm',f2(i.eb)+'mm']])}
 <h4>(2) Strength reduction factor</h4>${tb([[{t:'Steel',span:2},{t:'Concrete',span:2}],['Tension','Shear','Tension','Shear']],[[f3(i.code==='AISC'?0.75:i.phST),f3(i.code==='AISC'?0.75:i.phSV),f3(i.phCT),f3(i.phCV)]])}
 <h4>(3) FEM Model</h4>${tb(['Plate Element','Mesh','Concrete Spring','Anchor Spring'],[[`MITC4 (t=${i.tp})`,`${R.nEl} el. / ${R.nNode} nodes (≈${f0(R.h)}mm)`,`ks = ${f3(R.ks)} N/mm³ (압축전용)`,`k = ${f0(R.ka/1e3)} kN/mm (인장전용)`]])}`);
 // P2 drawings + forces + summary BP
 const rowsBP=(arr)=>arr.map(([a,b,c,r,n])=>[a,b,c,rt(r),n]);
 const ribRows=[];if(tags.length)for(const r of tags)ribRows.push([`${r.tag} Moment Strength ( kN·m )`,f3(r.M/1e6),f3(r.pM/1e6),rt(r.rM),'ø = 0.900'],[`${r.tag} Shear Strength ( kN )`,f2(r.V/1e3),f2(r.pV/1e3),rt(r.rV),'ø = 0.900']);
 else ribRows.push(['Moment Strength ( kN·m )','-','-','-','-'],['Shear Strength ( kN )','-','-','-','-']);
 const ch=H&&H.chair;
 P(`<div class="dw"><div>${RP.plan(i,R,{W:330,H:300})}<p class="cap">PLAN</p></div><div>${RP.elev(i,R,{W:320,H:300})}<p class="cap">ELEVATION</p></div></div>
 <h3>6. Design Forces</h3>${tb(['P<sub>u</sub>','M<sub>ux</sub> (강축)','M<sub>uy</sub> (약축)','V<sub>ux</sub>','V<sub>uy</sub>'],[[f3(i.Pu)+'kN',f2(i.Mux)+'kN·m',f3(i.Muy||0)+'kN·m',f2(i.Vux||0)+'kN',f2(i.Vuy||0)+'kN']])}
 <h3>7. Calculation Summary ( Base Plate )</h3><h4>(1) Bearing Stress</h4>${tb(['Category','Value','Criteria','Ratio','Note'],rowsBP([['Compression - Concrete ( MPa )',f3(D.bear.smax),f2(D.bear.pFn),D.bear.ratio,'ø = 0.650'],['Tension - Anchor Bolt ( kN )',f2(D.anchorT.Tmax/1e3),f1(D.anchorT.pN/1e3),D.anchorT.ratio,'ø = '+f3(D.anchorT.phi)]]),'w5')}
 <h4>(2) Base Plate</h4>${tb(['Category','Value','Criteria','Ratio','Note'],rowsBP([['Moment Strength ( Mxx ) ( kN·m/m )',f3(D.plate.Mxx/1e3),f2(D.plate.pMn/1e3),D.plate.rx,'ø = 0.900'],['Moment Strength ( Myy ) ( kN·m/m )',f3(D.plate.Myy/1e3),f2(D.plate.pMn/1e3),D.plate.ry,'ø = 0.900']]),'w5')}
 <h4>(3) Rib Plate</h4>${tb(['Category','Value','Criteria','Ratio','Note'],ribRows,'w5')}
 <h4>(4) Anchor Chair</h4>${tb(['Category','Value','Criteria','Ratio','Note'],ch?ch.map(([a,b,c])=>{const [v,cr]=b.split(' / ');return [a,v,cr,rt(c),'']}):[['Cap / Chair Rib','-','-','-','-']],'w5')}`);
 // P3 summary anchor
 const tr=D.anc.tens.map(x=>[x.name+' ( kN )',x.na?'-':f2(x.Nua/1e3),x.na?'-':f2(x.Nn/1e3),x.na?'-':rt(x.ratio),x.na?'-':'ø = '+f3(x.phi)]);
 const sr=D.anc.shr.map(x=>[x.name+' ( kN )',x.na?'-':f3(x.Vua/1e3),x.na?'-':f2(x.Vn/1e3),x.na?'-':rt(x.ratio),x.na?'-':'ø = '+f3(x.phi)]);
 const anSum=`<h4>(1) Required edge distances, spacings, and thicknesses to preclude splitting failure</h4>${tb(['Category','Value','Criteria','Ratio','Note'],[['Minimum spacing of anchors ( mm )',f0(D.spacing.smin),f2(D.spacing.sreq),rt(D.spacing.ratio),'s<sub>req</sub> / s<sub>min</sub>'],['Minimum edge distances ( mm )','-','-','-','-'],['Limit of embedment depth ( mm )','-','-','-','-']],'w5')}
 <h4>(2) Tensile strength</h4>${tb(['Category','N<sub>ua</sub>','N<sub>n</sub>','N<sub>ua</sub> / ( ø N<sub>n</sub> )','Note'],tr,'w5')}<p class="ft">* anchor having the highest loading<br>** anchor group (anchors in tension)</p>
 <h4>(3) Shear strength</h4>${tb(['Category','V<sub>ua</sub>','V<sub>n</sub>','V<sub>ua</sub> / ( ø V<sub>n</sub> )','Note'],sr,'w5')}<p class="ft">* anchor having the highest loading<br>** anchor group (relevant anchors)</p>
 <h4>(4) Combined Ratio</h4>${tb(['Category','Value','Criteria','Ratio','Note'],[['Combined Ratio',f3(D.anc.comb.value),'1.200',rt(D.anc.comb.ratio),esc(D.anc.comb.cond)]],'w5')}`;
 P(`<h3>8. Calculation Summary ( Anchor Bolt )</h3>${anSum}
 <h3>9. Overall</h3>${tb(['Governing item','Ratio','Result'],[[esc(meta.gov[0]),rt(meta.gov[1]),meta.gov[1]<=1?'<b class="rb">O.K</b>':'<b class="rr">N.G</b>']])}`);
 // P4 bearing contours
 P(`<h2 class="sq">CALCULATION RESULT [ BASE PLATE ]</h2><h3>1. Bearing Stress</h3><h4>(1) Compression - Concrete ( MPa )</h4><div class="cc">${RP.contour(i,R,'p',{W:430,H:430,dec:2,mark:true,unit:'MPa'})}</div>
 <h4>(2) Tension - Anchor Bolt ( kN )</h4><div class="cc">${RP.anchors(i,R,{W:380,H:370})}</div>`);
 // P5 check bearing + Mxx
 P(`<h3>2. Check bearing stress of base plate</h3><h4>(1) Check bearing stress of base plate</h4><p class="cap l">Calculation Summary ( Bearing Stress )</p>
 ${RP.bars([['Compression - Concrete',D.bear.ratio],['Tension - Anchor Bolt',D.anchorT.ratio]])}
 ${tb(['σ<sub>max</sub>','σ<sub>min</sub>','ø','F<sub>n</sub>','σ<sub>max</sub> / øF<sub>n</sub>'],[[f3(D.bear.smax)+'MPa',f3(D.bear.smin)+'MPa','0.650',f2(D.bear.Fn)+'MPa',rt(D.bear.ratio)]])}
 <h4>(2) Check tension stress of anchor bolt</h4><ul class="li"><li>T<sub>u.max</sub> = ${f2(-D.anchorT.Tmax/1e3)}kN</li><li>T<sub>u.min</sub> = ${f2(-D.anchorT.Tmin/1e3)}kN</li><li>앵커 인장 (부호 −: 인장): ${R.T.map(v=>f2(-v/1e3)).join(', ')} kN</li><li>평형: 콘크리트 반력 ${f2(R.Rc/1e3)} kN − 앵커 인장 ${f2(R.Ta/1e3)} kN = ${f2((R.Rc-R.Ta)/1e3)} kN (Pu = ${f2(i.Pu)} kN)</li></ul>
 <h3>3. Moment Diagram</h3><h4>(1) Mxx ( kN·m/m, Element Force. Nodal Average is not Applied. )</h4><div class="cc">${RP.contour(i,R,'Mxx',{W:400,H:410,scale:1e-3,mark:true,unit:'kN·m/m'})}</div>`);
 P(`<h4>(2) Myy ( kN·m/m, Element Force. Nodal Average is not Applied. )</h4><div class="cc">${RP.contour(i,R,'Myy',{W:400,H:410,scale:1e-3,mark:true,unit:'kN·m/m'})}</div>
 <h3>4. Shear Force Diagram</h3><h4>(1) Vxx ( kN/m, Element Force. Nodal Average is not Applied. )</h4><div class="cc">${RP.contour(i,R,'Qx',{W:400,H:410,scale:1,mark:true,unit:'kN/m',dec:1})}</div>`);
 P(`<h4>(2) Vyy ( kN/m, Element Force. Nodal Average is not Applied. )</h4><div class="cc">${RP.contour(i,R,'Qy',{W:400,H:410,scale:1,mark:true,unit:'kN/m',dec:1})}</div>
 <h3>5. Check base plate</h3><p class="cap l">Calculation Summary ( Base Plate )</p>${RP.bars([['Moment Strength ( Mxx )',D.plate.rx],['Moment Strength ( Myy )',D.plate.ry]])}
 <h4>(1) Design Moment (${D.plate.avg?'Use Average 3×3':'Use Element Maximum'})</h4>${tb(['M<sub>u</sub>','ø','Z<sub>bp</sub>','M<sub>n</sub>','M<sub>u</sub> / øM<sub>n</sub>'],[[f3((Math.abs(D.plate.Mxx)>Math.abs(D.plate.Myy)?D.plate.Mxx:D.plate.Myy)/1e3)+'kN·m/m','0.900',f0(D.plate.Z)+' mm³/mm',f2(D.plate.Mn/1e3)+'kN·m/m',rt(Math.max(D.plate.rx,D.plate.ry))]])}`);
 // ribs
 if(tags.length){let b=`<h3>6. Force Diagram ( Rib Plate )</h3>`;for(const r of tags)b+=`<h4>${r.tag} — 지배 리브 ( ${r.h}×${r.t}, L = ${f0(r.Lb)} mm )</h4><div class="cc">${RP.ribDiag(r)}</div>`;
  b+=`<h3>7. Check rib plate</h3><p class="cap l">Calculation Summary ( Rib Plate )</p>${RP.bars(tags.flatMap(r=>[[r.tag+' Moment Strength',r.rM],[r.tag+' Shear Strength',r.rV],[r.tag+' Weld',r.rW]]))}`;
  b+=`<h4>(1) Check Moment Capacity</h4>${tb(['Rib','M<sub>u</sub>','M<sub>n.YIELD</sub>','M<sub>n.LTB</sub>','øM<sub>n</sub>','M<sub>u</sub> / øM<sub>n</sub>'],tags.map(r=>[r.tag,f3(r.M/1e6)+'kN·m',f3(r.Mp/1e6)+'kN·m',f3(r.Mltb/1e6)+'kN·m',f3(r.pM/1e6)+'kN·m',rt(r.rM)]))}
  <h4>(2) Check shear capacity</h4>${tb(['Rib','V<sub>u</sub>','ø','V<sub>n</sub>','V<sub>u</sub> / øV<sub>n</sub>'],tags.map(r=>[r.tag,f2(r.V/1e3)+'kN','0.900',f1(r.Vn/1e3)+'kN',rt(r.rV)]))}
  <h4>(3) Check weld ( rib – column, both sides fillet )</h4>${tb(['Rib','f<sub>r</sub>','øR<sub>nw</sub>','Ratio'],tags.map(r=>[r.tag,f1(r.fr)+'N/mm',f1(r.pRw)+'N/mm',rt(r.rW)]))}`;
  P(b)}
 // anchor results
 const S=D.size,inf=v=>isFinite(v)?f0(v)+'mm':'∞';
 P(`<h2 class="sq">CALCULATION RESULT [ ANCHOR BOLT ]</h2><h3>1. Calculate Design Force</h3>${tb(['T<sub>u1,max</sub>','T<sub>u</sub>','Anchor No.','V<sub>u1</sub>'],[[f2(D.anc.Tu1/1e3)+'kN',f2(D.anc.Tu/1e3)+'kN',R.anc.length,f3(D.anc.Vu1/1e3)+'kN']])}
 <h3>2. Calculate Size Data</h3><h4>(1) Distance from center of an anchor shaft to the edge of concrete. ( Ca )</h4>${tb(['C<sub>aT</sub>','C<sub>aB</sub>','C<sub>aL</sub>','C<sub>aR</sub>','C<sub>a,max</sub>','C<sub>a,min</sub>'],[[inf(S.cT),inf(S.cB),inf(S.cL),inf(S.cR),inf(S.camax),inf(S.camin)]])}
 ${tb(['h<sub>a</sub>','h<sub>ef</sub>','s<sub>max</sub>','s<sub>min</sub>'],[[f0(S.ha)+'mm',f0(S.hef)+'mm',f0(S.smax)+'mm',f0(S.smin)+'mm']])}
 <h3>3. Required edge distances, spacings, and thicknesses to preclude splitting failure</h3>${RP.bars([['Minimum spacing of anchors',D.spacing.ratio]])}
 <h4>(1) Minimum center-to-center spacing of anchors</h4>${tb(['s<sub>min</sub>','s<sub>req</sub> (4d<sub>a</sub>)','s<sub>req</sub> / s<sub>min</sub>'],[[f0(D.spacing.smin)+'mm',f2(D.spacing.sreq)+'mm',rt(D.spacing.ratio)]])}
 <h4>(2) Check distance from concrete edge to center of anchor bolt</h4><p class="cap l">Post-installed anchors only.</p>
 <h3>4. Calculate Tensile Strength</h3>${tb(['Category','N<sub>ua</sub>','N<sub>n</sub>','N<sub>ua</sub> / ( ø N<sub>n</sub> )','Note'],tr.map(r=>[r[0].replace(/\*+/g,''),...r.slice(1)]),'w5')}
 ${RP.bars(D.anc.tens.filter(x=>!x.na).map(x=>[x.name.replace(/\*+/g,''),x.ratio]))}`);
 P(`<h3>5. Calculate Shear Strength</h3>${tb(['Category','V<sub>ua</sub>','V<sub>n</sub>','V<sub>ua</sub> / ( ø V<sub>n</sub> )','Note'],sr.map(r=>[r[0].replace(/\*+/g,''),...r.slice(1)]),'w5')}
 ${RP.bars(D.anc.shr.filter(x=>!x.na).map(x=>[x.name.replace(/\*+/g,''),x.ratio]))}
 <h3>6. Calculate Combined Ratio</h3>${tb(['Condition','Equation','Criteria','Ratio'],[[esc(D.anc.comb.cond),'N<sub>ua</sub> / ( øN<sub>n</sub> ) + V<sub>ua</sub> / ( øV<sub>n</sub> )','1.200',rt(D.anc.comb.ratio)]])}
 <h3>7. Notes</h3><ul class="li"><li>판 해석: MITC4 Mindlin 판요소, 기둥 단면선 절점은 강체 거동(기둥 고정), 콘크리트는 압축전용 Winkler 스프링, 앵커는 인장전용 스프링 — 접촉 반복계산 ${R.it}회 수렴.</li><li>리브는 판 절점에 연결된 보요소(리브 단독 단면)로 모델링하여 기둥면 고정 캔틸레버로 거동.</li><li>전단은 앵커 강재·Pryout·Breakout으로 검토 (판 면외 해석과 분리). ${i.fric?'마찰 저항 고려.':''}</li></ul>`);
 // appendix
 const lines=D.L.concat(['','─── 참고: DG1 간이 계산 (손계산 비교) ───'],(H&&H.s)||[]);
 const per=62;for(let k=0;k<lines.length;k+=per)P(`${k===0?'<h2 class="sq">APPENDIX — 상세 계산 과정</h2>':''}<pre class="ap">${esc(lines.slice(k,k+per).join('\n'))}</pre>`);
 const n=pages.length;
 return pages.map((b,k)=>`<div class="rpage"><div class="hd"><b>STRUTECHNOLOGY</b><span>(주)스트루테크날로지<br>Base Plate Design · FEM</span></div><div class="mb">${meta.project?esc(meta.project)+' · ':''}MEMBER NAME : ${name}</div><div class="bd">${b}</div><div class="ftr"><span>${date}</span><span>${k+1} / ${n}</span></div></div>`).join('');
};
g.REPORT=RP;
})(typeof window!=='undefined'?window:globalThis);
