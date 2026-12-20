(async()=>{const g=__game, sl=ms=>new Promise(r=>setTimeout(r,ms));
 g.play(); g.sky.hour=11; g.sky.timeSpeed=0; g.spawnAt(-11565,11002); await sl(9000); for(let i=0;i<40&&g.world.pending>0;i++) await sl(1000);
 const W=g.walker; g.toggleFoot(); g.gatherObstacles(); for(let i=0;i<30;i++) W.step(0.05,{fwd:1,turn:0,run:false},0,g.obstacles);
 W.knock(7, -W.forward.y, W.forward.x, null); for(let i=0;i<16;i++) W.step(0.05,{fwd:0,turn:0,run:false},0,g.obstacles);
 W.down.dur=60; await sl(2500); return [W.down&&+W.down.t.toFixed(2), +W.root.position.y.toFixed(2), +W.y.toFixed(2)];})()
