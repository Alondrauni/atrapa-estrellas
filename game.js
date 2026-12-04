// ===== CONFIGURACIÓN BÁSICA =====
const canvas = document.getElementById("juego");
const ctx = canvas.getContext("2d");

// Estado actual: "menu", "instrucciones", "jugando"
let estado = "menu";
let highScore = 0;      // luego lo conectamos con localStorage
let botones = [];       // botones visibles en la pantalla actual
let tiempo = 0;         // segundos transcurridos (para animaciones)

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

// ===== PANTALLA NÍTIDA (alta resolución) =====
let W, H; // tamaño visible en píxeles CSS
function ajustarPantalla() {
  const dpr = window.devicePixelRatio || 1;
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  crearEstrellasFondo();
}

// ===== FONDO ANIMADO =====
let estrellasFondo = [];
function crearEstrellasFondo() {
  estrellasFondo = [];
  for (let i = 0; i < 90; i++) {
    estrellasFondo.push({
      x: Math.random() * W,
      y: Math.random() * H,
      r: Math.random() * 1.8 + 0.4,
      vel: Math.random() * 18 + 6,      // píxeles por segundo
      fase: Math.random() * Math.PI * 2, // para el parpadeo
    });
  }
}

function dibujarFondo(dt) {
  // Degradado vertical
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, COLOR.fondoArriba);
  g.addColorStop(1, COLOR.fondoAbajo);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // Estrellitas que caen lento y parpadean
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
// Estrella de 5 puntas con brillo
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

// Bomba: círculo oscuro con mecha y chispa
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

  // Mecha
  ctx.strokeStyle = "#c9a66b";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx + radio * 0.4, cy - radio * 0.8);
  ctx.quadraticCurveTo(cx + radio * 0.8, cy - radio * 1.3, cx + radio * 1.1, cy - radio * 1.1);
  ctx.stroke();

  // Chispa que parpadea
  ctx.fillStyle = Math.sin(tiempo * 12) > 0 ? COLOR.amarillo : COLOR.rosa;
  ctx.beginPath();
  ctx.arc(cx + radio * 1.1, cy - radio * 1.1, 4, 0, Math.PI * 2);
  ctx.fill();
}

// Rectángulo con esquinas redondeadas
function rectRedondeado(x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

// ===== PUNTERO (mouse o dedo) =====
const puntero = { x: -1, y: -1, presionado: false };

function dentro(b, px, py) {
  return px >= b.x && px <= b.x + b.ancho && py >= b.y && py <= b.y + b.alto;
}

canvas.addEventListener("pointermove", (e) => {
  puntero.x = e.clientX;
  puntero.y = e.clientY;
});
canvas.addEventListener("pointerdown", (e) => {
  puntero.x = e.clientX;
  puntero.y = e.clientY;
  puntero.presionado = true;
});
canvas.addEventListener("pointerup", (e) => {
  puntero.presionado = false;
  // Al soltar, revisamos si había un botón debajo
  for (const b of botones) {
    if (dentro(b, e.clientX, e.clientY)) {
      b.accion();
      break;
    }
  }
});

// ===== BOTÓN MODERNO =====
function dibujarBoton(texto, x, y, ancho, alto, accion, c1 = COLOR.amarillo, c2 = COLOR.naranja) {
  const b = { x, y, ancho, alto, accion };
  const encima = dentro(b, puntero.x, puntero.y);
  const hundido = encima && puntero.presionado;
  const desplazamiento = hundido ? 4 : 0;

  // Sombra inferior (da efecto 3D)
  ctx.fillStyle = "rgba(0,0,0,0.35)";
  rectRedondeado(x, y + 6, ancho, alto, alto / 2);
  ctx.fill();

  // Cuerpo con degradado y brillo
  ctx.save();
  ctx.shadowColor = c1;
  ctx.shadowBlur = encima ? 28 : 14;
  const g = ctx.createLinearGradient(0, y, 0, y + alto);
  g.addColorStop(0, c1);
  g.addColorStop(1, c2);
  ctx.fillStyle = g;
  rectRedondeado(x, y + desplazamiento, ancho, alto, alto / 2);
  ctx.fill();
  ctx.restore();

  // Reflejo superior
  ctx.fillStyle = "rgba(255,255,255,0.25)";
  rectRedondeado(x + 10, y + desplazamiento + 5, ancho - 20, alto * 0.35, alto / 4);
  ctx.fill();

  // Texto
  ctx.fillStyle = COLOR.fondoArriba;
  ctx.font = `700 ${Math.min(26, alto * 0.45)}px ${FUENTE}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(texto, x + ancho / 2, y + alto / 2 + desplazamiento + 1);

  botones.push(b);
}

// Texto con brillo
function textoBrillo(texto, x, y, tam, color, brillo) {
  ctx.save();
  ctx.font = `700 ${tam}px ${FUENTE}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.shadowColor = brillo;
  ctx.shadowBlur = 25;
  ctx.fillStyle = color;
  ctx.fillText(texto, x, y);
  ctx.restore();
}

// ===== PANTALLA: MENÚ PRINCIPAL =====
function dibujarMenu() {
  const cx = W / 2;
  const flota = Math.sin(tiempo * 2) * 8; // el título sube y baja
  const tamTitulo = Math.min(64, W * 0.15);
  const anchoBtn = Math.min(280, W * 0.75);
  const altoBtn = 62;

  // Estrella grande que gira suavemente
  dibujarEstrella(cx, H * 0.14 + flota, Math.min(48, W * 0.12), Math.sin(tiempo) * 0.25);

  // Título en dos líneas
  textoBrillo("ATRAPA", cx, H * 0.26 + flota, tamTitulo, COLOR.blanco, COLOR.cian);
  textoBrillo("ESTRELLAS", cx, H * 0.26 + tamTitulo * 0.95 + flota, tamTitulo, COLOR.amarillo, COLOR.naranja);

  // Tarjeta del récord
  const anchoCard = Math.min(280, W * 0.75);
  const yCard = H * 0.46;
  ctx.fillStyle = "rgba(255,255,255,0.10)";
  rectRedondeado(cx - anchoCard / 2, yCard, anchoCard, 64, 18);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.25)";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = "rgba(255,255,255,0.7)";
  ctx.font = `400 15px ${FUENTE}`;
  ctx.textAlign = "center";
  ctx.fillText("🏆  MEJOR PUNTUACIÓN", cx, yCard + 20);
  ctx.fillStyle = COLOR.blanco;
  ctx.font = `700 28px ${FUENTE}`;
  ctx.fillText(highScore, cx, yCard + 43);

  // Botones
  dibujarBoton("▶  JUGAR", cx - anchoBtn / 2, H * 0.62, anchoBtn, altoBtn, () => {
    estado = "jugando";
  });
  dibujarBoton("CÓMO JUGAR", cx - anchoBtn / 2, H * 0.62 + altoBtn + 22, anchoBtn, altoBtn, () => {
    estado = "instrucciones";
  }, COLOR.cian, "#2a8bd6");
}

