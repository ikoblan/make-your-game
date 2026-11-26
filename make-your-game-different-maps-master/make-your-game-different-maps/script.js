const birdElem = document.getElementById('bird');
const container = document.getElementById('game-container');
const scoreElem = document.getElementById('score-val');
const menu = document.getElementById('menu');
const menuTitle = document.getElementById('menu-title');
const playerNameInput = document.getElementById('player-name');
const highscoreVal = document.getElementById('highscore-val');
const highscoreName = document.getElementById('highscore-name');
const btnStart = document.getElementById('btn-start');
const btnContinue = document.getElementById('btn-continue');
const timerElem = document.getElementById('timer-val');
const livesElem = document.getElementById('lives-val');
const themeLink = document.getElementById('theme-link');
const pepeBodyElem = document.getElementById('pepe-body');
const winScreen = document.getElementById('win-screen');
const btnRestartWin = document.getElementById('btn-restart-win');

const GRAVITY = 0.15;
const JUMP = -4.0;
const BASE_PIPE_SPEED = 2.0;
const BASE_PIPE_SPAWN = 1800;
const MIN_PIPE_SPAWN = 700;
const ROWS_PER_PAGE = 5;

let birdY = 300;
let birdVelocity = 0;
let pipes = [];
let score = 0;
let lastTime = 0;
let lastPipeSpawn = 0;
let isPaused = false;
let isGameOver = false;
let isPlaying = false;
let currentPipeSpeed = BASE_PIPE_SPEED;
let currentPipeSpawnRate = BASE_PIPE_SPAWN;
let gameStartTime = 0;
let totalGameTime = 0;
let currentPage = 1;
let leaderboardData = [];

let currentDifficulty = 'easy';
let epilepsyInterval = null;

document.querySelectorAll('.diff-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('.diff-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        currentDifficulty = btn.dataset.diff;
    });
});

let highScore = parseInt(localStorage.getItem('flappyHighScore')) || 0;
let highScoreName = localStorage.getItem('flappyHighScoreName') || '-';
highscoreVal.textContent = highScore;
highscoreName.textContent = highScoreName;

const congratsArea = document.getElementById('congrats-area');
const leaderboardContainer = document.getElementById('leaderboard-container');
const inputArea = document.getElementById('input-area');
const btnShowScores = document.getElementById('btn-show-scores');

window.addEventListener('keydown', (e) => {
    if (e.code === 'Space' || e.code === 'ArrowUp') {
        e.preventDefault();
        if (isPlaying && !isPaused && !isGameOver) {
            if (currentDifficulty === 'medium') {
                birdVelocity = Math.abs(JUMP);
            } else {
                birdVelocity = JUMP;
            }
            playFlapSound();
        }
    }

    if (e.code === 'Escape' || e.code === 'KeyP') {
        togglePause();
    }

    if (e.code === 'Enter') {
        e.preventDefault();
        if (!isPlaying || isGameOver) {
            startGame();
        } else if (isPaused) {
            togglePause();
        }
    }

    if (e.code === 'KeyL') {
        if (menu.classList.contains('hidden')) return;
        const visible = !leaderboardContainer.classList.contains('hidden');

        if (!visible) {
            leaderboardContainer.classList.remove('hidden');
            inputArea.classList.add('hidden');
            btnShowScores.textContent = "Back";
            showLeaderboard(1);
        } else {
            leaderboardContainer.classList.add('hidden');
            inputArea.classList.remove('hidden');
            btnShowScores.textContent = "Leaderboard";
        }
    }

    if (!leaderboardContainer.classList.contains('hidden')) {
        if (e.code === 'ArrowRight') {
            const totalPages = Math.ceil(leaderboardData.length / ROWS_PER_PAGE) || 1;
            if (currentPage < totalPages) showLeaderboard(currentPage + 1);
        }
        if (e.code === 'ArrowLeft') {
            if (currentPage > 1) showLeaderboard(currentPage - 1);
        }
    }
    btnRestartWin.addEventListener('click', () => {
    winScreen.classList.add('hidden');
    winScreen.classList.remove('visible');
    startGame();
});
});

btnStart.addEventListener('click', startGame);
if (btnContinue) btnContinue.addEventListener('click', togglePause);

btnShowScores.addEventListener('click', () => {
    const visible = !leaderboardContainer.classList.contains('hidden');

    if (visible) {
        leaderboardContainer.classList.add('hidden');
        inputArea.classList.remove('hidden');
        btnShowScores.textContent = "Leaderboard";
    } else {
        leaderboardContainer.classList.remove('hidden');
        inputArea.classList.add('hidden');
        btnShowScores.textContent = "Back";
        showLeaderboard(1);
    }
});

function playFlapSound() {
    try {
        const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        const oscillator = audioCtx.createOscillator();
        const gainNode = audioCtx.createGain();

        oscillator.type = 'triangle';
        oscillator.frequency.setValueAtTime(150, audioCtx.currentTime);
        oscillator.frequency.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.1);

        gainNode.gain.setValueAtTime(0.1, audioCtx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.1);

        oscillator.connect(gainNode);
        gainNode.connect(audioCtx.destination);

        oscillator.start();
        oscillator.stop(audioCtx.currentTime + 0.1);
    } catch (e) {}
}

