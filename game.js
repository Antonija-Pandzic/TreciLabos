'use strict';
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

// Fiksne dimenzije canvasa (po zadatku).
const CANVAS_W = canvas.width;    // 1000
const CANVAS_H = canvas.height;   // 600

// Palica (pravokutnik); 
const PADDLE_W = 120;
const PADDLE_H = 14;
const PADDLE_SPEED = 7;         

// Loptica je kvadrat; 'speed' je modul vektora (vx, vy).
const BALL_SIZE   = 10;
const START_SPEED = 4.0;          // početna brzina
const MAX_SPEED   = 8.0;          // gornja granica (da ne postane preteško)
let   speed       = START_SPEED;  // trenutačna brzina (mijenja se na kutnom udarcu)

// Rešetka cigli 5 × 10, s propisanim razmacima.
const ROWS = 5, COLS = 10;
const BRICK_W = 70, BRICK_H = 20;
const GAP_X = 30, GAP_Y = 15;     // ≥30 px vodoravno, ≥15 px okomito (po PDF-u)


const BRICK_COLORS = [
  'rgb(153,51,0)',    // 1. red (smeđe)
  'rgb(255,0,0)',     // 2. red (crveno)
  'rgb(255,153,204)', // 3. red (ružičasto)
  'rgb(0,255,0)',     // 4. red (zeleno)
  'rgb(255,255,153)'  // 5. red (žuto)
];

//Centriranje rešetke po X-u.
const GRID_W   = COLS * BRICK_W + (COLS - 1) * GAP_X;
const GRID_H   = ROWS * BRICK_H + (ROWS - 1) * GAP_Y;
const GRID_LEFT = Math.round((CANVAS_W - GRID_W) / 2); 
const GRID_TOP  = 80; 

// Zastavice za lijevu/desnu tipku; kontrola toka (pauza/kraj/pobjeda).
let left = false, right = false;
let running = false;
let gameOver = false, win = false;

// Palica i loptica – položaj, dimenzije, brzine.
const paddle = { x: CANVAS_W/2 - PADDLE_W/2, y: CANVAS_H - 60, w: PADDLE_W, h: PADDLE_H };
const ball   = { x: 0, y: 0, vx: 0, vy: 0, s: BALL_SIZE };

// Polje svih cigli; bodovi; high-score u localStorage.
let bricks = [];
let score = 0;
const HS_KEY = 'breakout_highscore_v1';
let high = Number(localStorage.getItem(HS_KEY) || 0);


// Kreiram 50 cigli (5×10), pravilno raspoređenih sa zadanim razmacima i bojama.
function makeBricks() {
  const arr = [];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const x = GRID_LEFT + c * (BRICK_W + GAP_X);
      const y = GRID_TOP  + r * (BRICK_H + GAP_Y);
      arr.push({ x, y, w: BRICK_W, h: BRICK_H, alive: true, color: BRICK_COLORS[r] });
    }
  }
  return arr;
}


// Lopticu postavljam iznad sredine palice i postavljam joj smjer 45° lijevo/desno.
function resetBallOnPaddle() {
  ball.x = paddle.x + paddle.w/2 - ball.s/2;
  ball.y = paddle.y - ball.s - 1;
  const dir = Math.random() < 0.5 ? -1 : 1; // lijevo ili desno
  ball.vx = speed * dir * Math.cos(Math.PI / 4); // cos(45°)
  ball.vy = -speed * Math.sin(Math.PI / 4);      // -sin(45°) (prema gore)
}

// Vraćam igru u početno stanje.
function resetGame() {
  score = 0; gameOver = false; win = false;
  speed = START_SPEED;                 // vraćam na početnu brzinu
  bricks = makeBricks();               // ponovo stvaram cigle
  paddle.x = CANVAS_W/2 - PADDLE_W/2;  // centriram palicu
  resetBallOnPaddle();                 // loptica na palicu
  running = false;                     // čekam tipku SPACE
}
resetGame();


// Strelice ili A/D za kretanje. SPACE pokreće/pauzira; nakon kraja SPACE resetira.
addEventListener('keydown', (e) => {
  if (e.code === 'ArrowLeft'  || e.key === 'a' || e.key === 'A') left  = true;
  if (e.code === 'ArrowRight' || e.key === 'd' || e.key === 'D') right = true;
  if (e.code === 'Space') {
    if (gameOver || win) resetGame();
    else running = !running;
  }
});
addEventListener('keyup', (e) => {
  if (e.code === 'ArrowLeft'  || e.key === 'a' || e.key === 'A') left  = false;
  if (e.code === 'ArrowRight' || e.key === 'd' || e.key === 'D') right = false;
});


/*
 * Crta pravokutnik s "3D" efektom ruba: svjetlija linija gore/lijevo,
 * tamnija dolje/desno. 
 */
function drawRect3D(x, y, w, h, fill) {
  // tijelo
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w, h);

  // iz fill boje dobijem svjetliju i tamniju nijansu
  const m = ctx.fillStyle.match(/rgb\((\d+),\s*(\d+),\s*(\d+)\)/);
  let r = 255, g = 255, b = 255;
  if (m) { r = +m[1]; g = +m[2]; b = +m[3]; }
  const dark  = `rgb(${Math.max(0,   r-60)}, ${Math.max(0,   g-60)}, ${Math.max(0,   b-60)})`;
  const light = `rgb(${Math.min(255, r+60)}, ${Math.min(255, g+60)}, ${Math.min(255, b+60)})`;

  // gornja + lijeva (svijetlo)
  ctx.beginPath();
  ctx.moveTo(x, y+h); ctx.lineTo(x, y); ctx.lineTo(x+w, y);
  ctx.strokeStyle = light; ctx.stroke();

  // desna + donja (tamno)
  ctx.beginPath();
  ctx.moveTo(x+w, y); ctx.lineTo(x+w, y+h); ctx.lineTo(x, y+h);
  ctx.strokeStyle = dark; ctx.stroke();
}

