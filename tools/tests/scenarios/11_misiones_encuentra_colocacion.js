(async()=>{const g=__game, sl=ms=>new Promise(r=>setTimeout(r,ms)), out={};
 const {pointInPoly}=await import('/src/world.js');
 const inB=(x,z)=>g.d.buildingsNear(x,z).some(b=>!b.pass&&pointInPoly(x,z,b.p));
 g.play(); await sl(2000);
 for(const id of ['lucia']){
  const m=g.catalog.find(m=>m.id===id); g.missions.start(m); await sl(6000); for(let i=0;i<40&&g.world.pending>0;i++) await sl(1000);
  const M=g.missions, s=M.st; g.player.place(s.x+8,s.z+4,0); g.player.speed=0; await sl(2500); for(let i=0;i<30&&g.world.pending>0;i++) await sl(1000); await sl(1000);
  const r={stage:M.st.type, npcs:M.npcs.length, inside:M.npcs.filter(p=>inB(p.x,p.z)).length, water:M.npcs.filter(p=>g.d.terrain.heightAt(p.x,p.z)<0.12).length, dist:M.npcs.map(p=>Math.round(Math.hypot(p.x-s.x,p.z-s.z)))};
  out[id]=r;
  if(id==='lucia'){ g.toggleFoot(); const t=M.st.npc; const W=g.walker; W.pos.x=t.x+2.4; W.pos.z=t.z+2.4; W.heading=Math.atan2(t.x-W.pos.x,t.z-W.pos.z); t.h=Math.atan2(W.pos.x-t.x,W.pos.z-t.z); g.hud.banner&&document.getElementById('banner')&&(document.getElementById('banner').style.display='none'); await sl(6000); }
  else g.missions.stop(true);
 }
 return out;})()
