# AGENTS.md — MISTYPE STUDIO

Guía para cualquier agente (o desarrollador) que trabaje en este repositorio. Leé este archivo completo antes de tocar código; las definiciones visuales viven en el archivo de Figma y las reglas de arquitectura, contenido y calidad en este documento.

---

## 1. Contexto

- **Qué es:** sitio web oficial de **MISTYPE STUDIO**, un estudio creativo y de ingeniería dedicado al desarrollo web y de experiencias digitales.
- **Qué vende:** (1) landing pages estratégicas, (2) personalización de Tienda Nube, (3) tienda online, (4) software y experiencias digitales a medida.
- **Para quién:** marcas, pymes y emprendedores que buscan diferenciarse con presencia digital sólida, vender online o construir productos digitales con identidad propia.
- **Objetivo del sitio:** generar contactos calificados (WhatsApp como canal principal) y posicionar cada servicio en buscadores.
- **Ubicación / origen:** San Juan, Argentina (`es-AR`).
- **Idioma:** español (`lang="es-AR"` en `<html>`), conservando únicamente los statements de marca en inglés definidos por diseño en Figma (por ejemplo, `"WE BUILD WHAT MOVES YOU FORWARD."` o `"NOT ANOTHER DIGITAL AGENCY"`).
- **Tono del copy:** directo, claro, desafiante y concreto. Frases cortas, sin relleno ni jerga innecesaria.

---

## 2. Stack

| Capa | Tecnología |
| :--- | :--- |
| **Framework** | Astro (salida estática + **Astro Islands** para interactividad puntual) |
| **UI Interactiva** | React (exclusivamente en islas hidratadas cuando hay estado o WebGL) |
| **3D / WebGL** | Three.js (escena WebGL para la esfera 3D negra vidriada y sus transiciones) |
| **Estilos** | Tailwind CSS + variables CSS (`src/styles/tokens.css`) |
| **Animación** | GSAP (`ScrollTrigger`, `Flip`) + Lenis para scroll suave |
| **Contenido** | Astro Content Collections (`src/content/`) |
| **SEO** | `@astrojs/sitemap`, JSON-LD propio, `robots.txt` |
| **Hosting** | Vercel |

No agregues dependencias nuevas sin justificarlo antes. Preferí componentes `.astro` estáticos y HTML/CSS nativo; usá islas React únicamente para el canvas WebGL y componentes con interactividad real en cliente.

---

## 3. Comandos

```bash
npm install          # instalar dependencias
npm run dev          # servidor de desarrollo
npm run build        # build de producción (debe pasar sin warnings)
npm run preview      # previsualizar el build de producción
npm run lint         # revisión estática de código
npm run check        # astro check (verificación estricta de tipos)
npm run links        # verificación de enlaces rotos sobre el build
```

> Nota: al tratarse de una landing estática centrada en diseño e interacción visual, **no se mantiene suite de tests automatizados** (ni unitarios ni e2e). La validación se apoya en tipado estricto (`check`), `lint`, `build`, chequeo de enlaces (`links`) y revisión visual responsive.

Antes de dar cualquier tarea por terminada corré: `check`, `lint`, `build` y `links`.

---

## 4. Estructura del repo

```text
src/
  components/
    sections/     Nav, Hero, About, Services, Process, Statement, FAQ, Footer
    islands/      componentes React hidratados (escena Three.js WebGL, controles interactivos)
    ui/           Button, ChatBubble, Marquee, WhatsAppFloat, ProcessCard, Badge
    seo/          SEO.astro, JsonLd.astro
  content/
    services/     un archivo por servicio (fuente única de contenido)
    faqs/         FAQs globales
  layouts/        Base.astro (head, fuentes, meta, favicon, JSON-LD base)
  pages/
    index.astro
    servicios/[slug].astro   plantilla única para páginas de servicios (si aplica)
    404.astro
  styles/         tokens.css, global.css
  scripts/
    animations/   módulos de animación por sección y coordinación de scroll
    webgl/        geometrías, materiales, shaders y ciclo de vida de Three.js
    smooth-scroll.ts
public/           favicon, og-image, robots.txt, assets estáticos optimizados
AGENTS.md
```

**Regla de escalabilidad:** si se habilitan páginas individuales de servicios, agregar un servicio equivale a crear un archivo en `src/content/services/`. Nunca se duplican páginas manualmente.

---

## 5. Rutas

