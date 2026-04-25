const canvas = document.getElementById("table");
const ctx = canvas.getContext("2d");

const overlay = document.getElementById("overlay");
const overlayTitle = document.getElementById("overlayTitle");
const overlayText = document.getElementById("overlayText");
const startButton = document.getElementById("startButton");

const scoreValue = document.getElementById("scoreValue");
const ballsValue = document.getElementById("ballsValue");
const multiplierValue = document.getElementById("multiplierValue");
const bestValue = document.getElementById("bestValue");
const messageText = document.getElementById("messageText");
const controlButtons = document.querySelectorAll("[data-control]");

const WIDTH = canvas.width;
const HEIGHT = canvas.height;
const BALL_RADIUS = 14;
const GRAVITY = 1080;
const MAX_PLUNGER = 180;
const SERVE_X = 748;
const SERVE_Y = 1218;
const PLUNGER_TRAVEL = 0.42;
const LAUNCH_BASE_POWER = 1500;
const LAUNCH_CHARGE_POWER = 5.4;
const LAUNCH_BASE_SIDEWAYS = 0;
const LAUNCH_CHARGE_SIDEWAYS = 0;
const MAX_BALL_SPEED = 1680;
const DRAIN_OPEN_LEFT = 350;
const DRAIN_OPEN_RIGHT = 550;

const input = {
  left: false,
  right: false,
  plunger: false,
};

const state = {
  started: false,
  paused: false,
  gameOver: false,
  score: 0,
  best: readBestScore(),
  ballsLeft: 3,
  multiplier: 1,
  ball: null,
  plungerCharge: 0,
  respawnTimer: 0,
  messageTimer: 0,
  time: 0,
  audioReady: false,
};

const stars = Array.from({ length: 78 }, () => ({
  x: 110 + Math.random() * 640,
  y: 70 + Math.random() * 960,
  size: 0.7 + Math.random() * 2.4,
  phase: Math.random() * Math.PI * 2,
}));

const field = {
  walls: [
    segment(142, 80, 280, 54),
    segment(280, 54, 450, 38),
    segment(450, 38, 620, 54),
    segment(620, 54, 758, 80),
    segment(142, 80, 80, 340),
    segment(80, 340, 80, 1280),
    segment(80, 1280, 168, 1448),
    segment(168, 1448, 338, 1520),
    segment(562, 1520, 732, 1448),
    segment(732, 1448, 820, 1280),
    segment(820, 1280, 820, 340),
    segment(820, 340, 758, 80),
    segment(232, 1210, 206, 1362),
    segment(206, 1362, 320, 1450),
    segment(668, 1210, 694, 1362),
    segment(694, 1362, 580, 1450),
    segment(672, 304, 672, 1450),
    segment(666, 210, 806, 284),
  ],
  slings: [
    { ...segment(202, 1168, 316, 1244), boost: 300, score: 350, flash: 0, cooldown: 0 },
    { ...segment(316, 1244, 194, 1324), boost: 340, score: 350, flash: 0, cooldown: 0 },
    { ...segment(698, 1168, 584, 1244), boost: 300, score: 350, flash: 0, cooldown: 0 },
    { ...segment(584, 1244, 706, 1324), boost: 340, score: 350, flash: 0, cooldown: 0 },
  ],
  posts: [
    post(318, 1416, 21),
    post(582, 1416, 21),
    post(218, 1378, 18),
    post(682, 1378, 18),
    post(620, 274, 16),
  ],
  bumpers: [
    bumper(316, 408, 34, 1500, "#ff5d7a"),
    bumper(430, 640, 38, 2000, "#ffc95e"),
  ],
  lanes: [
    lane(250, 166, "NOVA"),
    lane(450, 136, "WARP"),
    lane(650, 166, "COMET"),
  ],
  targets: [
    target(166, 512, "B"),
    target(162, 680, "O"),
    target(626, 620, "N"),
    target(620, 780, "US"),
  ],
  flippers: [
    flipper(322, 1452, 104, 0.56, -0.38, "left"),
    flipper(578, 1452, 104, Math.PI - 0.56, Math.PI + 0.38, "right"),
  ],
};

