(async()=>{const out={};
 const {Radio,STATIONS}=await import('/src/radio.js');
 out.st=[]; window.__wav=[];
 for(let s=0;s<3;s++){
  const sr=22050, oc=new OfflineAudioContext(1,sr*20,sr); const R=new Radio({ctx:oc, master:oc.destination});
  R.st=s; R.build(); R.bus.gain.value=0.32; R.newSong(); R.dl.delayTime.value=60/STATIONS[s].bpm*0.75;
  const S=STATIONS[s], sx=60/S.bpm/4; let t=0.05, n=16*8;   // desde el compás 8 (sección con melodía)
  while(t<19.5){ R.play(S, n, t, sx); t+=sx; n++; }
  const buf=await oc.startRendering(), d=buf.getChannelData(0);
  let pk=0, ss=0, clip=0; for(const v of d){ const a=Math.abs(v); if(a>pk)pk=a; ss+=v*v; if(a>=1)clip++; }
  out.st.push({name:S.name, title:R.title(), peak:+pk.toFixed(3), rms:+Math.sqrt(ss/d.length).toFixed(3), clipped:clip});
  const i16=new Int16Array(d.length); for(let i=0;i<d.length;i++) i16[i]=Math.max(-1,Math.min(1,d[i]))*32767;
  let bin=''; const u8=new Uint8Array(i16.buffer); for(let i=0;i<u8.length;i+=8192) bin+=String.fromCharCode.apply(null,u8.subarray(i,i+8192));
  window.__wav.push(btoa(bin));
 }
 // en el juego: tecla N recorre emisoras
 const g=__game; g.play(); await new Promise(r=>setTimeout(r,4000));
 const seq=[]; for(let k=0;k<4;k++){ g.radioNext(); seq.push(document.getElementById('toast').textContent); await new Promise(r=>setTimeout(r,1500)); }
 out.seq=seq; out.timer=g.radio.timer;
 return out;})()