Rutas definidas para el sitio (landing principal + detalle de servicios si aplica):

- `/` — Home (landing principal)
- `/servicios/landing-pages` *(opcional, si se habilitan páginas de detalle)*
- `/servicios/tiendanube` *(opcional, si se habilitan páginas de detalle)*
- `/servicios/tienda-online` *(opcional, si se habilitan páginas de detalle)*
- `/servicios/software-a-medida` *(opcional, si se habilitan páginas de detalle)*
- `/404` — Página de error

Slugs siempre en minúsculas, sin acentos y separados con guiones. Cada página debe exponer su URL canónica absoluta.

---

## 6. Sistema de diseño (Figma — MISTYPE)

El sitio se construye sobre un sistema de diseño modular y guiado por tokens en `src/styles/tokens.css`, extraído directamente del archivo de diseño en Figma (ancho de referencia desktop `1480px`).

### Tokens (fuente única en `src/styles/tokens.css`)

Toda propiedad visual (colores, tipografía, espaciado, bordes, radios y elevación) debe declararse mediante variables CSS y exponerse en el tema de Tailwind:

```css
:root {
  /* Paleta base extraída de Figma */
  --color-black: #000000;
  --color-ink: #0A0A0A;
  --color-charcoal: #1E1E1E;
  --color-lime: #E3F480;
  --color-white: #FFFFFF;

  /* Tokens semánticos */
  --bg-dark: var(--color-black);          /* Secciones oscuras: About, Services, FAQ, marco Footer */
  --bg-light: var(--color-white);         /* Secciones claras: Process cards, Statement */
  --bg-accent: var(--color-lime);         /* Secciones lima: Hero, Process intro, tarjeta Footer */
  --surface-elevated: var(--color-charcoal); /* Navbar flotante y superficies secundarias */

  --text-primary: var(--color-ink);       /* Texto sobre fondos claros y lima (#0A0A0A) */
  --text-charcoal: var(--color-charcoal); /* Display oscuro sobre lima (#1E1E1E) */
  --text-inverse: var(--color-white);     /* Texto sobre fondos negros (#FFFFFF) */

  --accent: var(--color-lime);            /* Acento principal de marca (#E3F480) */
  --accent-contrast: var(--color-ink);    /* Texto sobre acento lima (#0A0A0A) */

  /* Tipografías del diseño */
  --font-brand: 'Oi', cursive;                    /* Wordmarks y statements display (mistype, NOT ANOTHER DIGITAL AGENCY) */
  --font-heading: 'Gasoek One', sans-serif;       /* Titulares H2 de sección y numeración de procesos (01) */
  --font-body: 'Space Grotesk', system-ui, sans-serif; /* Cuerpo, navegación, subtítulos, burbujas FAQ y footer */

  /* Radios y formas del diseño */
  --radius-tail: 6px;     /* Esquina aguda en burbujas de conversación FAQ */
  --radius-md: 16px;      /* Tarjetas de proceso y contenedores medios */
  --radius-pill-ui: 30px; /* Navbar flotante y burbujas de conversación */
  --radius-full: 9999px;  /* Botones CTA tipo píldora */

  /* Layout */
  --container-max: 1480px;
}
```

### Reglas del sistema visual

1. **Fidelidad al sistema de tokens:** prohibido hardcodear colores hexadecimales, familias tipográficas o radios arbitrarios en los componentes. Todo valor visual sale de `tokens.css` y utilidades del tema de Tailwind.
2. **Tipografía (3 familias con rol estricto):**
   - `Oi`: exclusiva para wordmarks gigantes (`mistype`) y el bloque statement (`NOT ANOTHER DIGITAL AGENCY`).
   - `Gasoek One`: exclusiva para titulares principales de sección (`H1`/`H2`) y numerales de proceso (`01`).
   - `Space Grotesk`: para todo texto corrido, UI, botones, etiquetas, burbujas de FAQ y enlaces. Cuerpo mínimo de `16px` en mobile y escala fluida con `clamp()` en titulares.
