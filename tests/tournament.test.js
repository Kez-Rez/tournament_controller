const {test} = require('node:test');
const assert = require('node:assert/strict');
const {runtime,scripts,root} = require('./harness');
const fs=require('node:fs'),path=require('node:path');

test('index.html loads all scripts and feature handlers without a build step',()=>{
    const r=runtime();
    for(const name of ['launchTournament','generateRoundPairings','submitResult','updatePastResult','endRound','saveCurrentPreset','addSinglePlayer','toggleTimer']) assert.equal(typeof r.app[name],'function');
    assert.ok(fs.readFileSync(path.join(root,'app.js'),'utf8').split('\n').length<500);
    assert.equal(new Set(scripts).size,scripts.length);
    for (const file of scripts) assert.ok(fs.readFileSync(path.join(root,file),'utf8').split('\n').length < 5000, file + ' exceeds the file-size guideline');
});

test('preview/regeneration awards no points, including locked byes',()=>{
    const r=runtime(),p=r.phase(5),round=r.preview(p);
    const bye=round.pairings.find(pod=>pod.isBye());bye.locked=true;
    for(let i=0;i<6;i++){round.pairings=new r.PodPairingEngine(p).generatePods(round,[bye]);p.updateStandings();}
    assert.equal(p.players.reduce((sum,player)=>sum+player.stats.points,0),0);
    r.finish(p,round);assert.equal(p.players.reduce((sum,player)=>sum+player.stats.points,0),9);
});

test('bye numbers are null and display first, preserving bracket order',()=>{
    const r=runtime(),p=r.phase(5,{type:'elimination'}),round=r.preview(p),before=round.pairings.map(pod=>pod.id).join();
    const display=r.ui.displayPods(round);
    assert.ok(display.slice(0,3).every(pod=>pod.isBye()&&pod.podNumber===null));
    assert.equal(display[3].podNumber,1);
    assert.equal(round.pairings.map(pod=>pod.id).join(),before);
    for(const tv of [false,true]){
        const card=r.ui.createByeCard(display[0],false,tv);
        assert.ok(card.innerHTML.includes('BYE — '+display[0].players[0].name));
        assert.equal(card.innerHTML.includes('Pod null'),false);
    }
});

test('locked pods preserve unique numbers when regenerated',()=>{
    const r=runtime(),p=r.phase(4),round=r.preview(p),locked=round.pairings.find(pod=>pod.podNumber===2);
    const regenerated=new r.PodPairingEngine(p).generatePods(round,[locked]);
    assert.deepEqual(Array.from(regenerated,pod=>pod.podNumber).sort(),[1,2]);
    assert.equal(locked.podNumber,2);
});

test('Swiss byes rotate and 1v1 rounds avoid repeat opponents when possible',()=>{
    const r=runtime(),p=r.phase(5),byes=new Set();
    for(let i=0;i<5;i++){
        const round=r.preview(p),bye=round.pairings.find(pod=>pod.isBye());
        assert.equal(byes.has(bye.players[0].id),false);byes.add(bye.players[0].id);r.finish(p,round);
    }
    const p2=r.phase(6),seen=new Set();
    for(let i=0;i<3;i++){
        const round=r.preview(p2);
        round.pairings.forEach(pod=>{const key=pod.players.map(p=>p.id).sort().join();assert.equal(seen.has(key),false);seen.add(key);});
        r.finish(p2,round);
    }
});

test('pod sizing uses legal sizes without unnecessary byes across skill modes',()=>{
    for(const mode of ['none','balance','group'])for(let count=3;count<=40;count++){
        const r=runtime(),p=r.phase(count,{config:{minSize:3,preferredSize:4,maxSize:5,skillDistributionMode:mode}});
        if(mode==='balance')p.players.forEach((player,i)=>player.skillCategory='skill-'+(i%4));
        const round=r.preview(p),ids=round.pairings.flatMap(pod=>pod.players.map(player=>player.id));
        assert.equal(ids.length,count);assert.equal(new Set(ids).size,count);
        assert.ok(round.pairings.every(pod=>pod.players.length>=3&&pod.players.length<=5),mode+' '+count);
    }
});

