(async()=>{const g=__game, sl=ms=>new Promise(r=>setTimeout(r,ms)), out={};
 g.play(); g.sky.hour=11; g.sky.timeSpeed=0; g.spawnAt(-11565,11002); await sl(9000); for(let i=0;i<40&&g.world.pending>0;i++) await sl(1000);
 const W=g.walker, car=g.player; g.toggleFoot(); out.on=W.on;
 const inB=()=>{ for(const b of g.d.buildingsNear(W.pos.x,W.pos.z)) if(!b.pass&&b.h>=1.5){ let c=false,p=b.p; for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){ if((p[i+1]>W.pos.z)!==(p[j+1]>W.pos.z)&&W.pos.x<(p[j]-p[i])*(W.pos.z-p[i+1])/(p[j+1]-p[i+1])+p[i]) c=!c;} if(c) return true; } return false; };
 g.gatherObstacles();
 const x0=W.pos.x, z0=W.pos.z; for(let i=0;i<100;i++) W.step(0.05,{fwd:1,turn:0,run:false},W.heading,g.obstacles);
 out.walk5s=+Math.hypot(W.pos.x-x0,W.pos.z-z0).toFixed(2);
 const x1=W.pos.x, z1=W.pos.z; for(let i=0;i<60;i++) W.step(0.05,{fwd:1,turn:0,run:true},W.heading,g.obstacles);
 out.run3s=+Math.hypot(W.pos.x-x1,W.pos.z-z1).toFixed(2);
 // girar 90º y andar contra fachadas 30 s en 4 direcciones
 let hits=0; for (let d=0; d<4; d++){ for(let i=0;i<12;i++) W.step(0.05,{fwd:0,turn:1,run:false},W.heading,g.obstacles); for(let i=0;i<300;i++){ W.step(0.05,{fwd:1,turn:0,run:true},W.heading,g.obstacles); if(inB()) hits++; } }
 out.framesInsideBuildings=hits;
 out.dist=+Math.hypot(W.pos.x-car.pos.x,W.pos.z-car.pos.z).toFixed(1);
 g.toggleFoot(); out.stillOnFootFar=W.on; out.toast=document.getElementById('toast').textContent;
 // volver junto al coche y subir
 const f=car.forward; W.pos.x=car.pos.x+f.y*1.7; W.pos.z=car.pos.z-f.x*1.7; g.toggleFoot(); out.inCar=!W.on;
 // salir de nuevo y foto
 g.toggleFoot(); for(let i=0;i<10;i++) W.step(0.05,{fwd:1,turn:0.3,run:false},W.heading,g.obstacles); await sl(2500);
 out.cam=[+g.camera.position.x.toFixed(1),+g.camera.position.y.toFixed(1),+g.camera.position.z.toFixed(1)]; out.w=[+W.pos.x.toFixed(1),+W.y.toFixed(2),+W.pos.z.toFixed(1)];
 return out;})()
