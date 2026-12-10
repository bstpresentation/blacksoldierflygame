const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
const scoreEl = document.getElementById("score");
const unlockedCountEl = document.getElementById("unlocked-count");
const livesEl = document.getElementById("lives");
const muteBtn = document.getElementById("mute-btn");
const startBtn = document.getElementById("start-btn");
const overlay = document.getElementById("overlay");
const overlayTitle = document.getElementById("overlay-title");
const overlayBtn = document.getElementById("overlay-btn");
const cardsGrid = document.getElementById("cards-grid");

// 知識卡片資料
const knowledgeList = [
  { score: 10, title: "🌱 大自然的清道夫", desc: "黑水虻幼蟲食量驚人，能快速分解廚餘與農業廢棄物，減少垃圾掩埋與焚燒。" },
  { score: 20, title: "🦟 不傳播病菌的益蟲", desc: "黑水虻成蟲口器退化，只喝水不進食，不會叮咬人類或傳播疾病，還能抑制蒼蠅滋生。" },
  { score: 30, title: "🐔 優質動物性蛋白", desc: "幼蟲富含蛋白質與脂質，烘乾後可製成雞、魚、寵物的永續飼料，替代魚粉與大豆。" },
  { score: 40, title: "🌿 蟲糞變黃金有機肥", desc: "黑水虻消化廚餘後排出的「蟲糞（Frass）」是優質有機肥料，能改善土壤健康。" },
  { score: 50, title: "🌍 實踐聯合國 SDGs", desc: "黑水虻循環農業符合 SDG 2（消除飢餓）、SDG 12（責任消費與生產）與 SDG 13（氣候行動）。" }
];

let score = 0;
let lives = 3;
let isPlaying = false;
let isMuted = false;
let items = [];
let floatingTexts = []; // 得分飄字特效陣列
let spawnTimer = 0;
let animationId;

// 玩家（白色黑水虻幼蟲）設定
const player = {
  x: canvas.width / 2,
  y: canvas.height - 32,
  width: 64,
  height: 44,
  speed: 7,
  moveLeft: false,
  moveRight: false
};

// 掉落物種類（廚餘固定 +10 分）
const itemTypes = [
  { emoji: "🍎", type: "food", points: 10, weight: 22 },
  { emoji: "🥬", type: "food", points: 10, weight: 22 },
  { emoji: "🍌", type: "food", points: 10, weight: 22 },
  { emoji: "🍞", type: "food", points: 10, weight: 20 },
  { emoji: "🌟", type: "bonus", points: 20, weight: 6 },
  { emoji: "💖", type: "heart", points: 0, weight: 4 },
  { emoji: "🥤", type: "trash", points: -10, weight: 12 },
  { emoji: "🔋", type: "trash", points: -10, weight: 10 },
  { emoji: "🥫", type: "trash", points: -10, weight: 10 }
];

// 簡易音效產生器 (Web Audio API)
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
function playTone(freq, type, duration) {
  if (isMuted) return;
  if (audioCtx.state === "suspended") audioCtx.resume();
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
  gain.gain.setValueAtTime(0.15, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + duration);
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start();
  osc.stop(audioCtx.currentTime + duration);
}

// 新增飄字特效（例如 +10、+20、-10）
function addFloatingText(text, x, y, color) {
  floatingTexts.push({
    text,
    x,
    y,
    color,
    alpha: 1.0,
    vy: -1.5
  });
}

