(async()=>{const g=__game, sl=ms=>new Promise(r=>setTimeout(r,ms)), out={};
 g.play(); g.sky.hour=11; g.sky.timeSpeed=0; g.spawnAt(-11565,11002); await sl(9000); for(let i=0;i<40&&g.world.pending>0;i++) await sl(1000);
 const W=g.walker; g.toggleFoot(); await sl(1500);
 const t=g.traffic.cars.filter(c=>c.kind&&!['bus','moto','bike'].includes(c.kind)&&!c.police).sort((a,b)=>Math.hypot(a.pos.x-W.pos.x,a.pos.z-W.pos.z)-Math.hypot(b.pos.x-W.pos.x,b.pos.z-W.pos.z))[0];
 t.stopT=30; t.speed=0; W.pos.x=t.pos.x+t.forward.y*1.6; W.pos.z=t.pos.z-t.forward.x*1.6; g.toggleFoot();
 out.level=g.wanted.level; out.stars=document.getElementById('wanted').textContent; out.toast=document.getElementById('toast').textContent;
 await sl(25000);
 out.cops=g.wanted.cops.length; out.copDist=g.wanted.cops.map(c=>Math.round(Math.hypot(c.pos.x-g.player.pos.x,c.pos.z-g.player.pos.z)));
 out.siren=+g.sirenLevel.toFixed(2); out.chasing=g.wanted.cops.every(c=>c.chase);
 // detención: patrulla al lado y jugador parado
 const c=g.wanted.cops[0]; if(c){ for(let i=0;i<40;i++){ c.pos.x=g.player.pos.x+3; c.pos.z=g.player.pos.z+3; g.wanted.update(0.1);} }
 out.afterArrest=g.wanted.level; out.toast2=document.getElementById('toast').textContent;
 // huida: subir nivel y simular 40 s sin patrullas cerca
 g.wanted.crime('robo'); for(const k of g.wanted.cops) k.pos.x+=5000; g.wanted.spawnT=999; for(let i=0;i<400;i++) g.wanted.update(0.1);
 out.afterEscape=g.wanted.level; out.toast3=document.getElementById('toast').textContent;
 return out;})()
