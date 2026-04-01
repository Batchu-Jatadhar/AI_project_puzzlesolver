/* ══════════════════════════════════════════════════════════════════
   8-PUZZLE SOLVER v2 — script.js
   Features:
   · BFS, DFS, A* (Manhattan / Misplaced Tiles)
   · Algorithm Race Mode (side-by-side animated playback)
   · Live stats (nodes, moves, time) updated during playback
   · Chart.js bar charts for performance comparison
   · Solvability check via inversion counting
   ══════════════════════════════════════════════════════════════════ */

/* ── GOAL STATE ─────────────────────────────────────────────────── */
const GOAL = [1, 2, 3, 4, 5, 6, 7, 8, 0];

/* ── VALID MOVES per blank position ────────────────────────────── */
const MOVES = {
  0:[1,3], 1:[0,2,4], 2:[1,5],
  3:[0,4,6], 4:[1,3,5,7], 5:[2,4,8],
  6:[3,7], 7:[4,6,8], 8:[5,7]
};

/* ── PRESET PUZZLES ─────────────────────────────────────────────── */
const EASY_PUZZLE = [1,2,3,4,0,6,7,5,8];   // ~4 moves
const HARD_PUZZLE = [8,6,7,2,5,4,3,0,1];   // ~27 moves

const DFS_MAX_DEPTH = 30;
const MAX_NODES     = 300000;

/* ════════════════════════════════════════════════════════════════
   CORE UTILITIES
════════════════════════════════════════════════════════════════ */
const stateKey = s => s.join(',');
const isGoal   = s => stateKey(s) === stateKey(GOAL);

function getSuccessors(state) {
  const blank = state.indexOf(0);
  return MOVES[blank].map(n => {
    const next = state.slice();
    [next[blank], next[n]] = [next[n], next[blank]];
    return { state: next, movedPos: n, blankPos: blank };
  });
}

/* ── Solvability ── */
function isSolvable(state) {
  const tiles = state.filter(x => x !== 0);
  let inv = 0;
  for (let i = 0; i < tiles.length; i++)
    for (let j = i+1; j < tiles.length; j++)
      if (tiles[i] > tiles[j]) inv++;
  return inv % 2 === 0;
}

/* ── Heuristics ── */
function hMisplaced(state) {
  return state.reduce((c,t,i) => c + (t!==0 && t!==GOAL[i] ? 1 : 0), 0);
}

function hManhattan(state) {
  return state.reduce((sum, tile, i) => {
    if (tile === 0) return sum;
    const gi = GOAL.indexOf(tile);
    return sum + Math.abs(Math.floor(i/3)-Math.floor(gi/3)) + Math.abs((i%3)-(gi%3));
  }, 0);
}

/* ════════════════════════════════════════════════════════════════
   BFS
════════════════════════════════════════════════════════════════ */
function solveBFS(start) {
  const t0 = performance.now();
  const queue = [{ state: start, key: stateKey(start), path: [start] }];
  const visited = new Set([stateKey(start)]);
  let nodes = 0;

  while (queue.length > 0) {
    const { state, key, path } = queue.shift();
    nodes++;
    if (nodes > MAX_NODES) return fail('Node limit', nodes, t0);
    if (isGoal(state)) return win(path, nodes, t0);
    for (const { state: next } of getSuccessors(state)) {
      const nk = stateKey(next);
      if (!visited.has(nk)) {
        visited.add(nk);
        queue.push({ state: next, key: nk, path: [...path, next] });
      }
    }
  }
  return fail('No solution', nodes, t0);
}