syncHud();
showOverlay(
  "Press Start",
  "スペースでプランジャー、左右キーでフリッパー。上部レーンを全部光らせて倍率を育てましょう。",
  "Start Game",
  "start",
);

startButton.addEventListener("click", () => {
  const action = startButton.dataset.action;
  if (action === "resume") {
    state.paused = false;
    hideOverlay();
    return;
  }

  startGame();
});

for (const button of controlButtons) {
  const control = button.dataset.control;

  button.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    button.classList.add("is-active");

    if (!state.started || state.gameOver) {
      startGame();
    }

    if (control === "left") {
      input.left = true;
    }

    if (control === "right") {
      input.right = true;
    }

    if (control === "launch") {
      input.plunger = true;
    }
  });

  const clearControl = (event) => {
    event.preventDefault();
    button.classList.remove("is-active");

    if (control === "left") {
      input.left = false;
    }

    if (control === "right") {
      input.right = false;
    }

    if (control === "launch") {
      if (input.plunger && state.ball && !state.ball.launched && !state.paused && !state.gameOver) {
        launchBall();
      }
      input.plunger = false;
    }
  };

  button.addEventListener("pointerup", clearControl);
  button.addEventListener("pointercancel", clearControl);
  button.addEventListener("pointerleave", () => {
    if (control === "left") {
      input.left = false;
    }

    if (control === "right") {
      input.right = false;
    }

    if (control === "launch") {
      input.plunger = false;
    }

    button.classList.remove("is-active");
  });
}

window.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();

  if (key === " " || key === "spacebar") {
    event.preventDefault();
    if (!state.started || state.gameOver) {
      startGame();
      return;
    }
    input.plunger = true;
  }

  if (key === "arrowleft" || key === "a") {
    input.left = true;
  }

  if (key === "arrowright" || key === "d") {
    input.right = true;
  }

  if (key === "p" && state.started && !state.gameOver) {
    state.paused = !state.paused;
    if (state.paused) {
      showOverlay("Paused", "Pキーでもう一度再開できます。", "Resume", "resume");
    } else {
      hideOverlay();
    }
  }

  if (key === "enter" && (state.gameOver || !state.started)) {
    startGame();
  }
});

window.addEventListener("keyup", (event) => {
  const key = event.key.toLowerCase();

  if (key === " " || key === "spacebar") {
    event.preventDefault();
    if (input.plunger && state.ball && !state.ball.launched && !state.paused && !state.gameOver) {
      launchBall();
    }
    input.plunger = false;
  }

  if (key === "arrowleft" || key === "a") {
    input.left = false;
  }

  if (key === "arrowright" || key === "d") {
    input.right = false;
  }
});

let lastFrame = 0;

function frame(now) {
  const seconds = now * 0.001;
  const dt = Math.min(seconds - lastFrame || 0.016, 0.022);
  lastFrame = seconds;

  if (state.started && !state.paused && !state.gameOver) {
    update(dt);
  }

  render();
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);

function startGame() {
  unlockAudio();
  state.started = true;
  state.paused = false;
  state.gameOver = false;
  state.score = 0;
  state.ballsLeft = 3;
  state.multiplier = 1;
  state.ball = null;
  state.plungerCharge = 0;
  state.respawnTimer = 0.25;
  setMessage("発進準備。スペースを長押しして打ち出してください。", 4);
  resetField();
  hideOverlay();
  syncHud();
}

function resetField() {
  for (const laneItem of field.lanes) {
    laneItem.lit = false;
    laneItem.glow = 0;
    laneItem.cooldown = 0;
  }

  for (const targetItem of field.targets) {
    targetItem.lit = false;
    targetItem.glow = 0;
    targetItem.cooldown = 0;
  }

  for (const bumperItem of field.bumpers) {
    bumperItem.flash = 0;
    bumperItem.cooldown = 0;
  }

  for (const sling of field.slings) {
    sling.flash = 0;
    sling.cooldown = 0;
  }

  for (const flipperItem of field.flippers) {
    flipperItem.angle = flipperItem.restAngle;
    flipperItem.angularVelocity = 0;
  }
}

