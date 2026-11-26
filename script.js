const canvas = document.getElementById("gameCanvas"), ctx = canvas.getContext("2d");
const scoreEl = document.getElementById("score"), unlockedCountEl = document.getElementById("unlocked-count");
const livesEl = document.getElementById("lives"), muteBtn = document.getElementById("mute-btn");
const startBtn = document.getElementById("start-btn"), overlay = document.getElementById("overlay");
const overlayTitle = document.getElementById("overlay-title"), overlayRules = document.getElementById("overlay-rules");
const overlayBtn = document.getElementById("overlay-btn"), cardsGrid = document.getElementById("cards-grid");

const AudioCtx = window.AudioContext || window.webkitAudioContext;
const audioCtx = AudioCtx ? new AudioCtx() : null;
let isMuted = false;

muteBtn.addEventListener("click", () => {
  isMuted = !isMuted;
  muteBtn.textContent = isMuted ? "🔇" : "🔊";
});

function playSound(type) {
  if (isMuted || !audioCtx) return;
  if (audioCtx.state === "suspended") audioCtx.resume();
  const osc = audioCtx.createOscillator(), gain = audioCtx.createGain(), now = audioCtx.currentTime;
  osc.connect(gain); gain.connect(audioCtx.destination);
  const tones = { eat: ["sine", [520, 880], 0.12], bonus: ["sine", [660, 880, 1320], 0.3], trash: ["sawtooth", [180, 80], 0.25], unlock: ["triangle", [587, 784, 1046], 0.4], gameover: ["sawtooth", [300, 120], 0.5] };
  const [wave, freqs, dur] = tones[type];
  osc.type = wave;
  freqs.forEach((f, i) => osc.frequency.setValueAtTime(f, now + (i * dur) / freqs.length));
  gain.gain.setValueAtTime(0.22, now);
  gain.gain.exponentialRampToValueAtTime(0.01, now + dur);
  osc.start(now); osc.stop(now + dur);
}

const knowledgeData = [
  { scoreReq: 10, title: "1. 大自然的清道夫 (SDG 12)", desc: "黑水虻幼蟲消化能力極強，每天能吃掉自身體重 2 倍以上的廚餘，大幅減少食物浪費與垃圾掩埋負擔。" },
  { scoreReq: 20, title: "2. 零廢棄循環農業 (SDG 2)", desc: "黑水虻消化廚餘後排出的「蟲糞」富含氮、磷、鉀與有益微生物，是絕佳的天然有機肥料。" },
  { scoreReq: 30, title: "3. 優質替代蛋白 (SDG 14)", desc: "黑水虻幼蟲富含超過 40% 的優質蛋白質，可製成魚蝦與家禽飼料，減少對海洋野生魚粉的捕撈。" },
  { scoreReq: 40, title: "4. 降低溫室氣體 (SDG 13)", desc: "相比傳統廚餘掩埋會產生大量甲烷，利用黑水虻快速分解有機廢棄物能顯著降低碳排放。" },
  { scoreReq: 50, title: "5. 安全無害的益蟲 (SDG 15)", desc: "黑水虻成蟲口器退化、不進食也不會傳播疾病，還能抑制居家蒼蠅繁殖，是友善環境的生態幫手！" }
];

let score = 0, maxScoreReached = 0, lives = 3, isGameRunning = false, items = [], floatingTexts = [], animationId = null, spawnTimer = 0, wingFrame = 0;
const player = { x: 270, y: 342, width: 60, height: 44, speed: 7 };
const keys = { ArrowLeft: false, ArrowRight: false };
const goodFoods = ["🍎", "🥬", "🍌", "🍞", "🍉", "🥕"], badTrash = ["🥤", "🔋", "🥫", "🛍️", "🧴"];