/* ════════════════════════════════════════════════════════════════
   DFS (iterative, depth-limited)
════════════════════════════════════════════════════════════════ */
function solveDFS(start) {
  const t0 = performance.now();
  const stack = [{ state: start, depth: 0, path: [start] }];
  const visited = new Set();
  let nodes = 0;

  while (stack.length > 0) {
    const { state, depth, path } = stack.pop();
    const k = stateKey(state);
    if (visited.has(k)) continue;
    visited.add(k);
    nodes++;
    if (nodes > MAX_NODES) return fail('Node limit', nodes, t0);
    if (isGoal(state)) return win(path, nodes, t0);
    if (depth < DFS_MAX_DEPTH) {
      for (const { state: next } of getSuccessors(state)) {
        const nk = stateKey(next);
        if (!visited.has(nk))
          stack.push({ state: next, depth: depth+1, path: [...path, next] });
      }
    }
  }
  return fail(`Depth limit ${DFS_MAX_DEPTH} reached`, nodes, t0);
}

/* ════════════════════════════════════════════════════════════════
   A* with min-heap
════════════════════════════════════════════════════════════════ */
function solveAStar(start, heuristicName) {
  const t0 = performance.now();
  const h  = heuristicName === 'manhattan' ? hManhattan : hMisplaced;
  const heap = [];
  const gScore = { [stateKey(start)]: 0 };
  let nodes = 0;

  heapPush(heap, { state: start, g: 0, f: h(start), path: [start] });

  while (heap.length > 0) {
    const cur = heapPop(heap);
    nodes++;
    if (nodes > MAX_NODES) return fail('Node limit', nodes, t0);
    if (isGoal(cur.state)) return win(cur.path, nodes, t0);
    for (const { state: next } of getSuccessors(cur.state)) {
      const nk  = stateKey(next);
      const ng  = cur.g + 1;
      if (!(nk in gScore) || ng < gScore[nk]) {
        gScore[nk] = ng;
        heapPush(heap, { state: next, g: ng, f: ng + h(next), path: [...cur.path, next] });
      }
    }
  }
  return fail('No solution', nodes, t0);
}

/* ── Result helpers ── */
const win  = (path, nodes, t0) => ({ solved:true,  path, nodesExplored:nodes, time:performance.now()-t0 });
const fail = (reason, nodes, t0) => ({ solved:false, reason, nodesExplored:nodes, time:performance.now()-t0 });

/* ── Min-heap ── */
function heapPush(h, item) {
  h.push(item);
  let i = h.length-1;
  while (i>0) {
    const p = (i-1)>>1;
    if (h[p].f<=h[i].f) break;
    [h[p],h[i]]=[h[i],h[p]]; i=p;
  }
}
function heapPop(h) {
  const top=h[0], last=h.pop();
  if (h.length>0) {
    h[0]=last;
    let i=0;
    while(true){
      const l=2*i+1,r=2*i+2;
      let s=i;
      if(l<h.length&&h[l].f<h[s].f) s=l;
      if(r<h.length&&h[r].f<h[s].f) s=r;
      if(s===i) break;
      [h[i],h[s]]=[h[s],h[i]]; i=s;
    }
  }
  return top;
}

/* ════════════════════════════════════════════════════════════════
   UI — DOM REFS
════════════════════════════════════════════════════════════════ */
const $ = id => document.getElementById(id);

const inputGrid       = $('inputGrid');
const solvabilityMsg  = $('solvabilityMsg');
const btnRandom       = $('btnRandom');
const btnReset        = $('btnReset');
const btnSetEasy      = $('btnSetEasy');
const btnSetHard      = $('btnSetHard');
const btnRace         = $('btnRace');
const btnStopRace     = $('btnStopRace');
const heuristicToggle = $('heuristicToggle');
const speedToggle     = $('speedToggle');
const raceWinner      = $('raceWinner');
const chartsSection   = $('chartsSection');
const verdictBox      = $('verdictBox');

/* ── Algo-specific refs ── */
const ALGOS = ['bfs','dfs','astar'];
const refs  = {};
ALGOS.forEach(a => {
  refs[a] = {
    grid:     $(  `grid-${a}`     ),
    stepLbl:  $( `step-label-${a}`),
    hLabel:   $(  `h-${a}`        ),
    nodes:    $(  `nodes-${a}`    ),
    moves:    $(  `moves-${a}`    ),
    time:     $(  `time-${a}`     ),
    dot:      $(  `dot-${a}`      ),
    progress: $(`progress-${a}`  ),
    pulse:    $(  `pulse-${a}`    ),
    board:    $(  `board-${a}`    ),
    stat:     $(  `stat-${a}`     ),
  };
});

