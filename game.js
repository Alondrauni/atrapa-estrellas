// =====================================================
//  CATCH STARS - Juego móvil en HTML5 Canvas
//  Estados: menu, instrucciones, records, jugando,
//           pausa, gameover, victoria
// =====================================================

// ===== CONFIGURACIÓN BÁSICA =====
const canvas = document.getElementById("juego");
const ctx = canvas.getContext("2d");

let estado = "menu";
let botones = [];   // botones visibles en la pantalla actual
let tiempo = 0;     // segundos transcurridos (animaciones)

// Paleta de colores de todo el juego
const COLOR = {
  fondoArriba: "#0b1026",
  fondoAbajo: "#3a1c71",
  amarillo: "#ffd93d",
  naranja: "#ff9f1c",
  rosa: "#ff6bcb",
  cian: "#4de1ff",
  blanco: "#ffffff",
};
const FUENTE = "Fredoka, Arial, sans-serif";

// Reglas de progresión
// 1 estrella = 1 punto, así que "puntos" y "estrellas" son lo mismo
const PUNTOS_NIVEL = 50;   // cada cuántas estrellas sube el nivel
const META_PUNTOS = 200;   // estrellas necesarias para ganar
const MAX_VIDAS = 5;       // vidas al empezar (y máximo posible)

// ===== PERSISTENCIA (localStorage) =====
// Guarda récords, nombre del jugador y preferencia de sonido
function leer(clave, porDefecto) {
  try {
    const v = localStorage.getItem(clave);
    return v === null ? porDefecto : JSON.parse(v);
  } catch (e) {
    return porDefecto;
  }
}
function guardar(clave, valor) {
  try {
    localStorage.setItem(clave, JSON.stringify(valor));
  } catch (e) {
    // Si el almacenamiento falla, el juego sigue funcionando
  }
}

let records = leer("records", []);       // [{nombre, puntos}, ...] top 5
let nombreJugador = leer("nombre", "");
let silenciado = leer("silenciado", false);
let highScore = records.length ? records[0].puntos : 0;

// ===== PANTALLA NÍTIDA (alta resolución) =====
let W, H;
function ajustarPantalla() {
  const dpr = window.devicePixelRatio || 1;
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  crearEstrellasFondo();
  jugador.ancho = Math.min(110, W * 0.28);
  jugador.y = H - jugador.alto - 50;
  jugador.x = Math.max(0, Math.min(W - jugador.ancho, jugador.x));
}

// ===== AUDIO (Web Audio API: sonidos generados por código) =====
let audioCtx = null;

function iniciarAudio() {
  if (!audioCtx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) audioCtx = new AC();
  }
  if (audioCtx && audioCtx.state === "suspended") audioCtx.resume();
}

// Reproduce un tono: frecuencia, duración, tipo de onda, volumen, retraso, variación
function tono(freq, dur, tipo = "sine", vol = 0.15, inicio = 0, variacion = 0) {
  if (!audioCtx || silenciado) return;
  const t = audioCtx.currentTime + inicio;
  const osc = audioCtx.createOscillator();
  const gan = audioCtx.createGain();
  osc.type = tipo;
  osc.frequency.setValueAtTime(freq, t);
  if (variacion) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + variacion), t + dur);
  }
  gan.gain.setValueAtTime(vol, t);
  gan.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(gan);
  gan.connect(audioCtx.destination);
  osc.start(t);
  osc.stop(t + dur);
}

const sfx = {
  punto() {
    tono(660, 0.1, "triangle", 0.18);
    tono(990, 0.15, "triangle", 0.18, 0.07);
  },
  bomba() {
    tono(180, 0.4, "sawtooth", 0.2, 0, -120);
  },
  vida() {
    [523, 659, 784].forEach((f, i) => tono(f, 0.14, "sine", 0.2, i * 0.08));
  },
  derrota() {
    [392, 330, 262, 196].forEach((f, i) => tono(f, 0.3, "triangle", 0.2, i * 0.22));
  },
  victoria() {
    [523, 659, 784, 1047, 1319].forEach((f, i) => tono(f, 0.28, "triangle", 0.2, i * 0.14));
  },
};

// Música de fondo: una melodía corta que se repite
const melodia = [523, 659, 784, 659, 587, 698, 880, 698, 523, 659, 784, 1047, 988, 784, 659, 784];
let pasoMusica = 0;
setInterval(() => {
  // No suena si está silenciado, en pausa o con la pestaña oculta
  if (!audioCtx || silenciado || document.hidden || estado === "pausa") return;
  const f = melodia[pasoMusica % melodia.length];
  tono(f, 0.25, "triangle", 0.04);
  if (pasoMusica % 4 === 0) tono(f / 4, 0.5, "sine", 0.06);
  pasoMusica++;
}, 240);

function alternarSilencio() {
  silenciado = !silenciado;
  guardar("silenciado", silenciado);
}

