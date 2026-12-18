#!/usr/bin/env bash
set -euo pipefail

PROJECT_ID="gdp-event-ibmq3e"
SERVICE_NAME="buzon-de-santa"
REGION="us-central1"

echo "🎅 Configurando proyecto Google Cloud: ${PROJECT_ID}"
gcloud config set project "${PROJECT_ID}"

echo "☁️  Habilitando APIs necesarias (Firestore, Vertex AI, Cloud Run, Cloud Build, Artifact Registry)..."
gcloud services enable firestore.googleapis.com aiplatform.googleapis.com run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com --project="${PROJECT_ID}"

echo "🚀 Desplegando ${SERVICE_NAME} en Cloud Run (${REGION})..."
gcloud run deploy "${SERVICE_NAME}" \
  --source . \
  --region "${REGION}" \
  --project "${PROJECT_ID}" \
  --allow-unauthenticated \
  --update-env-vars "GOOGLE_CLOUD_PROJECT=${PROJECT_ID}"

echo "✅ ¡Despliegue completado! URL pública:"
gcloud run services describe "${SERVICE_NAME}" \
  --region "${REGION}" \
  --project "${PROJECT_ID}" \
  --format="value(status.url)"
