// Apple II Hi-Res 風 6色パレット
const PAL = {
  BLACK:  '#000000',
  WHITE:  '#ffffff',
  GREEN:  '#14f53c',
  PURPLE: '#d043e5',
  ORANGE: '#ff6a00',
  BLUE:   '#2890ff'
};

// 論理解像度（横向き・縦向きに応じて基準スケールを自動調整）
let logicalW = 280;
let logicalH = 192;
let pixelScale = 1;
let isPortrait = false;

// シーン状態管理
const STATE = {
  READY: 0,      // 構え・待機
  THROWING: 1,   // 投げるモーション
  FLYING: 2,     // フリスビー飛行中・犬が追走してジャンプキャッチ
  CATCH: 3,      // 空中キャッチ後の着地
  RETURNING: 4,  // フリスビーを咥えて戻る
  GIVE: 5        // 男に返す
};

let state = STATE.READY;
let stateTimer = 0;

// キャラクターとフリスビーの座標・パラメータ
let groundY = 148;
let man = { x: 24, y: 148, armPhase: 0 };
let dog = {
  x: 42, y: 152, z: 0,
  dir: 1, frame: 0,
  hasFrisbee: false, isJumping: false
};
let frisbee = {
  x: 0, y: 0, z: 0,
  startX: 0, targetX: 0,
  catchT: 0.84,
  progress: 0, duration: 56,
  visible: true
};

// 背景オブジェクト
let buildings = [];
let clouds = [];
let horizonY = 104;

// Apple II 風 5x7 ビットマップフォント（タイトル用）
const FONT_5X7 = {
  'F': ['11111','10000','10000','11110','10000','10000','10000'],
  'R': ['11110','10001','10001','11110','10100','10010','10001'],
  'I': ['01110','00100','00100','00100','00100','00100','01110'],
  'S': ['01111','10000','10000','01110','00001','00001','11110'],
  'B': ['11110','10001','10001','11110','10001','10001','11110'],
  'E': ['11111','10000','10000','11110','10000','10000','11111'],
  'N': ['10001','11001','10101','10011','10001','10001','10001'],
  'T': ['11111','00100','00100','00100','00100','00100','00100'],
  'H': ['10001','10001','10001','11111','10001','10001','10001'],
  'P': ['11110','10001','10001','11110','10000','10000','10000'],
  'A': ['01110','10001','10001','11111','10001','10001','10001'],
  'K': ['10001','10010','10100','11000','10100','10010','10001'],
  ' ': ['00000','00000','00000','00000','00000','00000','00000']
};

function setup() {
  createCanvas(windowWidth, windowHeight);
  noSmooth();
  updateResolution();
  initScene();
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  noSmooth();
  updateResolution();
  initScene();
}

function updateResolution() {
  isPortrait = height > width;

  if (isPortrait) {
    logicalW = 160;
    pixelScale = width / logicalW;
    logicalH = Math.ceil(height / pixelScale);
    horizonY = floor(logicalH * 0.48);
    groundY = floor(logicalH * 0.72);
  } else {
    logicalH = 192;
    pixelScale = height / logicalH;
    logicalW = Math.max(220, Math.ceil(width / pixelScale));
    horizonY = 104;
    groundY = 148;
  }
}

function initScene() {
  buildings = [];
  let bx = 0;
  randomSeed(42);
  while (bx < logicalW + 20) {
    let bw = floor(random(14, 26));
    let bh = floor(random(18, 46));
    let col = random() > 0.45 ? PAL.PURPLE : PAL.BLACK;
    let winCol = col === PAL.PURPLE ? PAL.WHITE : PAL.ORANGE;
    let windows = [];
    for (let wy = horizonY - bh + 4; wy < horizonY - 4; wy += 5) {
      for (let wx = bx + 3; wx < bx + bw - 3; wx += 4) {
        if (random() > 0.55) {
          windows.push({ x: wx, y: wy });
        }
      }
    }
    buildings.push({ x: bx, w: bw, h: bh, col: col, winCol: winCol, windows: windows });
    bx += bw - 1;
  }

  clouds = [
    { x: floor(logicalW * 0.18), y: floor(horizonY * 0.25), w: 26, h: 6 },
    { x: floor(logicalW * 0.62), y: floor(horizonY * 0.18), w: 32, h: 7 },
    { x: floor(logicalW * 0.80), y: floor(horizonY * 0.36), w: 18, h: 5 }
  ];

  resetCycle();
}

