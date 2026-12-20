(async()=>{const g=__game, sl=ms=>new Promise(r=>setTimeout(r,ms)), out={};
 g.play(); g.sky.hour=11; g.sky.timeSpeed=0; g.spawnAt(-11565,11002); await sl(9000); for(let i=0;i<40&&g.world.pending>0;i++) await sl(1000);
 const W=g.walker; g.toggleFoot(); await sl(2000);
 const t=g.traffic.cars.filter(c=>c.kind&&!['bus','moto','bike'].includes(c.kind)&&!c.police).sort((a,b)=>Math.hypot(a.pos.x-W.pos.x,a.pos.z-W.pos.z)-Math.hypot(b.pos.x-W.pos.x,b.pos.z-W.pos.z))[0];
 t.stopT=30; t.speed=0; W.pos.x=t.pos.x+t.forward.y*1.6; W.pos.z=t.pos.z-t.forward.x*1.6; g.toggleFoot();
 const d=g.people.list.find(p=>p.mode==='flee'); out.driver=!!d; out.start=d&&[+d.x.toFixed(1),+d.z.toFixed(1)]; out.car=[+g.player.pos.x.toFixed(1),+g.player.pos.z.toFixed(1)];
 for(let i=0;i<70;i++) g.people.update(0.1, g.player);
 out.end=[+d.x.toFixed(1),+d.z.toFixed(1)]; out.ran=+Math.hypot(d.x-out.start[0],d.z-out.start[1]).toFixed(1); out.mode=d.mode; out.ft=+d.ft.toFixed(1);
 let inside=false; for(const b of g.d.buildingsNear(d.x,d.z)) if(!b.pass&&b.h>=1.5){ let c=false,p=b.p; for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){ if((p[i+1]>d.z)!==(p[j+1]>d.z)&&d.x<(p[j]-p[i])*(d.z-p[i+1])/(p[j+1]-p[i+1])+p[i]) c=!c;} if(c) inside=true; }
 out.inside=inside; return out;})()
