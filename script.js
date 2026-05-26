const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const overlay = document.getElementById("overlay");
const overlayTitle = document.getElementById("overlayTitle");
const overlayText = document.getElementById("overlayText");
const restartButton = document.getElementById("restartButton");

const CONFIG = {
  aspectWidth: 5,
  aspectHeight: 7,
  laneCount: 4,
  obstacleCount: 7,
  obstacleGapMinFactor: 0.22,
  obstacleGapMaxFactor: 0.38
};

class Car {
  constructor(x, y, width, height, color, laneIndex = 0) {
    this.x = x;
    this.y = y;
    this.width = width;
    this.height = height;
    this.color = color;
    this.laneIndex = laneIndex;
  }

  get hitbox() {
    const paddingX = this.width * 0.12;
    const paddingY = this.height * 0.08;

    return {
      x: this.x + paddingX,
      y: this.y + paddingY,
      width: this.width - paddingX * 2,
      height: this.height - paddingY * 2
    };
  }
}

class Game {
  constructor() {
    this.running = false;
    this.paused = false;
    this.gameOver = false;

    this.keys = {
      left: false,
      right: false,
      up: false,
      down: false
    };

    this.lastTime = 0;
    this.score = 0;
    this.baseSpeed = 115;
    this.speedGrowthPerLevel = 12;
    this.speedGrowthPerLevelSquared = 1.6;
    this.speed = this.baseSpeed;
    this.level = 1;

    this.roadStripeOffset = 0;
    this.starOffset = 0;

    this.gameWidth = 0;
    this.gameHeight = 0;
    this.roadX = 0;
    this.roadWidth = 0;
    this.laneCenters = [];
    this.playerY = 0;
    this.playerWidth = 0;
    this.playerHeight = 0;
    this.obstacleWidth = 0;
    this.obstacleHeight = 0;
    this.minObstacleGap = 0;
    this.maxObstacleGap = 0;
    this.laneMarkerWidth = 0;
    this.laneMarkerHeight = 0;
    this.laneMarkerGap = 0;

    this.player = new Car(0, 0, 44, 94, "#22c55e", 1);
    this.obstacles = [];
    this.palette = ["#ef4444", "#f59e0b", "#3b82f6", "#14b8a6", "#f97316", "#a855f7"];

    this.bindEvents();
    this.resizeToViewport();
    this.resetObstacles();
    this.showStartScreen();
    requestAnimationFrame((time) => this.loop(time));
  }

  updateDimensionsFromCanvas() {
    this.gameWidth = canvas.width;
    this.gameHeight = canvas.height;

    this.roadWidth = this.gameWidth * 0.64;
    this.roadX = (this.gameWidth - this.roadWidth) / 2;

    this.laneMarkerWidth = Math.max(6, this.gameWidth * 0.012);
    this.laneMarkerHeight = Math.max(26, this.gameHeight * 0.055);
    this.laneMarkerGap = Math.max(18, this.gameHeight * 0.038);

    this.playerWidth = this.roadWidth * 0.14;
    this.playerHeight = this.playerWidth * 2.1;
    this.obstacleWidth = this.playerWidth;
    this.obstacleHeight = this.playerHeight * 0.98;
    this.playerY = this.gameHeight - this.playerHeight - this.gameHeight * 0.06;

    this.minObstacleGap = this.gameHeight * CONFIG.obstacleGapMinFactor;
    this.maxObstacleGap = this.gameHeight * CONFIG.obstacleGapMaxFactor;
    this.laneCenters = this.computeLaneCenters();
  }

