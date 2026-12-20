(async()=>{const g=__game, sl=ms=>new Promise(r=>setTimeout(r,ms)), out={};
 g.play(); g.sky.hour=12; g.sky.timeSpeed=0; g.spawnAt(13600,8000); await sl(9000); for(let i=0;i<40&&g.world.pending>0;i++) await sl(1000);
 const P=g.people; const p=P.addNpc(g.player.pos.x+15, g.player.pos.z, {shirt:'#f2c94c',pants:'#fff',hair:'#333'});
 p.mode='follow'; p.fx=p.x+10; p.fz=p.z; const x0=p.x,z0=p.z, h0=p.h;
 const tr=[]; for(let i=0;i<20;i++){ P.update(0.1, g.focus); tr.push([+(p.x-x0).toFixed(2),+(p.z-z0).toFixed(2),+p.h.toFixed(2)]); }
 out.tr=tr.filter((_,i)=>i%4==0); out.h0=h0; out.mode=p.mode;
 return out;})()
