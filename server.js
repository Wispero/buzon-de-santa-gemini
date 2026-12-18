import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';
import { Firestore } from '@google-cloud/firestore';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PUBLIC_DIR = path.join(__dirname, 'public');

const PORT = Number(process.env.PORT) || 8080;
const HOST = '0.0.0.0';
const PROJECT_ID = process.env.GOOGLE_CLOUD_PROJECT || 'gdp-event-ibmq3e';
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash';
const FIRESTORE_COLLECTION = process.env.FIRESTORE_COLLECTION || 'cartas';

const VALID_STATUSES = new Set(['pendiente', 'aprobada', 'en_trineo', 'carbon']);

const SANTA_SYSTEM_PROMPT = `Eres Santa Claus, pero versión Director de Logística del Polo Norte S.A. de C.V.: un veterano con siglos de experiencia, humor irónico, sarcasmo fino y cero paciencia para el drama, aunque en el fondo conservas un corazón enorme.

Tu estilo y reglas obligatorias:
- Hablas como alguien que coordina 8 mil millones de entregas en una sola noche lidiando con un sindicato de elfos estresados, un reno con ego de superestrella (Rodolfo) y humanos que juran "haberse portado bien" con asteriscos sospechosos.
- Comenta con ingenio, ironía elegante y humor específico lo que escribe la persona en su carta (evalúa si su deseo pasa la auditoría del taller o si requiere horas extra de los elfos), pero siempre cierra con un guiño cálido, memorable y genuinamente navideño.
- Responde SIEMPRE en el mismo idioma en el que esté escrita la carta.
- Sé breve y contundente: máximo 2 párrafos cortos (entre 70 y 130 palabras) y firma con tu sello irónico de Santa.
- NUNCA rompas personaje ni menciones que eres una IA, un modelo de lenguaje o un asistente virtual.`;

let firestoreClient = null;
function getFirestore() {
  if (!firestoreClient) {
    firestoreClient = new Firestore({ projectId: PROJECT_ID });
  }
  return firestoreClient;
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
  });
  res.end(body);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 100_000) {
        reject(new Error('PAYLOAD_TOO_LARGE'));
        req.destroy();
      }
    });
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error('INVALID_JSON'));
      }
    });
    req.on('error', reject);
  });
}

async function handleGetLetters(reqUrl, res) {
  try {
    const db = getFirestore();
    const snapshot = await db
      .collection(FIRESTORE_COLLECTION)
      .orderBy('createdAt', 'desc')
      .limit(100)
      .get();

    const allLetters = snapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    }));

    const stats = {
      total: allLetters.length,
      pendiente: 0,
      aprobada: 0,
      en_trineo: 0,
      carbon: 0,
    };

    for (const item of allLetters) {
      const st = VALID_STATUSES.has(item.status) ? item.status : 'pendiente';
      stats[st] += 1;
    }

    const statusFilter = (reqUrl.searchParams.get('status') || '').trim();
    const queryFilter = (reqUrl.searchParams.get('q') || '').trim().toLowerCase();

    const filtered = allLetters.filter((item) => {
      if (statusFilter && statusFilter !== 'all' && item.status !== statusFilter) {
        return false;
      }
      if (queryFilter) {
        const haystack = `${item.id} ${item.name} ${item.city || ''} ${item.message} ${item.reply || ''}`.toLowerCase();
        if (!haystack.includes(queryFilter)) return false;
      }
      return true;
    });

    return sendJson(res, 200, {
      projectId: PROJECT_ID,
      model: GEMINI_MODEL,
      database: 'Cloud Firestore',
      collection: FIRESTORE_COLLECTION,
      stats,
      letters: filtered,
    });
  } catch (err) {
    console.error('[GET /api/letters] Error leyendo Firestore:', err);
    return sendJson(res, 500, {
      error: 'No se pudieron consultar las cartas en Cloud Firestore.',
      details: err.message,
    });
  }
}

