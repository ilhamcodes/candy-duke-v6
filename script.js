// Candy Duke — Levels 1..10, robust matching + gravity + progressive difficulty

// CONFIG
const LEVELS = 10;
let level = 1;
let width = 8;               // starting board (kept fixed for simplicity)
const COLORS = ['c-red','c-yellow','c-green','c-blue','c-purple','c-orange'];

const boardEl = document.getElementById('game-board');
const scoreEl = document.getElementById('score');
const movesEl = document.getElementById('moves');
const levelEl = document.getElementById('level');
const targetEl = document.getElementById('target');
const msgEl = document.getElementById('message');

let cells = [];     // DOM cells list length = width*width
let grid = [];      // color strings or null
let score = 0;
let moves = 0;
let target = 0;

let dragStartIdx = null;
let dragEndIdx = null;

// Initialize board size in CSS grid
function setBoardGrid() {
  boardEl.style.gridTemplateColumns = `repeat(${width}, 60px)`;
}

// Level parameters (increase target and reduce moves progressively)
function setLevelParams(lvl) {
  // keep width same; increase target and lower moves
  const baseTarget = 150;
  target = Math.floor(baseTarget * (1 + (lvl-1)*0.6)); // grows ~60% per level
  moves = Math.max(8, 22 - Math.floor((lvl-1)*1.3));    // fewer moves each level, min 8
  // Update UI
  levelEl.textContent = `${lvl}`;
  targetEl.textContent = target;
  movesEl.textContent = moves;
}

// Create initial board and ensure no immediate matches
function createBoard() {
  boardEl.innerHTML = '';
  cells = [];
  grid = new Array(width*width).fill(null);

  for (let i=0;i<width*width;i++){
    const div = document.createElement('div');
    div.className = 'cell';
    div.dataset.idx = i;
    div.draggable = true;

    // events
    div.addEventListener('dragstart', onDragStart);
    div.addEventListener('dragover', e=>e.preventDefault());
    div.addEventListener('drop', onDrop);
    div.addEventListener('dragend', onDragEnd);

    boardEl.appendChild(div);
    cells.push(div);
  }

  // fill grid with colors without immediate matches
  for (let i=0;i<grid.length;i++){
    let col;
    do {
      col = randomColor();
      grid[i] = col;
    } while (createsImmediateMatch(i));
  }
  renderGrid();
}

// random color
function randomColor(){ return COLORS[Math.floor(Math.random()*COLORS.length)]; }

// check if placing grid[i] creates a match at i (prevents starting matches)
function createsImmediateMatch(i){
  const c = grid[i];
  // check left 2
  const r = Math.floor(i/width);
  const cpos = i%width;
  if (cpos>=2){
    if (grid[i-1]===c && grid[i-2]===c) return true;
  }
  // check up 2
  if (r>=2){
    if (grid[i-width]===c && grid[i-2*width]===c) return true;
  }
  return false;
}

function renderGrid(){
  for (let i=0;i<cells.length;i++){
    const color = grid[i];
    const el = cells[i];
    el.className = 'cell'; // reset
    if (color) el.classList.add(color);
    else el.classList.add('empty');
  }
}

// drag handlers
function onDragStart(e){
  dragStartIdx = parseInt(this.dataset.idx);
  // visual hint
  this.style.transform = 'scale(1.05)';
}
function onDrop(e){
  dragEndIdx = parseInt(this.dataset.idx);
}
function onDragEnd(e){
  // reset visuals
  this.style.transform = '';
  if (dragStartIdx===null || dragEndIdx===null) { dragStartIdx = dragEndIdx = null; return; }
  if (!isAdjacent(dragStartIdx, dragEndIdx)) {
    dragStartIdx = dragEndIdx = null; return;
  }
  attemptSwap(dragStartIdx, dragEndIdx);
  dragStartIdx = dragEndIdx = null;
}

function isAdjacent(a,b){
  return b === a-1 || b===a+1 || b===a-width || b===a+width;
}

// Attempt swap, if results in match keep else swap back
function attemptSwap(a,b){
  swapGrid(a,b);
  renderGrid();
  // check for any matches after swap
  const matches = findAllMatches();
  if (matches.length===0){
    // no match — swap back
    setTimeout(()=>{
      swapGrid(a,b);
      renderGrid();
    }, 160);
    return;
  }
  // valid move
  moves--;
  movesEl.textContent = moves;
  // remove matches and cascade until stable
  processMatchesChain();
}

