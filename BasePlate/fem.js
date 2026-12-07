/* Base plate FEM: MITC4 Mindlin plate + compression-only concrete springs + tension-only anchors
   + rigid column (penalty to 3 master dofs) + rib beams. Units N, mm. */
(function(g){
const FEM={};
const uniq=(a,tol)=>{a=a.slice().sort((p,q)=>p-q);const o=[];for(const v of a){if(!o.length||v-o[o.length-1]>tol)o.push(v)}return o};
const refine=(k,h)=>{const o=[k[0]];for(let j=1;j<k.length;j++){const L=k[j]-k[j-1],n=Math.max(1,Math.ceil(L/h-1e-9));for(let q=1;q<=n;q++)o.push(k[j-1]+L*q/n)}return o};

FEM.geom=function(i){
 const N=i.N,B=i.B,d=i.d,bf=i.bf,tf=i.tf,tw=i.tw||tf,sh=i.shape||'H',lines=[];
 if(sh==='H'){const xf=d/2-tf/2;lines.push([-xf,-bf/2,-xf,bf/2],[xf,-bf/2,xf,bf/2],[-xf,0,xf,0])}
 else if(sh==='C'){const xf=d/2-tf/2,yw=-bf/2+tw/2;lines.push([-xf,-bf/2,-xf,bf/2],[xf,-bf/2,xf,bf/2],[-xf,yw,xf,yw])}
 else{const xl=-d/2+tf/2,yl=-bf/2+tf/2;lines.push([xl,-bf/2,xl,bf/2],[-d/2,yl,d/2,yl])}
 const per=Math.max(1,Math.round(i.ntot/2)),xa=N/2-i.ed,yr=B/2-i.eb,anc=[];
 for(const x of [-xa,xa])for(let k=0;k<per;k++)anc.push([x,per===1?0:-yr+k*(2*yr)/(per-1)]);
 const ribs=[];
 if(i.rib&&i.nr>=1){const nr=Math.round(i.nr),ys=[...Array(nr)].map((_,j)=>(j-(nr-1)/2)*(nr>1?i.sr:0));
  const xr=sh==='L'?(-d/2+tf/2):d/2-tf/2;
  for(const y of ys){ribs.push({dir:'x',c:y,a:-N/2,b:sh==='L'?xr:-xr,root:sh==='L'?xr:-xr,h:i.hr,t:i.trb,tag:'N리브'});if(sh!=='L')ribs.push({dir:'x',c:y,a:xr,b:N/2,root:xr,h:i.hr,t:i.trb,tag:'N리브'})}}
 if(i.ribB&&sh!=='L'){const hB=i.hB,tB=i.tB;
  if(i.bFl){const xf=d/2-tf/2;for(const x of [-xf,xf])ribs.push({dir:'y',c:x,a:bf/2,b:B/2,root:bf/2,h:hB,t:tB,tag:'B리브'},{dir:'y',c:x,a:-B/2,b:-bf/2,root:-bf/2,h:hB,t:tB,tag:'B리브'})}
  if(i.bWeb&&sh==='H')ribs.push({dir:'y',c:0,a:0,b:B/2,root:0,h:hB,t:tB,tag:'B리브'},{dir:'y',c:0,a:-B/2,b:0,root:0,h:hB,t:tB,tag:'B리브'})}
 return {lines,anc,ribs};
};

function plateKe(dx,dy,E,nu,t){
 const a=dx/2,b=dy/2,Db=E*t**3/(12*(1-nu*nu)),Ds=5/6*E/(2*(1+nu))*t,xi=[-1,1,1,-1],et=[-1,-1,1,1],K=new Float64Array(144),gq=1/Math.sqrt(3);
 const dN=(s,e)=>{const Nn=[],Nx=[],Ny=[];for(let k=0;k<4;k++){Nn.push((1+xi[k]*s)*(1+et[k]*e)/4);Nx.push(xi[k]*(1+et[k]*e)/4/a);Ny.push(et[k]*(1+xi[k]*s)/4/b)}return{Nn,Nx,Ny}};
 const Bgx=(s,e)=>{const q=dN(s,e),r=new Float64Array(12);for(let k=0;k<4;k++){r[3*k]=q.Nx[k];r[3*k+1]=-q.Nn[k]}return r};
 const Bgy=(s,e)=>{const q=dN(s,e),r=new Float64Array(12);for(let k=0;k<4;k++){r[3*k]=q.Ny[k];r[3*k+2]=-q.Nn[k]}return r};
 const xA=Bgx(0,-1),xB=Bgx(0,1),yA=Bgy(-1,0),yB=Bgy(1,0),D=[Db,nu*Db,0,nu*Db,Db,0,0,0,Db*(1-nu)/2],w=a*b;
 for(const s of [-gq,gq])for(const e of [-gq,gq]){
  const q=dN(s,e),Bb=[new Float64Array(12),new Float64Array(12),new Float64Array(12)];
  for(let k=0;k<4;k++){Bb[0][3*k+1]=q.Nx[k];Bb[1][3*k+2]=q.Ny[k];Bb[2][3*k+1]=q.Ny[k];Bb[2][3*k+2]=q.Nx[k]}
  const gx=new Float64Array(12),gy=new Float64Array(12);
  for(let p=0;p<12;p++){gx[p]=(1-e)/2*xA[p]+(1+e)/2*xB[p];gy[p]=(1-s)/2*yA[p]+(1+s)/2*yB[p]}
  for(let p=0;p<12;p++)for(let r=0;r<12;r++){let v=0;for(let m=0;m<3;m++){const bp=Bb[m][p];if(!bp)continue;for(let n=0;n<3;n++)v+=bp*D[3*m+n]*Bb[n][r]}K[p*12+r]+=w*(v+Ds*(gx[p]*gx[r]+gy[p]*gy[r]))}
 }
 // centroid recovery matrices
 const q0=dN(0,0),R=new Float64Array(5*12);
 for(let k=0;k<4;k++){R[0*12+3*k+1]=q0.Nx[k];R[1*12+3*k+2]=q0.Ny[k];R[2*12+3*k+1]=q0.Ny[k];R[2*12+3*k+2]=q0.Nx[k]}
 for(let p=0;p<12;p++){R[3*12+p]=(xA[p]+xB[p])/2;R[4*12+p]=(yA[p]+yB[p])/2}
 return {K,R,Db,Ds,nu};
}

FEM.solve=function(i,opt={}){
 const t0=Date.now(),E=205000,nu=0.3,N=i.N,B=i.B,tp=i.tp,G=FEM.geom(i);
 const h=Math.max(8,Math.min(N,B)/(opt.div||26)),tol=0.5;
 let kx=[-N/2,N/2,0],ky=[-B/2,B/2,0];
 for(const [x1,y1,x2,y2] of G.lines){kx.push(x1,x2);ky.push(y1,y2)}
 for(const [x,y] of G.anc){kx.push(x);ky.push(y)}
 for(const r of G.ribs){if(r.dir==='x'){ky.push(r.c);kx.push(r.a,r.b)}else{kx.push(r.c);ky.push(r.a,r.b)}}
 kx=uniq(kx.filter(v=>v>=-N/2-1e-6&&v<=N/2+1e-6),2);ky=uniq(ky.filter(v=>v>=-B/2-1e-6&&v<=B/2+1e-6),2);
 const X=refine(kx,h),Y=refine(ky,h),nx=X.length,ny=Y.length,nn=nx*ny;
 const colMajor=nx>=ny,id=(a,b)=>colMajor?a*ny+b:b*nx+a,stride=colMajor?ny:nx,n=3*nn,bw=3*(stride+1)+2,W=bw+1;
 const near=(arr,v)=>{let b=0;for(let k=1;k<arr.length;k++)if(Math.abs(arr[k]-v)<Math.abs(arr[b]-v))b=k;return b};
 const K=new Float64Array(n*W),add=(r,c,v)=>{if(c<r){const t=r;r=c;c=t}K[r*W+(c-r)]+=v};
 // plate elements
 const cache={},els=[];
 for(let a=0;a<nx-1;a++)for(let b=0;b<ny-1;b++){
  const dx=X[a+1]-X[a],dy=Y[b+1]-Y[b],key=dx.toFixed(4)+'_'+dy.toFixed(4),ke=cache[key]||(cache[key]=plateKe(dx,dy,E,nu,tp));
  const nd=[id(a,b),id(a+1,b),id(a+1,b+1),id(a,b+1)],dof=[];for(const q of nd)dof.push(3*q,3*q+1,3*q+2);
  for(let p=0;p<12;p++)for(let r=p;r<12;r++)add(dof[p],dof[r],ke.K[p*12+r]);
  els.push({a,b,dof,ke,cx:(X[a]+X[a+1])/2,cy:(Y[b]+Y[b+1])/2,dx,dy});
 }
 // rib beams
 const beams=[];
 G.ribs.forEach((r,ri)=>{const EI=E*r.t*r.h**3/12;
  if(r.dir==='x'){const b=near(Y,r.c);for(let a=0;a<nx-1;a++){if(X[a]<r.a-tol||X[a+1]>r.b+tol)continue;beams.push({ri,n1:id(a,b),n2:id(a+1,b),L:X[a+1]-X[a],s1:X[a],s2:X[a+1],rot:1,EI})}}
  else{const a=near(X,r.c);for(let b=0;b<ny-1;b++){if(Y[b]<r.a-tol||Y[b+1]>r.b+tol)continue;beams.push({ri,n1:id(a,b),n2:id(a,b+1),L:Y[b+1]-Y[b],s1:Y[b],s2:Y[b+1],rot:2,EI})}}});
 for(const bm of beams){const L=bm.L,c=bm.EI/L**3,k=[[12,6*L,-12,6*L],[6*L,4*L*L,-6*L,2*L*L],[-12,-6*L,12,-6*L],[6*L,2*L*L,-6*L,4*L*L]].map(r=>r.map(v=>v*c));
  bm.k=k;bm.dof=[3*bm.n1,3*bm.n1+bm.rot,3*bm.n2,3*bm.n2+bm.rot];for(let p=0;p<4;p++)for(let q=p;q<4;q++)add(bm.dof[p],bm.dof[q],k[p][q])}
 // column constraint (penalty) to masters [w0, phix, phiy]
 let kmax=0;for(let r=0;r<n;r++)kmax=Math.max(kmax,K[r*W]);const al=kmax*1e4;
 const slave=new Set(),xy=q=>colMajor?[X[Math.floor(q/ny)],Y[q%ny]]:[X[q%nx],Y[Math.floor(q/nx)]];
 for(const [x1,y1,x2,y2] of G.lines){for(let a=0;a<nx;a++)for(let b=0;b<ny;b++){const x=X[a],y=Y[b];
  if(Math.abs(x1-x2)<1e-6){if(Math.abs(x-x1)<tol&&y>=Math.min(y1,y2)-tol&&y<=Math.max(y1,y2)+tol)slave.add(id(a,b))}
  else if(Math.abs(y-y1)<tol&&x>=Math.min(x1,x2)-tol&&x<=Math.max(x1,x2)+tol)slave.add(id(a,b))}}
 const Ksm=[new Float64Array(n),new Float64Array(n),new Float64Array(n)],Kmm=[[0,0,0],[0,0,0],[0,0,0]];
 for(const q of slave){const [x,y]=xy(q),cs=[[1,x,y],[0,1,0],[0,0,1]];for(let dd=0;dd<3;dd++){const s=3*q+dd,c=cs[dd];K[s*W]+=al;for(let m=0;m<3;m++){Ksm[m][s]-=al*c[m];for(let m2=0;m2<3;m2++)Kmm[m][m2]+=al*c[m]*c[m2]}}}
 // springs
 const fc=i.fc,Ec=8500*Math.cbrt(fc+(fc<=40?4:fc>=60?6:4+(fc-40)/10)),ks=i.ks>0?i.ks:Ec/(opt.hs||(i.hs>0?i.hs:Math.max(N,B)));
 const area=new Float64Array(nn);for(let a=0;a<nx;a++)for(let b=0;b<ny;b++){const ax=((a<nx-1?X[a+1]:X[a])-(a>0?X[a-1]:X[a]))/2,ay=((b<ny-1?Y[b+1]:Y[b])-(b>0?Y[b-1]:Y[b]))/2;area[id(a,b)]=ax*ay}
 const Ase=i.Ase||Math.PI/4*i.da*i.da*0.78,La=i.La>0?i.La:(tp+(i.grt||0)+8*i.da),ka=E*Ase/La;
 const ancN=G.anc.map(([x,y])=>id(near(X,x),near(Y,y)));
 const Fm=[-i.Pu*1e3,-i.Mux*1e6,-(i.Muy||0)*1e6];
 let act=new Uint8Array(nn).fill(1),aact=new Uint8Array(ancN.length).fill(1),u,Xm,it=0;
 const Kw=new Float64Array(K.length);
 for(it=0;it<40;it++){
  Kw.set(K);for(let q=0;q<nn;q++)if(act[q])Kw[3*q*W]+=ks*area[q];ancN.forEach((q,k)=>{if(aact[k])Kw[3*q*W]+=ka});
  for(let q=0;q<nn;q++)Kw[3*q*W]+=ks*area[q]*1e-9; // tiny stabilizer
  chol(Kw,n,bw);
  const Yc=Ksm.map(c=>{const v=Float64Array.from(c);solveB(Kw,n,bw,v);return v});
  const S=[0,1,2].map(m=>[0,1,2].map(m2=>{let s=Kmm[m][m2];for(let r=0;r<n;r++)s-=Ksm[m][r]*Yc[m2][r];return s}));
  Xm=solve3(S,Fm);u=new Float64Array(n);for(let r=0;r<n;r++)u[r]=-(Yc[0][r]*Xm[0]+Yc[1][r]*Xm[1]+Yc[2][r]*Xm[2]);
  let ch=0;for(let q=0;q<nn;q++){const v=u[3*q]<0?1:0;if(v!==act[q]){act[q]=v;ch++}}
  ancN.forEach((q,k)=>{const v=u[3*q]>0?1:0;if(v!==aact[k]){aact[k]=v;ch++}});
  if(!ch)break;
 }
 // results
 const p=new Float64Array(nn);let Rc=0,Mcx=0,Mcy=0;
 for(let q=0;q<nn;q++){if(act[q]){p[q]=-ks*u[3*q];const [x,y]=xy(q),f=p[q]*area[q];Rc+=f;Mcx+=f*x;Mcy+=f*y}}
 const T=ancN.map((q,k)=>aact[k]?ka*u[3*q]:0);
 let Ta=0,Max=0,May=0;G.anc.forEach(([x,y],k)=>{Ta+=T[k];Max+=T[k]*x;May+=T[k]*y});
 for(const e of els){const ue=e.dof.map(r=>u[r]),R=e.ke.R,v=[0,0,0,0,0];for(let m=0;m<5;m++)for(let r=0;r<12;r++)v[m]+=R[m*12+r]*ue[r];
  const Db=e.ke.Db,nu_=e.ke.nu;e.Mxx=Db*(v[0]+nu_*v[1]);e.Myy=Db*(v[1]+nu_*v[0]);e.Mxy=Db*(1-nu_)/2*v[2];e.Qx=e.ke.Ds*v[3];e.Qy=e.ke.Ds*v[4];
  e.p=(p[e.dof[0]/3]+p[e.dof[3]/3]+p[e.dof[6]/3]+p[e.dof[9]/3])/4}
 // smoothed (3x3 patch average) design moments
 const EL=(a,b)=>els[a*(ny-1)+b];
 for(const e of els){let sx=0,sy=0,c=0;for(let da=-1;da<=1;da++)for(let db=-1;db<=1;db++){const a=e.a+da,b=e.b+db;if(a<0||b<0||a>=nx-1||b>=ny-1)continue;const f=EL(a,b);sx+=f.Mxx;sy+=f.Myy;c++}e.MxxA=sx/c;e.MyyA=sy/c}
 // rib forces
 const ribF=G.ribs.map((r,ri)=>({r,pts:[]}));
 for(const bm of beams){const ue=bm.dof.map(q=>u[q]),f=bm.k.map(row=>row.reduce((s,v,j)=>s+v*ue[j],0));
  // end forces: f[0]=V1 (up), f[1]=M1, f[2]=V2, f[3]=M2 ; internal shear/moment convention along s
  ribF[bm.ri].pts.push({s1:bm.s1,s2:bm.s2,V:f[0],M1:-f[1],M2:f[3]})}
 for(const rf of ribF){rf.pts.sort((a,b)=>a.s1-b.s1);const r=rf.r;rf.L=Math.abs(r.b-r.a);
  rf.Mmax=Math.max(0,...rf.pts.map(q=>Math.max(Math.abs(q.M1),Math.abs(q.M2))));rf.Vmax=Math.max(0,...rf.pts.map(q=>Math.abs(q.V)))}
 return {X,Y,nx,ny,els,u,p,T,anc:G.anc,lines:G.lines,ribs:G.ribs,ribF,act,ks,Ec,ka,La,Ase,it:it+1,ms:Date.now()-t0,
  Rc,Ta,Mcx,Mcy,Max,May,Xm,h,nEl:els.length,nNode:nn,area};
};

function chol(A,n,bw){const W=bw+1;
 for(let i=0;i<n;i++){const ii=i*W;let d=A[ii];
  const k0=Math.max(0,i-bw);for(let k=k0;k<i;k++){const v=A[k*W+(i-k)];d-=v*v}
  if(d<=0)d=1e-12;d=Math.sqrt(d);A[ii]=d;
  const jm=Math.min(n-1,i+bw);
  for(let j=i+1;j<=jm;j++){let s=A[ii+(j-i)];const k1=Math.max(0,j-bw);for(let k=Math.max(k0,k1);k<i;k++)s-=A[k*W+(i-k)]*A[k*W+(j-k)];A[ii+(j-i)]=s/d}}}
function solveB(A,n,bw,b){const W=bw+1;
 for(let i=0;i<n;i++){let s=b[i];for(let k=Math.max(0,i-bw);k<i;k++)s-=A[k*W+(i-k)]*b[k];b[i]=s/A[i*W]}
 for(let i=n-1;i>=0;i--){let s=b[i];const jm=Math.min(n-1,i+bw);for(let j=i+1;j<=jm;j++)s-=A[i*W+(j-i)]*b[j];b[i]=s/A[i*W]}}
function solve3(S,f){const a=S.map(r=>r.slice()),b=f.slice();
 for(let c=0;c<3;c++){let p=c;for(let r=c+1;r<3;r++)if(Math.abs(a[r][c])>Math.abs(a[p][c]))p=r;[a[c],a[p]]=[a[p],a[c]];[b[c],b[p]]=[b[p],b[c]];
  for(let r=c+1;r<3;r++){const m=a[r][c]/a[c][c];for(let k=c;k<3;k++)a[r][k]-=m*a[c][k];b[r]-=m*b[c]}}
 const x=[0,0,0];for(let r=2;r>=0;r--){let s=b[r];for(let k=r+1;k<3;k++)s-=a[r][k]*x[k];x[r]=s/a[r][r]}return x}

g.FEM=FEM;
})(typeof window!=='undefined'?window:globalThis);