/* ════════════════════════════════════════════════════════════════
   INPUT GRID — Build 9 cells
════════════════════════════════════════════════════════════════ */
let inputCells = [];

function buildInputGrid() {
  inputGrid.innerHTML = '';
  inputCells = [];
  for (let i = 0; i < 9; i++) {
    const inp = document.createElement('input');
    inp.type = 'text';
    inp.maxLength = 1;
    inp.placeholder = '·';
    inp.setAttribute('inputmode','numeric');
    inp.dataset.idx = i;
    inp.addEventListener('input', () => {
      inp.value = inp.value.replace(/[^0-8]/g,'');
      inp.classList.toggle('is-blank', inp.value==='0');
      clearMsg();
    });
    inp.addEventListener('focus', () => inp.select());
    inputGrid.appendChild(inp);
    inputCells.push(inp);
  }
}

function setInputState(arr) {
  inputCells.forEach((inp,i) => {
    inp.value = arr[i];
    inp.classList.toggle('is-blank', arr[i]===0);
  });
}

function readInput() {
  return inputCells.map(c => c.value==='' ? null : parseInt(c.value));
}

function validateInput() {
  const vals = readInput();
  if (vals.some(v=>v===null)) return { valid:false, msg:'⚠ Fill all 9 cells.' };
  const sorted = [...vals].sort((a,b)=>a-b);
  for (let i=0;i<9;i++) if (sorted[i]!==i) return { valid:false, msg:'⚠ Use 0–8 each exactly once.' };
  return { valid:true, state:vals };
}

function generateRandom() {
  let arr;
  do {
    arr = [0,1,2,3,4,5,6,7,8];
    for (let i=arr.length-1;i>0;i--){
      const j=Math.floor(Math.random()*(i+1));
      [arr[i],arr[j]]=[arr[j],arr[i]];
    }
  } while (!isSolvable(arr));
  setInputState(arr);
  clearMsg(); hideCharts();
}

function resetAll() {
  inputCells.forEach(inp=>{ inp.value=''; inp.classList.remove('is-blank'); });
  clearMsg(); hideCharts(); stopRace();
  ALGOS.forEach(a => {
    renderBlankBoard(refs[a].grid);
    refs[a].stepLbl.textContent = '—';
    refs[a].hLabel.textContent  = '';
    refs[a].nodes.textContent   = '—';
    refs[a].moves.textContent   = '—';
    refs[a].time.textContent    = '—';
    refs[a].dot.className       = 'live-status-dot';
    refs[a].progress.style.width = '0%';
    refs[a].pulse.classList.remove('active');
    refs[a].board.classList.remove('is-winner');
    refs[a].stat.classList.remove('is-running','is-done');
  });
  raceWinner.className = 'race-winner hidden';
}

/* ════════════════════════════════════════════════════════════════
   TOGGLE GROUPS
════════════════════════════════════════════════════════════════ */
function setupToggle(container, onChange) {
  container.querySelectorAll('.toggle-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      container.querySelectorAll('.toggle-btn').forEach(b=>b.classList.remove('active'));
      btn.classList.add('active');
      if (onChange) onChange(btn.dataset.val);
    });
  });
}

let selectedHeuristic = 'manhattan';
let selectedSpeed     = 400;  // ms per step

setupToggle(heuristicToggle, v => selectedHeuristic = v);
setupToggle(speedToggle,     v => selectedSpeed = parseInt(v));

/* ════════════════════════════════════════════════════════════════
   BOARD RENDERING
════════════════════════════════════════════════════════════════ */
function renderBlankBoard(gridEl) {
  gridEl.innerHTML = '';
  for (let i=0;i<9;i++){
    const d=document.createElement('div');
    d.className='board-tile blank';
    gridEl.appendChild(d);
  }
}