// Brišem cijeli canvas.
function clear() { ctx.clearRect(0, 0, CANVAS_W, CANVAS_H); }

// Score (lijevo gore 20,20) i Best (desno gore, 100 px od ruba, 20).
function drawHUD() {
  ctx.textBaseline = 'top';
  ctx.font = '16px Helvetica, Verdana';

  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`Score: ${score}`, 20, 20);

  ctx.textAlign = 'right';
  ctx.fillText(`Best: ${high}`, CANVAS_W - 100, 20);
}

// Startni ekran.
function drawStartScreen() {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 36px Helvetica, Verdana';
  ctx.fillText('BREAKOUT', CANVAS_W/2, CANVAS_H/2);
  ctx.font = 'italic bold 18px Helvetica, Verdana';
  ctx.fillText('Press SPACE to begin', CANVAS_W/2, CANVAS_H/2 + 44);
}

// Završne poruke (centirano): GAME OVER ili YOU WIN 
function drawEndScreen(text) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgb(255,208,0)';
  ctx.font = 'bold 40px Helvetica, Verdana';
  ctx.fillText(text, CANVAS_W/2, CANVAS_H/2);
}

// kolizija pravokutnik–pravokutnik.
function rectIntersect(ax, ay, aw, ah, bx, by, bw, bh) {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

function update() {
  if (!running || gameOver || win) return;

  // Palica: lijevo/desno + zadrži unutar canvasa (margina 10 px)
  if (left)  paddle.x -= PADDLE_SPEED;
  if (right) paddle.x += PADDLE_SPEED;
  paddle.x = Math.max(10, Math.min(CANVAS_W - paddle.w - 10, paddle.x));

  // Loptica: primijeni brzinu (vx, vy)
  ball.x += ball.vx;
  ball.y += ball.vy;

  // Odrazi o rubove canvasa (gore/lijevo/desno).
  if (ball.x <= 0)                  { ball.x = 0;                 ball.vx *= -1; }
  if (ball.x + ball.s >= CANVAS_W)  { ball.x = CANVAS_W - ball.s; ball.vx *= -1; }
  if (ball.y <= 0)                  { ball.y = 0;                 ball.vy *= -1; }

  // Odraz o palicu – kut ovisi o mjestu udara na palici (kontrola smjera).
  if (rectIntersect(ball.x, ball.y, ball.s, ball.s, paddle.x, paddle.y, paddle.w, paddle.h)) {
    ball.y = paddle.y - ball.s - 1;                           
    const hit   = (ball.x + ball.s/2 - paddle.x) / paddle.w;  
    const angle = (Math.PI * 0.25) + hit * (Math.PI * 0.5);   
    ball.vx =  speed * Math.cos(angle);
    ball.vy = -speed * Math.sin(angle);
  }

  // Dno = GAME OVER (spremam high-score ako je oboren).
  if (ball.y > CANVAS_H) {
    gameOver = true;
    running = false;
    if (score > high) {
      high = score;
      localStorage.setItem(HS_KEY, String(high));
    }
  }

  // Cigle: sudar → uklanjam ciglu, +1 bod, odredim odraz, po potrebi ubrzavam na "kutu".
  for (const b of bricks) {
    if (!b.alive) continue;

    if (rectIntersect(ball.x, ball.y, ball.s, ball.s, b.x, b.y, b.w, b.h)) {
      b.alive = false;       // cigla nestaje
      score += 1;            // 1 bod

      // Odredim koji smjer invertirati prema većem preklapanju.
      const overlapX = (ball.x + ball.s/2) - (b.x + b.w/2);
      const overlapY = (ball.y + ball.s/2) - (b.y + b.h/2);
      const ax = Math.abs(overlapX), ay = Math.abs(overlapY);

      if (ax > ay) ball.vx *= -1;   
      else         ball.vy *= -1;  

      // Kutni udarac: kad su preklapanja po X i Y vrlo slična → blago ubrzajem.
      const cornerHit = Math.abs(ax - ay) < 4; 
      if (cornerHit) {
        speed = Math.min(MAX_SPEED, speed * 1.08); 
        // Normaliziram vektor (vx,vy) na novu duljinu = 'speed'.
        const len = Math.hypot(ball.vx, ball.vy) || 1;
        ball.vx = (ball.vx / len) * speed;
        ball.vy = (ball.vy / len) * speed;
      }

      break; 
    }
  }

  // Pobjeda ako su sve cigle uklonjene.
  if (bricks.every(b => !b.alive)) {
    win = true; running = false;
    if (score > high) {
      high = score;
      localStorage.setItem(HS_KEY, String(high));
    }
  }
}


// Crtam sve objekte i tekstove u ispravnom redoslijedu.
function render() {
  clear();

  // cigle (samo žive)
  for (const b of bricks) {
    if (!b.alive) continue;
    drawRect3D(b.x, b.y, b.w, b.h, b.color);
  }

  // palica i loptica
  drawRect3D(paddle.x, paddle.y, paddle.w, paddle.h, 'rgb(240,240,240)');
  drawRect3D(ball.x, ball.y, ball.s, ball.s, 'rgb(255,255,255)');

  // Rezultati + start/finish poruke
  drawHUD();
  if (!running && !gameOver && !win) drawStartScreen();
  if (gameOver) drawEndScreen('GAME OVER');
  if (win)      drawEndScreen('YOU WIN!');
}

function loop() {
  update();
  render();
  requestAnimationFrame(loop);
}
loop();
