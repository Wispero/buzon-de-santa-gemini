# SPEC.md — Buzón de Santa v1 (La correspondencia de Santa)

> Proyecto del reto **12 días construyendo con Gemini** (Código Facilito · Powered by Google) — **Día 4: Etapa 2 · Web en la Nube**.

## 1. Datos del Proyecto en Google Cloud

- **Project ID:** `gdp-event-ibmq3e` (número `191498680493`)
- **Servicio Cloud Run:** `buzon-de-santa`
- **URL pública (Cloud Run):** https://buzon-de-santa-191498680493.us-central1.run.app
- **Región:** `us-central1`
- **Modelo Vertex AI:** `gemini-3.5-flash` (`location: "global"`, sin API Keys vía `@google/genai`)
- **Base de datos:** Cloud Firestore (modo Native, `us-central1`, colección `cartas`)
- **Puerto del contenedor:** `8080` (configurable vía variable de entorno `PORT`)

## 2. Objetivo de la versión 1 (Día 4)

Construir y desplegar una aplicación web festiva e interactiva llamada **Buzón de Santa v1** donde cualquier persona pueda escribir y enviar su carta a Santa Claus, experimentar con distintos **diseños visuales** y elegir la **personalidad de Santa** que responderá a su carta.

La arquitectura queda lista para evolucionar en los siguientes días del reto:
- **Etapa 2 (Días 4–6):** App web desplegada en Google Cloud Run.
- **Etapa 3 (Días 7–9 — Cerebro IA):** Conectar el endpoint `POST /api/letters` con la API de **Gemini** para generar respuestas dinámicas según la personalidad de Santa.
- **Etapa 4 (Días 10–12 — Memoria y Cierre):** Persistir cartas y respuestas en base de datos (p. ej. Firestore) en lugar de almacenamiento en memoria.

## 3. Requisitos Funcionales

1. **Formulario de carta a Santa:**
   - Nombre de quien escribe (obligatorio).
   - Ciudad o país (opcional).
   - Edad o categoría (opcional).
   - Lista de deseos / mensaje para Santa (obligatorio).
   - Selector de **personalidad de Santa**:
     - *Clásico y entrañable* (cálido, tradicional, "Jo, jo, jo").
     - *Santa Tech / Geek* (habla de algoritmos, nube y trineo optimizado).
     - *Santa Poético* (responde con rima y magia navideña).
     - *Santa Directo y Divertido* (ocurrente, breve y con humor amable).
2. **Respuesta inmediata de Santa (v1):**
   - Al enviar la carta, el servidor genera un sello postal único, registra la carta en el buzón y devuelve una respuesta acorde a la personalidad elegida.
3. **Buzón de correspondencia enviada:**
   - Vista en tiempo real de las cartas enviadas en la sesión con su respuesta, sello postal y hora de envío.
4. **Explorador de diseños (Tarea del Día 4):**
   - Selector de temas visuales en vivo para probar distintos estilos:
     - **Noche Polar** (azul profundo, dorado y nieve animada).
     - **Polo Norte Clásico** (rojo navideño, crema pergamino y verde pino).
     - **Taller Acogedor** (ámbar cálido, madera y luz de chimenea).
5. **Salud del servicio:**
   - Endpoint `GET /api/health` que expone estado, versión y `projectId` (`gdp-event-kgtunq`).

## 4. Arquitectura Técnica

- **Runtime:** Node.js 22+ (sin dependencias externas pesadas en v1 para arranque instantáneo y contenedor ligero).
- **Backend (`server.js`):** Servidor HTTP nativo que sirve el frontend estático (`public/`) y la API JSON (`/api/health`, `/api/personalities`, `/api/letters`).
- **Frontend (`public/`):** HTML5 semántico, CSS moderno con variables para cambio de tema instantáneo y JavaScript vanilla modular.
- **Contenedor (`Dockerfile`):** Imagen `node:22-slim`, escucha en `0.0.0.0:$PORT` (por defecto `8080`), lista para `gcloud run deploy --source .`.

## 5. Criterios de Aceptación

- [x] La app corre localmente en `http://localhost:8080`.
- [x] Permite cambiar entre los 3 diseños visuales sin recargar la página.
- [x] Permite enviar una carta eligiendo personalidad de Santa y ver la respuesta al instante.
- [x] `GET /api/health` responde `200 OK` con `projectId: "gdp-event-kgtunq"`.
- [x] Desplegable en Google Cloud Run dentro del proyecto `gdp-event-kgtunq` (desplegado en https://buzon-de-santa-1073209919738.us-central1.run.app).
