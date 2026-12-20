(async()=>{const g=__game, sl=ms=>new Promise(r=>setTimeout(r,ms)), out={};
 g.play(); g.sky.hour=12; g.sky.timeSpeed=0; g.spawnAt(13700,8110); await sl(9000); for(let i=0;i<40&&g.world.pending>0;i++) await sl(1000);
 const W=g.walker, T=g.d.terrain; g.toggleFoot(); g.gatherObstacles();
 let best=null; for(let r=5;r<200&&!best;r+=3) for(let a=0;a<6.28;a+=0.1){ const x=W.pos.x+Math.cos(a)*r, z=W.pos.z+Math.sin(a)*r; if(T.heightAt(x,z)<0.12 && T.heightAt(x-Math.cos(a)*4,z-Math.sin(a)*4)>0.3){ best=[x,z,a]; break; } }
 out.edge=best&&best.map(v=>+v.toFixed(1));
 const [x,z,a]=best; W.pos.x=x-Math.cos(a)*4; W.pos.z=z-Math.sin(a)*4; W.heading=Math.atan2(Math.cos(a),Math.sin(a)); W.y=g.world.groundAt(W.pos.x,W.pos.z);
 out.groundBefore=+W.y.toFixed(2);
 for(let i=0;i<80;i++) W.step(0.05,{fwd:1,turn:0,run:true},0,g.obstacles);
 out.swim=!!W.swim; out.ySwim=+W.y.toFixed(2); out.toast=document.getElementById('toast').textContent;
 await sl(3000);
 W.heading+=Math.PI; for(let i=0;i<400 && W.swim;i++) W.step(0.05,{fwd:1,turn:0,run:false},0,g.obstacles);
 out.outOfWater=!W.swim; out.yAfter=+W.y.toFixed(2);
 W.heading+=Math.PI; for(let i=0;i<70;i++) W.step(0.05,{fwd:1,turn:0,run:false},0,g.obstacles); await sl(3500);
 return out;})()