  resizeToViewport() {
    const canvasWrap = document.querySelector(".canvas-wrap");

    const verticalPadding = 24;
    const availableWidth = Math.max(canvasWrap ? canvasWrap.clientWidth - 10 : window.innerWidth - 30, 260);
    const availableHeight = Math.max(canvasWrap ? canvasWrap.clientHeight - 10 : window.innerHeight - verticalPadding, 320);
    const aspect = CONFIG.aspectWidth / CONFIG.aspectHeight;

    let displayWidth = Math.min(availableWidth, availableHeight * aspect);
    let displayHeight = displayWidth / aspect;

    const maxWidthOnLargeScreens = 1040;
    if (displayWidth > maxWidthOnLargeScreens) {
      displayWidth = maxWidthOnLargeScreens;
      displayHeight = displayWidth / aspect;
    }

    const previousLane = this.player.laneIndex;
    const previousPlayerYRatio = this.gameHeight > 0 ? this.player.y / this.gameHeight : 0.8;

    canvas.width = Math.floor(displayWidth);
    canvas.height = Math.floor(displayHeight);

    canvas.style.width = `${displayWidth}px`;
    canvas.style.height = `${displayHeight}px`;

    overlay.style.width = `${displayWidth}px`;
    overlay.style.height = `${displayHeight}px`;

    this.updateDimensionsFromCanvas();

    this.player.width = this.playerWidth;
    this.player.height = this.playerHeight;
    this.player.laneIndex = Math.min(CONFIG.laneCount - 1, Math.max(0, previousLane));
    this.player.x = this.getLaneX(this.player.laneIndex, this.player.width);
    this.player.y = this.running ? Math.min(this.playerY, this.gameHeight * previousPlayerYRatio) : this.playerY;

    if (this.obstacles.length > 0) {
      for (const obstacle of this.obstacles) {
        obstacle.width = this.obstacleWidth;
        obstacle.height = this.obstacleHeight;
        obstacle.laneIndex = Math.min(CONFIG.laneCount - 1, Math.max(0, obstacle.laneIndex));
        obstacle.x = this.getLaneX(obstacle.laneIndex, obstacle.width);
      }
    }
  }

  computeLaneCenters() {
    const laneWidth = this.roadWidth / CONFIG.laneCount;
    const centers = [];

    for (let i = 0; i < CONFIG.laneCount; i += 1) {
      centers.push(this.roadX + laneWidth * i + laneWidth / 2);
    }

    return centers;
  }

  getLaneX(laneIndex, width) {
    return this.laneCenters[laneIndex] - width / 2;
  }

  getRandomGap() {
    return this.minObstacleGap + Math.random() * (this.maxObstacleGap - this.minObstacleGap);
  }

  pickRandomLane(avoidLane = null) {
    let lane = Math.floor(Math.random() * CONFIG.laneCount);
    if (avoidLane !== null && CONFIG.laneCount > 1) {
      let retries = 4;
      while (lane === avoidLane && retries > 0) {
        lane = Math.floor(Math.random() * CONFIG.laneCount);
        retries -= 1;
      }
    }
    return lane;
  }

  resetObstacles() {
    this.obstacles = [];

    let currentY = -this.obstacleHeight;
    let previousLane = null;
    for (let i = 0; i < CONFIG.obstacleCount; i += 1) {
      const laneIndex = this.pickRandomLane(previousLane);
      const x = this.getLaneX(laneIndex, this.obstacleWidth);
      currentY -= this.getRandomGap() + this.obstacleHeight;
      const y = currentY;
      const color = this.palette[i % this.palette.length];
      this.obstacles.push(new Car(x, y, this.obstacleWidth, this.obstacleHeight, color, laneIndex));
      previousLane = laneIndex;
    }
  }

  getTopMostObstacleY() {
    if (this.obstacles.length === 0) {
      return -this.obstacleHeight;
    }
    let topMost = this.obstacles[0].y;
    for (const obstacle of this.obstacles) {
      if (obstacle.y < topMost) {
        topMost = obstacle.y;
      }
    }
    return topMost;
  }

  recycleObstacle(obstacle) {
    const topMostY = this.getTopMostObstacleY();
    const avoidLane = obstacle.laneIndex;
    obstacle.laneIndex = this.pickRandomLane(avoidLane);
    obstacle.x = this.getLaneX(obstacle.laneIndex, obstacle.width);
    obstacle.y = topMostY - this.getRandomGap() - obstacle.height;
    obstacle.color = this.palette[Math.floor(Math.random() * this.palette.length)];
  }

