(async()=>{const g=__game, sl=ms=>new Promise(r=>setTimeout(r,ms)), out={};
 const ids=g.catalog.map(m=>m.id); out.ids=ids;
 const m=g.catalog.find(m=>m.id==='lucia'); g.play(); await sl(2000); g.missions.start(m); await sl(8000);
 for(let i=0;i<40&&g.world.pending>0;i++) await sl(1000);
 const M=g.missions; out.s0=M.st.type;
 const s=M.st; g.player.place(s.x+10,s.z+5,0); g.player.speed=0; await sl(3000); for(let i=0;i<30&&g.world.pending>0;i++) await sl(1000); await sl(1500);
 out.s1=M.st.type; out.obj=document.getElementById('objective')?.textContent||'';
 out.npcs=M.npcs.length; out.npcDist=M.npcs.map(p=>Math.round(Math.hypot(p.x-s.x,p.z-s.z)));
 g.toggleFoot(); await sl(800); out.onFoot=g.walker.on;
 const W=g.walker; const dec=M.npcs.find(p=>p!==M.st.npc);
 W.pos.x=dec.x+1; W.pos.z=dec.z; await sl(600); out.decoyToast=document.getElementById('toast').textContent;
 const t=M.st.npc; out.inList=g.people.list.includes(t);
 W.pos.x=t.x+1.2; W.pos.z=t.z; W.heading=Math.atan2(t.x-W.pos.x,t.z-W.pos.z); await sl(700); out.foundToast=document.getElementById('toast').textContent; out.s2=M.st.type;
 // la persona sigue al jugador a pie
 const sx=t.x, sz=t.z; const cx=g.player.pos.x, cz=g.player.pos.z, L=Math.hypot(cx-t.x,cz-t.z); out.carDist=Math.round(L);
 W.pos.x=t.x+(cx-t.x)/L*10; W.pos.z=t.z+(cz-t.z)/L*10; const mt0=M.t; const tr=[]; for(let i=0;i<12;i++){ await sl(500); tr.push([+(t.x-sx).toFixed(2),+(t.z-sz).toFixed(2),+t.fx.toFixed(1),+W.pos.x.toFixed(1),t.mode,g.state, +(g.people.list.indexOf(t))]); } out.tr=tr.slice(-1); out.gameSecs=+(M.t-mt0).toFixed(2);
 out.followGap=+Math.hypot(t.x-W.pos.x,t.z-W.pos.z).toFixed(1); out.followMoved=+Math.hypot(t.x-sx,t.z-sz).toFixed(1);
 // vuelta al coche
 W.pos.x=g.player.pos.x-g.player.forward.y*1.5; W.pos.z=g.player.pos.z+g.player.forward.x*1.5; g.toggleFoot(); await sl(500); out.inCar=!g.walker.on; t.x=g.player.pos.x-g.player.forward.y*5; t.z=g.player.pos.z+g.player.forward.x*5;
 for(let i=0;i<40 && M.st?.type==='escort';i++) await sl(500); out.s3=M.st?.type; out.label=M.st?.label; out.toast3=document.getElementById('toast').textContent;
 await sl(1500);
 // fin: llegar al destino
 if(M.st?.type==='goto'){ g.player.place(M.st.x+3,M.st.z+3,0); g.player.speed=0; await sl(2500); }
 out.done=!M.m; out.banner=document.getElementById('banner')?.textContent?.slice(0,80);
 out.kept=g.people.list.filter(p=>p.keep).length;
 return out;})()