function startGame() {
    const name = playerNameInput.value.trim() || 'Player';
    localStorage.setItem('flappyCurrentPlayer', name);
    resetGame();
    isPlaying = true;
    isGameOver = false;
    isPaused = false;
    menu.classList.add('hidden');

    if (currentDifficulty === 'hard') {
        startEpilepsyMode();
    }
}

function createPipe() {
    const gap = 150;
    const minHeight = 50;

    const randomHeight = Math.random() * (container.clientHeight - gap - minHeight * 2) + minHeight;

    const topPipe = document.createElement('div');
    topPipe.className = 'pipe';
    topPipe.style.height = randomHeight + 'px';
    topPipe.style.top = '0';
    topPipe.style.left = container.clientWidth + 'px';

    const bottomPipe = document.createElement('div');
    bottomPipe.className = 'pipe';
    bottomPipe.style.height = (container.clientHeight - randomHeight - gap) + 'px';
    bottomPipe.style.bottom = '0';
    bottomPipe.style.left = container.clientWidth + 'px';

    container.appendChild(topPipe);
    container.appendChild(bottomPipe);

    pipes.push({ x: container.clientWidth, topPipe, bottomPipe, passed: false });
}

function update(deltaTime) {
    if (!isPlaying || isPaused || isGameOver) return;

    const dt = Math.min(deltaTime, 32) / 16.67;

    const gravityDir = currentDifficulty === 'medium' ? -1 : 1;
    birdVelocity += GRAVITY * gravityDir * dt;
    birdY += birdVelocity * dt;

    totalGameTime += deltaTime;

    const totalSeconds = Math.floor(totalGameTime / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    timerElem.textContent = `${String(minutes).padStart(2,'0')}:${String(seconds).padStart(2,'0')}`;

    const difficulty = 1 + score * 0.05 + totalGameTime * 0.00002;

    currentPipeSpeed = BASE_PIPE_SPEED * difficulty * dt;
    currentPipeSpawnRate = Math.max(MIN_PIPE_SPAWN, BASE_PIPE_SPAWN / difficulty);

    lastPipeSpawn += deltaTime;
    if (lastPipeSpawn >= currentPipeSpawnRate) {
        createPipe();
        lastPipeSpawn = 0;
    }

    for (let i = pipes.length - 1; i >= 0; i--) {
        const pipe = pipes[i];
        pipe.x -= currentPipeSpeed;

        const offset = pipe.x - container.clientWidth;
        pipe.topPipe.style.transform = `translateX(${offset}px)`;
        pipe.bottomPipe.style.transform = `translateX(${offset}px)`;

        const birdRect = birdElem.getBoundingClientRect();
        const topRect = pipe.topPipe.getBoundingClientRect();
        const botRect = pipe.bottomPipe.getBoundingClientRect();

        if (
            birdRect.right - 4 > topRect.left && birdRect.left + 4 < topRect.right &&
            (birdRect.top + 4 < topRect.bottom || birdRect.bottom - 4 > botRect.top)
        ) {
            gameOver();
            return;
        }

        if (!pipe.passed && pipe.x < 50) {
            pipe.passed = true;
            score++;
            scoreElem.textContent = score;

            if (score === 1) {
                themeLink.href = 'style1.css';
            }
        }
        if (score === 2) {
            triggerEnding();
        }

        if (pipe.x < -100) {
            pipe.topPipe.remove();
            pipe.bottomPipe.remove();
            pipes.splice(i, 1);
        }
    }

    if (birdY > container.clientHeight - 24 || birdY < 0) {
        gameOver();
    }
}

function draw() {
    const rotation = Math.min(Math.max(birdVelocity * 3, -30), 30);
    const scaleX = birdVelocity < 0 ? 0.8 : 1.1;
    const scaleY = birdVelocity < 0 ? 1.2 : 0.9;

    birdElem.style.transform = `
        translateY(${birdY - 300}px)
        rotate(${rotation}deg)
        scale(${scaleX}, ${scaleY})
    `;
}

function gameLoop(timestamp) {
    if (!lastTime) lastTime = timestamp;
    if (!gameStartTime) gameStartTime = timestamp;

    const deltaTime = timestamp - lastTime;
    lastTime = timestamp;

    update(deltaTime);
    draw();

    requestAnimationFrame(gameLoop);
}

function togglePause() {
    if (!isPlaying || isGameOver) return;

    isPaused = !isPaused;

    if (isPaused) {
        menuTitle.textContent = "PAUSED";
        if (btnContinue) btnContinue.classList.remove('hidden');
        menu.classList.remove('hidden');
    } else {
        menu.classList.add('hidden');
    }
}

async function gameOver() {
    isGameOver = true;
    isPlaying = false;

    const name = playerNameInput.value.trim() || 'Guest';
    const timeStr = timerElem.textContent;

    await saveResult(name, score, timeStr);

    const history = await fetchScores();
    await updateBestScoreUI();

    const playerRank = history.findIndex(e => e.score === score && e.name === name) + 1;
    const totalPlayers = history.length;
    const topPercent = Math.max(1, Math.round((playerRank / totalPlayers) * 100));

    document.getElementById('congrats-msg').innerHTML =
        `Congrats ${name}, you are in the top ${topPercent}%, on the ${playerRank} position.`;

    congratsArea.classList.remove('hidden');

    menuTitle.textContent = "Пепе не нашел свое тело...."; 
    menuTitle.style.fontSize = "22px";
    
    congratsArea.classList.remove('hidden');
    showLeaderboard(1);
    menu.classList.remove('hidden');
}

function startEpilepsyMode() {
    const colors = ['#ff0000','#00ff00','#0000ff','#ffff00','#ff00ff','#00ffff','#ff8800','#ffffff','#ff0088'];
    let i = 0;
    epilepsyInterval = setInterval(() => {
        const c1 = colors[i % colors.length];
        const c2 = colors[(i + 3) % colors.length];
        container.style.background = c1;
        document.body.style.background = c2;
        document.querySelectorAll('.pipe').forEach(p => {
            p.style.background = colors[(i + 1) % colors.length];
        });
        i++;
    }, 80);
}

function stopEpilepsyMode() {
    if (epilepsyInterval) {
        clearInterval(epilepsyInterval);
        epilepsyInterval = null;
    }
    container.style.background = '';
    document.body.style.background = '';
}

function resetGame() {
    birdY = currentDifficulty === 'medium' ? 500 : 300;
    birdVelocity = 0;
    score = 0;
    scoreElem.textContent = '0';
    isGameOver = false;
    isPaused = false;
    totalGameTime = 0;
    timerElem.textContent = '00:00';

    pipes.forEach(p => {
        p.topPipe.remove();
        p.bottomPipe.remove();
    });

    pipes = [];
    lastPipeSpawn = 0;
    lastTime = 0;
    gameStartTime = 0;

    themeLink.href = 'style.css'; 
    menuTitle.textContent = "FLAPPY PEACH";
    menuTitle.style.color = "";

    stopEpilepsyMode();

    container.classList.remove('hide-pipes');
    document.getElementById('ui').classList.remove('hidden');
    pepeBodyElem.classList.add('hidden');
    pepeBodyElem.style.opacity = '0';
    birdElem.classList.remove('final-snap');

    inputArea.classList.remove('hidden');
    btnShowScores.classList.remove('hidden');
}

async function saveResult(name, score, timeStr) {
    await fetch('/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, score, time: timeStr, date: Date.now() })
    });
}