  bindEvents() {
    window.addEventListener("keydown", (event) => {
      const key = event.key.toLowerCase();

      if (key === " ") {
        event.preventDefault();
        if (!event.repeat) {
          if (!this.running) {
            this.start();
          } else {
            this.togglePause();
          }
        }
        return;
      }

      if (key === "arrowleft" || key === "a") {
        this.keys.left = true;
      }

      if (key === "arrowright" || key === "d") {
        this.keys.right = true;
      }

      if (key === "arrowup" || key === "w") {
        this.keys.up = true;
      }

      if (key === "arrowdown" || key === "s") {
        this.keys.down = true;
      }

      if (!this.running && key === "enter") {
        this.start();
      }
    });

    window.addEventListener("keyup", (event) => {
      const key = event.key.toLowerCase();

      if (key === "arrowleft" || key === "a") {
        this.keys.left = false;
      }

      if (key === "arrowright" || key === "d") {
        this.keys.right = false;
      }

      if (key === "arrowup" || key === "w") {
        this.keys.up = false;
      }

      if (key === "arrowdown" || key === "s") {
        this.keys.down = false;
      }
    });

    restartButton.addEventListener("click", () => {
      if (this.paused && this.running) {
        this.togglePause();
        return;
      }
      this.start();
    });

    window.addEventListener("resize", () => this.resizeToViewport());
    window.addEventListener("orientationchange", () => this.resizeToViewport());
  }

  showStartScreen() {
    this.gameOver = false;
    overlay.classList.remove("hidden");
    overlayTitle.textContent = "Obstacle Rush Racing Game";
    overlayText.textContent = "Use Left/Right/Up/Down (or WASD) to dodge traffic. Press Space to Start, Pause, and Continue.";
    restartButton.textContent = "Start Game";
  }

  showPauseScreen() {
    overlay.classList.remove("hidden");
    overlayTitle.textContent = "Paused";
    overlayText.textContent = "Press Space to Continue, or click Continue.";
    restartButton.textContent = "Continue";
  }

  showGameOverScreen() {
    overlay.classList.remove("hidden");
    overlayTitle.textContent = "Game Over";
    overlayText.textContent = `Final Score: ${Math.floor(this.score)} | Press Enter or click Restart.`;
    restartButton.textContent = "Restart";
  }

  togglePause() {
    if (!this.running) {
      return;
    }

    this.paused = !this.paused;

    if (this.paused) {
      this.showPauseScreen();
    } else {
      overlay.classList.add("hidden");
      this.lastTime = 0;
    }
  }

  start() {
    this.running = true;
    this.paused = false;
    this.gameOver = false;
    this.score = 0;
    this.speed = this.baseSpeed;
    this.level = 1;
    this.lastTime = 0;
    this.roadStripeOffset = 0;
    this.starOffset = 0;

    this.player.laneIndex = 1;
    this.player.width = this.playerWidth;
    this.player.height = this.playerHeight;
    this.player.x = this.getLaneX(this.player.laneIndex, this.player.width);
    this.player.y = this.playerY;

    this.resetObstacles();
    overlay.classList.add("hidden");
  }

  stop() {
    this.running = false;
    this.paused = false;
    this.gameOver = true;
    this.showGameOverScreen();
  }

  isColliding(a, b) {
    return (
      a.x < b.x + b.width &&
      a.x + a.width > b.x &&
      a.y < b.y + b.height &&
      a.y + a.height > b.y
    );
  }

  loop(time) {
    const deltaTime = this.lastTime === 0 ? 0 : (time - this.lastTime) / 1000;
    this.lastTime = time;

    // ===============================
    // APPLICATION STAGE
    // This stage handles user input, game rules, score updates,
    // collision detection, object spawning, and game state.
    // ===============================
    this.updateGameLogic(deltaTime);

    // ===============================
    // GEOMETRY STAGE
    // This stage calculates object positions, sizes, movement,
    // lane coordinates, boundaries, and transformations.
    // ===============================
    this.updateGeometry(deltaTime);

    // ===============================
    // RASTERIZATION STAGE
    // This stage draws pixels on the canvas using Canvas API methods
    // such as fillRect(), arc(), beginPath(), fillText(), etc.
    // ===============================
    this.render();

    requestAnimationFrame((newTime) => this.loop(newTime));
  }