test('overlapping and oversized player groups fail before generation',()=>{
    const r=runtime(),p=r.phase(4);
    p.addPlayerGroup('one',[p.players[0].id,p.players[1].id]);
    p.addPlayerGroup('two',[p.players[1].id,p.players[2].id]);
    assert.throws(()=>r.preview(p),/more than one group/);
    p.playerGroups=[{id:'g',playerIds:p.players.map(player=>player.id)}];
    assert.throws(()=>new r.PodPairingEngine(p).generatePods(new r.Round(1)),/exceeds/);
});

test('round robin meets every opponent once, and drops do not reorder the rotation',()=>{
    for(const count of [4,5,8]){
        const r=runtime(),p=r.phase(count,{type:'roundrobin'}),seen=new Set(),total=count%2?count:count-1;
        for(let i=0;i<total;i++){
            const round=r.preview(p);
            round.pairings.filter(pod=>!pod.isBye()).forEach(pod=>{
                const key=pod.players.map(player=>player.id).sort().join();assert.equal(seen.has(key),false);seen.add(key);
            });r.finish(p,round);
        }
        assert.equal(seen.size,count*(count-1)/2);assert.equal(p.isComplete(),true);
    }
    const r=runtime(),p=r.phase(6,{type:'roundrobin'});r.finish(p,r.preview(p));
    const round=p.startNextRound(),engine=new r.PodPairingEngine(p),before=engine.generatePods(round);
    p.dropPlayer(p.players[0].id,1);const after=engine.generatePods(round);
    before.filter(pod=>!pod.players.includes(p.players[0])).forEach(pod=>{
        assert.ok(after.some(other=>other.players.map(p=>p.id).join()===pod.players.map(p=>p.id).join()));
    });
});

for(const kind of ['single','double'])test(kind+' elimination finishes for 2–20 players and two-/four-player pods',()=>{
    for(const width of [2,4])for(let count=2;count<=20;count++){
        const r=runtime(),p=r.phase(count,{type:'elimination',elimination:kind,rounds:1,config:{minSize:2,preferredSize:width,maxSize:width}});
        for(let step=0;step<60&&!p.isComplete();step++){
            const round=r.preview(p);assert.ok(round.pairings.length>0,'stalled '+count);
            const ids=round.pairings.flatMap(pod=>pod.players.map(player=>player.id));assert.equal(new Set(ids).size,ids.length);
            r.finish(p,round,step%2===0);
        }
        assert.equal(p.isComplete(),true,kind+' '+width+' '+count);
        const remaining=r.TournamentRules.contenders(p);
        assert.equal(remaining.length,1);assert.equal(p.standings[0].player.id,remaining[0].id);
    }
});

test('double elimination resets the final after the unbeaten player loses',()=>{
    const r=runtime(),p=r.phase(2,{type:'elimination',elimination:'double'});
    r.finish(p,r.preview(p));r.finish(p,r.preview(p),true);assert.equal(p.isComplete(),false);
    r.finish(p,r.preview(p));assert.equal(p.isComplete(),true);assert.equal(p.rounds.length,3);
});

test('invalid configuration fails clearly instead of generating the wrong format',()=>{
    const r=runtime(),p=r.phase(6,{type:'roundrobin',config:{minSize:3,preferredSize:4,maxSize:5}});
    assert.throws(()=>r.preview(p),/two-player/);
    p.type='swiss';p.podConfig.minSize=0;
    assert.throws(()=>new r.PodPairingEngine(p).generatePods(new r.Round(1)),/Pod sizes/);
});

test('manual scores replace previous scores rather than accumulating',()=>{
    const r=runtime(),p=r.phase(2,{config:{scoringMode:'manual'}});r.application(p);
    const round=r.preview(p);round.status='active';const pod=round.pairings[0],a=pod.players[0],b=pod.players[1];
    r.app.submitManualPointsConfirmed(pod,{[a.id]:12,[b.id]:7});
    r.app.submitManualPointsConfirmed(pod,{[a.id]:8,[b.id]:15});
    assert.equal(a.stats.points,8);assert.equal(b.stats.points,15);
    assert.equal(a.stats.matchWins,0);assert.equal(b.stats.matchWins,1);
    p.rounds=[];p.currentRound=0;p.updateStandings();assert.equal(b.stats.points,0);
});