// ===== CICLO DE VIDA: pausar si se minimiza o cambia de pestaña =====
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    if (estado === "jugando") estado = "pausa";
    if (audioCtx && audioCtx.state === "running") audioCtx.suspend();
  } else {
    if (audioCtx) audioCtx.resume();
  }
});

// ===== FONDO ANIMADO =====
let estrellasFondo = [];
function crearEstrellasFondo() {
  estrellasFondo = [];
  for (let i = 0; i < 90; i++) {
    estrellasFondo.push({
      x: Math.random() * W,
      y: Math.random() * H,
      r: Math.random() * 1.8 + 0.4,
      vel: Math.random() * 18 + 6,
      fase: Math.random() * Math.PI * 2,
    });
  }
}

function dibujarFondo(dt) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, COLOR.fondoArriba);
  g.addColorStop(1, COLOR.fondoAbajo);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  for (const e of estrellasFondo) {
    e.y += e.vel * dt;
    if (e.y > H) { e.y = -5; e.x = Math.random() * W; }
    ctx.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(tiempo * 2 + e.fase));
    ctx.fillStyle = COLOR.blanco;
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// ===== FIGURAS DIBUJADAS POR CÓDIGO =====
function dibujarEstrella(cx, cy, radio, rotacion) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rotacion);
  ctx.shadowColor = COLOR.amarillo;
  ctx.shadowBlur = radio * 0.8;
  const g = ctx.createLinearGradient(0, -radio, 0, radio);
  g.addColorStop(0, "#fff3a0");
  g.addColorStop(1, COLOR.naranja);
  ctx.fillStyle = g;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? radio : radio * 0.45;
    const ang = (Math.PI / 5) * i - Math.PI / 2;
    ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function dibujarBomba(cx, cy, radio) {
  ctx.save();
  ctx.shadowColor = COLOR.rosa;
  ctx.shadowBlur = radio * 0.6;
  const g = ctx.createRadialGradient(cx - radio * 0.3, cy - radio * 0.3, radio * 0.1, cx, cy, radio);
  g.addColorStop(0, "#5b5b7a");
  g.addColorStop(1, "#14142b");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, radio, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = "#c9a66b";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx + radio * 0.4, cy - radio * 0.8);
  ctx.quadraticCurveTo(cx + radio * 0.8, cy - radio * 1.3, cx + radio * 1.1, cy - radio * 1.1);
  ctx.stroke();

  ctx.fillStyle = Math.sin(tiempo * 12) > 0 ? COLOR.amarillo : COLOR.rosa;
  ctx.beginPath();
  ctx.arc(cx + radio * 1.1, cy - radio * 1.1, 4, 0, Math.PI * 2);
  ctx.fill();
}