  updateGameLogic(deltaTime) {
    if (!this.running || this.paused) {
      return;
    }

    // Score pace is tied to movement speed but intentionally slower for realism.
    this.score += deltaTime * (this.speed / 22);
    this.level = Math.floor(this.score / 100) + 1;

    // Start slow, then accelerate more aggressively as levels go up.
    const levelDelta = this.level - 1;
    this.speed =
      this.baseSpeed +
      levelDelta * this.speedGrowthPerLevel +
      levelDelta * levelDelta * this.speedGrowthPerLevelSquared;

    for (const obstacle of this.obstacles) {
      const playerHitbox = this.player.hitbox;
      const obstacleHitbox = obstacle.hitbox;

      if (this.isColliding(playerHitbox, obstacleHitbox)) {
        this.stop();
        break;
      }
    }
  }

  updateGeometry(deltaTime) {
    if (!this.running || this.paused) {
      return;
    }

    const horizontalSpeed = this.roadWidth * 0.85;
    const verticalSpeed = this.roadWidth * 0.78;
    if (this.keys.left) {
      this.player.x -= horizontalSpeed * deltaTime;
    }

    if (this.keys.right) {
      this.player.x += horizontalSpeed * deltaTime;
    }

    if (this.keys.up) {
      this.player.y -= verticalSpeed * deltaTime;
    }

    if (this.keys.down) {
      this.player.y += verticalSpeed * deltaTime;
    }

    const edgePadding = this.roadWidth * 0.04;
    const leftLimit = this.roadX + edgePadding;
    const rightLimit = this.roadX + this.roadWidth - this.player.width - edgePadding;
    this.player.x = Math.max(leftLimit, Math.min(rightLimit, this.player.x));

    const topLimit = this.gameHeight * 0.1;
    const bottomLimit = this.gameHeight - this.player.height - this.gameHeight * 0.04;
    this.player.y = Math.max(topLimit, Math.min(bottomLimit, this.player.y));

    // Keep lane index close to the current horizontal position for smoother random respawn behavior.
    let closestLane = 0;
    let closestDistance = Number.POSITIVE_INFINITY;
    for (let i = 0; i < this.laneCenters.length; i += 1) {
      const centerDistance = Math.abs((this.player.x + this.player.width / 2) - this.laneCenters[i]);
      if (centerDistance < closestDistance) {
        closestDistance = centerDistance;
        closestLane = i;
      }
    }
    this.player.laneIndex = closestLane;

    for (const obstacle of this.obstacles) {
      obstacle.y += this.speed * deltaTime;

      if (obstacle.y > this.gameHeight + obstacle.height + 14) {
        this.recycleObstacle(obstacle);
      }
    }

    this.roadStripeOffset += this.speed * deltaTime;
    this.starOffset += deltaTime * 18;
  }

  render() {
    ctx.clearRect(0, 0, this.gameWidth, this.gameHeight);

    this.drawBackground();
    this.drawRoad();
    this.drawRoadsideDecorations();

    for (const obstacle of this.obstacles) {
      this.drawCar(obstacle, false);
    }

    this.drawCar(this.player, true);
    this.drawHUD();
  }