function drawBlackSoldierFly(cx, cy) {
  wingFrame += 0.45;
  const flap = Math.sin(wingFrame) * 0.25;
  ctx.save(); ctx.translate(cx, cy);
  ctx.lineWidth = 2.5; ctx.lineCap = "round";
  [-1, 1].forEach((d) => [-4, 4, 11].forEach((oy, i) => {
    ctx.strokeStyle = "#1a202c"; ctx.beginPath(); ctx.moveTo(d * 6, oy); ctx.lineTo(d * (16 + i * 2), oy + 2); ctx.stroke();
    ctx.strokeStyle = "#fff"; ctx.beginPath(); ctx.moveTo(d * (16 + i * 2), oy + 2); ctx.lineTo(d * (22 + i * 2), oy + 8); ctx.stroke();
  }));
  [-1, 1].forEach((d) => {
    ctx.save(); ctx.translate(d * 6, -2); ctx.rotate(d * (0.35 - flap));
    ctx.fillStyle = "rgba(226,232,240,0.85)"; ctx.strokeStyle = "#718096"; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.ellipse(d * 14, 4, 16, 7, d * 0.3, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.restore();
  });
  ctx.fillStyle = "#1a202c"; ctx.beginPath(); ctx.ellipse(0, 9, 9, 13, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "rgba(237,242,247,0.5)"; ctx.fillRect(-5, 3, 4, 4); ctx.fillRect(1, 3, 4, 4);
  ctx.fillStyle = "#2d3748"; ctx.beginPath(); ctx.arc(0, -3, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#1a202c"; ctx.beginPath(); ctx.arc(0, -13, 7, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#1a202c"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-2, -19); ctx.lineTo(-6, -25); ctx.moveTo(2, -19); ctx.lineTo(6, -25); ctx.stroke();
  ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(-4, -14, 3.2, 0, Math.PI * 2); ctx.arc(4, -14, 3.2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#000"; ctx.beginPath(); ctx.arc(-4, -14.5, 1.6, 0, Math.PI * 2); ctx.arc(4, -14.5, 1.6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function updateLivesUI() { livesEl.textContent = "❤️".repeat(lives) + "🖤".repeat(3 - lives); }
function addFloatingText(text, x, y, color) { floatingTexts.push({ text, x, y, color, alpha: 1, vy: -1.5 }); }

function renderCards() {
  cardsGrid.innerHTML = "";
  let count = 0;
  knowledgeData.forEach((item) => {
    const ok = maxScoreReached >= item.scoreReq;
    if (ok) count++;
    const card = document.createElement("div");
    card.className = `card ${ok ? "unlocked" : "locked"}`;
    card.innerHTML = `<h3>${ok ? "🔓 " + item.title : "🔒 需達 " + item.scoreReq + " 分解鎖"}</h3><p>${ok ? item.desc : "繼續吃掉廚餘累積分數，即可查看此循環農業知識點！"}</p>`;
    cardsGrid.appendChild(card);
  });
  unlockedCountEl.textContent = count;
}

window.addEventListener("keydown", (e) => { if (e.key in keys) keys[e.key] = true; });
window.addEventListener("keyup", (e) => { if (e.key in keys) keys[e.key] = false; });

function movePlayer(clientX) {
  if (!isGameRunning) return;
  const rect = canvas.getBoundingClientRect();
  const tx = (clientX - rect.left) * (canvas.width / rect.width) - player.width / 2;
  player.x = Math.max(0, Math.min(canvas.width - player.width, tx));
}

canvas.addEventListener("mousemove", (e) => movePlayer(e.clientX));
canvas.addEventListener("touchmove", (e) => { e.preventDefault(); if (e.touches.length) movePlayer(e.touches.clientX); }, { passive: false });

function spawnItem() {
  const r = Math.random();
  let type = "good", emoji = goodFoods[Math.floor(Math.random() * goodFoods.length)];
  if (r < 0.08) { type = "golden"; emoji = "🌟"; }
  else if (r < 0.14 && lives < 3) { type = "heart"; emoji = "💖"; }
  else if (r >= 0.72) { type = "trash"; emoji = badTrash[Math.floor(Math.random() * badTrash.length)]; }
  items.push({ x: Math.random() * (canvas.width - 40) + 20, y: -30, size: type === "golden" || type === "heart" ? 36 : 32, speed: 2.5 + Math.random() * 1.8 + score * 0.025, type, emoji });
}

function startGame() {
  if (!isMuted && audioCtx && audioCtx.state === "suspended") audioCtx.resume();
  score = 0; lives = 3; items = []; floatingTexts = []; spawnTimer = 0;
  player.x = canvas.width / 2 - player.width / 2;
  scoreEl.textContent = score; updateLivesUI();
  isGameRunning = true; overlay.classList.add("hidden");
  if (animationId) cancelAnimationFrame(animationId);
  gameLoop();
}

function endGame(win) {
  isGameRunning = false; cancelAnimationFrame(animationId);
  playSound(win ? "unlock" : "gameover");
  overlayTitle.textContent = win ? "🎉 恭喜通關！黑水虻循環大師！" : "💥 挑戰失敗！吃到太多垃圾了";
  overlayRules.innerHTML = win ? "<p>你已成功吃掉足夠的廚餘，解鎖了全部 5 個 SDGs 與循環農業小知識！</p>" : "<p>黑水虻不能消化塑膠與金屬喔！再試一次，幫它避開垃圾吧！</p>";
  overlayBtn.textContent = "再玩一次"; overlay.classList.remove("hidden");
}

function checkUnlock() {
  if (score > maxScoreReached) {
    maxScoreReached = score; renderCards(); playSound("unlock");
    addFloatingText("🔓 解鎖新知識!", player.x + 30, player.y - 30, "#d69e2e");
    return true;
  }
  return false;
}

function gameLoop() {
  if (!isGameRunning) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#68d391"; ctx.fillRect(0, canvas.height - 15, canvas.width, 15);
  if (keys.ArrowLeft) player.x -= player.speed;
  if (keys.ArrowRight) player.x += player.speed;
  player.x = Math.max(0, Math.min(canvas.width - player.width, player.x));
  drawBlackSoldierFly(player.x + player.width / 2, player.y + player.height / 2);

  if (++spawnTimer > 45) { spawnItem(); spawnTimer = 0; }
  ctx.textAlign = "center"; ctx.textBaseline = "middle";

  for (let i = items.length - 1; i >= 0; i--) {
    const it = items[i]; it.y += it.speed;
    if (it.type === "golden" || it.type === "heart") {
      ctx.save(); ctx.beginPath(); ctx.arc(it.x, it.y, 22, 0, Math.PI * 2);
      ctx.fillStyle = it.type === "golden" ? "rgba(246,224,94,0.45)" : "rgba(254,178,178,0.5)"; ctx.fill(); ctx.restore();
    }
    ctx.font = `${it.size}px Arial`; ctx.fillText(it.emoji, it.x, it.y);

    if (Math.abs(it.x - (player.x + 30)) < 38 && Math.abs(it.y - (player.y + 22)) < 32) {
      if (it.type === "good") { score += 10; addFloatingText("+10", it.x, it.y, "#2f855a"); if (!checkUnlock()) playSound("eat"); }
      else if (it.type === "golden") { score += 20; addFloatingText("+20 🌟", it.x, it.y, "#b7791f"); if (!checkUnlock()) playSound("bonus"); }
      else if (it.type === "heart") { if (lives < 3) { lives++; updateLivesUI(); } playSound("bonus"); addFloatingText("+1 生命 💖", it.x, it.y, "#d53f8c"); }
      else { score = Math.max(0, score - 10); lives--; updateLivesUI(); playSound("trash"); addFloatingText("-10 💔", it.x, it.y, "#e53e3e"); }
      scoreEl.textContent = score; items.splice(i, 1);
      if (lives <= 0) return endGame(false);
      if (score >= 50) return endGame(true);
      continue;
    }
    if (it.y > canvas.height + 30) items.splice(i, 1);
  }

  for (let i = floatingTexts.length - 1; i >= 0; i--) {
    const ft = floatingTexts[i]; ft.y += ft.vy; ft.alpha -= 0.025;
    if (ft.alpha <= 0) { floatingTexts.splice(i, 1); continue; }
    ctx.save(); ctx.globalAlpha = ft.alpha; ctx.font = "bold 20px 'Microsoft JhengHei', sans-serif";
    ctx.fillStyle = ft.color; ctx.fillText(ft.text, ft.x, ft.y); ctx.restore();
  }
  animationId = requestAnimationFrame(gameLoop);
}

overlayBtn.addEventListener("click", startGame);
startBtn.addEventListener("click", startGame);
updateLivesUI(); renderCards();