3. **Componentes reutilizables:** construir piezas atómicas y modulares (`Button`, `ChatBubble`, `ProcessCard`, `Marquee`) con variantes limpias en lugar de duplicar markup.
4. **Jerarquía y ritmo visual:** respetar la alternancia de bloques de alto contraste del diseño (`lima #E3F480` → `negro #000000` → `lima #E3F480` → `blanco #FFFFFF` → `negro #000000` → `lima #E3F480`).
5. **Estados interactivos:** todo enlace, botón o control debe definir `hover`, `active` y `focus-visible` claros y coherentes con la paleta (`#E3F480` / `#FFFFFF` / `#0A0A0A`).
6. **Accesibilidad visual:** asegurar contraste WCAG AA en texto legible (`#0A0A0A` sobre `#E3F480` y `#FFFFFF`; `#FFFFFF` y `#E3F480` sobre `#000000`).
7. **Adaptabilidad responsive:** enfoque mobile-first con verificación obligatoria en `360px`, `768px`, `1280px` y `1480px`.

---

## 7. Contenido, headings y SEO

- **Headings semánticos:** un único `<h1>` por página; jerarquía estricta `h1 > h2 > h3` sin saltar niveles. El nivel HTML responde a semántica, nunca a tamaño visual (los wordmarks decorativos repetidos en Hero o Footer no deben usar headings).
- **Metadatos únicos:** `title` (≤ 60 caracteres) y `meta description` (≤ 155 caracteres) por página.
- **Social & Canonicals:** `<link rel="canonical">`, Open Graph y Twitter Card en todas las páginas.
- **Datos estructurados (JSON-LD):** `Organization` (global), `FAQPage` (en sección de preguntas frecuentes) y `Service` / `BreadcrumbList` si existen páginas internas de servicios.
- **Favicon:** SVG + PNG (`32`, `192`, `512`) + `apple-touch-icon` declarados en `Base.astro`.
- **Indexación:** `robots.txt` en `public/` apuntando al sitemap generado con `@astrojs/sitemap` (excluyendo `/404`).
- **Imágenes y SVGs:** imágenes con `alt` descriptivo (o `alt=""` y `aria-hidden="true"` en vectores/manchas puramente decorativos), dimensiones explícitas y `astro:assets`. Ninguna URL temporal del MCP de Figma puede quedar en el código.
- **Enlaces:** rutas internas relativas a la raíz (`/servicios/...`, `/#faq`); enlaces externos con `target="_blank"` y `rel="noopener noreferrer"`; texto descriptivo (nunca `"click acá"`).

---

## 8. Animaciones y WebGL (Three.js)

- **Scroll y coreografía:** scroll suave con Lenis inicializado una sola vez; animaciones DOM con GSAP (`ScrollTrigger`, `Flip`), separadas en módulos por sección dentro de `src/scripts/animations/`.
- **Escena 3D (Three.js + WebGL):**
  - Encapsulada en una isla React dedicada (`client:load` o `client:visible` según requiera la continuidad entre secciones).
  - Limitar `devicePixelRatio` (`Math.min(window.devicePixelRatio, 2)`), pausar el loop de render (`requestAnimationFrame`) cuando el canvas esté fuera del viewport o la pestaña esté oculta, y hacer `dispose()` explícito de geometrías, materiales, texturas y `WebGLRenderer` al desmontar.
  - Proveer fallback visual limpio (CSS/SVG) si WebGL no está disponible.
- **Propiedades animables en DOM:** animar únicamente `transform` y `opacity` (o `clip-path` cuando una transición tipo cortina lo exija y esté validada en performance). Nunca animar `top`, `left`, `width` ni `height`.
- **Movimiento reducido:** respetar estrictamente `prefers-reduced-motion: reduce` (desactivar animaciones de scroll bruscas, rotaciones continuas innecesarias en WebGL y mostrar el contenido legible de inmediato).
- **Resiliencia sin JS:** todo el texto y contenido comercial debe ser legible aunque falle JS o WebGL; nunca ocultar contenido crítico por CSS estático inicial.
- **LCP protegido:** no bloquear ni retrasar la pintura del Hero por la carga o compilación de shaders de Three.js.

---

## 9. Accesibilidad y performance

- **HTML semántico:** `header`, `nav`, `main`, `section` (con `aria-labelledby` o `aria-label` claro), `footer`. El `<canvas>` de Three.js debe llevar `aria-hidden="true"`.
- **Teclado:** navegación completa con `Tab` y estilo `:focus-visible` de alto contraste.
- **WhatsApp / CTAs:** `aria-label` claro; si hay botón flotante, no debe tapar texto ni enlaces legales del footer en móvil.
- **FAQ:** estructurado de forma semántica y accesible siguiendo el formato conversacional definido en Figma.
- **Fuentes:** carga optimizada con `font-display: swap` y precarga controlada para evitar CLS (`CLS = 0`).
- **Metas Lighthouse (móvil):** Performance ≥ 90 (considerando presupuesto WebGL controlado), Accessibility 100, Best Practices ≥ 95, SEO 100.

