// Referencia al canvas y su contexto de dibujo
const canvas = document.getElementById("juego");
const ctx = canvas.getContext("2d");

// Ajusta el tamaño del canvas al de la pantalla
function ajustarPantalla() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
ajustarPantalla();
window.addEventListener("resize", ajustarPantalla);

// Prueba: dibuja un texto para confirmar que todo funciona
ctx.fillStyle = "white";
ctx.font = "32px Arial";
ctx.textAlign = "center";
ctx.fillText("Atrapa Estrellas", canvas.width / 2, canvas.height / 2);