function renderBoard(gridEl, state, prevState) {
  // Which position had the tile that moved (now has a different non-blank value)
  let movedPos = -1;
  if (prevState) {
    for (let i=0;i<9;i++) {
      if (state[i]!==0 && state[i]!==prevState[i]) { movedPos=i; break; }
    }
  }

  gridEl.innerHTML = '';
  state.forEach((tile, pos) => {
    const d = document.createElement('div');
    d.className = 'board-tile ' + (tile===0 ? 'blank' : 'filled') + (pos===movedPos ? ' moved' : '');
    d.textContent = tile===0 ? '' : tile;
    gridEl.appendChild(d);
  });
}

/* ════════════════════════════════════════════════════════════════
   RACE MODE
════════════════════════════════════════════════════════════════ */
let raceTimers = [];        // all setInterval/setTimeout handles
let raceActive = false;

function stopRace() {
  raceTimers.forEach(t => clearTimeout(t));
  raceTimers = [];
  raceActive = false;
  btnRace.style.display     = '';
  btnStopRace.style.display = 'none';
  ALGOS.forEach(a => refs[a].pulse.classList.remove('active'));
}

function startRace() {
  const { valid, msg, state } = validateInput();
  if (!valid) { showMsg(msg,'error'); return; }
  if (!isSolvable(state)) { showMsg('✖ This puzzle is NOT solvable.','error'); return; }

  showMsg('✔ Solvable — race starting!','success');
  stopRace();
  raceActive = true;
  hideCharts();
  raceWinner.className = 'race-winner hidden';

  btnRace.style.display     = 'none';
  btnStopRace.style.display = '';

  // Mark all running
  ALGOS.forEach(a => {
    refs[a].dot.className = 'live-status-dot running';
    refs[a].pulse.classList.add('active');
    refs[a].stat.classList.add('is-running');
    refs[a].board.classList.remove('is-winner');
    refs[a].nodes.textContent = '0';
    refs[a].moves.textContent = '—';
    refs[a].time.textContent  = '0';
    refs[a].progress.style.width = '0%';
    renderBlankBoard(refs[a].grid);
  });

  // Run all algos (synchronously — they return instantly)
  const results = {
    bfs:   solveBFS(state),
    dfs:   solveDFS(state),
    astar: solveAStar(state, selectedHeuristic),
  };

  // Determine max steps for progress bars
  const maxSteps = Math.max(
    ...ALGOS.map(a => results[a].solved ? results[a].path.length : 0)
  );

  // Animate each algo's solution playback
  const finishTimes = {};
  let finishedCount = 0;

  ALGOS.forEach(algo => {
    const result = results[algo];
    const r = refs[algo];

    if (!result.solved) {
      // Failed immediately
      r.dot.className = 'live-status-dot failed';
      r.pulse.classList.remove('active');
      r.stat.classList.remove('is-running');
      r.nodes.textContent = result.nodesExplored.toLocaleString();
      r.time.textContent  = result.time.toFixed(1);
      r.stepLbl.textContent = '✖ Failed';
      finishedCount++;
      return;
    }

    const path = result.path;

    // Step through path with delay
    path.forEach((state, step) => {
      const t = setTimeout(() => {
        if (!raceActive) return;
        const prev = step>0 ? path[step-1] : null;
        renderBoard(r.grid, state, prev);

        r.stepLbl.textContent = step===0 ? 'Start' : step===path.length-1 ? '🎉 Goal!' : `Step ${step}`;
        r.nodes.textContent   = result.nodesExplored.toLocaleString();
        r.moves.textContent   = step;
        r.time.textContent    = result.time.toFixed(1);

        // Progress bar: based on step / total steps
        const pct = maxSteps>0 ? Math.round((step/(maxSteps))*100) : 100;
        r.progress.style.width = Math.min(pct,100)+'%';

        // Heuristic value for A*
        if (algo==='astar') {
          const hVal = selectedHeuristic==='manhattan' ? hManhattan(state) : hMisplaced(state);
          r.hLabel.textContent = `h=${hVal}  f=${step + hVal}`;
        }

        // Last step — mark done
        if (step === path.length-1) {
          r.dot.className = 'live-status-dot done';
          r.pulse.classList.remove('active');
          r.stat.classList.remove('is-running');
          r.stat.classList.add('is-done');
          r.progress.style.width = '100%';
          r.moves.textContent = path.length-1;
          finishTimes[algo] = result.time;
          finishedCount++;

          if (finishedCount === ALGOS.filter(a=>results[a].solved).length + ALGOS.filter(a=>!results[a].solved).length) {
            // All done
            setTimeout(() => {
              stopRace();
              announceWinner(results);
              renderCharts(results);
            }, 400);
          }
        }

      }, step * selectedSpeed);
      raceTimers.push(t);
    });
  });
}