  drawBackground() {
    const sky = ctx.createLinearGradient(0, 0, 0, this.gameHeight);
    sky.addColorStop(0, "#7dd3fc");
    sky.addColorStop(1, "#22d3ee");

    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, this.gameWidth, this.gameHeight);
  }

  drawRoad() {
    // Road base
    ctx.fillStyle = "#374151";
    ctx.fillRect(this.roadX, 0, this.roadWidth, this.gameHeight);

    // Road borders
    ctx.fillStyle = "#dbeafe";
    const borderW = Math.max(5, this.gameWidth * 0.01);
    ctx.fillRect(this.roadX, 0, borderW, this.gameHeight);
    ctx.fillRect(this.roadX + this.roadWidth - borderW, 0, borderW, this.gameHeight);

    // Animated lane markers for speed illusion
    const laneWidth = this.roadWidth / CONFIG.laneCount;
    ctx.fillStyle = "#fef08a";

    for (let lane = 1; lane < CONFIG.laneCount; lane += 1) {
      const x = this.roadX + laneWidth * lane - this.laneMarkerWidth / 2;

      for (let y = -this.laneMarkerHeight; y < this.gameHeight + this.laneMarkerHeight; y += this.laneMarkerHeight + this.laneMarkerGap) {
        const animatedY = (y + this.roadStripeOffset) % (this.gameHeight + this.laneMarkerHeight + this.laneMarkerGap) - this.laneMarkerHeight;
        ctx.fillRect(x, animatedY, this.laneMarkerWidth, this.laneMarkerHeight);
      }
    }
  }

  drawRoadsideDecorations() {
    // Grass strips
    ctx.fillStyle = "#16a34a";
    ctx.fillRect(0, 0, this.roadX, this.gameHeight);
    ctx.fillRect(this.roadX + this.roadWidth, 0, this.gameWidth - (this.roadX + this.roadWidth), this.gameHeight);

    
  }

  drawCar(car, isPlayer) {
    const { x, y, width, height, color } = car;

    // Car shadow
    ctx.fillStyle = "rgba(15, 23, 42, 0.25)";
    ctx.beginPath();
    ctx.ellipse(x + width / 2, y + height + 6, width * 0.4, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Main body
    ctx.fillStyle = color;
    this.roundRect(ctx, x, y, width, height, 12);
    ctx.fill();

    // Center stripe (only player)
    if (isPlayer) {
      ctx.fillStyle = "#dcfce7";
      this.roundRect(ctx, x + width * 0.42, y + 8, width * 0.16, height - 16, 6);
      ctx.fill();
    }

    // Windshield and rear window
    ctx.fillStyle = "#bfdbfe";
    this.roundRect(ctx, x + width * 0.2, y + 12, width * 0.6, height * 0.23, 6);
    ctx.fill();

    this.roundRect(ctx, x + width * 0.2, y + height * 0.58, width * 0.6, height * 0.22, 6);
    ctx.fill();

    // Wheels
    ctx.fillStyle = "#111827";
    ctx.fillRect(x - 4, y + 14, 6, 20);
    ctx.fillRect(x + width - 2, y + 14, 6, 20);
    ctx.fillRect(x - 4, y + height - 34, 6, 20);
    ctx.fillRect(x + width - 2, y + height - 34, 6, 20);

    // Headlights
    ctx.fillStyle = "#fef9c3";
    ctx.beginPath();
    ctx.arc(x + width * 0.25, y + 6, 4, 0, Math.PI * 2);
    ctx.arc(x + width * 0.75, y + 6, 4, 0, Math.PI * 2);
    ctx.fill();

    // Tail lights
    ctx.fillStyle = "#fda4af";
    ctx.beginPath();
    ctx.arc(x + width * 0.25, y + height - 6, 3.5, 0, Math.PI * 2);
    ctx.arc(x + width * 0.75, y + height - 6, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  drawHUD() {
    ctx.fillStyle = "rgba(15, 23, 42, 0.55)";
    const panelX = this.gameWidth * 0.028;
    const panelY = this.gameHeight * 0.018;
    const panelW = this.gameWidth * 0.33;
    const panelH = this.gameHeight * 0.1;
    const panelR = Math.max(10, this.gameWidth * 0.02);
    this.roundRect(ctx, panelX, panelY, panelW, panelH, panelR);
    ctx.fill();

    ctx.fillStyle = "#ffffff";
    ctx.font = `bold ${Math.max(16, this.gameWidth * 0.04)}px Trebuchet MS`;
    ctx.fillText(`Score: ${Math.floor(this.score)}`, panelX + panelW * 0.06, panelY + panelH * 0.42);
    ctx.font = `${Math.max(12, this.gameWidth * 0.03)}px Trebuchet MS`;
    ctx.fillText(`Level: ${this.level}`, panelX + panelW * 0.06, panelY + panelH * 0.78);
  }

  roundRect(context, x, y, width, height, radius) {
    context.beginPath();
    context.moveTo(x + radius, y);
    context.lineTo(x + width - radius, y);
    context.quadraticCurveTo(x + width, y, x + width, y + radius);
    context.lineTo(x + width, y + height - radius);
    context.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
    context.lineTo(x + radius, y + height);
    context.quadraticCurveTo(x, y + height, x, y + height - radius);
    context.lineTo(x, y + radius);
    context.quadraticCurveTo(x, y, x + radius, y);
    context.closePath();
  }
}

new Game();
