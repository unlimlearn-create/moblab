async function e(){let e=await globalThis.navigator?.gpu?.requestAdapter({powerPreference:`high-performance`}).catch(()=>null);return!e||e.info?.isFallbackAdapter||![`subgroups`,`chromium-experimental-subgroup-matrix`].every(t=>e.features.has(t))||![...e.info.subgroupMatrixConfigs??[]].some(e=>e.componentType===`f32`&&e.M===8&&e.N===8&&e.K===8)?null:e.requestDevice({requiredFeatures:[`subgroups`,`chromium-experimental-subgroup-matrix`],requiredLimits:{maxComputeWorkgroupStorageSize:32768,maxStorageBufferBindingSize:e.limits.maxStorageBufferBindingSize,maxBufferSize:e.limits.maxBufferSize}}).catch(()=>null)}async function t(t,r,i){if(!(i??=await e()))return null;let a=await n(i,t,r),{freqs:o,frames:s}=t;return{inputs:[{name:`mix_spec`,dims:[1,4,o,s],type:`float32`}],outputs:[{name:`stems_spec`,dims:[1,4,o,s],type:`float32`}],backend:`roformer`,async run(e){return{stems_spec:{data:await a.run(e.mix_spec.data),dims:[1,4,o,s],type:`float32`}}},free(){i.destroy()}}}async function n(u,ne,O){let{frames:P,freqs:i,channels:a,dim:o,heads:s,depth:c,bands:l,groups:e}=ne,d=1536,f=Math.ceil(P/32)*32,p=3*s*64,m=Math.ceil((p+s)/32)*32,h=i*a*2,g=Math.ceil(P/16)*16,_=Math.ceil(l/16)*16,v=e.map(([e,t,n])=>({b0:e,b1:t,n:t-e,W:n,Wp:(e=>Math.ceil(e/16)*16)(n)})),y=e=>{let t=ne.tensors[e],n=t.shape.reduce((e,t)=>e*t,1);return t.type===`float16`?new Float16Array(O.buffer,O.byteOffset+t.offset,n):t.type===`int32`?new Int32Array(O.buffer,O.byteOffset+t.offset,n):new Float32Array(O.buffer,O.byteOffset+t.offset,n)},ee=GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST|GPUBufferUsage.COPY_SRC,b=(e,t=`f32`)=>u.createBuffer({size:Math.max(16,e*4),usage:ee}),x=e=>{let t=u.createBuffer({size:Math.max(16,e.byteLength),usage:ee,mappedAtCreation:!0});return new e.constructor(t.getMappedRange()).set(e),t.unmap(),t},S=e=>e instanceof Float32Array?e:Float32Array.from(e),te=(e,t,n,r,i,a,o=(e,t)=>e*a+t)=>{let s=new Float32Array(t*i*a);for(let c=0;c<t;c++)for(let t=0;t<n;t++)for(let l=0;l<r;l++)s[c*i*a+o(t,l)]=e[(c*n+t)*r+l];return s},C={split:[],splitB:[],splitIdx:[],m2:[],m2B:[]};for(let[e,t]of v.entries()){C.split.push(x(te(y(`split_w.${e}`),t.n,t.W,o,t.Wp,o))),C.splitB.push(x(S(y(`split_b.${e}`))));let n=y(`si${e}`),r=new Int32Array(t.n*t.Wp).fill(h);for(let e=0;e<t.n;e++)for(let i=0;i<t.W;i++)r[e*t.Wp+i]=n[e*t.W+i];C.splitIdx.push(x(r));let i=y(`m2_w.${e}`),a=y(`m2_b.${e}`),s=t.Wp,c=new Float32Array(t.n*d*2*s),l=new Float32Array(t.n*2*s);for(let e=0;e<t.n;e++){for(let n=0;n<d;n++)for(let r=0;r<t.W;r++)c[(e*d+n)*2*s+r]=i[(e*d+n)*2*t.W+r],c[(e*d+n)*2*s+s+r]=i[(e*d+n)*2*t.W+t.W+r];for(let n=0;n<t.W;n++)l[e*2*s+n]=a[e*2*t.W+n],l[e*2*s+s+n]=a[e*2*t.W+t.W+n]}C.m2.push(x(c)),C.m2B.push(x(l))}C.mw=[0,1].map(e=>x(S(y(`mw.${e}`)))),C.mb=[0,1].map(e=>x(S(y(`mb.${e}`)))),C.blocks=[];for(let e=0;e<c;e++)for(let t=0;t<2;t++){let n=`blocks.${e}.${t}.`,r=n+`layers.0.0.`,i=n+`layers.0.1.`;C.blocks.push({out:x(S(y(n+`out`))),qkvg:x(te(y(r+`qkvg`),1,o,p+s,o,m)),gb:x(S(y(r+`gb`))),wo:x(S(y(r+`wo`))),w1:x(S(y(i+`w1`))),b1:x(S(y(i+`b1`))),w2:x(S(y(i+`w2`))),b2:x(S(y(i+`b2`)))})}let t=e=>{let t=y(`blocks.0.${e}.layers.0.0.cos`),n=y(`blocks.0.${e}.layers.0.0.sin`);return[x(S(t)),x(S(n))]},[re,ie]=t(0),[ae,oe]=t(1),se=y(`i1`),ce=y(`i2`),le=y(`wt`),w=[],T=[],E=0,D=0;for(let e of v)w.push(E),T.push(D),E+=e.n*f*e.Wp,D+=e.n*e.W;let ue=e=>{if(e>=D)return[0,0,0];let t=T.findLastIndex(t=>t<=e),n=v[t],r=e-T[t],i=Math.floor(r/n.W),a=r%n.W;return[w[t]+i*f*n.Wp+a,n.Wp,1]},de=new Uint32Array(h*8);for(let e=0;e<h;e++)de.set([...ue(se[e]),...ue(ce[e])],e*8);let n=x(de),k=x(Float32Array.from({length:h},(e,t)=>le[t])),A=b(f*(h+1)),j=b(l*f*o),M=b(l*f*o),N=b(l*f*m),r=Math.max(l*s*g,P*s*_)*64,F=b(r),I=b(r),L=b(r),et=b(r),R=b(l*f*s),z=b(l*f*s*64),B=b(l*f*1536),V=b(l*f*d),H=b(E),tt=b(4*i*P),nt=v.map(e=>b(e.n*f*e.Wp)),rt=v.map(e=>b(e.n*f*2*e.Wp)),it=b(4),at=/* @__PURE__ */ new Map,U=(e,t)=>at.get(e)??at.set(e,u.createComputePipeline({layout:`auto`,compute:{module:u.createShaderModule({code:t}),entryPoint:`main`}})).get(e),W=(...e)=>{let t=u.createBuffer({size:Math.ceil(e.length/4)*16,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});return u.queue.writeBuffer(t,0,new Uint32Array(e.map(e=>typeof e==`number`&&!Number.isInteger(e)?new Uint32Array(new Float32Array([e]).buffer)[0]:e))),t},G=[],K=(e,t,n)=>G.push([e,u.createBindGroup({layout:e.getBindGroupLayout(0),entries:t.map((e,t)=>({binding:t,resource:{buffer:e}}))}),n]),ot=`enable subgroups;
enable chromium_experimental_subgroup_matrix;
`,q=(e,t,n,r,i,{M:a,N:o,K:s,batch:c=1,a0:l=0,sa:u=0,b0:d=0,sb:f=0,c0:p=0,sc:m=0,ldc:h=o,bias0:g=0,sbias:_=0})=>K(U(`mm`+e,`enable subgroups;
enable chromium_experimental_subgroup_matrix;

@group(0) @binding(0) var<storage, read> A: array<f32>;
@group(0) @binding(1) var<storage, read> Bm: array<f32>;
@group(0) @binding(2) var<storage, read_write> C: array<f32>;
@group(0) @binding(3) var<storage, read> bias: array<f32>;
struct P { M: u32, N: u32, K: u32, a0: u32, sa: u32, b0: u32, sb: u32, c0: u32, sc: u32, ldc: u32, bias0: u32, sbias: u32 }
@group(0) @binding(4) var<uniform> p: P;
var<workgroup> tile: array<f32, 1024>;
@compute @workgroup_size(32)
fn main(@builtin(workgroup_id) wg: vec3u, @builtin(subgroup_invocation_id) lane: u32) {
  _ = bias[0];   // bound whether read or not: the layout is the module's own
  let r0 = wg.y * 32u; let n0 = wg.x * 32u; let b = wg.z;
  let ab = p.a0 + b * p.sa + r0 * p.K; let bb = p.b0 + b * p.sb + n0;
  ${[0,1,2,3].map(e=>[0,1,2,3].map(t=>`var c${e}${t}: subgroup_matrix_result<f32, 8, 8>;`).join(` `)).join(`
  `)}
  for (var k = 0u; k < p.K; k += 8u) {
    ${[0,1,2,3].map(e=>`let a${e} = subgroupMatrixLoad<subgroup_matrix_left<f32, 8, 8>>(&A, ab + ${e*8}u * p.K + k, false, p.K);`).join(`
    `)}
    ${[0,1,2,3].map(e=>`let b${e} = subgroupMatrixLoad<subgroup_matrix_right<f32, 8, 8>>(&Bm, bb + k * p.N + ${e*8}u, false, p.N);`).join(`
    `)}
    ${[0,1,2,3].map(e=>[0,1,2,3].map(t=>`c${e}${t} = subgroupMatrixMultiplyAccumulate(a${e}, b${t}, c${e}${t});`).join(` `)).join(`
    `)}
  }
  ${[0,1,2,3].map(e=>[0,1,2,3].map(t=>`subgroupMatrixStore(&tile, ${e*8*32+t*8}u, c${e}${t}, false, 32u);`).join(` `)).join(`
  `)}
  workgroupBarrier();
  for (var e = lane; e < 1024u; e += 32u) {
    let r = r0 + e / 32u; let n = n0 + e % 32u;
    if (r < p.M && n < p.N) {
      var v = tile[e];
      ${e.includes(`b`)?`v += bias[p.bias0 + b * p.sbias + n];`:``}
      ${e.includes(`g`)?`v = 0.5 * v * (1.0 + erf_(v * 0.7071067811865476));`:e.includes(`t`)?`v = tanh(v);`:``}
      let o = p.c0 + b * p.sc + r * p.ldc + n;
      ${e.includes(`r`)?`C[o] += v;`:`C[o] = v;`}
    }
  }
}
fn erf_(x: f32) -> f32 {   // Abramowitz & Stegun 7.1.26 is 1.5e-7; GELU's own float32 erf is as close
  let t = 1.0 / (1.0 + 0.3275911 * abs(x));
  let y = 1.0 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * exp(-x * x);
  return select(-y, y, x >= 0.0);
}`),[t,n,r,i??k,W(a,o,s,l,u,d,f,p,m,h,g,_)],[o/32,a/32,c]),J=(e,t,n,r,i)=>K((e=>U(`norm`+e,`enable subgroups;
enable chromium_experimental_subgroup_matrix;

@group(0) @binding(0) var<storage, read_write> x: array<f32>;
@group(0) @binding(1) var<storage, read_write> y: array<f32>;
@group(0) @binding(2) var<storage, read> g: array<f32>;
struct P { rows: u32, n: u32 }
@group(0) @binding(3) var<uniform> p: P;
@compute @workgroup_size(32)
fn main(@builtin(workgroup_id) wg: vec3u, @builtin(subgroup_invocation_id) lane: u32) {
  _ = g[0]; _ = y[0];
  let r = wg.x + wg.y * 65535u;
  if (r >= p.rows) { return; }
  var s = 0.0;
  for (var i = lane; i < p.n; i += 32u) { let v = x[r * p.n + i]; s += v * v; }
  let k = 1.0 / max(sqrt(subgroupAdd(s)), 1e-12);
  for (var i = lane; i < p.n; i += 32u) { ${e?`x[r * p.n + i] = x[r * p.n + i] * k * g[i];`:`y[r * p.n + i] = x[r * p.n + i] * k;`} }
}`))(!!i),[e,i?it:t,i??k,W(n,r)],[Math.min(n,65535),Math.ceil(n/65535),1]),st=U(`split`,ot+`
@group(0) @binding(0) var<storage, read> E: array<f32>;
@group(0) @binding(1) var<storage, read> idx: array<i32>;
@group(0) @binding(2) var<storage, read_write> A: array<f32>;
struct P { Wp: u32, Tp: u32, T: u32, cols: u32 }
@group(0) @binding(3) var<uniform> p: P;
@compute @workgroup_size(32)
fn main(@builtin(workgroup_id) wg: vec3u, @builtin(subgroup_invocation_id) lane: u32) {
  let t = wg.x; let j = wg.y;
  var s = 0.0;
  for (var e = lane; e < p.Wp; e += 32u) { let v = select(0.0, E[t * (p.cols + 1u) + u32(idx[j * p.Wp + e])], t < p.T); s += v * v; }
  let k = 1.0 / max(sqrt(subgroupAdd(s)), 1e-12);
  for (var e = lane; e < p.Wp; e += 32u) {
    let v = select(0.0, E[t * (p.cols + 1u) + u32(idx[j * p.Wp + e])], t < p.T);
    A[(j * p.Tp + t) * p.Wp + e] = v * k;
  }
}`),ct=U(`rope`,`enable subgroups;
enable chromium_experimental_subgroup_matrix;

@group(0) @binding(0) var<storage, read> Yq: array<f32>;
@group(0) @binding(1) var<storage, read_write> Q: array<f32>;
@group(0) @binding(2) var<storage, read_write> K: array<f32>;
@group(0) @binding(3) var<storage, read_write> V: array<f32>;
@group(0) @binding(4) var<storage, read_write> Gt: array<f32>;
@group(0) @binding(5) var<storage, read> cs: array<f32>;
@group(0) @binding(6) var<storage, read> sn: array<f32>;
@group(0) @binding(7) var<storage, read> gb: array<f32>;
struct P { time: u32, Tp: u32, T: u32, L: u32, ld: u32 }
@group(0) @binding(8) var<uniform> p: P;
@compute @workgroup_size(64)
fn main(@builtin(workgroup_id) wg: vec3u, @builtin(local_invocation_id) li: vec3u) {
  let t = wg.x; let band = wg.y; let h = wg.z; let d = li.x;
  if (t >= p.T) { return; }
  let r = band * p.Tp + t;
  var seq = band; var pos = t;
  if (p.time == 0u) { seq = t; pos = band; }
  let o = ((seq * ${s}u + h) * p.L + pos) * 64u + d;
  let y = r * p.ld + h * 64u;
  let rot = select(Yq[y + d - 32u], -Yq[y + d + 32u], d < 32u);
  let rk = select(Yq[y + ${s*64}u + d - 32u], -Yq[y + ${s*64}u + d + 32u], d < 32u);
  Q[o] = Yq[y + d] * cs[pos * 64u + d] + rot * sn[pos * 64u + d];
  K[o] = Yq[y + ${s*64}u + d] * cs[pos * 64u + d] + rk * sn[pos * 64u + d];
  V[o] = Yq[y + ${2*s*64}u + d];
  if (d == 0u) { Gt[r * ${s}u + h] = 1.0 / (1.0 + exp(-(Yq[r * p.ld + ${p}u + h] + gb[h]))); }
}`),lt=U(`merge`,`enable subgroups;
enable chromium_experimental_subgroup_matrix;

@group(0) @binding(0) var<storage, read> O: array<f32>;
@group(0) @binding(1) var<storage, read> Gt: array<f32>;
@group(0) @binding(2) var<storage, read_write> Zb: array<f32>;
struct P { time: u32, Tp: u32, T: u32, L: u32 }
@group(0) @binding(3) var<uniform> p: P;
@compute @workgroup_size(64)
fn main(@builtin(workgroup_id) wg: vec3u, @builtin(local_invocation_id) li: vec3u) {
  let t = wg.x; let band = wg.y; let h = wg.z; let d = li.x;
  let r = band * p.Tp + t;
  if (t >= p.T) { Zb[r * ${s*64}u + h * 64u + d] = 0.0; return; }
  var seq = band; var pos = t;
  if (p.time == 0u) { seq = t; pos = band; }
  Zb[r * ${s*64}u + h * 64u + d] = O[((seq * ${s}u + h) * p.L + pos) * 64u + d] * Gt[r * ${s}u + h];
}`),Y=[0,1],X=[0,1,2,3],Z=[...Array(8).keys()],ut=`${Y.map(e=>X.map(t=>`var s${e}_${t}: subgroup_matrix_result<f32, 8, 8>;`).join(` `)).join(`
    `)}
    for (var k = 0u; k < 8u; k++) {
      ${Y.map(e=>`let q${e} = subgroupMatrixLoad<subgroup_matrix_left<f32, 8, 8>>(&Q, base + (r0 + ${e*8}u) * 64u + k * 8u, false, 64u);`).join(`
      `)}
      ${X.map(e=>`let k${e} = subgroupMatrixLoad<subgroup_matrix_right<f32, 8, 8>>(&K, base + (c0 + ${e*8}u) * 64u + k * 8u, true, 64u);`).join(`
      `)}
      ${Y.map(e=>X.map(t=>`s${e}_${t} = subgroupMatrixMultiplyAccumulate(q${e}, k${t}, s${e}_${t});`).join(` `)).join(`
      `)}
    }
    ${Y.map(e=>X.map(t=>`subgroupMatrixStore(&S[sg], ${e*8*32+t*8}u, s${e}_${t}, false, 32u);`).join(` `)).join(`
    `)}
    workgroupBarrier();`,dt=U(`att`,`enable subgroups;
enable chromium_experimental_subgroup_matrix;

@group(0) @binding(0) var<storage, read> Q: array<f32>;
@group(0) @binding(1) var<storage, read> K: array<f32>;
@group(0) @binding(2) var<storage, read> V: array<f32>;
@group(0) @binding(3) var<storage, read_write> O: array<f32>;
struct P { n: u32, np: u32 }
@group(0) @binding(4) var<uniform> p: P;
var<workgroup> S: array<array<f32, 512>, 4>;
var<workgroup> Ow: array<array<f32, 1024>, 4>;
@compute @workgroup_size(128)
fn main(@builtin(workgroup_id) wg: vec3u, @builtin(subgroup_id) sg: u32, @builtin(subgroup_invocation_id) lane: u32) {
  let b = wg.y;
  let r0 = (wg.x * 4u + sg) * 16u;
  let base = b * p.np * 64u;
  let row = lane / 2u; let half = (lane % 2u) * 16u;    // two lanes a row, 16 columns each
  var mx = -1e30;
  for (var c0 = 0u; c0 < p.n; c0 += 32u) {
    ${ut}
    for (var j = 0u; j < 16u; j++) { if (c0 + half + j < p.n) { mx = max(mx, S[sg][row * 32u + half + j]); } }
    workgroupBarrier();
  }
  mx = max(mx, subgroupShuffleXor(mx, 1u));
  var l = 0.0;
  ${Y.map(e=>Z.map(t=>`var o${e}_${t}: subgroup_matrix_result<f32, 8, 8>;`).join(` `)).join(`
  `)}
  for (var c0 = 0u; c0 < p.n; c0 += 32u) {
    ${ut}
    for (var j = 0u; j < 16u; j++) {
      let at = row * 32u + half + j;
      let e = select(0.0, exp(S[sg][at] - mx), c0 + half + j < p.n);
      S[sg][at] = e; l += e;
    }
    workgroupBarrier();
    ${Y.map(e=>X.map(t=>`let p${e}_${t} = subgroupMatrixLoad<subgroup_matrix_left<f32, 8, 8>>(&S[sg], ${e*8*32+t*8}u, false, 32u);`).join(` `)).join(`
    `)}
    ${Z.map(e=>X.map(t=>`let v${t}_${e} = subgroupMatrixLoad<subgroup_matrix_right<f32, 8, 8>>(&V, base + (c0 + ${t*8}u) * 64u + ${e*8}u, false, 64u);`).join(` `)+`
    `+Y.map(t=>X.map(n=>`o${t}_${e} = subgroupMatrixMultiplyAccumulate(p${t}_${n}, v${n}_${e}, o${t}_${e});`).join(` `)).join(` `)).join(`
    `)}
    workgroupBarrier();
  }
  l += subgroupShuffleXor(l, 1u);
  ${Y.map(e=>Z.map(t=>`subgroupMatrixStore(&Ow[sg], ${e*8*64+t*8}u, o${e}_${t}, false, 64u);`).join(` `)).join(`
  `)}
  workgroupBarrier();
  // lane pairs hold their row's sum; each lane writes half its row
  for (var d = 0u; d < 32u; d++) {
    let r = r0 + row;
    if (r < p.n) { O[base + r * 64u + half * 2u + d] = Ow[sg][row * 64u + half * 2u + d] / l; }
  }
}`),en=U(`glu`,ot+`
@group(0) @binding(0) var<storage, read> Yg: array<f32>;
@group(0) @binding(1) var<storage, read_write> Mo: array<f32>;
struct P { rows: u32, Wp: u32, at: u32 }
@group(0) @binding(2) var<uniform> p: P;
@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) gi: vec3u) {
  let i = gi.x + gi.y * 65535u * 64u;
  if (i >= p.rows * p.Wp) { return; }
  let r = i / p.Wp; let e = i % p.Wp;
  Mo[p.at + i] = Yg[r * 2u * p.Wp + e] / (1.0 + exp(-Yg[r * 2u * p.Wp + p.Wp + e]));
}`),tn=U(`mask`,`enable subgroups;
enable chromium_experimental_subgroup_matrix;

@group(0) @binding(0) var<storage, read> Mo: array<f32>;
@group(0) @binding(1) var<storage, read> map: array<u32>;
@group(0) @binding(2) var<storage, read> wt: array<f32>;
@group(0) @binding(3) var<storage, read> E: array<f32>;
@group(0) @binding(4) var<storage, read_write> Out: array<f32>;
struct P { T: u32, F: u32, cols: u32 }
@group(0) @binding(5) var<uniform> p: P;
fn mask(t: u32, o: u32) -> f32 {
  let a = map[o * 8u]; let sa = map[o * 8u + 1u]; let on1 = map[o * 8u + 2u];
  let b = map[o * 8u + 3u]; let sb = map[o * 8u + 4u]; let on2 = map[o * 8u + 5u];
  var v = 0.0;
  if (on1 == 1u) { v += Mo[a + t * sa]; }
  if (on2 == 1u) { v += Mo[b + t * sb]; }
  return v * wt[o];
}
@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) gi: vec3u) {
  let t = gi.x; let fs = gi.y;          // fs = f·S + s
  if (t >= p.T) { return; }
  let f = fs / ${a}u; let s = fs % ${a}u;
  let o = fs * 2u;
  let er = E[t * (p.cols + 1u) + o]; let ei = E[t * (p.cols + 1u) + o + 1u];
  let mr = mask(t, o); let mi = mask(t, o + 1u);
  Out[((s * 2u) * p.F + f) * p.T + t] = er * mr - ei * mi;
  Out[((s * 2u + 1u) * p.F + f) * p.T + t] = er * mi + ei * mr;
}`);for(let[e,t]of v.entries())K(st,[A,C.splitIdx[e],nt[e],W(t.Wp,f,P,h)],[f,t.n,1]),q(`b`,nt[e],C.split[e],j,C.splitB[e],{M:f,N:o,K:t.Wp,batch:t.n,sa:f*t.Wp,sb:t.Wp*o,c0:t.b0*f*o,sc:f*o,sbias:o});for(let[e,t]of C.blocks.entries()){let n=e%2==0,r=n?g:_,i=n?P:l,a=n?l:P;J(j,M,l*f,o),q(``,M,t.qkvg,N,null,{M:l*f,N:m,K:o}),K(ct,[N,F,I,L,R,n?re:ae,n?ie:oe,t.gb,W(+!!n,f,P,r,m)],[f,l,s]),K(dt,[F,I,L,et,W(i,r)],[Math.ceil(r/64),a*s,1]),K(lt,[et,R,z,W(+!!n,f,P,r)],[f,l,s]),q(`r`,z,t.wo,j,null,{M:l*f,N:o,K:s*64}),J(j,M,l*f,o),q(`bg`,M,t.w1,B,t.b1,{M:l*f,N:1536,K:o}),q(`br`,B,t.w2,j,t.b2,{M:l*f,N:o,K:1536}),J(j,j,l*f,o,t.out)}q(`bt`,j,C.mw[0],B,C.mb[0],{M:f,N:d,K:o,batch:l,sa:f*o,sb:o*d,sc:f*d,sbias:d}),q(`bt`,B,C.mw[1],V,C.mb[1],{M:f,N:d,K:d,batch:l,sa:f*d,sb:d*d,sc:f*d,sbias:d});for(let[e,t]of v.entries()){q(`b`,V,C.m2[e],rt[e],C.m2B[e],{M:f,N:2*t.Wp,K:d,batch:t.n,a0:t.b0*f*d,sa:f*d,sb:d*2*t.Wp,sc:f*2*t.Wp,sbias:2*t.Wp});let n=t.n*f*t.Wp;K(en,[rt[e],H,W(t.n*f,t.Wp,w[e])],[Math.min(Math.ceil(n/64),65535),Math.ceil(n/64/65535),1])}K(tn,[H,n,k,A,tt,W(P,i,h)],[Math.ceil(P/64),i*a,1]);let nn=u.createCommandEncoder();for(let e of[F,I,L])nn.clearBuffer(e);u.queue.submit([nn.finish()]);let Q=new Float32Array(f*(h+1)),$=u.createBuffer({size:4*i*P*4,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ});return{steps:G.length,async run(e){Q.fill(0);for(let t=0;t<a;t++)for(let n=0;n<2;n++)for(let r=0;r<i;r++){let o=((t*2+n)*i+r)*P,s=(r*a+t)*2+n;for(let t=0;t<P;t++)Q[t*(h+1)+s]=e[o+t]}u.queue.writeBuffer(A,0,Q);let t=u.createCommandEncoder(),n=t.beginComputePass();for(let[e,t,r]of G)n.setPipeline(e),n.setBindGroup(0,t),n.dispatchWorkgroups(...r);n.end(),t.copyBufferToBuffer(tt,0,$,0,4*i*P*4),u.queue.submit([t.finish()]),await $.mapAsync(GPUMapMode.READ);let r=new Float32Array($.getMappedRange().slice(0));return $.unmap(),r}}}export{t as engine,e as gpu};