test('Warhammer results replace previous scores and survive save/load and history',()=>{
    const r=runtime(),p=r.phase(2,{config:{scoringMode:'warhammer'}}),t=r.application(p),round=r.preview(p);
    round.status='active';const pod=round.pairings[0],[a,b]=pod.players;
    r.app.submitWarhammerResultsConfirmed(pod,{[a.id]:'win',[b.id]:'loss'},{[a.id]:80,[b.id]:30});
    r.app.submitWarhammerResultsConfirmed(pod,{[a.id]:'loss',[b.id]:'win'},{[a.id]:25,[b.id]:90});
    assert.equal(a.stats.points,0);assert.equal(a.stats.battlePoints,25);assert.equal(b.stats.battlePoints,90);
    round.status='completed';p.updateStandings();
    const saved=r.storage.exportToJSON(t),restored=r.storage.importFromJSON(saved).phases[0];
    assert.equal(restored.rounds[0].pairings[0].result.matchResults[a.id],'loss');
    assert.equal(restored.rounds[0].pairings[0].result.battlePoints[b.id],90);
    const historical=r.ui.clonePhaseUpToRound(p,1);
    assert.equal(historical.getPlayer(b.id).stats.battlePoints,90);
    assert.equal(historical.getPlayer(b.id).stats.points,3);
});

test('inconsistent Warhammer wins, invalid battle scores and elimination draws are rejected',()=>{
    const r=runtime(),p=r.phase(2,{config:{scoringMode:'warhammer'}}),pod=r.preview(p).pairings[0],[a,b]=pod.players;
    assert.throws(()=>r.ResultService.build(pod,p,{matchResults:{[a.id]:'win',[b.id]:'win'},battlePoints:{[a.id]:50,[b.id]:50}}),/one win/);
    assert.throws(()=>r.ResultService.build(pod,p,{matchResults:{[a.id]:'win',[b.id]:'loss'},battlePoints:{[a.id]:101,[b.id]:50}}),/valid scores/);
    p.type='elimination';
    assert.throws(()=>r.ResultService.build(pod,p,{matchResults:{[a.id]:'draw',[b.id]:'draw'},battlePoints:{[a.id]:50,[b.id]:60}}),/one winner/);
});

test('game scores honour match format and produce game/match statistics',()=>{
    const r=runtime(),p=r.phase(2,{config:{scoringMode:'games'}}),round=r.preview(p),pod=round.pairings[0],[a,b]=pod.players;
    assert.throws(()=>r.ResultService.build(pod,p,{gameScores:{[a.id]:3,[b.id]:0}}),/not valid/);
    assert.throws(()=>r.ResultService.build(pod,p,{gameScores:{[a.id]:1.5,[b.id]:0}}),/valid scores/);
    pod.result=r.ResultService.build(pod,p,{gameScores:{[a.id]:2,[b.id]:1},gameDraws:0});round.status='completed';p.updateStandings();
    assert.equal(a.stats.gameWins,2);assert.equal(a.stats.gameLosses,1);assert.equal(a.stats.points,3);
    p.type='elimination';
    assert.throws(()=>r.ResultService.build(pod,p,{gameScores:{[a.id]:1,[b.id]:1},gameDraws:1}),/required number/);
});

test('zero draw points and fractional points are preserved',()=>{
    const r=runtime(),p=r.phase(2,{config:{drawPoints:0,pointsPerPlacement:{1:1,2:0}}}),round=r.preview(p),pod=round.pairings[0];
    pod.result=r.ResultService.build(pod,p,{placements:Object.fromEntries(pod.players.map(player=>[player.id,'draw']))});
    round.status='completed';p.updateStandings();assert.equal(p.players[0].stats.points,0);assert.equal(p.players[0].stats.matchDraws,1);
    p.podConfig.drawPoints=0.5;pod.result=r.ResultService.build(new r.Pod(1,pod.players),p,{placements:Object.fromEntries(pod.players.map(player=>[player.id,'draw']))});
    p.updateStandings();assert.equal(p.players[0].stats.points,0.5);
});

test('saving retains top-cut settings, groups, timer, drop history and canonical player references',()=>{
    const r=runtime(),p=r.phase(3),t=new r.Tournament('Recovery');t.addPhase(p);p.playerSelection='top4';
    const round=r.preview(p);r.finish(p,round);p.dropPlayer(p.players[0].id,2);
    p.addPlayerGroup('Group',[p.players[1].id,p.players[2].id]);round.startTimer();r.storage.save(t);r.advance(30);
    const restored=r.storage.load().phases[0];
    assert.equal(restored.playerSelection,'top4');assert.equal(restored.players[0].droppedAfterPhase,2);
    assert.equal(restored.playerGroups.length,1);assert.equal(restored.rounds[0].updateTimer(),2970);
    assert.equal(restored.rounds[0].pairings[0].players[0],restored.getPlayer(restored.rounds[0].pairings[0].players[0].id));
});