/* ── Winner announcement ── */
function announceWinner(results) {
  const solved = ALGOS.filter(a => results[a].solved);
  if (solved.length === 0) {
    raceWinner.textContent = '❌ No algorithm found a solution.';
    raceWinner.className = 'race-winner';
    return;
  }

  // Best = fewest moves, then fewest nodes, then fastest
  solved.sort((a,b) => {
    const ra=results[a], rb=results[b];
    const ma=ra.path.length-1, mb=rb.path.length-1;
    if (ma!==mb) return ma-mb;
    if (ra.nodesExplored!==rb.nodesExplored) return ra.nodesExplored-rb.nodesExplored;
    return ra.time-rb.time;
  });

  const best = solved[0];
  const br = results[best];
  refs[best].board.classList.add('is-winner');

  const names = { bfs:'BFS', dfs:'DFS', astar:'A*' };
  raceWinner.innerHTML = `🏆 <strong>${names[best]}</strong> wins! &nbsp;·&nbsp; ${br.path.length-1} moves &nbsp;·&nbsp; ${br.nodesExplored.toLocaleString()} nodes &nbsp;·&nbsp; ${br.time.toFixed(1)} ms`;
  raceWinner.className = 'race-winner';
}

/* ════════════════════════════════════════════════════════════════
   CHARTS
════════════════════════════════════════════════════════════════ */
let chartInstances = {};

function hideCharts() {
  chartsSection.style.display = 'none';
  Object.values(chartInstances).forEach(c => c.destroy());
  chartInstances = {};
}