async function fetchScores() {
    const res = await fetch('/scores');
    return await res.json();
}

async function updateBestScoreUI() {
    const history = await fetchScores();
    if (history.length > 0) {
        highscoreVal.textContent = history[0].score;
        highscoreName.textContent = history[0].name;
    }
}
function triggerEnding() {
    isPaused = true;
    isGameOver = true;
    
    container.classList.add('hide-pipes');
    document.getElementById('ui').classList.add('hidden');
    
    pepeBodyElem.classList.remove('hidden');
    pepeBodyElem.style.opacity = '1';

    birdElem.classList.add('final-snap');

    setTimeout(() => {
        winScreen.classList.remove('hidden');
        setTimeout(() => winScreen.classList.add('visible'), 50);
    }, 2000);
}
async function showLeaderboard(page) {
    const body = document.getElementById('leaderboard-body');
    const pageInfo = document.getElementById('page-info');

    body.innerHTML = '<tr><td colspan="4">Loading...</td></tr>';

    leaderboardData = await fetchScores();
    body.innerHTML = '';

    if (!leaderboardData.length) {
        body.innerHTML = '<tr><td colspan="4">No scores</td></tr>';
        return;
    }

    const totalPages = Math.ceil(leaderboardData.length / ROWS_PER_PAGE);
    currentPage = Math.min(Math.max(page, 1), totalPages);

    const start = (currentPage - 1) * ROWS_PER_PAGE;
    const end = start + ROWS_PER_PAGE;

    leaderboardData.slice(start, end).forEach((entry, i) => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${start + i + 1}</td>
            <td>${entry.name}</td>
            <td>${entry.score}</td>
            <td>${entry.time}</td>
        `;
        body.appendChild(row);
    });

    pageInfo.textContent = `Page ${currentPage}/${totalPages}`;
}

document.getElementById('prev-page').addEventListener('click', () => {
    if (currentPage > 1) showLeaderboard(currentPage - 1);
});

document.getElementById('next-page').addEventListener('click', () => {
    const totalPages = Math.ceil(leaderboardData.length / ROWS_PER_PAGE) || 1;
    if (currentPage < totalPages) showLeaderboard(currentPage + 1);
});

updateBestScoreUI();
requestAnimationFrame(gameLoop);