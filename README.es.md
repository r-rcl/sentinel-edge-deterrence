# SENTINEL EDGE // Motor de Disuasión Activa y Patrones

> **"Las cámaras de seguridad tradicionales no evitan los robos; solo los registran después de que ocurren."**

🌐 **Idioma:** [English](README.md) | **Español**  
🔗 **Prototipo Interactivo en Vivo:** [sentinel-edge-deterrence.vercel.app](https://sentinel-edge-deterrence.vercel.app)

---

## 1. El Problema, Motivación Real y Soluciones Propuestas

En barrios residenciales, corredores de transporte congestionados y ferias o mercados abiertos concurridos en Latinoamérica, tanto las cámaras CCTV privadas como las públicas funcionan principalmente como archivos forenses pasivos en lugar de herramientas de prevención activa:

1. **Perímetros residenciales y costos de hardware:** Las cámaras CCTV domésticas antiguas o básicas graban video en discos locales sin emitir ninguna advertencia inmediata mientras un intruso merodea afuera o prueba una puerta. Reemplazar todo el parque de cámaras por hardware especializado resulta costoso para hogares y pequeños negocios.
2. **Puntos de congestión vehicular (*trancaderas*):** Incluso en intersecciones concurridas equipadas con cámaras públicas de vigilancia, los operadores humanos no pueden observar todas las transmisiones en vivo al mismo tiempo. Cuando un oportunista se acerca o sube a un vehículo detenido en el tráfico, arrebata el celular de un pasajero y huye a pie, la cámara graba el robo en silencio; para cuando se revisa la grabación, los objetos robados ya fueron trasladados o revendidos.
3. **Ferias y mercados abiertos concurridos (*ferias*):** En mercados callejeros densos, los carteristas siguen una cinemática conductual distinta a la de un comprador normal: permanecen en cuellos de botella de gente, se acercan repetidamente a mochilas o bolsillos sin mirar puestos comerciales y se desvían bruscamente tras el contacto. Las reglas simples de movimiento o cruce de línea fallan en multitudes densas.

### Soluciones Propuestas

**Sentinel Edge** es un concepto de producto y prueba de concepto interactiva que explora una capa centrada en software para transformar eventos de cámara pasivos en evaluación de riesgo en tiempo real y respuesta estructurada sin exigir reemplazar el hardware existente desde el inicio:

- **Capa de software sobre cámaras existentes:** Evalúa telemetría conductual estructurada en un nodo *edge* local (`tiempo de permanencia`, `transiciones de zona`, `cambios de ritmo`, `interacción con puerta/proximidad`) en lugar de obligar a reemplazos costosos de cámaras o depender de disparadores de movimiento de un solo cuadro.
- **Perímetros residenciales (disuasión autónoma escalonada):** Puntúa secuencias de múltiples pasos localmente en milisegundos para escalar proporcionalmente (`NORMAL` hasta `LEVEL 3`), activando disuasión física (`FLOODLIGHTS_ON`, `DETERRENCE_VOICE_WARNING`, `LOCAL_SIREN_ACTIVE`) solo cuando se confirman secuencias hostiles, evitando fatiga de alertas.
- **Puntos de congestión vehicular (triaje prioritario automatizado y mapas de calor):** Reemplaza la vigilancia pasiva de pantallas por alertas conductuales instantáneas (`DISPATCH_ALERT_SENT`) e indexación de puntos críticos a 30 días (`HOTSPOT_PATTERN_TAGGED`) para que centros de monitoreo y patrullas anticipen intersecciones de alto riesgo.
- **Ferias y mercados concurridos (alertas de trayectoria y proximidad):** Extiende el mismo modelo de puntuación secuencial para marcar comportamientos de proximidad repetida sin interacción comercial seguidos de salidas rápidas, enviando avisos discretos al personal de seguridad en sitio en lugar de sirenas ruidosas.

*(Nota: Esta aplicación web es una prueba de concepto interactiva construida con Next.js, TypeScript y Tailwind CSS que simula tres escenarios principales —entrega diurna normal, intrusión nocturna perimetral y robo oportunista en congestión vehicular— para validar el motor de puntuación determinista, el flujo de disuasión y el triaje estructurado con IA; la integración física con cámaras RTSP, modelos de visión en multitudes y validación en campo corresponden a etapas futuras).*

---

## 2. Arquitectura Principal

```text
+-----------------------+     +-----------------------------------+     +----------------------------------+
| Telemetría Cámara Edge| --> | Puntuación Conductual Determinista| --> | Disuasión Autónoma / Despacho    |
| (zona, permanencia,   |     | evaluateEventSequence() [0..100]  |     | Reflectores / Sirena / Pre-Alerta|
|  velocidad, puerta, hr|     | Umbrales Normal | L1 | L2 | L3    |     | + Índice Patrones Hotspot 30d  |
+-----------------------+     +-----------------------------------+     +----------------------------------+
                                                |
                                                v
                              +-----------------------------------+
                              | Triaje IA Fundamentado(/api/triage)|
                              | gpt-4o-mini (temp 0.2, JSON) O    |
                              | Respaldo Determinista Automático  |
                              +-----------------------------------+
```

### Por qué la Puntuación Determinista se Ejecuta Antes del LLM

Los modelos de lenguaje (LLM) son útiles para resumir evidencia estructurada para operadores humanos, pero no deben controlar lógica de seguridad en tiempo real ni disparar sirenas físicas:

- **Sin umbrales alucinados:** Un LLM nunca debe adivinar si `25s` de permanencia frente a una puerta o un `SUDDEN_APPROACH` ameritan una sirena de 110 dB. `evaluateEventSequence()` en `src/lib/threat-scoring.ts` calcula primero puntajes exactos y reproducibles (`0–100`), niveles de umbral y reglas activadas.
- **Latencia determinista y seguridad offline:** La evaluación de reglas se ejecuta de forma síncrona en memoria en microsegundos, garantizando que la disuasión local funcione incluso si caen las APIs externas o la conexión WAN.
- **Fundamentación estricta:** La ruta `/api/triage` (`src/app/api/triage/route.ts`) envía el objeto `ThreatAssessment` ya calculado y la secuencia `CameraEvent[]` a `gpt-4o-mini` (`temperature: 0.2`, modo JSON) prohibiendo inventar rostros, armas o acciones no registradas. Cuando `OPENAI_API_KEY` no está configurada o falla la petición externa, el servidor devuelve inmediatamente un informe determinista derivado de `assessment.matchedPatterns` y `events`.

### Módulos Principales

- `src/lib/threat-scoring.ts` — Tipos estrictos `CameraEvent` / `ThreatAssessment` y motor `evaluateEventSequence()`.
- `src/lib/demo-scenarios.ts` — `DEMO_SCENARIOS` con 3 secuencias de eventos de múltiples pasos.
- `src/components/TacticalZoneMap.tsx` — Esquema espacial SVG dinámico que alterna entre el plano `HOME_PERIMETER` y el corredor multicarril `URBAN_TRANSIT`.
- `src/components/HistoricalPatternsPanel.tsx` — Gráfico de distribución horaria móvil a 30 días e índice de corredores de alto riesgo con etiquetado `+1` en vivo.
- `src/app/page.tsx` — Panel Command Center en modo oscuro con reproducción paso a paso cada 1.5s, medidor de puntaje de riesgo, registro de disuasión autónoma e informe de triaje automático.
- `src/app/api/triage/route.ts` — Endpoint `POST` validado compatible con OpenAI `gpt-4o-mini` y respaldo determinista automático.

---

## 3. Escenarios Incluidos

| Escenario | Modo | Secuencia Conductual | Puntaje y Resultado Esperado |
| :--- | :--- | :--- | :--- |
| **A: Entrega Diurna de Paquete** | `HOME_PERIMETER` | `14:20` — Repartidor camina por `SIDEWALK`, permanece `8s` en `DOOR_ENTRY` con ritmo `STEADY` y `doorInteraction: false`, luego se retira. | **10 (`NORMAL`)** — Solo registro pasivo; no activa sirena ni reflectores. |
| **B: Intrusión Nocturna Perimetral** | `HOME_PERIMETER` | `02:45` — Sujeto se acerca de noche (`+25`), merodea en `DOOR_ENTRY` durante `25s` (`+35`), luego fuerza la manija de la puerta (`+30`). | **100 (`LEVEL_3_CRITICAL`)** — Activa `FLOODLIGHTS_ON`, `LOCAL_SIREN_ACTIVE` y genera informe de triaje. |
| **C: Robo Oportunista en Congestión** | `URBAN_TRANSIT` | `18:50` — Sujeto permanece junto a `SLOW_TRAFFIC_LANE` (`+15`), ejecuta `SUDDEN_APPROACH` + `doorInteraction` brusca en auto detenido (`+40`), luego huye con `SPRINT_TO_WALK` (`+35`). | **100 (`LEVEL_3_CRITICAL`)** — Activa `DISPATCH_ALERT_SENT`, `HOTSPOT_PATTERN_TAGGED` (`+1` en el corredor) y genera informe de triaje. |

---

## 4. Instalación Local y Compromisos Técnicos (Trade-offs)

### Ejecución en Local

```bash
npm install
npm run dev
```

Abre [http://localhost:3000](http://localhost:3000).

Configuración opcional de OpenAI (crea `.env.local` en la raíz del proyecto; si se omite, la aplicación usa el motor determinista de respaldo automáticamente sin configuración):

```bash
OPENAI_API_KEY=sk-tu-clave-aqui
```

Comandos de verificación:

```bash
npx tsc --noEmit
npm run build
```

### Compromisos Técnicos (Engineering Trade-offs)

- **Flujos de eventos simulados vs. worker RTSP/YOLO en vivo:** Este prototipo reproduce secuencias deterministas `CameraEvent` en lugar de decodificar video RTSP en vivo. En producción, un pipeline de visión local (ej. TensorRT/ONNX YOLOv8 + ByteTrack/BoT-SORT) ejecutándose en un nodo *edge* (Jetson Orin Nano / N100) emitiría eventos JSON estructurados de zona/permanencia/cinemática a 5–10 FPS hacia esta misma interfaz (`CameraEvent`).
- **Resiliencia offline (diseño de cola SQLite WAL):** El encabezado indica `OFFLINE QUEUE READY` para reflejar el modelo objetivo de despliegue en el borde: una base de datos local SQLite en modo WAL almacena incidentes puntuados y referencias cifradas durante cortes de red y los sincroniza al recuperarse la conexión, manteniendo la disuasión local (reflectores/sirena) 100 % independiente de internet.
- **Pesos estáticos vs. umbrales calibrados por sitio:** Los pesos aditivos fijos (`+25` noche, `+35` permanencia `>15s`, etc.) hacen que el comportamiento sea transparente y auditable en demostraciones, mientras que despliegues multisitio parametrizarían los umbrales de permanencia y horarios activos según la geometría de cada cámara.
