# 📮 La Correspondencia de Santa (Buzón de Santa)

Proyecto desarrollado para el reto **12 días construyendo con Gemini** de **Código Facilito · Powered by Google**.

- **App en vivo (Cloud Run):** https://buzon-de-santa-191498680493.us-central1.run.app
- **Base de datos en la nube:** Cloud Firestore (`FIRESTORE_NATIVE`, colección `cartas`)
- **Cerebro IA:** Gemini `gemini-3.5-flash` en Vertex AI (`location: "global"`, vía `@google/genai` sin API keys)

Aplicación web full-stack en **Node.js** desplegada en **Google Cloud Run**, conectada a **Gemini en Vertex AI** (`@google/genai`, sin API keys) y con persistencia y administración de cartas en **Cloud Firestore** (`@google-cloud/firestore`).

## Características

- **Cerebro IA con Vertex AI (`gemini-3.5-flash` en `location: "global"`):** Santa responde cada carta en el mismo idioma en que fue escrita con una personalidad irónica, creativa y única (*Director de Logística del Polo Norte S.A. de C.V.*).
- **Persistencia real en Cloud Firestore:** Todas las cartas, respuestas de Santa y estados se almacenan en la colección `cartas` en modo Native (`us-central1`).
- **Panel de administración del buzón:** Buscador en vivo, filtro por estado, contadores en tiempo real, cambio de estado de cada carta (`pendiente`, `aprobada`, `en_trineo`, `carbon`) y eliminación persistente.
- **3 diseños visuales intercambiables:** *Noche Polar*, *Polo Clásico* y *Taller Cálido* con nieve animada.
- **Cero API Keys:** Autenticación nativa en Google Cloud mediante la cuenta de servicio de Cloud Run (`roles/aiplatform.user` y `roles/datastore.user`).

## Endpoints del Backend (`server.js`)

| Método | Ruta | Descripción |
| --- | --- | --- |
| `GET` | `/api/health` | Estado del servicio, modelo Vertex AI y base de datos Cloud Firestore. |
| `POST` | `/api/carta` | Genera la respuesta de Santa con `@google/genai` (Vertex AI) y guarda la carta en Cloud Firestore. Devuelve `{ respuesta, letter, model, database }`. |
| `GET` | `/api/letters` | Lista las cartas guardadas en Cloud Firestore con soporte de `?status=` y `?q=`. |
| `PATCH` | `/api/letters/:id` | Actualiza el estado de auditoría/entrega de una carta en Cloud Firestore. |
| `DELETE` | `/api/letters/:id` | Elimina una carta de Cloud Firestore. |

## Ejecutar localmente

```bash
npm install
gcloud auth application-default login
GOOGLE_CLOUD_PROJECT=gdp-event-ibmq3e npm start
```

Abre `http://localhost:8080`.

## Despliegue en Google Cloud Run

```bash
gcloud config set project gdp-event-ibmq3e
gcloud services enable firestore.googleapis.com aiplatform.googleapis.com run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com
gcloud firestore databases create --location=us-central1 --type=firestore-native

./deploy.sh
```