// 渲染知識卡片
function renderCards() {
  const unlocked = Math.min(5, Math.floor(score / 10));
  unlockedCountEl.textContent = unlocked;
  cardsGrid.innerHTML = knowledgeList.map((item, idx) => {
    const isUnlocked = score >= item.score;
    return `
      <div class="card ${isUnlocked ? "" : "locked"}">
        <h3>${isUnlocked ? item.title : `🔒 ${item.score} 分解鎖知識點 #${idx + 1}`}</h3>
        <p>${isUnlocked ? item.desc : "繼續收集廚餘來解鎖這項黑水虻循環農業知識吧！"}</p>
      </div>
    `;
  }).join("");
}

// 繪製白色、張大嘴巴、有明顯體節、無腳的黑水虻幼蟲 (2D 扁平插畫風)
function drawWhiteLarva(x, y) {
  ctx.save();
  ctx.translate(x, y);

  // 地面陰影
  ctx.fillStyle = "rgba(0, 0, 0, 0.12)";
  ctx.beginPath();
  ctx.ellipse(0, 16, 30, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  // 白色幼蟲體節由後往前繪製（微彎仰頭張嘴姿態，無腳）
  const segments = [
    { cx: 18,  cy: 10, rx: 11, ry: 9,  color: "#ece7df" },
    { cx: 10,  cy: 8,  rx: 13, ry: 11, color: "#f5f2ec" },
    { cx: 1,   cy: 5,  rx: 14, ry: 12, color: "#ffffff" },
    { cx: -7,  cy: -1, rx: 13, ry: 11, color: "#f5f2ec" },
    { cx: -12, cy: -9, rx: 11, ry: 10, color: "#ece7df" }
  ];

  segments.forEach(seg => {
    ctx.fillStyle = seg.color;
    ctx.strokeStyle = "#9e9589";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(seg.cx, seg.cy, seg.rx, seg.ry, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  });

  // 頭部
  ctx.fillStyle = "#e3ddd3";
  ctx.strokeStyle = "#8a8175";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(-15, -17, 9, 8, -0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 張開的深色大嘴
  ctx.fillStyle = "#5c2b29";
  ctx.beginPath();
  ctx.ellipse(-16, -20, 6.5, 4.5, -0.2, 0, Math.PI * 2);
  ctx.fill();

  // 黑色小口器細節
  ctx.fillStyle = "#2b1d12";
  ctx.beginPath();
  ctx.arc(-21, -22, 2, 0, Math.PI * 2);
  ctx.arc(-11, -22, 2, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function spawnItem() {
  const totalWeight = itemTypes.reduce((sum, i) => sum + i.weight, 0);
  let rand = Math.random() * totalWeight;
  let chosen = itemTypes[0];
  for (const item of itemTypes) {
    if (rand < item.weight) {
      chosen = item;
      break;
    }
    rand -= item.weight;
  }

  items.push({
    x: 30 + Math.random() * (canvas.width - 60),
    y: -20,
    speed: 2.5 + Math.random() * 2 + (score / 40),
    ...chosen
  });
}

function updateHUD() {
  scoreEl.textContent = score;
  livesEl.textContent = lives > 0 ? "❤️".repeat(lives) : "💔";
  renderCards();
}

function endGame(win) {
  isPlaying = false;
  cancelAnimationFrame(animationId);
  overlay.classList.remove("hidden");
  overlayTitle.textContent = win ? "🎉 恭喜通關！解鎖全部黑水虻知識！" : "😢 哎呀！吃到太多垃圾了！";
  overlayBtn.textContent = "再玩一次";
}

function update() {
  if (!isPlaying) return;

  // 移動控制
  if (player.moveLeft) player.x -= player.speed;
  if (player.moveRight) player.x += player.speed;
  player.x = Math.max(35, Math.min(canvas.width - 35, player.x));

  // 生成掉落物
  spawnTimer++;
  if (spawnTimer > 45) {
    spawnItem();
    spawnTimer = 0;
  }

  // 更新掉落物與碰撞檢測
  for (let i = items.length - 1; i >= 0; i--) {
    const it = items[i];
    it.y += it.speed;

    const dist = Math.hypot(it.x - (player.x - 10), it.y - (player.y - 10));
    if (dist < 38) {
      if (it.type === "food") {
        score += 10; // 廚餘 +10 分
        addFloatingText("+10", player.x, player.y - 35, "#1e6b43");
        playTone(520, "sine", 0.15);
      } else if (it.type === "bonus") {
        score += 20; // 黃金果皮 +20 分
        addFloatingText("+20", player.x, player.y - 35, "#d97706");
        playTone(620, "sine", 0.18);
      } else if (it.type === "heart") {
        lives = Math.min(5, lives + 1);
        addFloatingText("+1 ❤️", player.x, player.y - 35, "#e11d48");
        playTone(660, "triangle", 0.2);
      } else if (it.type === "trash") {
        score = Math.max(0, score - 10);
        lives--;
        addFloatingText("-10 💔", player.x, player.y - 35, "#dc2626");
        playTone(160, "sawtooth", 0.25);
      }
      items.splice(i, 1);
      updateHUD();

      if (lives <= 0) {
        endGame(false);
        return;
      }
      if (score >= 50) {
        endGame(true);
        return;
      }
      continue;
    }

    if (it.y > canvas.height + 20) {
      items.splice(i, 1);
    }
  }

  // 更新飄字動畫
  for (let i = floatingTexts.length - 1; i >= 0; i--) {
    const ft = floatingTexts[i];
    ft.y += ft.vy;
    ft.alpha -= 0.02;
    if (ft.alpha <= 0) {
      floatingTexts.splice(i, 1);
    }
  }
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // 綠色草地底邊
  ctx.fillStyle = "#52b788";
  ctx.fillRect(0, canvas.height - 14, canvas.width, 14);

  // 繪製掉落物
  ctx.font = "28px Arial";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  items.forEach(it => {
    ctx.fillText(it.emoji, it.x, it.y);
  });

  // 繪製白色黑水虻幼蟲
  drawWhiteLarva(player.x, player.y);

  // 繪製 +10 等得分飄字
  floatingTexts.forEach(ft => {
    ctx.save();
    ctx.globalAlpha = Math.max(0, ft.alpha);
    ctx.font = "bold 20px 'PingFang TC', 'Microsoft JhengHei', sans-serif";
    ctx.fillStyle = ft.color;
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 3;
    ctx.strokeText(ft.text, ft.x, ft.y);
    ctx.fillText(ft.text, ft.x, ft.y);
    ctx.restore();
  });
}

function gameLoop() {
  update();
  draw();
  if (isPlaying) {
    animationId = requestAnimationFrame(gameLoop);
  }
}

function startGame() {
  score = 0;
  lives = 3;
  items = [];
  floatingTexts = [];
  spawnTimer = 0;
  player.x = canvas.width / 2;
  isPlaying = true;
  overlay.classList.add("hidden");
  updateHUD();
  gameLoop();
}

// 事件監聽
startBtn.addEventListener("click", startGame);
overlayBtn.addEventListener("click", startGame);

muteBtn.addEventListener("click", () => {
  isMuted = !isMuted;
  muteBtn.textContent = isMuted ? "🔇" : "🔊";
});

window.addEventListener("keydown", e => {
  if (e.key === "ArrowLeft" || e.key === "a") player.moveLeft = true;
  if (e.key === "ArrowRight" || e.key === "d") player.moveRight = true;
});

window.addEventListener("keyup", e => {
  if (e.key === "ArrowLeft" || e.key === "a") player.moveLeft = false;
  if (e.key === "ArrowRight" || e.key === "d") player.moveRight = false;
});

// 滑鼠與觸控移動
function handlePointerMove(clientX) {
  if (!isPlaying) return;
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  player.x = Math.max(35, Math.min(canvas.width - 35, (clientX - rect.left) * scaleX));
}

canvas.addEventListener("mousemove", e => handlePointerMove(e.clientX));
canvas.addEventListener("touchmove", e => {
  e.preventDefault();
  handlePointerMove(e.touches[0].clientX);
}, { passive: false });

// 初始化畫面
renderCards();
draw();