function serveBall() {
  state.ball = {
    x: SERVE_X,
    y: SERVE_Y,
    vx: 0,
    vy: 0,
    r: BALL_RADIUS,
    launched: false,
    exitedShooterLane: false,
    rescueCooldown: 0,
    stallTime: 0,
  };
  state.plungerCharge = 0;
}

function launchBall() {
  if (!state.ball) {
    return;
  }

  const power = LAUNCH_BASE_POWER + state.plungerCharge * LAUNCH_CHARGE_POWER;
  state.ball.launched = true;
  state.ball.vx = -LAUNCH_BASE_SIDEWAYS - Math.min(150, state.plungerCharge * LAUNCH_CHARGE_SIDEWAYS);
  state.ball.vy = -power;
  state.plungerCharge = 0;
  chirp(220, 0.09, "triangle", 0.03);
  setMessage("Launch! 上部レーンを全部点灯させると倍率アップ。", 3.2);
}

function update(dt) {
  state.time += dt;
  state.messageTimer = Math.max(0, state.messageTimer - dt);

  for (const collection of [field.bumpers, field.targets, field.lanes, field.slings]) {
    for (const item of collection) {
      item.cooldown = Math.max(0, item.cooldown - dt);
      item.flash = Math.max(0, (item.flash || 0) - dt * 3.5);
      item.glow = Math.max(0, (item.glow || 0) - dt * 2.7);
    }
  }

  updateFlippers(dt);

  if (!state.ball) {
    state.respawnTimer -= dt;
    if (state.respawnTimer <= 0 && state.ballsLeft > 0) {
      serveBall();
    }
    return;
  }

  if (!state.ball.launched) {
    if (input.plunger) {
      state.plungerCharge = Math.min(MAX_PLUNGER, state.plungerCharge + dt * 320);
    }

    state.ball.x = SERVE_X;
    state.ball.y = SERVE_Y + state.plungerCharge * PLUNGER_TRAVEL;
    return;
  }

  const subSteps = 3;
  const step = dt / subSteps;
  for (let i = 0; i < subSteps; i += 1) {
    simulateBall(step);
    if (!state.ball) {
      break;
    }
  }
}

function updateFlippers(dt) {
  for (const flipperItem of field.flippers) {
    const isActive = flipperItem.side === "left" ? input.left : input.right;
    const targetAngle = isActive ? flipperItem.activeAngle : flipperItem.restAngle;
    const previous = flipperItem.angle;
    const difference = targetAngle - flipperItem.angle;
    const maxStep = flipperItem.speed * dt;

    if (Math.abs(difference) <= maxStep) {
      flipperItem.angle = targetAngle;
    } else {
      flipperItem.angle += Math.sign(difference) * maxStep;
    }

    flipperItem.angularVelocity = (flipperItem.angle - previous) / Math.max(dt, 0.0001);
  }
}

function simulateBall(dt) {
  const ball = state.ball;
  if (!ball) {
    return;
  }

  ball.vy += GRAVITY * dt;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.vx *= 0.999;
  ball.vy *= 0.9994;
  ball.rescueCooldown = Math.max(0, (ball.rescueCooldown || 0) - dt);
  clampBallSpeed(ball, MAX_BALL_SPEED);

  if (ball.y < 286) {
    ball.exitedShooterLane = true;
  }

  if (ball.exitedShooterLane && ball.x > 676 && ball.y > 300) {
    ball.x = 676 - ball.r - 1;
    ball.vx = Math.min(ball.vx, -220);
  }

  if (ball.x > 692 && ball.x < 802 && ball.y < 310 && ball.vy < 0) {
    ball.vx -= 1480 * dt;
    ball.vy -= 120 * dt;
  }

  for (const wall of field.walls) {
    resolveSegmentCollision(ball, wall, 0.91, 0);
  }

  for (const postItem of field.posts) {
    resolveCircleObstacle(ball, postItem, 0.9, 0, 0);
  }

  for (const laneItem of field.lanes) {
    resolveLane(ball, laneItem);
  }

  for (const bumperItem of field.bumpers) {
    resolveCircleObstacle(ball, bumperItem, 0.98, 240, bumperItem.score);
  }

  for (const targetItem of field.targets) {
    resolveCircleObstacle(ball, targetItem, 0.95, 120, 750, true);
  }

  for (const sling of field.slings) {
    resolveSegmentCollision(ball, sling, 0.97, sling.boost, sling.score);
  }

  for (const flipperItem of field.flippers) {
    resolveFlipperCollision(ball, flipperItem);
  }

  rescueStalledBall(ball, dt);

  if (ball.y - ball.r > HEIGHT + 40 || (ball.y > 1538 && ball.x > DRAIN_OPEN_LEFT && ball.x < DRAIN_OPEN_RIGHT)) {
    loseBall();
  }
}