function resetCycle() {
  state = STATE.READY;
  stateTimer = 0;
  man.x = isPortrait ? 18 : 24;
  man.y = groundY;
  man.armPhase = 0;

  dog.x = man.x + 18;
  dog.y = groundY + 4;
  dog.z = 0;
  dog.dir = 1;
  dog.hasFrisbee = false;
  dog.isJumping = false;

  frisbee.visible = true;
  frisbee.x = man.x - 2;
  frisbee.y = man.y - 10;
  frisbee.z = 0;
}

function draw() {
  if (frameCount % 2 === 0) {
    updateLogic();
  }

  push();
  scale(pixelScale);
  noStroke();

  drawBackground();
  drawMan(floor(man.x), floor(man.y), man.armPhase);
  drawDog(floor(dog.x), floor(dog.y), floor(dog.z), dog.dir, dog.frame, dog.hasFrisbee, dog.isJumping);

  if (frisbee.visible && !dog.hasFrisbee) {
    drawFrisbee(floor(frisbee.x), floor(frisbee.y - frisbee.z));
  }

  drawTitle();
  drawScanlines();
  pop();
}

function updateLogic() {
  stateTimer++;

  // 雲をゆっくり流す
  if (stateTimer % 6 === 0) {
    for (let c of clouds) {
      c.x += 1;
      if (c.x > logicalW + 10) c.x = -c.w - 10;
    }
  }

  switch (state) {
    case STATE.READY:
      man.armPhase = 0;
      dog.dir = 1;
      dog.z = 0;
      dog.isJumping = false;
      if (stateTimer % 5 === 0) dog.frame = (dog.frame + 1) % 2;
      if (stateTimer > 28) {
        state = STATE.THROWING;
        stateTimer = 0;
      }
      break;

    case STATE.THROWING:
      if (stateTimer < 8) {
        man.armPhase = 1;
        frisbee.x = man.x - 5;
        frisbee.y = man.y - 12;
      } else {
        man.armPhase = 2;
        if (stateTimer === 8) {
          frisbee.startX = man.x + 8;
          let maxTargetX = logicalW - 14;
          let minTargetX = max(frisbee.startX + 60, floor(logicalW * 0.80));
          frisbee.targetX = floor(random(min(minTargetX, maxTargetX), maxTargetX));
          frisbee.catchT = 0.84;
          frisbee.progress = 0;
          frisbee.duration = floor(map(frisbee.targetX - frisbee.startX, 60, 350, 38, 76));
          state = STATE.FLYING;
          stateTimer = 0;
        }
      }
      break;

    case STATE.FLYING:
      if (stateTimer > 12) man.armPhase = 0;
      frisbee.progress++;
      let t = constrain(frisbee.progress / frisbee.duration, 0, 1);

      frisbee.x = lerp(frisbee.startX, frisbee.targetX, t);
      frisbee.z = sin(t * PI) * 26;
      frisbee.y = groundY;

      let catchFrisbeeX = lerp(frisbee.startX, frisbee.targetX, frisbee.catchT);
      let catchDogX = min(catchFrisbeeX - 10, logicalW - 22);
      let catchFrisbeeZ = sin(frisbee.catchT * PI) * 26;

      let runStartT = 4 / frisbee.duration;
      let runRatio = constrain((t - runStartT) / (frisbee.catchT - runStartT), 0, 1);

      dog.dir = 1;
      dog.x = lerp(man.x + 18, catchDogX, runRatio);

      if (runRatio > 0.76) {
        dog.isJumping = true;
        let jumpPhase = (runRatio - 0.76) / 0.24;
        dog.z = sin(jumpPhase * HALF_PI) * catchFrisbeeZ;
      } else {
        dog.isJumping = false;
        dog.z = 0;
        if (stateTimer % 3 === 0) dog.frame = (dog.frame + 1) % 2;
      }

      if (t >= frisbee.catchT) {
        dog.x = catchDogX;
        dog.z = catchFrisbeeZ;
        dog.hasFrisbee = true;
        frisbee.visible = false;
        state = STATE.CATCH;
        stateTimer = 0;
      }
      break;

    case STATE.CATCH:
      dog.dir = 1;
      if (dog.z > 0) {
        dog.x = min(dog.x + 1.2, logicalW - 16);
        dog.z = max(0, dog.z - 2.0);
        dog.isJumping = true;
      } else {
        dog.isJumping = false;
        if (stateTimer % 4 === 0) dog.frame = (dog.frame + 1) % 2;
      }

      if (dog.z === 0 && stateTimer > 14) {
        dog.dir = -1;
        state = STATE.RETURNING;
        stateTimer = 0;
      }
      break;

    case STATE.RETURNING:
      dog.dir = -1;
      dog.z = 0;
      dog.isJumping = false;
      dog.x -= isPortrait ? 1.8 : 2.2;
      if (stateTimer % 3 === 0) dog.frame = (dog.frame + 1) % 2;

      if (dog.x <= man.x + 14) {
        dog.x = man.x + 14;
        state = STATE.GIVE;
        stateTimer = 0;
      }
      break;

    case STATE.GIVE:
      dog.dir = -1;
      dog.frame = 0;
      if (stateTimer === 10) {
        dog.hasFrisbee = false;
        frisbee.visible = true;
        frisbee.x = man.x + 5;
        frisbee.y = man.y - 8;
        frisbee.z = 0;
      }
      if (stateTimer > 22) {
        dog.dir = 1;
        dog.x = man.x + 18;
        frisbee.x = man.x - 2;
        frisbee.y = man.y - 10;
        state = STATE.READY;
        stateTimer = 0;
      }
      break;
  }
}