test('old multiplayer saves migrate without taking over the separate 1v1 app storage',()=>{
    const r=runtime(),p=r.phase(2),t=new r.Tournament('Old');t.addPhase(p);
    r.saved.set('tournament_controller_state',r.storage.exportToJSON(t));
    assert.equal(r.storage.load().name,'Old');
    r.storage.save(t);assert.ok(r.saved.has('multiplayer_tournament_controller_state'));
    r.storage.clear();assert.equal(r.storage.hasSavedState(),false);
    const old=JSON.parse(r.storage.exportToJSON(t));delete old.phases[0].podConfig;
    r.saved.set('tournament_controller_state',JSON.stringify(old));
    assert.equal(r.storage.hasSavedState(),false);r.storage.clear();assert.ok(r.saved.has('tournament_controller_state'));
});

test('clearing a tournament cancels pending autosave',()=>{
    const r=runtime(),t=new r.Tournament('Discarded');t.addPhase(r.phase(2));
    r.storage.autoSave(t);r.storage.clear();r.flush();assert.equal(r.storage.hasSavedState(),false);
});

test('timer pause/resume, adjustment, custom duration and overtime are consistent',()=>{
    const r=runtime(),round=new r.Round(1);round.startTimer();r.advance(1800);round.pauseTimer();
    assert.equal(round.timerState.remaining,1200);r.advance(600);round.resumeTimer();r.advance(5);assert.equal(round.updateTimer(),1195);
    round.adjustTimer(300);assert.equal(round.updateTimer(),1495);round.setTimer(10);r.advance(15);assert.equal(round.updateTimer(),-5);
});

test('the first action can be undone and redone without losing scores',()=>{
    const r=runtime(),t=new r.Tournament('Undo');t.addPhase(r.phase(2));const undo=new r.UndoManager();
    undo.saveState(t,'Rename');t.name='After';
    assert.equal(undo.canUndo(),true);const previous=r.storage.importFromJSON(undo.undo(t).tournament);assert.equal(previous.name,'Undo');
    assert.equal(r.storage.importFromJSON(undo.redo(previous).tournament).name,'After');
});

test('controller advances a complete elimination event beyond a fixed round count',()=>{
    const r=runtime(),p=r.phase(5,{type:'elimination',elimination:'double',rounds:1});r.application(p);p.startNextRound();
    for(let i=0;i<25&&!p.isComplete();i++){
        const round=p.getCurrentRound();r.app.generateRoundPairings(round);assert.equal(round.status,'preview');
        r.app.confirmRoundPairings(round);assert.equal(round.status,'active');
        round.pairings.filter(pod=>!pod.isBye()).forEach(pod=>r.app.submitResultConfirmed(pod,Object.fromEntries(pod.players.map((player,i)=>[player.id,i+1]))));
        r.app.endRound();r.elements.get('confirm-modal-yes-btn').onclick();assert.equal(round.status,'completed');
    }
    assert.equal(p.isComplete(),true);assert.ok(p.rounds.length>1);
});

test('late arrival replaces a bye, removes its points and gets a table',()=>{
    const r=runtime(),p=r.phase(3);r.application(p);const round=r.preview(p);r.app.confirmRoundPairings(round);
    const bye=round.pairings.find(pod=>pod.isBye()),player=bye.players[0];
    assert.equal(player.stats.points,3);
    r.app.pendingLateJoinPlayer={name:'Late',lockedTable:null,skillCategory:null,byePairingId:bye.id};
    r.app.addLateJoinPlayer('pair');
    assert.equal(bye.players.length,2);assert.equal(bye.result.confirmed,false);assert.ok(bye.podNumber>0);assert.equal(player.stats.points,0);
});

test('moving players invalidates bye results and refuses locked/full pods',()=>{
    const r=runtime(),p=r.phase(3);r.application(p);const round=r.preview(p),bye=round.pairings.find(pod=>pod.isBye()),match=round.pairings.find(pod=>!pod.isBye());
    const moved=match.players[0];match.locked=true;r.app.movePlayerBetweenPods(moved.id,match.id,bye.id);assert.equal(bye.players.length,1);
    match.locked=false;r.app.movePlayerBetweenPods(moved.id,match.id,bye.id);
    assert.equal(bye.result.confirmed,false);assert.ok(bye.podNumber>0);assert.equal(match.podNumber,null);assert.equal(match.result.confirmed,true);
});

