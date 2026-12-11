# ⭐ Catch Stars

Videojuego arcade para dispositivos móviles, hecho con HTML5 Canvas y JavaScript puro. Se controla con el dedo: hay que atrapar las estrellas que caen con una cesta azul y esquivar las bombas.

Proyecto Integrador — Tercer Corte  
Unidad Curricular: Desarrollo de Aplicaciones Móviles  
Facultad de Ingeniería — Universidad Nororiental Privada "Gran Mariscal de Ayacucho"

## Integrante

- Alondra Nasser

## 🎮 Jugar en línea

👉 https://alondrauni.github.io/atrapa-estrellas/

Se abre directamente desde el navegador del teléfono, sin instalar nada.

## 📸 Captura de pantalla

![Pantalla principal de Catch Stars](captura.png)

## Cómo se juega

- Desliza el dedo (o el mouse) para mover la cesta.
- Cada estrella atrapada suma **1 punto**.
- Cada bomba que toques te quita **1 vida**. Empiezas con 5 vidas.
- Los corazones te devuelven 1 vida.
- Cada **50 estrellas** subes de nivel: los objetos caen más rápido y salen más seguido.
- Con **200 estrellas** ganas. Si te quedas sin vidas, pierdes.

## Funciones principales

- Menú principal con título, botón **Jugar**, **Cómo jugar** y **Récords**, y tarjeta con la mejor puntuación.
- Marcador en pantalla (HUD) con puntos, nivel y vidas.
- Progresión de dificultad por niveles.
- Pantallas de **Game Over** y **Victoria**, con opción de jugar de nuevo o volver al menú.
- **Persistencia de datos:** la tabla de récords (top 5, con puntos y nivel alcanzado) y la preferencia de sonido se conservan al cerrar la aplicación.
- **Sonido:** efectos (punto, bomba, vida, subir de nivel, derrota y victoria) y música de fondo generados por código, con botón para silenciar.
- **Ciclo de vida:** el juego y el audio se pausan solos si se minimiza la app o se cambia de pestaña.
- Pantalla adaptable a distintos tamaños y resoluciones.

## Tecnologías empleadas

- HTML5 (elemento `<canvas>`)
- JavaScript (sin librerías ni motores)
- CSS3
- Web Audio API (sonidos y música)
- `localStorage` (persistencia de datos)
- Google Fonts (tipografía Fredoka)
- Git y GitHub (control de versiones y publicación con GitHub Pages)

## Instalación y ejecución

**Opción 1: en línea.** Abre el enlace de la sección "Jugar en línea" desde el navegador del teléfono.

**Opción 2: en tu computador.**

1. Clona el repositorio:
   ```
   git clone https://github.com/Alondrauni/atrapa-estrellas.git
   ```
2. Entra a la carpeta del proyecto:
   ```
   cd atrapa-estrellas
   ```
3. Abre el archivo `index.html` en el navegador (doble clic). No necesita servidor ni instalación.

Para probar la versión móvil desde el computador, abre las herramientas de desarrollo del navegador (`F12`) y activa el modo de dispositivo móvil.

## Estructura del proyecto

```
atrapa-estrellas/
├── index.html   # página que carga el canvas y los scripts
├── style.css    # estilos: pantalla completa y sin desplazamiento
├── game.js      # toda la lógica: estados, dibujo, colisiones, audio y persistencia
└── README.md
```# atrapa-estrellas