// --- 描画関数群 ---

function drawBackground() {
  fill(PAL.BLUE);
  rect(0, 0, logicalW, horizonY);

  fill(PAL.WHITE);
  for (let c of clouds) {
    rect(c.x, c.y, c.w, c.h);
    rect(c.x + 4, c.y - 3, c.w - 8, 3);
  }

  for (let b of buildings) {
    fill(b.col);
    rect(b.x, horizonY - b.h, b.w, b.h);
    fill(PAL.BLACK);
    rect(b.x + b.w - 1, horizonY - b.h, 1, b.h);

    fill(b.winCol);
    for (let w of b.windows) {
      rect(w.x, w.y, 1, 2);
    }
  }

  fill(PAL.BLACK);
  rect(0, horizonY, logicalW, 1);

  fill(PAL.GREEN);
  rect(0, horizonY + 1, logicalW, logicalH - horizonY - 1);

  fill(PAL.BLACK);
  for (let gx = 12; gx < logicalW; gx += 37) {
    rect(gx, horizonY + 16, 2, 1);
    rect((gx + 19) % logicalW, groundY + 16, 3, 1);
  }
}

function drawMan(x, y, armPhase) {
  fill(PAL.BLACK);
  rect(x - 3, y + 7, 9, 2);

  fill(PAL.PURPLE);
  rect(x - 1, y - 2, 3, 8);
  rect(x + 2, y - 2, 3, 8);

  fill(PAL.BLACK);
  rect(x - 1, y + 6, 4, 2);
  rect(x + 3, y + 6, 4, 2);

  fill(PAL.WHITE);
  rect(x - 2, y - 11, 7, 9);

  fill(PAL.ORANGE);
  rect(x - 1, y - 17, 5, 5);

  fill(PAL.BLACK);
  rect(x - 2, y - 18, 6, 2);
  rect(x - 2, y - 16, 2, 3);

  fill(PAL.ORANGE);
  if (armPhase === 0) {
    rect(x + 1, y - 10, 2, 6);
  } else if (armPhase === 1) {
    rect(x - 5, y - 11, 4, 2);
  } else if (armPhase === 2) {
    rect(x + 5, y - 11, 5, 2);
  }
}

