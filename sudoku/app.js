'use strict';

const boardEl = document.getElementById('board');
const messageEl = document.getElementById('message');
const timerEl = document.getElementById('timer');
const difficultyEl = document.getElementById('difficulty');

const APP_VERSION = 'v6';
const REMOVED = { easy: 36, medium: 46, hard: 54 };
const STORAGE_KEY = 'sudoku-save-v1';

let solution = [];
let puzzle = [];
let given = [];
let selected = -1;
let seconds = 0;
let timerId = null;
let won = false;

function shuffled(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function isValid(grid, row, col, num) {
  for (let i = 0; i < 9; i++) {
    if (grid[row][i] === num || grid[i][col] === num) return false;
  }
  const br = row - (row % 3), bc = col - (col % 3);
  for (let r = 0; r < 3; r++)
    for (let c = 0; c < 3; c++)
      if (grid[br + r][bc + c] === num) return false;
  return true;
}

function solve(grid, count) {
  for (let row = 0; row < 9; row++) {
    for (let col = 0; col < 9; col++) {
      if (grid[row][col] === 0) {
        for (const num of shuffled([1, 2, 3, 4, 5, 6, 7, 8, 9])) {
          if (isValid(grid, row, col, num)) {
            grid[row][col] = num;
            count = solve(grid, count);
            if (count >= 2) return count;
            grid[row][col] = 0;
          }
        }
        return count;
      }
    }
  }
  return count + 1;
}

function generateSolved() {
  const grid = Array.from({ length: 9 }, () => Array(9).fill(0));
  solve(grid, 0);
  return grid;
}

function makePuzzle(solved, removeCount) {
  const grid = solved.map(r => r.slice());
  const cells = shuffled(Array.from({ length: 81 }, (_, i) => i));
  let removed = 0;
  for (const idx of cells) {
    if (removed >= removeCount) break;
    const r = Math.floor(idx / 9), c = idx % 9;
    const backup = grid[r][c];
    grid[r][c] = 0;
    const copy = grid.map(row => row.slice());
    if (solve(copy, 0) !== 1) grid[r][c] = backup;
    else removed++;
  }
  return grid;
}

function buildBoard() {
  boardEl.innerHTML = '';
  for (let i = 0; i < 81; i++) {
    const cell = document.createElement('div');
    cell.className = 'cell';
    cell.setAttribute('role', 'gridcell');
    cell.dataset.index = i;
    cell.addEventListener('click', () => selectCell(i));
    boardEl.appendChild(cell);
  }
}

function render() {
  const cells = boardEl.children;
  for (let i = 0; i < 81; i++) {
    const cell = cells[i];
    const r = Math.floor(i / 9), c = i % 9;
    const val = puzzle[r][c];
    cell.textContent = val === 0 ? '' : val;
    cell.classList.toggle('given', given[r][c]);
    cell.classList.toggle('error', !given[r][c] && val !== 0 && val !== solution[r][c]);
    cell.classList.toggle('selected', i === selected);
    cell.classList.toggle('related', i !== selected && selected >= 0 && sameUnit(selected, i));
    cell.classList.toggle('same', i !== selected && selected >= 0 && puzzle[Math.floor(selected / 9)][selected % 9] !== 0 && val === puzzle[Math.floor(selected / 9)][selected % 9]);
  }
}

function sameUnit(a, b) {
  const ra = Math.floor(a / 9), ca = a % 9;
  const rb = Math.floor(b / 9), cb = b % 9;
  return ra === rb || ca === cb ||
    (Math.floor(ra / 3) === Math.floor(rb / 3) && Math.floor(ca / 3) === Math.floor(cb / 3));
}

function selectCell(i) {
  selected = i;
  render();
}

function placeNumber(n) {
  if (selected < 0 || won) return;
  const r = Math.floor(selected / 9), c = selected % 9;
  if (given[r][c]) return;
  puzzle[r][c] = n;
  render();
  save();
  checkWin();
}

function erase() {
  if (selected < 0 || won) return;
  const r = Math.floor(selected / 9), c = selected % 9;
  if (given[r][c]) return;
  puzzle[r][c] = 0;
  render();
  save();
}

function hint() {
  if (won) return;
  const empty = [];
  for (let i = 0; i < 81; i++) {
    const r = Math.floor(i / 9), c = i % 9;
    if (puzzle[r][c] !== solution[r][c]) empty.push(i);
  }
  if (!empty.length) return;
  const i = empty[Math.floor(Math.random() * empty.length)];
  const r = Math.floor(i / 9), c = i % 9;
  puzzle[r][c] = solution[r][c];
  selected = i;
  render();
  save();
  checkWin();
}

function checkWin() {
  for (let r = 0; r < 9; r++)
    for (let c = 0; c < 9; c++)
      if (puzzle[r][c] !== solution[r][c]) return;
  won = true;
  stopTimer();
  messageEl.textContent = `Solved in ${timerEl.textContent}! 🎉`;
  clearSave();
}

function startTimer() {
  stopTimer();
  timerId = setInterval(() => {
    seconds++;
    const m = String(Math.floor(seconds / 60)).padStart(2, '0');
    const s = String(seconds % 60).padStart(2, '0');
    timerEl.textContent = `${m}:${s}`;
  }, 1000);
}

function stopTimer() {
  if (timerId) clearInterval(timerId);
  timerId = null;
}

function save() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({
    puzzle, given, solution, seconds, difficulty: difficultyEl.value, won
  }));
}

function clearSave() {
  localStorage.removeItem(STORAGE_KEY);
}

function load() {
  try {
    const data = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (!data || !Array.isArray(data.puzzle)) return false;
    puzzle = data.puzzle;
    given = data.given;
    solution = data.solution;
    seconds = data.seconds || 0;
    difficultyEl.value = data.difficulty || 'medium';
    won = !!data.won;
    const m = String(Math.floor(seconds / 60)).padStart(2, '0');
    const s = String(seconds % 60).padStart(2, '0');
    timerEl.textContent = `${m}:${s}`;
    return true;
  } catch {
    return false;
  }
}

function newGame() {
  solution = generateSolved();
  const removed = REMOVED[difficultyEl.value] || 46;
  const start = makePuzzle(solution, removed);
  puzzle = start.map(r => r.slice());
  given = start.map(r => r.map(v => v !== 0));
  selected = -1;
  seconds = 0;
  won = false;
  timerEl.textContent = '00:00';
  messageEl.textContent = '';
  render();
  save();
  startTimer();
}

document.querySelectorAll('.num').forEach(btn =>
  btn.addEventListener('click', () => placeNumber(Number(btn.dataset.n))));
document.getElementById('erase').addEventListener('click', erase);
document.getElementById('hint').addEventListener('click', hint);
document.getElementById('new-game').addEventListener('click', newGame);
difficultyEl.addEventListener('change', newGame);

document.addEventListener('keydown', e => {
  if (e.key >= '1' && e.key <= '9') placeNumber(Number(e.key));
  if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') erase();
});

document.getElementById('version').textContent = APP_VERSION;

buildBoard();
if (!load()) newGame();
else { render(); if (!won) startTimer(); else messageEl.textContent = 'Already solved! Start a new game.'; }

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js');
}
