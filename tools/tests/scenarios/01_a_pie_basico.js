(async()=>{const g=__game, sl=ms=>new Promise(r=>setTimeout(r,ms)), out={};
 g.play(); g.sky.hour=11; g.sky.timeSpeed=0; g.spawnAt(-11565,11002); await sl(9000); for(let i=0;i<40&&g.world.pending>0;i++) await sl(1000);
 const key=(c,down)=>dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code:c}));
 out.btn0=g.footBtn.style.display+':'+g.footBtn.textContent;
 key('KeyE',1); key('KeyE',0); await sl(500);
 const W=g.walker; out.on=W.on; out.exitPos=[+W.pos.x.toFixed(1),+W.pos.z.toFixed(1)]; out.car=[+g.player.pos.x.toFixed(1),+g.player.pos.z.toFixed(1)];
 out.btn1=g.footBtn.textContent; out.gear=document.getElementById('gear').textContent;
 key('KeyW',1); await sl(4000); key('KeyW',0); await sl(400);
 out.walked=+Math.hypot(W.pos.x-out.exitPos[0],W.pos.z-out.exitPos[1]).toFixed(1);
 key('ShiftLeft',1); key('KeyW',1); await sl(3000); key('KeyW',0); key('ShiftLeft',0);
 out.maxSpeedRun=+W.speed.toFixed(2); out.afterRun=[+W.pos.x.toFixed(1),+W.pos.z.toFixed(1)];
 // ¿dentro de un edificio?
 let inside=false; for(const b of g.d.buildingsNear(W.pos.x,W.pos.z)) if(!b.pass&&b.h>=1.5&&W.pos.x>b.bbox[0]&&W.pos.x<b.bbox[2]&&W.pos.z>b.bbox[1]&&W.pos.z<b.bbox[3]){ let c=false,p=b.p; for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){ if((p[i+1]>W.pos.z)!==(p[j+1]>W.pos.z)&&W.pos.x<(p[j]-p[i])*(W.pos.z-p[i+1])/(p[j+1]-p[i+1])+p[i]) c=!c;} if(c) inside=true; }
 out.insideBuilding=inside;
 // empujar contra una pared 6 s girando para encontrar fachada
 key('KeyA',1); await sl(700); key('KeyA',0); key('KeyW',1); await sl(6000); key('KeyW',0);
 inside=false; for(const b of g.d.buildingsNear(W.pos.x,W.pos.z)) if(!b.pass&&b.h>=1.5){ let c=false,p=b.p; for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){ if((p[i+1]>W.pos.z)!==(p[j+1]>W.pos.z)&&W.pos.x<(p[j]-p[i])*(W.pos.z-p[i+1])/(p[j+1]-p[i+1])+p[i]) c=!c;} if(c) inside=true; }
 out.insideAfterWall=inside;
 out.tooFar = (key('KeyE',1), key('KeyE',0), W.on);
 // volver: teletransportar junto al coche y subir
 const f=g.player.forward; W.pos.x=g.player.pos.x-f.y*1.6; W.pos.z=g.player.pos.z+f.x*1.6; await sl(300);
 out.btn2=g.footBtn.textContent; key('KeyE',1); key('KeyE',0); await sl(300); out.backInCar=!W.on;
 out.traffic=g.traffic.cars.length; out.people=g.people.list.length;
 return out;})()