function loseBall() {
  state.ball = null;
  chirp(110, 0.26, "sawtooth", 0.04);

  if (state.ballsLeft > 1) {
    state.ballsLeft -= 1;
    state.respawnTimer = 1.15;
    syncHud();
    setMessage(`Ball lost. 残り ${state.ballsLeft} 球。`, 3);
    return;
  }

  state.ballsLeft = 0;
  syncHud();
  finishGame();
}

function finishGame() {
  state.gameOver = true;

  if (state.score > state.best) {
    state.best = state.score;
    writeBestScore(state.best);
  }

  syncHud();
  chirp(440, 0.12, "triangle", 0.02);
  chirp(330, 0.18, "triangle", 0.018);
  showOverlay(
    "Game Over",
    `今回のスコアは ${state.score.toLocaleString("ja-JP")} 点。Enter かボタンでもう一度遊べます。`,
    "Play Again",
    "start",
  );
}

function resolveLane(ball, laneItem) {
  const dx = ball.x - laneItem.x;
  const dy = ball.y - laneItem.y;
  const hitRadius = laneItem.r + ball.r + 10;

  if (dx * dx + dy * dy > hitRadius * hitRadius || laneItem.cooldown > 0) {
    return;
  }

  laneItem.cooldown = 0.35;

  if (!laneItem.lit) {
    laneItem.lit = true;
    laneItem.glow = 1;
    addScore(2500, `${laneItem.label} lit`);
    chirp(520, 0.05, "sine", 0.026);

    if (field.lanes.every((item) => item.lit)) {
      state.multiplier = Math.min(6, state.multiplier + 1);
      for (const item of field.lanes) {
        item.lit = false;
        item.glow = 1;
      }
      addScore(4000, "Multiplier up");
      setMessage(`Top lanes complete. 倍率が x${state.multiplier} になりました。`, 3.5);
      chirp(660, 0.08, "triangle", 0.03);
    }
  }
}

function resolveCircleObstacle(ball, circle, restitution, boost, score, lightOnHit = false) {
  const dx = ball.x - circle.x;
  const dy = ball.y - circle.y;
  const distanceSq = dx * dx + dy * dy;
  const minDistance = ball.r + circle.r;

  if (distanceSq >= minDistance * minDistance) {
    return;
  }

  const distance = Math.sqrt(distanceSq) || 0.001;
  const nx = dx / distance;
  const ny = dy / distance;

  ball.x = circle.x + nx * (minDistance + 0.2);
  ball.y = circle.y + ny * (minDistance + 0.2);

  const dot = ball.vx * nx + ball.vy * ny;
  if (dot < 0) {
    ball.vx -= (1 + restitution) * dot * nx;
    ball.vy -= (1 + restitution) * dot * ny;
  }

  ball.vx += nx * boost;
  ball.vy += ny * boost;

  if (circle.cooldown > 0) {
    return;
  }

  circle.cooldown = 0.08;
  circle.flash = 1;
  circle.glow = 1;

  if (lightOnHit) {
    circle.lit = true;
    if (field.targets.every((item) => item.lit)) {
      for (const item of field.targets) {
        item.lit = false;
        item.glow = 1;
      }
      addScore(5000, "Target bank");
      setMessage("BONUS bank complete. 追加ボーナス獲得。", 3.2);
      chirp(760, 0.06, "triangle", 0.03);
    }
  }

  addScore(score);
  chirp(circle.tone || 340, 0.035, "sine", 0.02);
}