test('result forms expose matching input IDs for all scoring modes and past editing',()=>{
    const r=runtime();
    for(const mode of ['placement','games','manual','warhammer']){
        const p=r.phase(2,{config:{scoringMode:mode}}),pod=r.preview(p).pairings[0];
        for(const prefix of ['','past-1-']){
            const html=r.ui.resultInputs(pod,p,prefix),kind={placement:'placement',games:'games',manual:'manual-points',warhammer:'wh-result'}[mode];
            assert.ok(html.includes('id="'+prefix+kind+'-'+pod.id+'-'+pod.players[0].id+'"'));
        }
    }
});


test('live setup values survive preset save/load, including zero draw points',()=>{
    const r=runtime(),p=r.phase(4);r.application(p);r.app.phases=[p];
    r.app.renderPresetsList=()=>{};
    for(const [id,value] of Object.entries({'pod-min-size':2,'pod-max-size':2,'pod-preferred-size':2,'skill-distribution-mode':'none','scoring-mode':'games','points-draw':0,'points-1st':5,'points-2nd':0,'new-preset-name':'My preset'}))r.element(id,value);
    r.app.saveCurrentPreset();const preset=r.storage.loadTournamentPresets()[0];
    assert.equal(preset.phases[0].podConfig.scoringMode,'games');
    assert.equal(preset.phases[0].podConfig.drawPoints,0);
    r.elements.get('points-1st').value='99';
    r.app.loadPreset(preset.id);
    assert.equal(Number(r.elements.get('points-1st').value),5);
    assert.equal(r.app.phases[0].podConfig.scoringMode,'games');
});

test('settings lock after rounds begin and invalid settings cannot replace valid rules',()=>{
    const r=runtime(),p=r.phase(4);r.application(p);
    r.app.readPodConfig=()=>({...p.podConfig,minSize:8});
    r.app.updateTournamentSettings();assert.equal(p.podConfig.minSize,2);
    r.preview(p);r.app.readPodConfig=()=>({...p.podConfig,drawPoints:50});
    r.app.updateTournamentSettings();assert.equal(p.podConfig.drawPoints,1);
});

test('finishing Swiss early removes pending rounds and marks the phase complete',()=>{
    const r=runtime(),p=r.phase(4);r.application(p);const first=r.preview(p);r.finish(p,first);
    r.preview(p);r.app.finishPhaseEarly();r.elements.get('confirm-modal-yes-btn').onclick();
    assert.equal(p.rounds.length,1);assert.equal(p.isComplete(),true);
    assert.equal(p.currentRound,1);assert.equal(p.numberOfRounds,1);
});

test('round controls reject extra elimination rounds and deleting active rounds',()=>{
    const r=runtime(),p=r.phase(4,{type:'elimination'});r.application(p);const round=r.preview(p);
    r.app.addRound();assert.equal(p.rounds.length,1);
    round.status='active';r.app.deleteLastRound();assert.equal(p.rounds.length,1);
});

test('validation rejects a dropped participant manually inserted into a preview',()=>{
    const r=runtime(),p=r.phase(4),round=r.preview(p);p.players[0].dropped=true;p.players[0].active=false;
    assert.ok(new r.PodPairingEngine(p).validatePods(round.pairings).some(warning=>warning.includes('Invalid player')));
});


test('repair reopens only the active round, pauses its timer and preserves prior results',()=>{
    const r=runtime(),p=r.phase(5);r.application(p);const first=r.preview(p);r.finish(p,first);
    const before=JSON.stringify(first.pairings.map(pod=>pod.result));const second=r.preview(p);r.finish(p,second);second.status='active';second.startTimer(50);
    r.app.repairCurrentRound();assert.equal(second.status,'preview');assert.equal(second.timerState.running,false);
    assert.equal(JSON.stringify(first.pairings.map(pod=>pod.result)),before);
    assert.ok(second.pairings.filter(pod=>!pod.isBye()).every(pod=>!pod.result.confirmed));
    assert.equal(p.players.reduce((sum,player)=>sum+player.stats.points,0),9);
});