function drawDog(x, y, z, dir, frame, hasFrisbee, isJumping) {
  fill(PAL.BLACK);
  if (isJumping) {
    rect(x - 4, y + 4, 8, 2);
  } else {
    rect(x - 7, y + 4, 14, 2);
  }

  push();
  translate(x, y - z);
  scale(dir, 1);

  fill(PAL.WHITE);
  rect(-6, -4, 11, 5);
  rect(3, -8, 5, 5);
  rect(8, -6, 2, 3);

  fill(PAL.BLACK);
  rect(9, -6, 1, 1);
  rect(6, -7, 1, 1);

  fill(PAL.ORANGE);
  rect(3, -7, 2, 4);

  fill(PAL.PURPLE);
  rect(3, -4, 2, 3);

  fill(PAL.WHITE);
  if (isJumping || frame === 0) {
    rect(-8, -6, 2, 3);
  } else {
    rect(-9, -5, 3, 2);
  }

  fill(PAL.WHITE);
  if (isJumping) {
    rect(-9, -1, 3, 2);
    rect(-8, 1, 3, 2);
    rect(5, -1, 3, 2);
    rect(6, 1, 3, 2);
  } else if (frame === 0) {
    rect(-7, 1, 2, 3);
    rect(-4, 1, 2, 3);
    rect(3, 1, 2, 3);
    rect(6, 1, 2, 3);
  } else {
    rect(-5, 1, 2, 3);
    rect(-3, 1, 2, 3);
    rect(2, 1, 2, 3);
    rect(4, 1, 2, 3);
  }

  if (hasFrisbee) {
    fill(PAL.PURPLE);
    rect(7, -4, 8, 2);
    fill(PAL.ORANGE);
    rect(8, -4, 6, 2);
    fill(PAL.WHITE);
    rect(9, -4, 4, 1);
  }

  pop();
}

function drawFrisbee(x, y) {
  fill(PAL.PURPLE);
  rect(x - 1, y, 8, 2);
  fill(PAL.ORANGE);
  rect(x, y, 6, 2);
  fill(PAL.WHITE);
  rect(x + 1, y, 4, 1);
}

function drawTitle() {
  const titleStr = 'FRISBEE IN THE PARK';
  const charW = 5;
  const spacing = 1;
  const totalW = titleStr.length * (charW + spacing) - spacing;

  const margin = 8;
  const startX = max(margin, logicalW - totalW - margin);
  const startY = max(groundY + 18, logicalH - 13);

  drawPixelText(titleStr, startX + 1, startY + 1, PAL.BLACK);
  drawPixelText(titleStr, startX, startY, PAL.WHITE);
}

function drawPixelText(str, x, y, col) {
  fill(col);
  for (let i = 0; i < str.length; i++) {
    let ch = str[i];
    let glyph = FONT_5X7[ch];
    if (!glyph) continue;
    let cx = x + i * 6;
    for (let row = 0; row < 7; row++) {
      for (let colIdx = 0; colIdx < 5; colIdx++) {
        if (glyph[row][colIdx] === '1') {
          rect(cx + colIdx, y + row, 1, 1);
        }
      }
    }
  }
}

function drawScanlines() {
  fill(0, 0, 0, 28);
  for (let y = 0; y < logicalH; y += 2) {
    rect(0, y, logicalW, 1);
  }
}