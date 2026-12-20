(async()=>{const g=__game, sl=ms=>new Promise(r=>setTimeout(r,ms)), out={};
 const {CARS}=await import('/src/car.js');
 document.querySelectorAll('#cars .car')[CARS.findIndex(c=>c.id==='brisa')].click();
 const favorite=()=>JSON.parse(localStorage.getItem('mmd-settings')).car;
 g.play(); g.sky.hour=11; g.sky.timeSpeed=0; g.spawnAt(-11565,11002);
 const ready=()=>g.traffic.cars.length>=10 && [...g.world.chunks.values()].some(ch=>ch.parkedCars?.some(p=>Math.hypot(p.x-g.player.pos.x,p.z-g.player.pos.z)<10));
 for(let i=0;i<240&&!ready();i++) await sl(1000);
 if(!ready()) throw Error('No se cargaron los coches de Cartagena');
 const W=g.walker; g.toggleFoot(); out.on=W.on; const car0=g.player;
 // 1) coche aparcado más cercano
 let best=null,bd=1e9; for(const ch of g.world.chunks.values()) for(const p of ch.parkedCars||[]){ const d=Math.hypot(p.x-W.pos.x,p.z-W.pos.z); if(d<bd){bd=d;best=p;} }
 out.parkedDist=+bd.toFixed(1);
 const f=[Math.sin(best.h),Math.cos(best.h)]; W.pos.x=best.x+f[1]*(1.0+0.9); W.pos.z=best.z-f[0]*(1.0+0.9);
 const c1=g.carNearWalker(); out.cand1=c1&&[c1.type,c1.no||'',c1.spec?.id,c1.color];
 g.toggleFoot(); out.inParked=!W.on && g.player!==car0; out.taken=best.taken; out.left=g.leftCars.length; out.newCar=[g.player.spec.id,g.player.spec.color];
 out.parkedObsDead=best.obs.every(o=>o[3]&&!o[3].alive);
 out.favoriteParked=favorite();
 // 2) bajar y volver al coche original
 g.toggleFoot(); const v0=car0; W.pos.x=v0.pos.x+v0.forward.y*1.7; W.pos.z=v0.pos.z-v0.forward.x*1.7;
 const c2=g.carNearWalker(); out.cand2=c2&&c2.type; g.toggleFoot(); out.backToOriginal=g.player===car0; out.left2=g.leftCars.length;
 // 3) coche del tráfico: parar uno y subir
 g.toggleFoot(); await sl(3000);
 const t=g.traffic.cars.filter(c=>c.kind&&!['bus','moto','bike'].includes(c.kind)&&!c.police).sort((a,b)=>Math.hypot(a.pos.x-W.pos.x,a.pos.z-W.pos.z)-Math.hypot(b.pos.x-W.pos.x,b.pos.z-W.pos.z))[0];
 out.trafficKind=t&&t.kind; t.stopT=30; t.speed=0; W.pos.x=t.pos.x+t.forward.y*1.6; W.pos.z=t.pos.z-t.forward.x*1.6;
 const c3=g.carNearWalker(); out.cand3=c3&&[c3.type,c3.no||'',c3.spec?.id];
 const n0=g.traffic.cars.length; g.toggleFoot(); out.inTraffic=!W.on && !g.traffic.cars.includes(t); out.trafficRemoved=n0-g.traffic.cars.length;
 out.favoriteTraffic=favorite();
 // 4) atropello: bajar y poner un coche del tráfico encima a 12 m/s
 g.toggleFoot(); const t2=g.traffic.cars.find(c=>c.kind&&c.kind!=='bike'); const h0=W.health;
 t2.speed=12; t2.pos.x=W.pos.x-t2.forward.x*1.5; t2.pos.z=W.pos.z-t2.forward.y*1.5; g.gatherObstacles();
 W.step(0.02,{fwd:0,turn:0,run:false},0,g.obstacles); out.down=!!W.down; out.healthLoss=+(h0-W.health).toFixed(1); out.carStop=t2.stopT;
 let r=null; for(let i=0;i<200&&!r;i++) r=W.step(0.05,{fwd:1,turn:0,run:false},0,g.obstacles); out.after=r; out.flew=+Math.hypot(W.pos.x-t2.pos.x,W.pos.z-t2.pos.z).toFixed(1);
 // 5) KO: dejar que el bucle principal reciba el último paso y ejecute la reaparición.
 W.health=5; W.knock(15,1,0,null); out.ko=W.health===0;
 while(W.down && W.down.t+0.05<W.down.dur) W.step(0.05,{fwd:0,turn:0,run:false},0,g.obstacles);
 for(let i=0;i<20&&W.down;i++) await new Promise(resolve=>requestAnimationFrame(resolve));
 out.koHandled=!W.down && W.health===100 && (!W.on || W.nearCar(g.player));
 if(!out.inParked || !out.backToOriginal || !out.inTraffic || !out.ko || !out.koHandled ||
   out.favoriteParked!=='brisa' || out.favoriteTraffic!=='brisa' || g.settings.car!=='brisa') throw Error(JSON.stringify(out));
 return out;})()
