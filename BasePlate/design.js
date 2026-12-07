/* FEM-based design checks: bearing, plate, ribs, anchors (steel + concrete, KDS 14 20 54 / ACI 318 Ch.17) */
(function(g){
const PITCH={12:1.75,16:2,20:2.5,22:2.5,24:3,27:3,30:3.5,33:3.5,36:4,39:4,42:4.5,45:4.5,48:5,52:5,56:5.5,60:5.5,64:6};
const f0=v=>Math.round(v).toLocaleString('en-US'),f1=v=>(+v).toFixed(1),f2=v=>(+v).toFixed(2),f3=v=>(+v).toFixed(3);
g.PITCH=PITCH;
g.FEM.Ase=da=>{const p=PITCH[Math.round(da)]||da*0.115;return Math.PI/4*(da-0.9382*p)**2};

g.FEM.design=function(i,R){
 const L=[],w=[],kds=i.code!=='AISC',E=205000;
 const N=i.N,B=i.B,tp=i.tp,Fy=i.Fy,fc=i.fc,da=i.da,hef=i.hef,sq=Math.sqrt(fc),lam=1;
 const ped=i.pmode!=='none',Lp=ped?i.Lp:Infinity,Bp=ped?i.Bp:Infinity,ha=i.ha;
 const phiST=i.phST||0.75,phiSV=i.phSV||0.65,phiCT=i.phCT||0.70,phiCV=i.phCV||0.70;
 const D={L,w};
 // ---------- bearing
 const pmax=Math.max(...R.p),pmin=Math.min(...R.p.filter(v=>v>0)),A1=N*B,rt=ped?Math.min(Math.sqrt(Math.max(Lp*Bp,A1)/A1),2):2;
 const Fn=0.85*fc*rt,pFn=0.65*Fn;
 D.bear={smax:pmax,smin:isFinite(pmin)?pmin:0,phi:0.65,Fn,pFn,ratio:pmax/pFn,rt};
 L.push('1. 콘크리트 지압 ('+(kds?'KDS 14 20 20':'ACI 318-19 22.8')+')');
 L.push(`   FEM 압축전용 스프링: ks = Ec/hs = ${f0(R.Ec)}/${f0(R.Ec/R.ks)} = ${f3(R.ks)} N/mm³`);
 L.push(`   √(A2/A1) = ${ped?f3(Math.sqrt(Math.max(Lp*Bp,A1)/A1)):'∞'} → ${f2(rt)} (≤ 2.0),  Fn = 0.85·fck·√(A2/A1) = ${f2(Fn)} MPa,  φFn = 0.65×${f2(Fn)} = ${f2(pFn)} MPa`);
 L.push(`   σmax = ${f3(pmax)} MPa → 비율 ${f3(pmax/pFn)}`);
 // ---------- anchor forces
 const Tm=Math.max(0,...R.T),Tmn=Math.min(...R.T.filter(v=>v>0).concat([0]).filter((v,k,a)=>a.length===1||v>0));
 const ten=R.anc.map((a,k)=>({x:a[0],y:a[1],T:R.T[k]})).filter(a=>a.T>Tm*0.005&&a.T>1);
 const Tg=ten.reduce((s,a)=>s+a.T,0);
 const Ase=g.FEM.Ase(da),futa=Math.min(i.Fu,1.9*i.Fya,860);
 let pNsa,pVsa,Nsa,Vsa;
 if(kds){Nsa=Ase*futa;Vsa=0.6*Ase*futa*(i.grout?0.8:1);pNsa=phiST*Nsa;pVsa=phiSV*Vsa}
 else{const Ab=Math.PI*da*da/4;Nsa=0.75*i.Fu*Ab;Vsa=0.45*i.Fu*Ab;pNsa=0.75*Nsa;pVsa=0.75*Vsa}
 D.anchorT={Tmax:Tm,Tmin:ten.length?Math.min(...ten.map(a=>a.T)):0,pN:pNsa,ratio:Tm/pNsa,phi:kds?phiST:0.75};
 // ---------- plate
 const useAvg=i.mavg==='avg',key=useAvg?['MxxA','MyyA']:['Mxx','Myy'];
 const pick=k=>R.els.reduce((b,e)=>Math.abs(e[k])>Math.abs(b[k])?e:b,R.els[0]);
 const ex=pick(key[0]),ey=pick(key[1]),Mxx=ex[key[0]],Myy=ey[key[1]],Z=tp*tp/4,Mn=Fy*Z,pMn=0.9*Mn;
 D.plate={Mxx,Myy,ex,ey,Z,Mn,pMn,phi:0.9,rx:Math.abs(Mxx)/pMn,ry:Math.abs(Myy)/pMn,avg:useAvg};
 L.push('');L.push('2. 베이스플레이트 휨 (FEM, '+(useAvg?'3×3 요소 평균':'요소 중심값 최대')+')');
 L.push(`   Zbp = tp²/4 = ${f1(Z)} mm³/mm,  Mn = Fy·Zbp = ${Fy}×${f1(Z)} = ${f2(Mn/1e3)} kN·m/m,  φMn = 0.9Mn = ${f2(pMn/1e3)} kN·m/m`);
 L.push(`   Mxx = ${f3(Mxx/1e3)} kN·m/m @(${f0(ex.cx)}, ${f0(ex.cy)}) → ${f3(Math.abs(Mxx)/pMn)},  Myy = ${f3(Myy/1e3)} kN·m/m @(${f0(ey.cx)}, ${f0(ey.cy)}) → ${f3(Math.abs(Myy)/pMn)}`);
 // ---------- ribs
 D.ribs=[];
 const tags=[...new Set(R.ribF.map(f=>f.r.tag))];
 if(tags.length){L.push('');L.push('3. 리브 플레이트 (FEM 보요소, 리브 단독 단면 EI = E·t·h³/12)')}
 for(const tag of tags){
  const fs=R.ribF.filter(f=>f.r.tag===tag),gov=fs.reduce((b,f)=>f.Mmax>b.Mmax?f:b,fs[0]),gv=fs.reduce((b,f)=>f.Vmax>b.Vmax?f:b,fs[0]);
  const r=gov.r,h=r.h,t=r.t,Fr=i.Fyr,Lb=gov.L,Mp=Fr*t*h*h/4,My=Fr*t*h*h/6,Mpl=Math.min(Mp,1.6*My),lb=Lb*h/(t*t);
  let Mltb;if(lb<=0.08*E/Fr)Mltb=Mpl;else if(lb<=1.9*E/Fr)Mltb=Math.min(Mpl,(1.52-0.274*lb*Fr/E)*My);else Mltb=Math.min(Mpl,1.9*E/lb*t*h*h/6);
  const Mn_=Math.min(Mpl,Mltb),pM=0.9*Mn_,Vn=0.6*Fr*h*t,pV=0.9*Vn;
  const root=gov.pts.reduce((b,q)=>{const m=Math.max(Math.abs(q.M1),Math.abs(q.M2));return m>b.m?{m,v:Math.abs(q.V)}:b},{m:0,v:0});
  const fv=gv.Vmax/(2*h),fb=root.m/(2*h*h/6),fr=Math.hypot(fv,fb),pRw=0.75*0.6*i.Fexx*0.707*i.wr;
  const rb={tag,M:gov.Mmax,V:gv.Vmax,Mp:Mpl,My,Mltb,Mn:Mn_,pM,Vn,pV,rM:gov.Mmax/pM,rV:gv.Vmax/pV,Lb,h,t,lb,fr,pRw,rW:fr/pRw,gov,gv};
  D.ribs.push(rb);
  L.push(`   [${tag}] ${h}×${t}, 비지지길이 Lb = ${f0(Lb)} mm,  Mu = ${f3(gov.Mmax/1e6)} kN·m, Vu = ${f2(gv.Vmax/1e3)} kN`);
  L.push(`     Mn,yield = min(Fy·Z, 1.6My) = ${f3(Mpl/1e6)} kN·m,  Lb·h/t² = ${f1(lb)} (0.08E/Fy = ${f1(0.08*E/Fr)}, 1.9E/Fy = ${f1(1.9*E/Fr)}) → Mn,LTB = ${f3(Mltb/1e6)} kN·m (KDS 14 31 10 / AISC F11, Cb=1)`);
  L.push(`     φMn = 0.9×${f3(Mn_/1e6)} = ${f3(pM/1e6)} kN·m → ${f3(gov.Mmax/pM)};  φVn = 0.9×0.6·Fy·h·t = ${f1(pV/1e3)} kN → ${f3(gv.Vmax/pV)}`);
  L.push(`     리브–기둥 양면 필릿 ${i.wr} mm: f = √(fv²+fb²) = ${f1(fr)} N/mm ≤ φRnw = ${f1(pRw)} N/mm → ${f3(fr/pRw)}`);
  if(h/t>0.56*Math.sqrt(E/Fr))w.push(`${tag} h/t = ${f1(h/t)} > 0.56√(E/Fy) = ${f1(0.56*Math.sqrt(E/Fr))}`);
 }
 // ---------- anchors
 const C=kds?'KDS 14 20 54:2021':'ACI 318-19 Ch.17';
 L.push('');L.push(`4. 앵커볼트 (${C}, 선설치 헤드 앵커${i.crk?', 균열 콘크리트':''})`);
 L.push(`   FEM 앵커 스프링: k = Es·Ase/La = 205000×${f1(R.Ase)}/${f0(R.La)} = ${f0(R.ka)} N/mm (La = tp + 그라우트 + 8da)`);
 L.push(`   앵커 인장력(kN): ${R.T.map(v=>f2(v/1e3)).join(', ')}`);
 L.push(`   Tu1,max = ${f2(Tm/1e3)} kN,  인장 앵커 ${ten.length}개, 군 인장력 Tu = ${f2(Tg/1e3)} kN`);
 // geometry
 const xs=R.anc.map(a=>a[0]),ys=R.anc.map(a=>a[1]);
 let smin=Infinity,smax=0;for(let a=0;a<R.anc.length;a++)for(let b=a+1;b<R.anc.length;b++){const s=Math.hypot(xs[a]-xs[b],ys[a]-ys[b]);smin=Math.min(smin,s);smax=Math.max(smax,s)}
 const cT=Bp/2-Math.max(...ys),cB=Bp/2+Math.min(...ys),cL=Lp/2+Math.min(...xs),cR=Lp/2-Math.max(...xs);
 D.size={cT,cB,cL,cR,camax:Math.max(cT,cB,cL,cR),camin:Math.min(cT,cB,cL,cR),ha,hef,smax,smin};
 const sreq=4*da;D.spacing={smin,sreq,ratio:sreq/smin};
 L.push(`   최소 간격 smin = ${f0(smin)} mm ≥ 4da = ${f0(sreq)} mm (선설치 앵커) → ${f3(sreq/smin)}`);
 const F=1.5*da+3,Abrg=i.Abrg>0?i.Abrg:0.866*F*F-Math.PI*da*da/4;
 const Nbf=h=>(h>=280&&h<=635)?3.9*lam*sq*h**(5/3):10*lam*sq*h**1.5;
 const grp=(x1,x2,y1,y2)=>{const e=[x1+Lp/2,Lp/2-x2,y1+Bp/2,Bp/2-y2],sm=Math.max(x2-x1,y2-y1);let h=hef,adj='';const inf=e.filter(c=>c<1.5*hef);
  if(inf.length>=3){h=Math.min(hef,Math.max(Math.max(...inf)/1.5,sm/3));adj=` (3면 이상 연단 근접 → hef' = ${f1(h)} mm)`}
  const wx=Math.min(x2+1.5*h,Lp/2)-Math.max(x1-1.5*h,-Lp/2),wy=Math.min(y2+1.5*h,Bp/2)-Math.max(y1-1.5*h,-Bp/2);
  const ANc=wx*wy,ANco=9*h*h,cmin=Math.min(...e),pe=cmin>=1.5*h?1:0.7+0.3*cmin/(1.5*h),pc=i.crk?1:1.25,Nb=Nbf(h);return{h,adj,ANc,ANco,cmin,pe,pc,Nb,Nn:ANc/ANco*pe*pc*Nb}};
 const tens=[],shr=[];
 tens.push({name:'Steel strength*',Nua:Tm,Nn:Nsa,phi:kds?phiST:0.75});
 if(ten.length){
  const Np=8*Abrg*fc,pc=i.crk?1:1.4;
  tens.push({name:'Pullout strength*',Nua:Tm,Nn:pc*Np,phi:phiCT});
  L.push(`   [강재] Ase = ${f1(Ase)} mm², futa = ${f1(futa)} MPa → Nsa = ${f2(Nsa/1e3)} kN, φ = ${kds?phiST:0.75}`);
  L.push(`   [Pullout] Abrg = ${f0(Abrg)} mm² → Np = 8·Abrg·fck = ${f2(Np/1e3)} kN, ψc,P = ${pc}`);
  const x1=Math.min(...ten.map(a=>a.x)),x2=Math.max(...ten.map(a=>a.x)),y1=Math.min(...ten.map(a=>a.y)),y2=Math.max(...ten.map(a=>a.y));
  const gq=grp(x1,x2,y1,y2),cx=(x1+x2)/2,cy=(y1+y2)/2,rx=ten.reduce((s,a)=>s+a.T*a.x,0)/Tg,ry=ten.reduce((s,a)=>s+a.T*a.y,0)/Tg;
  const pec=1/(1+2*Math.abs(rx-cx)/(3*gq.h))*1/(1+2*Math.abs(ry-cy)/(3*gq.h)),Ncbg=gq.Nn*pec;
  L.push(`   [Breakout] 인장 앵커군 ${ten.length}개${gq.adj}: Nb = ${f2(gq.Nb/1e3)} kN, ANc = ${f0(gq.ANc)} mm², ANco = 9hef² = ${f0(gq.ANco)} mm²`);
  L.push(`     ψed,N = ${f3(gq.pe)}, ψc,N = ${gq.pc}, ψec,N = ${f3(pec)} (e'N = ${f1(Math.hypot(rx-cx,ry-cy))} mm) → Ncbg = ${f2(Ncbg/1e3)} kN`);
  if(i.arf){const As=Math.PI*i.rtd**2/4,Nr=i.rtn*As*i.fyr;tens.push({name:'Anchor reinforcement**',Nua:Tg,Nn:Nr,phi:0.75});L.push(`     앵커보강철근으로 대체: Nn = ${i.rtn}×${f1(As)}×${i.fyr} = ${f2(Nr/1e3)} kN, φ = 0.75`)}
  else tens.push({name:'Concrete breakout strength**',Nua:Tg,Nn:Ncbg,phi:phiCT});
  const ca1=Math.min(...ten.map(a=>Math.min(Lp/2-Math.abs(a.x),Bp/2-Math.abs(a.y))));
  if(ca1<0.4*hef){const Nsb=13*ca1*Math.sqrt(Abrg)*lam*sq;tens.push({name:'Concrete side-face blowout strength**',Nua:Tm,Nn:Nsb,phi:phiCT});L.push(`   [Side-face blowout] ca1 = ${f0(ca1)} < 0.4hef → Nsb = 13ca1√Abrg·λa√fck = ${f2(Nsb/1e3)} kN`)}
  else tens.push({name:'Concrete side-face blowout strength**',na:true});
 }else{tens.push({name:'Pullout strength*',na:true},{name:'Concrete breakout strength**',na:true},{name:'Concrete side-face blowout strength**',na:true})}
 tens.push({name:'Bond strength of adhesive anchor**',na:true});
 // shear
 const Vx=Math.abs(i.Vux||0)*1e3,Vy=Math.abs(i.Vuy||0)*1e3;let Vf=0;const P=i.Pu*1e3;
 if(i.fric&&P>0)Vf=Math.min(Math.hypot(Vx,Vy),0.75*0.55*P);
 const Vt=Math.max(Math.hypot(Vx,Vy)-Vf,0),sc=Math.hypot(Vx,Vy)>0?Vt/Math.hypot(Vx,Vy):0,nv=Math.max(1,Math.min(i.nv||R.anc.length,R.anc.length)),V1=Vt/nv;
 L.push(`   [전단] Vu = √(Vux²+Vuy²) = ${f2(Math.hypot(Vx,Vy)/1e3)} kN${Vf?` − 마찰 ${f2(Vf/1e3)}`:''}, 분담 앵커 ${nv}개 → Vu1 = ${f2(V1/1e3)} kN, Vsa = ${f2(Vsa/1e3)} kN${kds&&i.grout?' (그라우트 0.8 반영)':''}`);
 shr.push({name:'Steel strength*',Vua:V1,Vn:Vsa,phi:kds?phiSV:0.75});
 const gA=grp(Math.min(...xs),Math.max(...xs),Math.min(...ys),Math.max(...ys)),kcp=hef<65?1:2;
 if(Vt>0){shr.push({name:'Concrete pryout strength**',Vua:Vt,Vn:kcp*gA.Nn,phi:phiCV});L.push(`   [Pryout] Ncpg(전체 ${R.anc.length}개) = ${f2(gA.Nn/1e3)} kN${gA.adj}, kcp = ${kcp} → Vcpg = ${f2(kcp*gA.Nn/1e3)} kN`)}
 else shr.push({name:'Concrete pryout strength**',na:true});
 const le=Math.min(hef,8*da);
 const sv=(Vd,c1raw,c2,span,lab)=>{let c1=c1raw;if(c2<1.5*c1&&ha<1.5*c1)c1=Math.min(c1,Math.max(c2/1.5,ha/1.5));
  const Vb=Math.min(0.6*(le/da)**0.2*Math.sqrt(da)*lam*sq*c1**1.5,3.7*lam*sq*c1**1.5),wd=Math.min(span+2*Math.min(1.5*c1,c2),span+3*c1),AVc=wd*Math.min(1.5*c1,ha),AVco=4.5*c1*c1;
  const pe=c2>=1.5*c1?1:0.7+0.3*c2/(1.5*c1),pc=i.crk?1:1.4,ph=Math.max(Math.sqrt(1.5*c1/ha),1),Vn=AVc/AVco*pe*pc*ph*Vb;
  L.push(`   [전단 Breakout ${lab}] ca1 = ${f0(c1raw)}${c1<c1raw?` → ${f1(c1)}`:''} mm, Vb = ${f2(Vb/1e3)} kN, AVc/AVco = ${f3(AVc/AVco)}, ψed,V = ${f3(pe)}, ψh,V = ${f3(ph)} → Vcbg = ${f2(Vn/1e3)} kN`);return Vn};
 for(const [dir,Vd] of [['X',Vx*sc],['Y',Vy*sc]]){
  const nm=`Concrete breakout strength** ( Dir. ${dir} )`;
  if(!ped||Vd<=0){shr.push({name:nm,na:true});continue}
  if(i.arf){const As=Math.PI*i.rvd**2/4,Vr=i.rvn*As*i.fyr;shr.push({name:`Anchor reinforcement** ( Dir. ${dir} )`,Vua:Vd,Vn:Vr,phi:0.75});continue}
  let v;if(dir==='X'){const c=Lp/2-Math.max(...xs),sp=Math.max(...ys)-Math.min(...ys),c2=Bp/2-Math.max(...ys.map(Math.abs));v=Math.min(sv(Vd,c,c2,sp,'X 앞열'),sv(Vd,c+(Math.max(...xs)-Math.min(...xs)),c2,sp,'X 뒷열'))}
  else{const c=Bp/2-Math.max(...ys),sp=Math.max(...xs)-Math.min(...xs),c2=Lp/2-Math.max(...xs.map(Math.abs));v=Math.min(sv(Vd,c,c2,sp,'Y 앞열'),sv(Vd,c+(Math.max(...ys)-Math.min(...ys)),c2,sp,'Y 뒷열'))}
  shr.push({name:nm,Vua:Vd,Vn:v,phi:phiCV});
 }
 for(const x of tens)if(!x.na)x.ratio=x.Nua/(x.phi*x.Nn);
 for(const x of shr)if(!x.na)x.ratio=x.Vua/(x.phi*x.Vn);
 const a=Math.max(0,...tens.filter(x=>!x.na).map(x=>x.ratio)),b=Math.max(0,...shr.filter(x=>!x.na).map(x=>x.ratio));
 let comb=0,cv=a+b,cond='';if(a<=0.2){comb=b;cond='Nua/φNn ≤ 0.2 → 전단 단독'}else if(b<=0.2){comb=a;cond='Vua/φVn ≤ 0.2 → 인장 단독'}else{comb=(a+b)/1.2;cond='Nua/φNn + Vua/φVn ≤ 1.2'}
 D.anc={tens,shr,comb:{value:a+b,ratio:comb,cond,a,b},Tu1:Tm,Tu:Tg,nT:ten.length,Vu1:V1,Vt,Abrg,Ase,futa};
 L.push(`   상호작용: Nua/φNn = ${f3(a)}, Vua/φVn = ${f3(b)} → ${cond}: 비율 ${f3(comb)}`);
 if(R.ribs.some(r=>r.dir==='x'&&Math.abs(r.c)>i.bf/2+1))w.push('N방향 리브 일부가 기둥 플랜지 폭 밖에 있어 기둥에 고정되지 않습니다.');
 // ---------- summary rows
 const rows=[['콘크리트 지압',`${f3(pmax)} / ${f2(pFn)} MPa`,pmax/pFn],['앵커 인장 (지압검토)',`${f2(Tm/1e3)} / ${f1(pNsa/1e3)} kN`,Tm/pNsa],
  ['판 휨 Mxx',`${f3(Math.abs(Mxx)/1e3)} / ${f2(pMn/1e3)} kN·m/m`,Math.abs(Mxx)/pMn],['판 휨 Myy',`${f3(Math.abs(Myy)/1e3)} / ${f2(pMn/1e3)} kN·m/m`,Math.abs(Myy)/pMn]];
 for(const r of D.ribs)rows.push([`${r.tag} 휨`,`${f3(r.M/1e6)} / ${f3(r.pM/1e6)} kN·m`,r.rM],[`${r.tag} 전단`,`${f2(r.V/1e3)} / ${f1(r.pV/1e3)} kN`,r.rV],[`${r.tag} 용접`,`${f0(r.fr)} / ${f0(r.pRw)} N/mm`,r.rW]);
 rows.push(['앵커 최소간격',`${f0(sreq)} / ${f0(smin)} mm`,sreq/smin]);
 for(const x of tens)if(!x.na)rows.push([x.name.replace(/\*+/,''),`${f2(x.Nua/1e3)} / ${f1(x.phi*x.Nn/1e3)} kN`,x.ratio]);
 for(const x of shr)if(!x.na)rows.push([x.name.replace(/\*+/,''),`${f2(x.Vua/1e3)} / ${f1(x.phi*x.Vn/1e3)} kN`,x.ratio]);
 rows.push(['인장+전단 상호작용',`${f3(a+b)} / 1.200`,comb]);
 D.rows=rows;
 return D;
};
})(typeof window!=='undefined'?window:globalThis);