// swap helper
function swapGrid(a,b){
  const tmp = grid[a]; grid[a]=grid[b]; grid[b]=tmp;
}

// find all matches (returns array of unique indices to remove)
function findAllMatches(){
  const removeSet = new Set();
  // horizontal
  for (let r=0;r<width;r++){
    for (let c=0;c<=width-3;c++){
      const i = r*width + c;
      const a = grid[i];
      if (!a) continue;
      let len = 1;
      for (let k=1; c+k<width; k++){
        if (grid[i+k]===a) len++; else break;
      }
      if (len>=3){
        for (let k=0;k<len;k++) removeSet.add(i+k);
      }
    }
  }
  // vertical
  for (let c=0;c<width;c++){
    for (let r=0;r<=width-3;r++){
      const i = r*width + c;
      const a = grid[i];
      if (!a) continue;
      let len = 1;
      for (let k=1; r+k<width; k++){
        if (grid[i+k*width]===a) len++; else break;
      }
      if (len>=3){
        for (let k=0;k<len;k++) removeSet.add(i+k*width);
      }
    }
  }
  return Array.from(removeSet);
}

// remove indices with visual pop then set to null
function removeIndices(indices){
  indices.forEach(idx=>{
    const el = cells[idx];
    el.classList.add('pop');
  });
  // after pop animation, clear
  setTimeout(()=>{
    indices.forEach(idx=>{
      grid[idx]=null;
    });
    renderGrid();
  },180);
}

// gravity: make candies fall and refill top
function collapseAndRefill(){
  for (let c=0;c<width;c++){
    let write = width-1;
    for (let r=width-1;r>=0;r--){
      const idx = r*width + c;
      if (grid[idx] !== null && grid[idx] !== undefined){
        grid[write*width + c] = grid[idx];
        if (write !== r) grid[idx] = null;
        write--;
      }
    }
    // fill remaining top cells
    for (let r=write;r>=0;r--){
      grid[r*width + c] = randomColor();
    }
  }
  renderGrid();
}

// process chain: find matches, remove, collapse & refill until no matches
function processMatchesChain(){
  const matches = findAllMatches();
  if (matches.length===0){
    // nothing else
    checkGameState();
    return;
  }
  // award score
  score += matches.length * 10;
  scoreEl.textContent = score;
  // remove visuals + set null
  removeIndices(matches);
  // after removal animation and grid cleared, collapse & refill and repeat
  setTimeout(()=>{
    collapseAndRefill();
    setTimeout(processMatchesChain, 200);
  }, 240);
}

// check win/lose
function checkGameState(){
  if (score >= target){
    // level complete
    msgEl.textContent = `🎉 Level ${level} Complete!`;
    setTimeout(()=>{
      if (level < LEVELS){
        level++;
        setLevelParams(level);
        resetBoardForLevel();
      } else {
        msgEl.textContent = `🏆 You finished all ${LEVELS} levels! Great!`;
      }
    }, 800);
  } else if (moves <= 0){
    msgEl.textContent = `❌ Out of moves — restart level`;
  } else {
    msgEl.textContent = '';
  }
}

// restart level: re-create board without immediate matches
function resetBoardForLevel(){
  score = 0;
  scoreEl.textContent = score;
  movesEl.textContent = moves;
  targetEl.textContent = target;
  levelEl.textContent = level;
  createBoard();
}

// UI setters for level parameters
function setLevelParams(l){
  // increase target and reduce moves with level
  // more aggressive for higher levels
  target = 150 + Math.floor((l-1) * 160 + (l-1)*(l-2)*12);
  moves = Math.max(8, 22 - Math.floor((l-1)*1.2));
  // keep width fixed or change optionally: width = 7 + Math.floor((l-1)/3)
  // update UI
  levelEl.textContent = l;
  targetEl.textContent = target;
  movesEl.textContent = moves;
}

// restart button + next button
document.getElementById('restart').addEventListener('click', ()=>{
  setLevelParams(level);
  score = 0;
  scoreEl.textContent = '0';
  msgEl.textContent = '';
  createBoard();
});
document.getElementById('next').addEventListener('click', ()=>{
  if (level < LEVELS) {
    level++;
    setLevelParams(level);
    resetBoardForLevel();
  } else {
    msgEl.textContent = 'Already max level';
  }
});

// initial setup
setBoardGrid();
setLevelParams(level);
createBoard();