test('preview swaps full tables and the bye without changing table sizes',()=>{
    const r=runtime(),p=r.phase(5);r.application(p);const round=r.preview(p);
    const [a,b]=round.pairings.filter(pod=>!pod.isBye()),bye=round.pairings.find(pod=>pod.isBye());
    const first=a.players[0],second=b.players[0];r.app.swapPodPlayers(first.id,second.id);
    assert.equal(a.players[0],second);assert.equal(b.players[0],first);
    r.app.swapPodPlayers(bye.players[0].id,a.players[0].id);
    assert.equal(bye.players[0],second);assert.equal(bye.podNumber,null);assert.equal(a.players.length,2);
    assert.equal(bye.result.placements[second.id],1);
    a.locked=true;const saved=a.players[0];r.app.swapPodPlayers(saved.id,b.players[0].id);assert.equal(a.players[0],saved);
    a.locked=false;round.status='active';r.app.swapPodPlayers(saved.id,b.players[0].id);assert.equal(a.players[0],saved);
});


test('dropping on a player dispatches a swap without dropdown controls',()=>{
    const r=runtime(),p=r.phase(4);r.application(p);const round=r.preview(p),[a,b]=round.pairings;
    let call;r.app.swapPodPlayers=(...args)=>call=args;
    r.ui.draggedPlayerId=a.players[0].id;r.ui.draggedSourcePodId=a.id;
    r.ui.handlePlayerDrop({preventDefault(){},stopPropagation(){},currentTarget:{getAttribute:()=>b.id},target:{closest:()=>({getAttribute:()=>b.players[0].id})}});
    assert.deepEqual(call,[a.players[0].id,b.players[0].id]);
    const html=r.ui.createPairingCard(a,true,p).innerHTML;
    assert.ok(html.includes('draggable="true"'));
    assert.equal(html.includes('<select'),false);
});


test('match Draw preserves game wins, awards draw points, survives reload and can be changed',()=>{
    const r=runtime(),p=r.phase(2,{config:{scoringMode:'games',drawPoints:2}});const tournament=r.application(p),round=r.preview(p);round.status='active';const pod=round.pairings[0];
    pod.players.forEach((player,i)=>r.element('games-'+pod.id+'-'+player.id,i===0?1:0));
    r.app.submitGameDraw(pod.id);
    assert.ok(pod.players.every(player=>pod.result.placements[player.id]==='draw'));
    assert.ok(p.players.every(player=>player.stats.points===2&&player.stats.matchDraws===1));
    assert.equal(pod.result.gameScores[pod.players[0].id],1);assert.equal(pod.result.gameDraws,0);
    r.storage.save(tournament);const recovered=r.storage.load();assert.equal(recovered.phases[0].rounds[0].pairings[0].result.matchDraw,true);
    const card=r.ui.resultCard(pod,p);assert.ok(card.children.some(child=>child.textContent==='Draw'));assert.equal(card.innerHTML.includes('game-draws-'),false);
    r.app.submitResult(pod.id);assert.equal(pod.result.matchDraw,false);assert.equal(pod.result.placements[pod.players[0].id],1);
    p.type='elimination';assert.equal(r.ui.resultCard(pod,p).children.some(child=>child.textContent==='Draw'),false);
    assert.throws(()=>r.ResultService.build(pod,p,{scoringMode:'games',gameScores:{[pod.players[0].id]:2,[pod.players[1].id]:0},matchDraw:true}));
});


test('draw boxes display awarded points without changing game scores, and editing restores games',()=>{
    for (const points of [0,1,2.5]) {
        const r=runtime(),p=r.phase(2,{format:'bo1',config:{scoringMode:'games',drawPoints:points}});r.application(p);
        const round=r.preview(p),pod=round.pairings[0];round.status='active';
        pod.result=r.ResultService.build(pod,p,{scoringMode:'games',matchDraw:true,gameScores:Object.fromEntries(pod.players.map(player=>[player.id,0]))});
        for(const prefix of ['', 'past-1-']) {
            const html=r.ui.resultInputs(pod,p,prefix);
            assert.equal((html.match(/— points/g)||[]).length,2);
            assert.equal((html.match(new RegExp('value="'+points+'" readonly','g'))||[]).length,2);
            assert.equal(html.includes('games won'),false);
            const edit=r.ui.resultInputs(pod,p,prefix,true);assert.ok(edit.includes('games won'));assert.ok(edit.includes('value="0"'));
        }
        assert.ok(r.ui.resultCard(pod,p).innerHTML.includes('Edit Result'));
        assert.ok(Object.values(pod.result.gameScores).every(score=>score===0));
    }
});