---

## 10. Convenciones de código

- **TypeScript estricto** en todo el proyecto (`.astro`, `.ts`, `.tsx`).
- **Componentes `.astro` por defecto;** componentes `.tsx` (React) reservados exclusivamente para islas interactivas y WebGL.
- **Nomenclatura:** componentes en `PascalCase`, scripts/utilidades en `kebab-case`.
- **Estilos:** utilidades de Tailwind conectadas a `src/styles/tokens.css`; cero hexadecimales sueltos en componentes.
- **Mobile-first:** diseñar desde `360px` hacia arriba, verificando `768px`, `1280px` y `1480px`.
- **Contenido desacoplado:** textos de servicios y preguntas frecuentes viven en `src/content/` o estructuras de datos tipadas, no mezclados con lógica de renderizado.
- **Commits:** pequeños, atómicos y en formato Conventional Commits (`feat:`, `fix:`, `chore:`, `docs:`, `refactor:`), sin atribución de IA.

---

## 11. Flujo de trabajo del agente

1. Leer este `AGENTS.md` y el diseño en Figma antes de empezar.
2. Inspeccionar los nodos correspondientes de Figma mediante el MCP antes de maquetar cada sección (descargando cualquier asset estático localmente).
3. Proponer un plan breve si el cambio abarca múltiples secciones o la arquitectura WebGL/scroll.
4. Implementar en pasos pequeños, limpios y verificables.
5. Ejecutar `npm run check`, `npm run lint`, `npm run build` y `npm run links`.
6. Verificar el resultado responsive en `360px`, `768px`, `1280px` y `1480px`.
7. Reportar qué se construyó, cómo se verificó y qué queda pendiente.

Si algún dato del diseño o del producto es ambiguo o falta (copy definitivo de FAQs provisionales, enlaces reales de redes, número de WhatsApp), **preguntá antes de inventar contenido comercial**.

---

## 12. Definition of Done (DoD)

Una tarea o sección solo está terminada cuando cumple **todos** estos puntos:

- [ ] **Diseño fiel:** respeta la composición, paleta (`#000000`, `#0A0A0A`, `#1E1E1E`, `#E3F480`, `#FFFFFF`) y tipografías (`Oi`, `Gasoek One`, `Space Grotesk`) del archivo de Figma.
- [ ] **Tokens puros:** ningún color, radio o fuente está hardcodeado fuera de `src/styles/tokens.css` y la configuración de Tailwind.
- [ ] **Calidad estática en verde:** `npm run check`, `npm run lint`, `npm run build` y `npm run links` pasan sin errores ni warnings.
- [ ] **Responsive impecable:** verificado sin scroll horizontal ni solapamientos rotos en `360px`, `768px`, `1280px` y `1480px`.
- [ ] **WebGL e islas sanas:** cero errores en consola, hidratación acotada a lo necesario, limpieza (`dispose`) correcta de Three.js y fallback digno si WebGL no está disponible.
- [ ] **Accesibilidad y movimiento:** un único `<h1>`, jerarquía de headings válida, contraste WCAG AA, navegación por teclado funcional, `<canvas aria-hidden="true">` y respeto total a `prefers-reduced-motion: reduce`.
- [ ] **SEO y assets listos:** metadatos únicos, JSON-LD válido, cero enlaces rotos y cero URLs temporales de Figma en el repositorio.

---

## 13. Prohibido

- Hardcodear colores hexadecimales, fuentes o estilos arbitrarios fuera de `src/styles/tokens.css` y Tailwind.
- Hidratar secciones enteras en React cuando pueden ser componentes `.astro` estáticos.
- Dejar URLs temporales de assets del MCP de Figma en el código fuente.
- Animar propiedades de layout (`top`, `left`, `width`, `height`) o bloquear el LCP con WebGL.
- Agregar librerías de testing o dependencias pesadas no acordadas en la sección 2.
- Inventar precios, métricas, testimonios, números de contacto o enlaces que no estén confirmados.
- Dejar textos `Lorem ipsum` o placeholders sin resolver en producción.
