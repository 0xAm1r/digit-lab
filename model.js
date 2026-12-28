/* The model runs offline. No user strokes or edits leave the browser. */
globalThis.DigitModel = (() => {
  const N=784, size=28;
  const bytes=s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0));
  const labels=bytes(MNIST.labels), features=new Float64Array(bytes(MNIST.features).buffer);
  const pictures=new Uint8Array(N*labels.length), packed=bytes(MNIST.images);
  let at=0;
  for(let n=0;n<packed.length;n++){
    if(packed[n]) pictures[at++]=packed[n];
    else at+=packed[++n];
  }
  if(at!==pictures.length || features.length!==57*labels.length) throw Error('Invalid MNIST data');
  const keys=MNIST.keys;
  delete globalThis.MNIST;
  const columns=Array.from({length:95},(_,i)=>Float64Array.from({length:10},(_,k)=>
    Number(BigInt.asIntN(64,BigInt(i+32)**BigInt(k+11)))/2**63));
  function decode(text){
    if(!/^[ -~]{57}$/.test(text)) throw Error('Enter exactly 57 printable ASCII characters.');
    const w=new Float64Array(570);
    for(let j=0;j<57;j++){
      const c=columns[text.charCodeAt(j)-32];
      for(let d=0;d<10;d++) w[d*57+j]=c[d];
    }
    return w;
  }
  function scores(w,F){
    const s=new Float64Array(10);
    for(let d=0;d<10;d++) for(let i=0;i<57;i++) s[d]+=F[i]*w[d*57+i];
    return s;
  }
  function benchmark(w){
    const preds=new Uint8Array(labels.length), counts=new Uint16Array(100);
    let correct=0;
    for(let n=0;n<labels.length;n++){
      let best=Infinity, win=0;
      for(let d=0;d<10;d++){
        let s=0;
        for(let j=0;j<57;j++)s+=features[n*57+j]*w[d*57+j];
        if(s<best){best=s;win=d}
      }
      preds[n]=win;
      counts[labels[n]*10+win]++;
      if(win===labels[n])correct++;
    }
    return {correct,preds,counts};
  }
  function gradient(arr,stride){
    const res=new Float64Array(N);
    for(let i=0;i<N;i++){
      const pos=Math.floor(i/stride)%size;
      res[i]=pos===0?arr[i+stride]-arr[i]:pos===27?arr[i]-arr[i-stride]:(arr[i+stride]-arr[i-stride])*.5;
    }
    return res;
  }
  // Real inverse DFT evaluated only at the 57 positions the model uses.
  // Indices after reversing axes are [x, y, gradient component, derivative].
  let basis;
  function projection(){
    if(basis)return basis;
    basis=new Float64Array(57*6*N);
    for(let j=0;j<57;j++){
      const fx=Math.floor(j/18), fy=Math.floor(j/6)%3, fc=Math.floor(j/3)%2, fd=j%3;
      for(let c=0;c<6;c++) for(let i=0;i<N;i++){
        const phase=fx*(i%28)/54 + fy*Math.floor(i/28)/28 + fc*(c%2)/2 + fd*Math.floor(c/2)/3;
        const mult=i%28===0||i%28===27 ? 1:2;
        basis[(j*6+c)*N+i]=mult*Math.cos(2*Math.PI*phase)/(3*2*28*54);
      }
    }
    return basis;
  }
  function extract(x){
    const dy=gradient(x,28), dx=gradient(x,1), diff=dx.map((v,i)=>v-dy[i]);
    const maps=[diff,diff,gradient(dy,28),gradient(dx,28),gradient(dy,1),gradient(dx,1)];
    const pixels=new Float64Array(6*N), f=new Float64Array(57), P=projection();
    for(let c=0;c<6;c++) for(let i=0;i<N;i++)pixels[c*N+i]=x[i]*maps[c][i];
    for(let j=0;j<57;j++){
      let sum=0;
      for(let i=0;i<6*N;i++)sum+=pixels[i]*P[j*6*N+i];
      f[j]=sum;
    }
    return {f,dy,dx,maps:Array.from({length:6},(_,c)=>pixels.subarray(c*N,c*N+N))};
  }
  // Fit the longest side of the ink to 20 pixels, then center the ink mass.
  // Only freehand strokes pass through this resampler.
  function center(src,dim){
    let x0=dim,y0=dim,x1=-1,y1=-1,mx=0,my=0,m=0;
    for(let i=0;i<src.length;i++){
      const x=i%dim,y=Math.floor(i/dim),z=src[i];
      if(!z)continue;
      mx+=(x+.5)*z;my+=(y+.5)*z;m+=z;
      x0=Math.min(x,x0);x1=Math.max(x,x1);y0=Math.min(y,y0);y1=Math.max(y,y1);
    }
    const result=new Uint8Array(N);
    if(!m)return result;
    const scale=Math.max(x1-x0+1,y1-y0+1)/20;
    for(let y=0;y<28;y++)for(let x=0;x<28;x++){
      let s=0;
      for(let sy=0;sy<5;sy++)for(let sx=0;sx<5;sx++){
        const u=Math.floor((x-14+(sx+.5)/5)*scale+mx/m);
        const v=Math.floor((y-14+(sy+.5)/5)*scale+my/m);
        if(u>=0&&u<dim&&v>=0&&v<dim)s+=src[v*dim+u];
      }
      result[28*y+x]=Math.round(s/25);
    }
    return result;
  }
  return {keys,decode,scores,benchmark,labels,extract,center,picture:i=>pictures.subarray(i*N,i*N+N),feature:i=>features.subarray(i*57,i*57+57)};
})();