function renderCharts(results) {
  chartsSection.style.display = 'block';

  const labels = ['BFS','DFS','A*'];
  const keys   = ['bfs','dfs','astar'];
  const colors = [
    'rgba(56,189,248,0.75)',
    'rgba(52,211,153,0.75)',
    'rgba(251,146,60,0.75)',
  ];
  const borders = ['#38bdf8','#34d399','#fb923c'];

  const getData = (field) => keys.map(k => results[k].solved ? results[k][field] : 0);

  const chartDefaults = {
    responsive: true,
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: 'rgba(15,17,35,0.9)',
        titleColor: '#f0f4ff',
        bodyColor: 'rgba(240,244,255,0.7)',
        borderColor: 'rgba(255,255,255,0.12)',
        borderWidth: 1,
      }
    },
    scales: {
      x: {
        ticks: { color: 'rgba(240,244,255,0.5)', font: { family: 'JetBrains Mono', size: 11 } },
        grid:  { color: 'rgba(255,255,255,0.05)' }
      },
      y: {
        ticks: { color: 'rgba(240,244,255,0.5)', font: { family: 'JetBrains Mono', size: 10 } },
        grid:  { color: 'rgba(255,255,255,0.07)' }
      }
    }
  };

  function makeBar(canvasId, data, label) {
    const ctx = $(canvasId).getContext('2d');
    chartInstances[canvasId] = new Chart(ctx, {
      type: 'bar',
      data: {
        labels,
        datasets: [{
          label,
          data,
          backgroundColor: colors,
          borderColor: borders,
          borderWidth: 1.5,
          borderRadius: 6,
          borderSkipped: false,
        }]
      },
      options: {
        ...chartDefaults,
        animation: { duration: 900, easing: 'easeOutQuart' },
      }
    });
  }

  makeBar('chartNodes', getData('nodesExplored'),              'Nodes Explored');
  makeBar('chartMoves', keys.map(k=>results[k].solved?results[k].path.length-1:0), 'Solution Moves');
  makeBar('chartTime',  keys.map(k=>results[k].solved?parseFloat(results[k].time.toFixed(2)):0), 'Time (ms)');

  // Verdict
  const solved = keys.filter(k=>results[k].solved);
  if (solved.length===0) {
    verdictBox.innerHTML = '<strong>No algorithm found a solution.</strong>';
    return;
  }

  const names = {bfs:'BFS',dfs:'DFS',astar:'A*'};
  const minMoves = Math.min(...solved.map(k=>results[k].path.length-1));
  const minNodes = Math.min(...solved.map(k=>results[k].nodesExplored));
  const minTime  = Math.min(...solved.map(k=>results[k].time));

  const bestMove  = solved.find(k=>results[k].path.length-1===minMoves);
  const bestNodes = solved.find(k=>results[k].nodesExplored===minNodes);
  const bestTime  = solved.find(k=>results[k].time===minTime);

  const hName = selectedHeuristic==='manhattan'?'Manhattan Distance':'Misplaced Tiles';

  verdictBox.innerHTML = `
    <strong>📊 Race Verdict</strong><br>
    Fewest moves: <strong>${names[bestMove]}</strong> (${minMoves} moves) &nbsp;·&nbsp;
    Fewest nodes: <strong>${names[bestNodes]}</strong> (${minNodes.toLocaleString()}) &nbsp;·&nbsp;
    Fastest: <strong>${names[bestTime]}</strong> (${minTime.toFixed(2)} ms)<br><br>
    A* used heuristic: <strong>${hName}</strong>.
    ${results.astar.solved
      ? `A* explored <strong>${results.astar.nodesExplored.toLocaleString()}</strong> nodes — compared to BFS's ${results.bfs.solved?results.bfs.nodesExplored.toLocaleString():'—'} — demonstrating the power of informed search.`
      : ''}
  `;
}

/* ════════════════════════════════════════════════════════════════
   MESSAGE HELPER
════════════════════════════════════════════════════════════════ */
function showMsg(text, type) {
  solvabilityMsg.textContent = text;
  solvabilityMsg.className   = `status-msg ${type}`;
}
function clearMsg() {
  solvabilityMsg.className = 'status-msg hidden';
}

/* ════════════════════════════════════════════════════════════════
   EDUCATION TABS
════════════════════════════════════════════════════════════════ */
document.querySelectorAll('.edu-tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.edu-tab').forEach(t=>t.classList.remove('active'));
    document.querySelectorAll('.edu-tab-content').forEach(c=>c.classList.remove('active'));
    tab.classList.add('active');
    const target = document.getElementById(tab.dataset.tab);
    if (target) target.classList.add('active');
  });
});

/* ════════════════════════════════════════════════════════════════
   EVENT LISTENERS
════════════════════════════════════════════════════════════════ */
btnRandom.addEventListener('click', generateRandom);
btnReset.addEventListener('click', resetAll);

btnSetEasy.addEventListener('click', () => {
  setInputState(EASY_PUZZLE);
  clearMsg(); hideCharts();
});

btnSetHard.addEventListener('click', () => {
  setInputState(HARD_PUZZLE);
  clearMsg(); hideCharts();
});

btnRace.addEventListener('click', startRace);
btnStopRace.addEventListener('click', stopRace);

/* ════════════════════════════════════════════════════════════════
   INIT
════════════════════════════════════════════════════════════════ */
buildInputGrid();
ALGOS.forEach(a => renderBlankBoard(refs[a].grid));
generateRandom();  // start with a random solvable puzzle