function rectRedondeado(x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function tarjeta(x, y, w, h, r = 24) {
  ctx.fillStyle = "rgba(255,255,255,0.10)";
  rectRedondeado(x, y, w, h, r);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.25)";
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

// ===== PUNTERO (mouse o dedo) =====
const puntero = { x: -1, y: -1, presionado: false };

function dentro(b, px, py) {
  return px >= b.x && px <= b.x + b.ancho && py >= b.y && py <= b.y + b.alto;
}

canvas.addEventListener("pointermove", (e) => {
  puntero.x = e.clientX;
  puntero.y = e.clientY;
  moverJugador(e.clientX);
});
canvas.addEventListener("pointerdown", (e) => {
  iniciarAudio(); // los navegadores exigen un toque para activar el audio
  puntero.x = e.clientX;
  puntero.y = e.clientY;
  puntero.presionado = true;
  moverJugador(e.clientX);
});
canvas.addEventListener("pointerup", (e) => {
  puntero.presionado = false;
  for (const b of botones) {
    if (dentro(b, e.clientX, e.clientY)) {
      b.accion();
      break;
    }
  }
});

// ===== BOTONES =====
function dibujarBoton(texto, x, y, ancho, alto, accion, c1 = COLOR.amarillo, c2 = COLOR.naranja) {
  const b = { x, y, ancho, alto, accion };
  const encima = dentro(b, puntero.x, puntero.y);
  const hundido = encima && puntero.presionado;
  const desp = hundido ? 4 : 0;

  ctx.fillStyle = "rgba(0,0,0,0.35)";
  rectRedondeado(x, y + 6, ancho, alto, alto / 2);
  ctx.fill();

  ctx.save();
  ctx.shadowColor = c1;
  ctx.shadowBlur = encima ? 28 : 14;
  const g = ctx.createLinearGradient(0, y, 0, y + alto);
  g.addColorStop(0, c1);
  g.addColorStop(1, c2);
  ctx.fillStyle = g;
  rectRedondeado(x, y + desp, ancho, alto, alto / 2);
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = "rgba(255,255,255,0.25)";
  rectRedondeado(x + 10, y + desp + 5, ancho - 20, alto * 0.35, alto / 4);
  ctx.fill();

  ctx.fillStyle = COLOR.fondoArriba;
  ctx.font = `700 ${Math.min(26, alto * 0.45)}px ${FUENTE}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(texto, x + ancho / 2, y + alto / 2 + desp + 1);

  botones.push(b);
}


// =====================================================
//  PARTE 2: JUGADOR, OBJETOS, PANTALLAS Y BUCLE PRINCIPAL
// =====================================================

// ===== ESTADO DE LA PARTIDA =====
const jugador = { x: 0, y: 0, ancho: 110, alto: 48 };  // la cesta azul
let puntos = 0;
let vidas = MAX_VIDAS;
let nivel = 1;
let objetos = [];      // estrellas, bombas y corazones que caen
let efectos = [];      // textos flotantes (+1, -1 vida...)
let spawnTimer = 0;    // cuenta regresiva para crear el próximo objeto
let bannerNivel = 0;   // segundos que falta mostrar "¡Nivel N!"
let destello = 0;      // destello rosa al chocar con una bomba
let nuevoRecord = false;
let chispas = [];     // estrellitas que saltan al subir de nivel

// ===== FIGURAS EXTRA =====
function dibujarCorazon(cx, cy, r) {
  ctx.save();
  ctx.shadowColor = COLOR.rosa;
  ctx.shadowBlur = r * 0.8;
  const g = ctx.createLinearGradient(0, cy - r, 0, cy + r);
  g.addColorStop(0, "#ff9ddf");
  g.addColorStop(1, COLOR.rosa);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(cx, cy + r * 0.9);
  ctx.bezierCurveTo(cx + r * 1.4, cy + r * 0.1, cx + r * 0.7, cy - r * 1.0, cx, cy - r * 0.35);
  ctx.bezierCurveTo(cx - r * 0.7, cy - r * 1.0, cx - r * 1.4, cy + r * 0.1, cx, cy + r * 0.9);
  ctx.fill();
  ctx.restore();
}

// La cesta azul que recoge las estrellas
function dibujarCesta(x, y, w, h) {
  ctx.save();
  ctx.shadowColor = COLOR.cian;
  ctx.shadowBlur = 18;
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, "#4de1ff");
  g.addColorStop(1, "#2563eb");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x + w * 0.04, y + h * 0.2);
  ctx.lineTo(x + w * 0.96, y + h * 0.2);
  ctx.lineTo(x + w * 0.82, y + h);
  ctx.lineTo(x + w * 0.18, y + h);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // tejido de la cesta
  ctx.strokeStyle = "rgba(255,255,255,0.28)";
  ctx.lineWidth = 2;
  for (let i = 1; i < 5; i++) {
    const fx = x + (w * i) / 5;
    ctx.beginPath();
    ctx.moveTo(fx, y + h * 0.25);
    ctx.lineTo(x + w * 0.18 + (w * 0.64 * i) / 5, y + h);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(x + w * 0.1, y + h * 0.6);
  ctx.lineTo(x + w * 0.9, y + h * 0.6);
  ctx.stroke();

  // borde superior
  ctx.fillStyle = "#9bf0ff";
  rectRedondeado(x, y, w, h * 0.28, h * 0.14);
  ctx.fill();
}

// Texto con un solo llamado (alineación, tamaño y color)
function texto(t, x, y, tam, color, alin = "center", peso = 700, maxW) {
  ctx.fillStyle = color;
  ctx.font = `${peso} ${tam}px ${FUENTE}`;
  ctx.textAlign = alin;
  ctx.textBaseline = "middle";
  if (maxW) ctx.fillText(t, x, y, maxW);
  else ctx.fillText(t, x, y);
}

// ===== CONTROL DE LA CESTA =====
function moverJugador(px) {
  if (estado !== "jugando") return;
  jugador.x = Math.max(0, Math.min(W - jugador.ancho, px - jugador.ancho / 2));
}

// Teclado (solo para probar en computador)
window.addEventListener("keydown", (e) => {
  if (estado !== "jugando") return;
  if (e.key === "ArrowLeft") moverJugador(jugador.x + jugador.ancho / 2 - 40);
  if (e.key === "ArrowRight") moverJugador(jugador.x + jugador.ancho / 2 + 40);
});

// ===== FLUJO DE LA PARTIDA =====
// Ventana para pedir el nombre (estilo del juego, en lugar del prompt del navegador)
let dialogoNombre = null;
function pedirNombre(alTerminar) {
  if (dialogoNombre) return;
  if (!document.getElementById("estilo-nombre")) {
    const st = document.createElement("style");
    st.id = "estilo-nombre";
    st.textContent = `
      .nombre-fondo{position:fixed;inset:0;z-index:10;display:flex;align-items:center;justify-content:center;
        padding:20px;background:rgba(11,16,38,.72);backdrop-filter:blur(6px);
        font-family:Fredoka,Arial,sans-serif;animation:nombre-entra .25s ease-out}
      .nombre-tarjeta{width:min(340px,100%);text-align:center;padding:26px 24px;border-radius:28px;color:#fff;
        background:linear-gradient(160deg,rgba(255,255,255,.16),rgba(255,255,255,.06));
        border:1.5px solid rgba(255,255,255,.28);
        box-shadow:0 0 40px rgba(77,225,255,.25),0 20px 50px rgba(0,0,0,.45)}
      .nombre-estrella{font-size:46px;line-height:1;color:#ffd93d;text-shadow:0 0 18px #ff9f1c;margin-bottom:6px}
      .nombre-tarjeta h2{font-size:30px;font-weight:700;color:#ffd93d;text-shadow:0 0 18px rgba(255,159,28,.8);margin-bottom:4px}
      .nombre-tarjeta p{font-size:18px;color:rgba(255,255,255,.8);margin-bottom:18px}
      .nombre-input{width:100%;padding:14px 18px;font:600 20px Fredoka,Arial,sans-serif;text-align:center;color:#fff;
        background:rgba(0,0,0,.28);border:2px solid rgba(255,255,255,.3);border-radius:999px;outline:none;
        margin-bottom:18px;transition:border-color .2s,box-shadow .2s}
      .nombre-input::placeholder{color:rgba(255,255,255,.45)}
      .nombre-input:focus{border-color:#4de1ff;box-shadow:0 0 18px rgba(77,225,255,.55)}
      .nombre-boton{width:100%;padding:14px;font:700 22px Fredoka,Arial,sans-serif;color:#0b1026;border:none;
        border-radius:999px;cursor:pointer;background:linear-gradient(#ffd93d,#ff9f1c);
        box-shadow:0 6px 0 rgba(0,0,0,.35),0 0 20px rgba(255,217,61,.55)}
      .nombre-boton:active{transform:translateY(4px);box-shadow:0 2px 0 rgba(0,0,0,.35),0 0 20px rgba(255,217,61,.55)}
      @keyframes nombre-entra{from{opacity:0}to{opacity:1}}`;
    document.head.appendChild(st);
  }
  const fondo = document.createElement("div");
  fondo.className = "nombre-fondo";
  fondo.innerHTML =
    '<div class="nombre-tarjeta">' +
    '<div class="nombre-estrella">★</div>' +
    '<h2>' + (nombreJugador ? "¡Hola de nuevo!" : "¡Bienvenido!") + '</h2>' +
    '<p>' + (nombreJugador ? "Confirma tu nombre o escribe otro" : "¿Cómo te llamas?") + '</p>' +
    '<input class="nombre-input" type="text" maxlength="12" placeholder="Tu nombre" autocomplete="off" spellcheck="false">' +
    '<button class="nombre-boton" type="button">¡A jugar!</button>' +
    '</div>';
  document.body.appendChild(fondo);
  dialogoNombre = fondo;

  const input = fondo.querySelector("input");
  const boton = fondo.querySelector("button");
  input.value = nombreJugador;           // muestra el último nombre usado

  // Nombre tal como quedaría guardado
  function nombreEscrito() {
    return input.value.trim().slice(0, 12).trim() || "Jugador";
  }
  function cerrar() {
    fondo.remove();
    dialogoNombre = null;
  }
  function confirmar() {
    nombreJugador = nombreEscrito();
    guardar("nombre", nombreJugador);
    iniciarAudio();                      // el toque en el botón también activa el sonido
    cerrar();
    alTerminar();
  }
  boton.addEventListener("click", confirmar);
  input.addEventListener("keydown", (e) => { if (e.key === "Enter") confirmar(); });
  // Tocar fuera de la tarjeta cierra la ventana (solo si ya hay un nombre guardado)
  fondo.addEventListener("click", (e) => { if (e.target === fondo && nombreJugador) cerrar(); });
  setTimeout(() => { input.focus(); input.select(); }, 60);
}

function iniciarPartida() {
  // La primera vez pide el nombre y luego empieza
  if (!nombreJugador) {
    pedirNombre(empezarPartida);
    return;
  }
  empezarPartida();
}

function empezarPartida() {
  puntos = 0;
  vidas = MAX_VIDAS;
  nivel = 1;
  objetos = [];
  efectos = [];
  chispas = [];
  spawnTimer = 0.4;
  bannerNivel = 0;
  destello = 0;
  nuevoRecord = false;
  jugador.x = W / 2 - jugador.ancho / 2;
  estado = "jugando";
}

// Nivel alcanzado de un récord (los récords viejos no lo traen guardado)
function nivelDe(r) {
  return r.nivel || Math.floor(r.puntos / PUNTOS_NIVEL) + 1;
}

function guardarRecord() {
  if (puntos <= 0) return;
  const anterior = highScore;
  records.push({ nombre: nombreJugador, puntos: puntos, nivel: nivel });
  records.sort((a, b) => b.puntos - a.puntos);
  records = records.slice(0, 5);
  guardar("records", records);
  highScore = records[0].puntos;
  nuevoRecord = puntos > anterior;
}

function terminarPartida(gano) {
  if (gano) nivel = Math.floor(puntos / PUNTOS_NIVEL) + 1;  // al ganar se llega al último nivel
  guardarRecord();
  estado = gano ? "victoria" : "gameover";
  if (gano) sfx.victoria();
  else sfx.derrota();
}

// ===== OBJETOS QUE CAEN =====
function crearObjeto() {
  const k = Math.min(1.2, Math.max(0.8, W / 400));      // escala según pantalla
  const esc = Math.min(1.4, Math.max(0.8, H / 700));
  const azar = Math.random();
  const probBomba = Math.min(0.42, 0.24 + 0.05 * (nivel - 1)); // más bombas por nivel
  let tipo = "estrella";
  if (azar < probBomba) tipo = "bomba";
  else if (vidas < MAX_VIDAS && azar < probBomba + 0.05) tipo = "vida";

  const r = (tipo === "estrella" ? 22 : tipo === "bomba" ? 20 : 17) * k;
  objetos.push({
    tipo,
    r,
    x: r + Math.random() * (W - r * 2),
    y: -r * 2,
    vel: (270 + 70 * (nivel - 1)) * esc * (0.85 + Math.random() * 0.3), // más rápido por nivel
    rot: Math.random() * Math.PI,
    giro: (Math.random() - 0.5) * 3,
  });
}

// Colisión círculo (objeto) contra rectángulo (cesta)
function colisiona(o) {
  const nx = Math.max(jugador.x, Math.min(o.x, jugador.x + jugador.ancho));
  const ny = Math.max(jugador.y, Math.min(o.y, jugador.y + jugador.alto));
  const dx = o.x - nx;
  const dy = o.y - ny;
  return dx * dx + dy * dy < o.r * o.r;
}

// Sonido de subir de nivel (arpegio corto)
sfx.nivel = function () {
  [523, 659, 784, 1047].forEach((f, i) => tono(f, 0.18, "triangle", 0.2, i * 0.07));
};

// Lluvia de estrellitas al subir de nivel
function lanzarChispas() {
  chispas = [];
  for (let i = 0; i < 30; i++) {
    const ang = Math.random() * Math.PI * 2;
    const vel = 120 + Math.random() * 280;
    chispas.push({
      x: W / 2, y: H * 0.34,
      vx: Math.cos(ang) * vel, vy: Math.sin(ang) * vel - 80,
      r: 5 + Math.random() * 8, rot: Math.random() * 6, vida: 1.1,
    });
  }
}

function efecto(t, x, y, color) {
  efectos.push({ t, x, y, color, vida: 0.8 });
}

function recoger(o) {
  if (o.tipo === "estrella") {
    puntos++;
    sfx.punto();
    efecto("+1", o.x, jugador.y - 10, COLOR.amarillo);
    if (puntos >= META_PUNTOS) {
      terminarPartida(true);
    } else if (puntos % PUNTOS_NIVEL === 0) {
      nivel = Math.floor(puntos / PUNTOS_NIVEL) + 1;
      bannerNivel = 2.0;
      lanzarChispas();
      sfx.nivel();
    }
  } else if (o.tipo === "bomba") {
    vidas--;
    destello = 0.35;
    sfx.bomba();
    efecto("-1 vida", o.x, jugador.y - 10, COLOR.rosa);
    if (vidas <= 0) terminarPartida(false);
  } else {
    vidas = Math.min(MAX_VIDAS, vidas + 1);
    sfx.vida();
    efecto("+1 vida", o.x, jugador.y - 10, COLOR.rosa);
  }
}

function actualizar(dt) {
  spawnTimer -= dt;
  if (spawnTimer <= 0) {
    crearObjeto();
    // a veces caen dos a la vez (más seguido en niveles altos)
    if (Math.random() < 0.2 + 0.06 * (nivel - 1)) crearObjeto();
    spawnTimer = Math.max(0.2, 0.55 - 0.07 * (nivel - 1)) * (0.7 + Math.random() * 0.6);
  }

  for (let i = objetos.length - 1; i >= 0; i--) {
    const o = objetos[i];
    o.y += o.vel * dt;
    o.rot += o.giro * dt;
    if (colisiona(o)) {
      objetos.splice(i, 1);
      recoger(o);
      if (estado !== "jugando") return;
    } else if (o.y - o.r > H) {
      objetos.splice(i, 1);   // se salió por abajo
    }
  }

  for (let i = efectos.length - 1; i >= 0; i--) {
    efectos[i].vida -= dt;
    efectos[i].y -= 50 * dt;
    if (efectos[i].vida <= 0) efectos.splice(i, 1);
  }
  for (let i = chispas.length - 1; i >= 0; i--) {
    const c = chispas[i];
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.vy += 260 * dt;          // gravedad
    c.rot += 4 * dt;
    c.vida -= dt;
    if (c.vida <= 0) chispas.splice(i, 1);
  }
  if (bannerNivel > 0) bannerNivel -= dt;
  if (destello > 0) destello -= dt;
}

// ===== DIBUJO DE LA PARTIDA =====
function dibujarHUD() {
  const m = 16;
  dibujarEstrella(m + 12, 30, 11, 0);
  texto(`${puntos} / ${META_PUNTOS}`, m + 32, 30, 24, COLOR.amarillo, "left");
  texto(`Nivel ${nivel}`, m, 64, 20, COLOR.cian, "left");
  for (let i = 0; i < MAX_VIDAS; i++) {
    ctx.globalAlpha = i < vidas ? 1 : 0.2;
    dibujarCorazon(m + 10 + i * 26, 94, 9);
  }
  ctx.globalAlpha = 1;
}

function dibujarBotonesSuperiores(conPausa) {
  dibujarBoton(silenciado ? "🔇" : "🔊", W - 60, 16, 44, 44, alternarSilencio, COLOR.cian, "#2563eb");
  if (conPausa) {
    dibujarBoton("II", W - 112, 16, 44, 44, () => { estado = "pausa"; }, COLOR.amarillo, COLOR.naranja);
  }
}

function dibujarEscena() {
  for (const o of objetos) {
    if (o.tipo === "estrella") dibujarEstrella(o.x, o.y, o.r, o.rot);
    else if (o.tipo === "bomba") dibujarBomba(o.x, o.y, o.r);
    else dibujarCorazon(o.x, o.y, o.r);
  }
  dibujarCesta(jugador.x, jugador.y, jugador.ancho, jugador.alto);

  for (const f of efectos) {
    ctx.globalAlpha = Math.max(0, f.vida / 0.8);
    texto(f.t, f.x, f.y, 22, f.color);
  }
  ctx.globalAlpha = 1;

  if (destello > 0) {
    ctx.fillStyle = `rgba(255,107,203,${Math.min(0.4, destello)})`;
    ctx.fillRect(0, 0, W, H);
  }
  for (const c of chispas) {
    ctx.globalAlpha = Math.max(0, Math.min(1, c.vida));
    dibujarEstrella(c.x, c.y, c.r, c.rot);
  }
  ctx.globalAlpha = 1;
  if (bannerNivel > 0) dibujarBannerNivel();
  dibujarHUD();
}

// Cartel grande de "¡NIVEL N!": aparece con un efecto de rebote
function dibujarBannerNivel() {
  const t = 2.0 - bannerNivel;                               // segundos desde que apareció
  const escala = 1 + Math.max(0, 1 - t * 3) * 0.8 + Math.sin(t * 9) * 0.03;
  const tam = Math.min(76, W * 0.17);
  const txt = `¡NIVEL ${nivel}!`;

  ctx.save();
  ctx.globalAlpha = Math.min(1, bannerNivel / 0.5);
  ctx.translate(W / 2, H * 0.34);
  ctx.scale(escala, escala);
  ctx.rotate(Math.sin(t * 6) * 0.03);
  ctx.font = `700 ${tam}px ${FUENTE}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";

  // contorno oscuro con brillo
  ctx.shadowColor = COLOR.naranja;
  ctx.shadowBlur = 35;
  ctx.lineWidth = tam * 0.16;
  ctx.strokeStyle = COLOR.fondoArriba;
  ctx.strokeText(txt, 0, 0);

  // relleno con degradado blanco → amarillo → naranja
  const g = ctx.createLinearGradient(0, -tam / 2, 0, tam / 2);
  g.addColorStop(0, "#ffffff");
  g.addColorStop(0.45, COLOR.amarillo);
  g.addColorStop(1, COLOR.naranja);
  ctx.shadowBlur = 0;
  ctx.fillStyle = g;
  ctx.fillText(txt, 0, 0);

  // frase de abajo
  ctx.font = `600 ${Math.max(16, tam * 0.32)}px ${FUENTE}`;
  ctx.shadowColor = COLOR.cian;
  ctx.shadowBlur = 14;
  ctx.fillStyle = COLOR.cian;
  ctx.fillText("¡Todo cae más rápido!", 0, tam * 0.75);
  ctx.restore();
}

// ===== PANTALLAS =====
// Texto con brillo (como en el diseño original)
function textoBrillo(t, x, y, tam, color, brillo) {
  ctx.save();
  ctx.font = `700 ${tam}px ${FUENTE}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.shadowColor = brillo;
  ctx.shadowBlur = 25;
  ctx.fillStyle = color;
  ctx.fillText(t, x, y);
  ctx.restore();
}

function pantallaMenu() {
  const cx = W / 2;
  const flota = Math.sin(tiempo * 2) * 8;           // el título sube y baja
  const tamTitulo = Math.min(78, W * 0.21);   // el nombre es corto, se puede ver más grande
  const anchoBtn = Math.min(280, W * 0.75);
  const altoBtn = 62;

  // Estrella grande que gira suavemente
  dibujarEstrella(cx, H * 0.14 + flota, Math.min(48, W * 0.12), Math.sin(tiempo) * 0.25);

  // Título centrado en dos líneas
  textoBrillo("CATCH", cx, H * 0.26 + flota, tamTitulo, COLOR.blanco, COLOR.cian);
  textoBrillo("STARS", cx, H * 0.26 + tamTitulo * 0.95 + flota, tamTitulo, COLOR.amarillo, COLOR.naranja);

  // Tarjeta encima de los botones: JUGADOR (toca para cambiarlo) | MEJOR PUNTUACIÓN
  const anchoCard = Math.min(300, W * 0.82);
  const xCard = cx - anchoCard / 2;
  const yCard = H * 0.44;
  const mitad = anchoCard / 2;
  ctx.fillStyle = "rgba(255,255,255,0.10)";
  rectRedondeado(xCard, yCard, anchoCard, 64, 18);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.25)";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.beginPath();                       // línea que separa las dos mitades
  ctx.moveTo(cx, yCard + 12);
  ctx.lineTo(cx, yCard + 52);
  ctx.stroke();

  texto("JUGADOR ✎", xCard + mitad / 2, yCard + 19, 14, "rgba(255,255,255,0.7)", "center", 400);
  texto(nombreJugador || "—", xCard + mitad / 2, yCard + 43, 24, COLOR.cian, "center", 700, mitad - 16);
  texto("🏆 MEJOR", cx + mitad / 2, yCard + 19, 14, "rgba(255,255,255,0.7)", "center", 400);
  texto(String(highScore), cx + mitad / 2, yCard + 43, 26, COLOR.blanco, "center", 700, mitad - 16);
  // La mitad izquierda es un botón invisible para cambiar de jugador
  botones.push({ x: xCard, y: yCard, ancho: mitad, alto: 64, accion: () => pedirNombre(() => {}) });

  // Botones
  const x = cx - anchoBtn / 2;
  const y0 = H * 0.6;
  const paso = altoBtn + 14;
  dibujarBoton("▶  JUGAR", x, y0, anchoBtn, altoBtn, iniciarPartida);
  dibujarBoton("CÓMO JUGAR", x, y0 + paso, anchoBtn, altoBtn, () => { estado = "instrucciones"; }, COLOR.cian, "#2a8bd6");
  dibujarBoton("RÉCORDS", x, y0 + paso * 2, anchoBtn, altoBtn, () => { estado = "records"; }, COLOR.rosa, "#c2338f");
  dibujarBotonesSuperiores(false);
}

function pantallaInstrucciones() {
  const cx = W / 2;
  const anchoCard = Math.min(340, W * 0.88);
  const xCard = cx - anchoCard / 2;
  const yCard = H * 0.2;
  const altoCard = Math.min(H * 0.55, 360);

  textoBrillo("CÓMO JUGAR", cx, H * 0.11, Math.min(40, W * 0.11), COLOR.amarillo, COLOR.naranja);

  ctx.fillStyle = "rgba(255,255,255,0.10)";
  rectRedondeado(xCard, yCard, anchoCard, altoCard, 24);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.25)";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const filas = [
    { icono: "mano", texto: "Arrastra el dedo para mover la canasta" },
    { icono: "estrella", texto: "Atrapa estrellas: +1 punto" },
    { icono: "bomba", texto: "Evita las bombas: pierdes 1 vida" },
    { icono: "corazon", texto: "Los corazones te devuelven 1 vida" },
    { icono: "nivel", texto: `Cada ${PUNTOS_NIVEL} puntos subes de nivel` },
    { icono: "copa", texto: `¡Llega a ${META_PUNTOS} puntos y gana!` },
  ];
  const paso = altoCard / filas.length;
  filas.forEach((f, i) => {
    const y = yCard + paso * i + paso / 2;
    const xIcono = xCard + 40;
    if (f.icono === "estrella") dibujarEstrella(xIcono, y, 15, tiempo);
    else if (f.icono === "bomba") dibujarBomba(xIcono, y + 3, 13);
    else if (f.icono === "corazon") dibujarCorazon(xIcono, y, 13);
    else {
      const emoji = { mano: "👆", nivel: "🚀", copa: "🏆" }[f.icono];
      ctx.font = "26px Arial";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = COLOR.blanco;
      ctx.fillText(emoji, xIcono, y);
    }
    texto(f.texto, xIcono + 36, y, Math.min(17, W * 0.044), COLOR.blanco, "left", 400, anchoCard - 90);
  });

  const anchoBtn = Math.min(240, W * 0.65);
  dibujarBoton("VOLVER", cx - anchoBtn / 2, Math.max(H * 0.8, yCard + altoCard + 20), anchoBtn, 58, () => { estado = "menu"; }, COLOR.rosa, "#c2338f");
}

function pantallaRecords() {
  const w = Math.min(420, W - 32);
  const x = (W - w) / 2;
  const h = 330;
  const y = Math.max(20, (H - 410) / 2);
  tarjeta(x, y, w, h);
  texto("Récords", W / 2, y + 50, 34, COLOR.amarillo);

  if (records.length === 0) {
    texto("Aún no hay récords", W / 2, y + 150, 22, COLOR.blanco, "center", 600);
    texto("¡Juega para ser el primero!", W / 2, y + 190, 18, COLOR.cian, "center", 600);
  } else {
    records.forEach((r, i) => {
      const fy = y + 110 + i * 42;
      const color = i === 0 ? COLOR.amarillo : COLOR.blanco;
      texto(`${i + 1}. ${r.nombre}`, x + 24, fy, 20, color, "left", 600, w - 180);
      texto(`Nivel ${nivelDe(r)}`, x + w - 96, fy, 16, COLOR.cian, "right", 600);
      texto(String(r.puntos), x + w - 24, fy, 20, color, "right");
    });
  }

  const ancho = Math.min(240, W * 0.65);
  dibujarBoton("Volver", (W - ancho) / 2, y + h + 20, ancho, 56, () => { estado = "menu"; }, COLOR.cian, "#2563eb");
}

function pantallaPausa() {
  dibujarEscena();
  dibujarBotonesSuperiores(false);
  ctx.fillStyle = "rgba(0,0,0,0.55)";
  ctx.fillRect(0, 0, W, H);

  const w = Math.min(340, W - 40);
  const h = 250;
  const x = (W - w) / 2;
  const y = H / 2 - h / 2;
  tarjeta(x, y, w, h);
  texto("Pausa", W / 2, y + 55, 40, COLOR.amarillo);
  const ancho = w - 60;
  dibujarBoton("Continuar", x + 30, y + 95, ancho, 54, () => { estado = "jugando"; });
  dibujarBoton("Menú", x + 30, y + 165, ancho, 54, () => { estado = "menu"; }, COLOR.cian, "#2563eb");
}

// Pantalla compartida por Game Over y Victoria
function pantallaResultado(titulo, color) {
  dibujarEscena();
  ctx.fillStyle = "rgba(0,0,0,0.6)";
  ctx.fillRect(0, 0, W, H);

  const w = Math.min(360, W - 40);
  const h = 340;
  const x = (W - w) / 2;
  const y = H / 2 - h / 2;
  tarjeta(x, y, w, h);
  texto(titulo, W / 2, y + 55, 40, color);
  texto(`Puntos: ${puntos}`, W / 2, y + 110, 26, COLOR.blanco);
  texto(`Nivel ${nivel}  ·  Mejor ${highScore}`, W / 2, y + 145, 20, COLOR.cian, "center", 600);
  if (nuevoRecord) texto("¡Nuevo récord!", W / 2, y + 178, 22, COLOR.rosa);

  const ancho = w - 60;
  dibujarBoton("Jugar de nuevo", x + 30, y + 205, ancho, 54, iniciarPartida);
  dibujarBoton("Menú", x + 30, y + 271, ancho, 54, () => { estado = "menu"; }, COLOR.cian, "#2563eb");
}

// ===== BUCLE PRINCIPAL (se repite ~60 veces por segundo) =====
let ultimo = performance.now();
function bucle(ahora) {
  const dt = Math.min(0.05, (ahora - ultimo) / 1000);  // limita saltos grandes
  ultimo = ahora;
  tiempo += dt;
  botones = [];             // los botones se vuelven a registrar en cada cuadro

  dibujarFondo(dt);

  if (estado === "menu") {
    pantallaMenu();
  } else if (estado === "instrucciones") {
    pantallaInstrucciones();
  } else if (estado === "records") {
    pantallaRecords();
  } else if (estado === "jugando") {
    actualizar(dt);
    if (estado === "jugando") {
      dibujarEscena();
      dibujarBotonesSuperiores(true);
    } else {
      pantallaResultado(estado === "victoria" ? "¡Ganaste!" : "Game Over",
                        estado === "victoria" ? COLOR.amarillo : COLOR.rosa);
    }
  } else if (estado === "pausa") {
    pantallaPausa();
  } else if (estado === "gameover") {
    pantallaResultado("Game Over", COLOR.rosa);
  } else if (estado === "victoria") {
    pantallaResultado("¡Ganaste!", COLOR.amarillo);
  }

  requestAnimationFrame(bucle);
}

window.addEventListener("resize", ajustarPantalla);
ajustarPantalla();
// Espera a que cargue la fuente Fredoka antes de empezar a dibujar
if (document.fonts && document.fonts.load) {
  document.fonts.load("700 40px Fredoka").then(() => requestAnimationFrame(bucle), () => requestAnimationFrame(bucle));
} else {
  requestAnimationFrame(bucle);
}

// Al entrar al juego se pide (o confirma) el nombre del jugador
pedirNombre(() => {});