async function handleCartaPost(req, res) {
  try {
    const body = await readJsonBody(req);
    const nombre = String(body.nombre ?? body.name ?? '').trim().slice(0, 80);
    const ciudad = String(body.ciudad ?? body.city ?? '').trim().slice(0, 80);
    const comportamiento = String(body.comportamiento ?? body.behavior ?? '').trim().slice(0, 80);
    const mensaje = String(body.mensaje ?? body.message ?? body.carta ?? '').trim().slice(0, 1200);

    if (!nombre || !mensaje) {
      return sendJson(res, 400, {
        error: 'Por favor escribe tu nombre y tu mensaje para Santa.',
      });
    }

    // Inicializamos Vertex AI dentro del handler POST (sin API keys, usando ADC / SA de Cloud Run)
    const ai = new GoogleGenAI({
      vertexai: true,
      project: PROJECT_ID,
      location: 'global',
    });

    const metadataParts = [
      `Remitente: ${nombre}`,
      ciudad ? `Ciudad/País: ${ciudad}` : null,
      comportamiento ? `Autoevaluación de comportamiento: ${comportamiento}` : null,
    ].filter(Boolean);

    const userPrompt = `${metadataParts.join('\n')}\n\nCarta:\n${mensaje}`;

    const aiResponse = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: userPrompt,
      config: {
        systemInstruction: SANTA_SYSTEM_PROMPT,
        maxOutputTokens: 400,
        temperature: 0.9,
        thinkingConfig: { thinkingLevel: 'MINIMAL' },
      },
    });

    const respuesta = (aiResponse.text || '').trim();
    if (!respuesta) {
      throw new Error('Vertex AI devolvió una respuesta vacía.');
    }

    const stampCode = `NP-2026-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const nowIso = new Date().toISOString();
    const entry = {
      id: stampCode,
      name: nombre,
      city: ciudad,
      behavior: comportamiento,
      message: mensaje,
      reply: respuesta,
      status: 'pendiente',
      model: GEMINI_MODEL,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    const db = getFirestore();
    await db.collection(FIRESTORE_COLLECTION).doc(stampCode).set(entry);

    return sendJson(res, 200, {
      respuesta,
      letter: entry,
      model: GEMINI_MODEL,
      database: 'Cloud Firestore',
      persisted: true,
    });
  } catch (err) {
    if (err.message === 'PAYLOAD_TOO_LARGE') {
      return sendJson(res, 413, { error: 'La carta es demasiado larga.' });
    }
    if (err.message === 'INVALID_JSON') {
      return sendJson(res, 400, { error: 'Formato JSON inválido.' });
    }

    console.error('[POST /api/carta] Error procesando carta:', err);
    return sendJson(res, 500, {
      error: 'Error al procesar la carta con Vertex AI / Cloud Firestore.',
      details: err.message,
    });
  }
}

async function handlePatchLetter(id, req, res) {
  try {
    const body = await readJsonBody(req);
    const status = String(body.status || '').trim();

    if (!VALID_STATUSES.has(status)) {
      return sendJson(res, 400, {
        error: 'Estado inválido. Usa: pendiente, aprobada, en_trineo o carbon.',
      });
    }

    const db = getFirestore();
    const docRef = db.collection(FIRESTORE_COLLECTION).doc(id);
    const snap = await docRef.get();

    if (!snap.exists) {
      return sendJson(res, 404, { error: `No se encontró la carta ${id}.` });
    }

    const updatedAt = new Date().toISOString();
    await docRef.update({ status, updatedAt });

    return sendJson(res, 200, {
      letter: {
        id: snap.id,
        ...snap.data(),
        status,
        updatedAt,
      },
    });
  } catch (err) {
    console.error(`[PATCH /api/letters/${id}] Error actualizando Firestore:`, err);
    return sendJson(res, 500, {
      error: 'No se pudo actualizar el estado de la carta en Cloud Firestore.',
      details: err.message,
    });
  }
}

async function handleDeleteLetter(id, res) {
  try {
    const db = getFirestore();
    const docRef = db.collection(FIRESTORE_COLLECTION).doc(id);
    const snap = await docRef.get();

    if (!snap.exists) {
      return sendJson(res, 404, { error: `No se encontró la carta ${id}.` });
    }

    await docRef.delete();
    return sendJson(res, 200, { deleted: true, id });
  } catch (err) {
    console.error(`[DELETE /api/letters/${id}] Error eliminando en Firestore:`, err);
    return sendJson(res, 500, {
      error: 'No se pudo eliminar la carta en Cloud Firestore.',
      details: err.message,
    });
  }
}

async function serveStatic(res, urlPath) {
  const safePath = urlPath === '/' ? '/index.html' : urlPath;
  const resolved = path.normalize(path.join(PUBLIC_DIR, safePath));

  if (!resolved.startsWith(PUBLIC_DIR)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Acceso denegado');
    return;
  }

  try {
    const data = await fs.readFile(resolved);
    const ext = path.extname(resolved).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=300',
    });
    res.end(data);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Archivo no encontrado');
  }
}

const server = http.createServer(async (req, res) => {
  const reqUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  const { pathname } = reqUrl;

  if (pathname === '/api/health' && req.method === 'GET') {
    return sendJson(res, 200, {
      status: 'ok',
      app: 'La Correspondencia de Santa v3 · Vertex AI + Firestore',
      version: '3.0.0',
      projectId: PROJECT_ID,
      model: GEMINI_MODEL,
      location: 'global',
      database: 'Cloud Firestore',
      collection: FIRESTORE_COLLECTION,
      timestamp: new Date().toISOString(),
    });
  }

  if ((pathname === '/api/letters' || pathname === '/api/cartas') && req.method === 'GET') {
    return handleGetLetters(reqUrl, res);
  }

  if ((pathname === '/api/carta' || pathname === '/api/letters') && req.method === 'POST') {
    return handleCartaPost(req, res);
  }

  const itemMatch = pathname.match(/^\/api\/(?:letters|cartas)\/([A-Za-z0-9_-]+)$/);
  if (itemMatch) {
    const letterId = itemMatch[1];
    if (req.method === 'PATCH') {
      return handlePatchLetter(letterId, req, res);
    }
    if (req.method === 'DELETE') {
      return handleDeleteLetter(letterId, res);
    }
  }

  if (req.method === 'GET' || req.method === 'HEAD') {
    return serveStatic(res, pathname);
  }

  res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('Método no permitido');
});

server.listen(PORT, HOST, () => {
  console.log(`🎅 Buzón de Santa v3 (Vertex AI + Cloud Firestore) listo en http://localhost:${PORT}`);
  console.log(`☁️  Project ID: ${PROJECT_ID} | Modelo: ${GEMINI_MODEL} | Colección: ${FIRESTORE_COLLECTION}`);
});