function resolveSegmentCollision(ball, obstacle, restitution, boost, score = 0) {
  const point = closestPoint(ball.x, ball.y, obstacle.a.x, obstacle.a.y, obstacle.b.x, obstacle.b.y);
  let nx = ball.x - point.x;
  let ny = ball.y - point.y;
  const minDistance = ball.r + (obstacle.padding || 0);
  const distanceSq = nx * nx + ny * ny;

  if (distanceSq >= minDistance * minDistance) {
    return;
  }

  let distance = Math.sqrt(distanceSq);
  if (!distance) {
    const edgeX = obstacle.b.x - obstacle.a.x;
    const edgeY = obstacle.b.y - obstacle.a.y;
    distance = 1;
    nx = -edgeY;
    ny = edgeX;
    const length = Math.hypot(nx, ny) || 1;
    nx /= length;
    ny /= length;
  } else {
    nx /= distance;
    ny /= distance;
  }

  ball.x = point.x + nx * (minDistance + 0.15);
  ball.y = point.y + ny * (minDistance + 0.15);

  const dot = ball.vx * nx + ball.vy * ny;
  if (dot < 0) {
    ball.vx -= (1 + restitution) * dot * nx;
    ball.vy -= (1 + restitution) * dot * ny;
  }

  if (boost) {
    ball.vx += nx * boost;
    ball.vy += ny * boost;
  }

  if (obstacle.cooldown > 0 || !score) {
    return;
  }

  obstacle.cooldown = 0.08;
  obstacle.flash = 1;
  addScore(score);
  chirp(290, 0.03, "triangle", 0.014);
}

function resolveFlipperCollision(ball, flipperItem) {
  const tip = flipperTip(flipperItem);
  const point = closestPoint(ball.x, ball.y, flipperItem.pivot.x, flipperItem.pivot.y, tip.x, tip.y);
  const dx = ball.x - point.x;
  const dy = ball.y - point.y;
  const minDistance = ball.r + flipperItem.radius;
  const distanceSq = dx * dx + dy * dy;

  if (distanceSq >= minDistance * minDistance) {
    return;
  }

  const distance = Math.sqrt(distanceSq) || 0.001;
  const nx = dx / distance;
  const ny = dy / distance;
  ball.x = point.x + nx * (minDistance + 0.2);
  ball.y = point.y + ny * (minDistance + 0.2);

  const relX = point.x - flipperItem.pivot.x;
  const relY = point.y - flipperItem.pivot.y;
  const surfaceVx = -relY * flipperItem.angularVelocity;
  const surfaceVy = relX * flipperItem.angularVelocity;
  const velocityX = ball.vx - surfaceVx;
  const velocityY = ball.vy - surfaceVy;
  const dot = velocityX * nx + velocityY * ny;

  if (dot < 0) {
    ball.vx -= (1 + 1.08) * dot * nx;
    ball.vy -= (1 + 1.08) * dot * ny;
  }

  if (Math.abs(flipperItem.angularVelocity) > 0.5) {
    ball.vx += nx * 35;
    ball.vy += ny * 35;
  }
}

function render() {
  ctx.clearRect(0, 0, WIDTH, HEIGHT);
  drawPlayfield();
  drawStars();
  drawDecor();
  drawLanes();
  drawTargets();
  drawSlings();
  drawBumpers();
  drawPosts();
  drawFlippers();
  drawPlunger();
  drawBall();
}

