// Compare reconstructed engine vs PEDAS stored *_Calc results
const fs=require('fs');
function parseCSV(f){
  const lines=fs.readFileSync(f,'utf8').split(/\r?\n/).filter(x=>x.length);
  const hdr=splitCsv(lines[0]);
  return lines.slice(1).map(l=>{const c=splitCsv(l);const o={};hdr.forEach((h,i)=>o[h]=c[i]);return o;});
}
function splitCsv(l){const out=[];let cur='',q=false;for(let i=0;i<l.length;i++){const ch=l[i];
  if(q){ if(ch==='"'){ if(l[i+1]==='"'){cur+='"';i++;} else q=false;} else cur+=ch; }
  else { if(ch===','){out.push(cur);cur='';} else if(ch==='"')q=true; else cur+=ch; } }
  out.push(cur);return out;}

// ---------- engine (ported from PEDAS BM_Claculator.dll) ----------
const OCT_M3=2*(Math.SQRT2-1), OCT_M2=8*(Math.SQRT2-1), RNG=Math.PI;
function R(x){const f=1000,n=x*f,fl=Math.floor(n),d=n-fl,e=1e-9;let r;if(Math.abs(d-0.5)<e)r=(fl%2===0)?fl:fl+1;else r=Math.round(n);return r/f;}
function Footing(f){Object.assign(this,f);}
Footing.prototype.concrete=function(){const{shape,L,W,Th,GT}=this;
  if(shape==='REC')return R(L*W*(Th-GT));
  if(shape==='OCT')return R(W*W*(Th-GT)*OCT_M3);
  if(shape==='RNG'){const a=(L*L-W*W)/4;return a*RNG*Th;}};
Footing.prototype.groutFW=function(){const{shape,L,W,GT}=this;
  if(shape==='REC')return R((L+W)*2*GT);
  if(shape==='OCT')return R(W*OCT_M2*GT);
  if(shape==='RNG')return R((L+W)*RNG*GT);};
Footing.prototype.formwork=function(){const{shape,L,W,Th,GT,incG}=this;
  const g=incG?this.groutFW():0;
  if(shape==='REC')return R(g+(L+W)*2*(Th-GT));
  if(shape==='OCT')return R(g+(W*OCT_M2*Th-GT));
  if(shape==='RNG')return R((L+W)*RNG*(Th-GT));};
Footing.prototype.grout=function(gt){if(!gt)return 0;const{shape,L,W,GT}=this;
  if(shape==='REC'){const t=W*L,b=(W-2*GT)*(L-2*GT);return R((t+b)/2*GT);}
  if(shape==='OCT'){const t=W*W*OCT_M3,i=W-2*GT,b=i*i*OCT_M3;return R((t+b)/2*GT);}
  if(shape==='RNG'){const a=((L*L-W*W)/4)*RNG;return R(a*GT);}};
function Pedestal(p){Object.assign(this,p);}
Pedestal.prototype.concrete=function(){const{shape,L,W,Th,GT}=this;
  if(shape==='OCT')return R(W*W*(Th-GT)*OCT_M3);
  if(shape==='REC')return R(L*W*(Th-GT));};
Pedestal.prototype.groutFW=function(){const{shape,L,W,GT}=this;
  if(shape==='OCT')return R(W*OCT_M2*GT);
  if(shape==='REC')return R((L+W)*2*GT);};
Pedestal.prototype.formwork=function(){const{shape,L,W,Th,GT,incG}=this;
  const g=incG?this.groutFW():0;
  if(shape==='OCT')return R(g+(W*OCT_M2)*(Th-GT));
  if(shape==='REC')return R(g+(L+W)*2*(Th-GT));};
Pedestal.prototype.grout=function(gt){if(!gt)return 0;const{shape,L,W,GT}=this;
  if(shape==='OCT'){const t=W*W*OCT_M3,i=W-2*GT,b=i*i*OCT_M3;return R((t+b)/2*GT);}
  if(shape==='REC'){const t=W*L,b=(W-2*GT)*(L-2*GT);return R((t+b)/2*GT);}};

// ---------- load ----------
const fdn=parseCSV(process.argv[2]||'fdn.csv');
const ped=parseCSV(process.argv[3]||'ped.csv');
const pedBy={};ped.forEach(p=>{(pedBy[p.FDN_ID]=pedBy[p.FDN_ID]||[]).push(p);});
const n=x=>parseFloat(x)||0;
const SH={Rec:'REC',Oct:'OCT',Rng:'RNG',Ring:'RNG'};
const PINCG = (process.env.PINCG==='1');   // pedestal IncludeGrout in formwork
const FINCG = (process.env.FINCG==='1');   // footing IncludeGrout in formwork

let rows=[],okC=0,okF=0,okG=0,tot=0;
for(const f of fdn){
  if(f.FootShape==='User'){rows.push({name:f.FDN_Name,skip:'User shape'});continue;}
  tot++;
  const ft=new Footing({shape:SH[f.FootShape],L:n(f.Lx)/1000,W:n(f.Ly)/1000,Th:n(f.Hf)/1000,GT:0,incG:FINCG});
  const ps=(pedBy[f.FDN_ID]||[]).map(p=>new Pedestal({shape:SH[p.Shape],L:n(p.dx)/1000,W:n(p.dy)/1000,Th:n(p.Hp)/1000,GT:n(p.Grout_Thk)/1000,incG:PINCG}));
  let C=ft.concrete(),F=ft.formwork(),G=ft.grout(1);
  ps.forEach(p=>{C+=p.concrete();F+=p.formwork();G+=p.grout(1);});
  C=R(C);F=R(F);G=R(G);
  const pC=n(f.ConcVol_Calc),pF=n(f.FormWork_Calc),pG=n(f.Grout_Calc);
  const near=(a,b)=>Math.abs(a-b)<=0.011;
  if(near(C,pC))okC++; if(near(F,pF))okF++; if(near(G,pG))okG++;
  rows.push({name:(f.FDN_Name||'').slice(0,28),shape:f.FootShape,nped:ps.length,
    C:C.toFixed(3),pC:pC.toFixed(3),dC:(C-pC).toFixed(3),
    F:F.toFixed(3),pF:pF.toFixed(3),dF:(F-pF).toFixed(3),
    G:G.toFixed(3),pG:pG.toFixed(3),dG:(G-pG).toFixed(3)});
}
console.log('PINCG='+PINCG+' FINCG='+FINCG);
console.log('name                         shp  np   mineC  pedasC   dC    mineF  pedasF   dF    mineG pedasG  dG');
for(const r of rows){ if(r.skip){console.log((r.name||'').padEnd(28),'SKIP',r.skip);continue;}
  const p=(s,w)=>String(s).padStart(w);
  console.log(r.name.padEnd(28),r.shape.padEnd(4),p(r.nped,2),
    p(r.C,8),p(r.pC,8),p(r.dC,6),' ',p(r.F,8),p(r.pF,8),p(r.dF,6),' ',p(r.G,6),p(r.pG,6),p(r.dG,6));
}
console.log(`\nMatches (±0.011):  Concrete ${okC}/${tot}   Formwork ${okF}/${tot}   Grout ${okG}/${tot}`);