// ===== PANTALLA: INSTRUCCIONES =====
function dibujarInstrucciones() {
  const cx = W / 2;
  const anchoCard = Math.min(340, W * 0.88);
  const xCard = cx - anchoCard / 2;
  const yCard = H * 0.2;
  const altoCard = Math.min(H * 0.52, 340);

  textoBrillo("CÓMO JUGAR", cx, H * 0.11, Math.min(40, W * 0.11), COLOR.amarillo, COLOR.naranja);

  // Tarjeta de cristal
  ctx.fillStyle = "rgba(255,255,255,0.10)";
  rectRedondeado(xCard, yCard, anchoCard, altoCard, 24);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.25)";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Filas: ícono + texto
  const filas = [
    { icono: "mano", texto: "Arrastra el dedo para mover la canasta" },
    { icono: "estrella", texto: "Atrapa estrellas: +10 puntos" },
    { icono: "bomba", texto: "Evita las bombas: pierdes 1 vida" },
    { icono: "nivel", texto: "Cada 100 puntos subes de nivel" },
    { icono: "copa", texto: "¡Llega al nivel 5 y gana!" },
  ];
  const paso = altoCard / filas.length;
  filas.forEach((f, i) => {
    const y = yCard + paso * i + paso / 2;
    const xIcono = xCard + 40;

    if (f.icono === "estrella") dibujarEstrella(xIcono, y, 15, tiempo);
    else if (f.icono === "bomba") dibujarBomba(xIcono, y + 3, 13);
    else {
      const emoji = { mano: "👆", nivel: "🚀", copa: "🏆" }[f.icono];
      ctx.font = "26px Arial";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(emoji, xIcono, y);
    }

    ctx.fillStyle = COLOR.blanco;
    ctx.font = `400 ${Math.min(17, W * 0.044)}px ${FUENTE}`;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(f.texto, xIcono + 36, y);
  });

  const anchoBtn = Math.min(240, W * 0.65);
  dibujarBoton("VOLVER", cx - anchoBtn / 2, H * 0.8, anchoBtn, 58, () => {
    estado = "menu";
  }, COLOR.rosa, "#c2338f");
}

// ===== PANTALLA: JUGANDO (temporal) =====
function dibujarJuego() {
  textoBrillo("Aquí irá el juego", W / 2, H / 2, 30, COLOR.blanco, COLOR.cian);
  const anchoBtn = Math.min(200, W * 0.55);
  dibujarBoton("MENÚ", W / 2 - anchoBtn / 2, H * 0.7, anchoBtn, 54, () => {
    estado = "menu";
  }, COLOR.rosa, "#c2338f");
}

// ===== BUCLE PRINCIPAL =====
let ultimoCuadro = 0;
function bucle(ahora) {
  const dt = Math.min((ahora - ultimoCuadro) / 1000 || 0, 0.05); // segundos entre cuadros
  ultimoCuadro = ahora;
  tiempo += dt;

  botones = [];
  dibujarFondo(dt);

  if (estado === "menu") dibujarMenu();
  else if (estado === "instrucciones") dibujarInstrucciones();
  else if (estado === "jugando") dibujarJuego();

  requestAnimationFrame(bucle);
}

ajustarPantalla();
window.addEventListener("resize", ajustarPantalla);
// Esperamos a que cargue la fuente antes de empezar a dibujar
document.fonts.load(`700 40px Fredoka`).then(() => requestAnimationFrame(bucle));