function drawPlayfield() {
  const gradient = ctx.createLinearGradient(0, 0, 0, HEIGHT);
  gradient.addColorStop(0, "#10284c");
  gradient.addColorStop(0.45, "#0b1630");
  gradient.addColorStop(1, "#030912");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  const glow = ctx.createRadialGradient(430, 350, 80, 430, 350, 680);
  glow.addColorStop(0, "rgba(132, 208, 255, 0.18)");
  glow.addColorStop(0.55, "rgba(7, 19, 37, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  ctx.fillStyle = "rgba(10, 20, 35, 0.7)";
  ctx.fillRect(684, 70, 126, 1390);

  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.strokeStyle = "rgba(154, 244, 255, 0.95)";
  ctx.lineWidth = 8;
  for (const wall of field.walls) {
    drawSegment(wall);
  }

  ctx.strokeStyle = "rgba(255, 201, 94, 0.92)";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(168, 1448);
  ctx.lineTo(338, 1520);
  ctx.moveTo(562, 1520);
  ctx.lineTo(732, 1448);
  ctx.stroke();

  ctx.strokeStyle = "rgba(255, 93, 122, 0.95)";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(DRAIN_OPEN_LEFT, 1530);
  ctx.lineTo(DRAIN_OPEN_RIGHT, 1530);
  ctx.stroke();
}

function drawStars() {
  for (const star of stars) {
    const alpha = 0.28 + Math.sin(state.time * 2.4 + star.phase) * 0.16;
    ctx.fillStyle = `rgba(255, 255, 255, ${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(star.x, star.y, star.size, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawDecor() {
  ctx.fillStyle = "rgba(255, 255, 255, 0.08)";
  ctx.font = "700 58px 'Trebuchet MS'";
  ctx.textAlign = "center";
  ctx.fillText("ORBIT", 450, 246);
  ctx.font = "700 34px 'Trebuchet MS'";
  ctx.fillStyle = "rgba(98, 240, 200, 0.72)";
  ctx.fillText("CADET", 450, 290);

  ctx.font = "700 24px 'Trebuchet MS'";
  ctx.fillStyle = "rgba(255, 201, 94, 0.74)";
  ctx.fillText("MULTIPLIER GATE", 450, 118);

  ctx.textAlign = "left";
  ctx.fillStyle = "rgba(154, 244, 255, 0.55)";
  ctx.fillText("LAUNCH", 715, 220);
  ctx.fillText("BONUS", 150, 860);
}

function drawLanes() {
  for (const laneItem of field.lanes) {
    const litness = laneItem.lit ? 1 : 0.18;
    const glow = laneItem.glow * 0.55;
    const radius = laneItem.r + glow * 16;

    ctx.fillStyle = `rgba(98, 240, 200, ${(0.14 + litness * 0.42 + glow).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(laneItem.x, laneItem.y, radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = laneItem.lit ? "#62f0c8" : "rgba(154, 244, 255, 0.5)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(laneItem.x, laneItem.y, laneItem.r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = laneItem.lit ? "#d9fff1" : "rgba(225, 240, 255, 0.65)";
    ctx.font = "700 20px 'Trebuchet MS'";
    ctx.textAlign = "center";
    ctx.fillText(laneItem.label, laneItem.x, laneItem.y + 7);
  }
}

function drawTargets() {
  for (const targetItem of field.targets) {
    const fill = targetItem.lit ? "rgba(255, 93, 122, 0.88)" : "rgba(255, 201, 94, 0.28)";
    const glow = targetItem.glow * 0.6;

    if (glow > 0) {
      ctx.fillStyle = `rgba(255, 93, 122, ${(0.2 + glow * 0.45).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(targetItem.x, targetItem.y, targetItem.r + 12 * glow, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(targetItem.x, targetItem.y, targetItem.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = targetItem.lit ? "#fff0f4" : "rgba(255, 255, 255, 0.65)";
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = "#fff7dc";
    ctx.font = "700 18px 'Trebuchet MS'";
    ctx.textAlign = "center";
    ctx.fillText(targetItem.label, targetItem.x, targetItem.y + 6);
  }
}

function drawSlings() {
  for (const sling of field.slings) {
    ctx.strokeStyle = sling.flash > 0 ? "#ff8fa2" : "rgba(255, 93, 122, 0.78)";
    ctx.lineWidth = 9;
    drawSegment(sling);
  }
}

function drawBumpers() {
  for (const bumperItem of field.bumpers) {
    const flash = bumperItem.flash;
    const glowRadius = bumperItem.r + 18 + flash * 18;
    const burst = ctx.createRadialGradient(
      bumperItem.x,
      bumperItem.y,
      bumperItem.r * 0.35,
      bumperItem.x,
      bumperItem.y,
      glowRadius,
    );
    burst.addColorStop(0, `${bumperItem.color}dd`);
    burst.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = burst;
    ctx.beginPath();
    ctx.arc(bumperItem.x, bumperItem.y, glowRadius, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#102039";
    ctx.beginPath();
    ctx.arc(bumperItem.x, bumperItem.y, bumperItem.r + 8, 0, Math.PI * 2);
    ctx.fill();

    ctx.lineWidth = 6;
    ctx.strokeStyle = bumperItem.color;
    ctx.beginPath();
    ctx.arc(bumperItem.x, bumperItem.y, bumperItem.r + 2, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = "#eaf6ff";
    ctx.beginPath();
    ctx.arc(bumperItem.x, bumperItem.y, bumperItem.r - 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(16, 32, 57, 0.9)";
    ctx.beginPath();
    ctx.arc(bumperItem.x, bumperItem.y, bumperItem.r - 16, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPosts() {
  for (const postItem of field.posts) {
    ctx.fillStyle = "#d7ecff";
    ctx.beginPath();
    ctx.arc(postItem.x, postItem.y, postItem.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(154, 244, 255, 0.82)";
    ctx.lineWidth = 4;
    ctx.stroke();
  }
}

function drawFlippers() {
  for (const flipperItem of field.flippers) {
    const tip = flipperTip(flipperItem);
    ctx.strokeStyle = "#ffb63b";
    ctx.lineWidth = flipperItem.radius * 2;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(flipperItem.pivot.x, flipperItem.pivot.y);
    ctx.lineTo(tip.x, tip.y);
    ctx.stroke();

    ctx.strokeStyle = "#ffeec8";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(flipperItem.pivot.x + Math.cos(flipperItem.angle) * 10, flipperItem.pivot.y + Math.sin(flipperItem.angle) * 10);
    ctx.lineTo(tip.x - Math.cos(flipperItem.angle) * 12, tip.y - Math.sin(flipperItem.angle) * 12);
    ctx.stroke();

    ctx.fillStyle = "#fff3d4";
    ctx.beginPath();
    ctx.arc(flipperItem.pivot.x, flipperItem.pivot.y, 13, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPlunger() {
  ctx.strokeStyle = "rgba(255, 255, 255, 0.4)";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(770, 180);
  ctx.lineTo(770, 1458);
  ctx.stroke();

  for (let i = 0; i < 9; i += 1) {
    const y = 1450 - i * 18 + state.plungerCharge * 0.12;
    ctx.strokeStyle = "rgba(255, 201, 94, 0.65)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(742, y);
    ctx.lineTo(798, y - 10);
    ctx.stroke();
  }

  ctx.fillStyle = "#ffe28d";
  ctx.beginPath();
  roundedRectPath(ctx, 732, 1462, 42, 88, 18);
  ctx.fill();
}

function drawBall() {
  if (!state.ball) {
    return;
  }

  const ball = state.ball;
  const sheen = ctx.createRadialGradient(ball.x - 4, ball.y - 5, 4, ball.x, ball.y, ball.r + 8);
  sheen.addColorStop(0, "#ffffff");
  sheen.addColorStop(0.5, "#d9edff");
  sheen.addColorStop(1, "#8da8c6");
  ctx.fillStyle = sheen;
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "rgba(255, 255, 255, 0.55)";
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawSegment(line) {
  ctx.beginPath();
  ctx.moveTo(line.a.x, line.a.y);
  ctx.lineTo(line.b.x, line.b.y);
  ctx.stroke();
}

function addScore(basePoints, message) {
  state.score += basePoints * state.multiplier;
  syncHud();
  if (message) {
    setMessage(message, 2.2);
  }
}

function setMessage(text, duration) {
  state.messageTimer = duration;
  messageText.textContent = text;
}

function syncHud() {
  scoreValue.textContent = state.score.toLocaleString("ja-JP");
  ballsValue.textContent = String(state.ballsLeft);
  multiplierValue.textContent = `x${state.multiplier}`;
  bestValue.textContent = state.best.toLocaleString("ja-JP");
}

function showOverlay(title, text, buttonLabel, action) {
  overlayTitle.textContent = title;
  overlayText.textContent = text;
  startButton.textContent = buttonLabel;
  startButton.dataset.action = action;
  overlay.hidden = false;
}

function hideOverlay() {
  overlay.hidden = true;
}

function unlockAudio() {
  if (state.audioReady) {
    return;
  }

  state.audioReady = true;
  if (window.AudioContext || window.webkitAudioContext) {
    audioContext = new (window.AudioContext || window.webkitAudioContext)();
    if (audioContext.state === "suspended") {
      audioContext.resume();
    }
  }
}

let audioContext = null;

function chirp(frequency, duration, type, volume) {
  if (!audioContext) {
    return;
  }

  const start = audioContext.currentTime;
  const oscillator = audioContext.createOscillator();
  const gainNode = audioContext.createGain();

  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, start);
  gainNode.gain.setValueAtTime(volume, start);
  gainNode.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  oscillator.connect(gainNode);
  gainNode.connect(audioContext.destination);
  oscillator.start(start);
  oscillator.stop(start + duration);
}

function closestPoint(px, py, ax, ay, bx, by) {
  const abx = bx - ax;
  const aby = by - ay;
  const denom = abx * abx + aby * aby || 1;
  const t = clamp(((px - ax) * abx + (py - ay) * aby) / denom, 0, 1);
  return {
    x: ax + abx * t,
    y: ay + aby * t,
  };
}

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function clampBallSpeed(ball, maxSpeed) {
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed <= maxSpeed || speed === 0) {
    return;
  }

  const ratio = maxSpeed / speed;
  ball.vx *= ratio;
  ball.vy *= ratio;
}

function rescueStalledBall(ball, dt) {
  const speed = Math.hypot(ball.vx, ball.vy);
  const inLowerCorner = ball.y > 1310 && (ball.x < 295 || ball.x > 605);

  if (!inLowerCorner || speed > 68 || ball.rescueCooldown > 0) {
    ball.stallTime = 0;
    return;
  }

  ball.stallTime += dt;
  if (ball.stallTime < 0.18) {
    return;
  }

  const towardCenter = ball.x < WIDTH * 0.5 ? 1 : -1;
  ball.vx = 220 * towardCenter;
  ball.vy = -320;
  ball.x += towardCenter * 10;
  ball.y -= 12;
  ball.rescueCooldown = 0.55;
  ball.stallTime = 0;
}

function roundedRectPath(context, x, y, width, height, radius) {
  const r = Math.min(radius, width * 0.5, height * 0.5);
  context.moveTo(x + r, y);
  context.lineTo(x + width - r, y);
  context.quadraticCurveTo(x + width, y, x + width, y + r);
  context.lineTo(x + width, y + height - r);
  context.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  context.lineTo(x + r, y + height);
  context.quadraticCurveTo(x, y + height, x, y + height - r);
  context.lineTo(x, y + r);
  context.quadraticCurveTo(x, y, x + r, y);
}

function segment(ax, ay, bx, by) {
  return {
    a: { x: ax, y: ay },
    b: { x: bx, y: by },
  };
}

function post(x, y, r) {
  return { x, y, r, flash: 0, cooldown: 0 };
}

function bumper(x, y, r, score, color) {
  return { x, y, r, score, color, flash: 0, cooldown: 0, tone: 340 + Math.random() * 180 };
}

function lane(x, y, label) {
  return { x, y, r: 28, label, lit: false, glow: 0, cooldown: 0, flash: 0 };
}

function target(x, y, label) {
  return { x, y, r: 25, label, lit: false, glow: 0, cooldown: 0, flash: 0, tone: 620 };
}

function flipper(x, y, length, restAngle, activeAngle, side) {
  return {
    pivot: { x, y },
    length,
    radius: 18,
    restAngle,
    activeAngle,
    angle: restAngle,
    angularVelocity: 0,
    speed: 16,
    side,
  };
}

function flipperTip(flipperItem) {
  return {
    x: flipperItem.pivot.x + Math.cos(flipperItem.angle) * flipperItem.length,
    y: flipperItem.pivot.y + Math.sin(flipperItem.angle) * flipperItem.length,
  };
}

function readBestScore() {
  try {
    return Number(localStorage.getItem("orbit-cadet-best") || 0);
  } catch (error) {
    return 0;
  }
}

function writeBestScore(value) {
  try {
    localStorage.setItem("orbit-cadet-best", String(value));
  } catch (error) {
    return;
  }
}
