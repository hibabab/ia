"""
API FastAPI qui relie l'interface Next.js au code Python.
Lancement :  uvicorn server:app --reload --port 8000
"""
import datetime
import json
import traceback
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Literal

from fastapi import BackgroundTasks, FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from starlette.concurrency import run_in_threadpool

import chatbot
import history_store
import meetprep_core as core
import rag
import voice_analysis


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Pré-chargement du modèle vocal (optimisation optionnelle : ne bloque pas le démarrage)
    try:
        voice_analysis.start_loading_in_background()  # 1re analyse vocale plus rapide
    except AttributeError:
        print("[VOICE] start_loading_in_background absent — le modèle se chargera à la 1re requête")
    except Exception as e:
        print(f"[VOICE] pré-chargement impossible : {type(e).__name__}: {e}")

    # Indexe les fiches client au démarrage pour que le RAG global les trouve
    try:
        for f in (Path(__file__).parent / "client_jsons").glob("*.json"):
            rag.index_client_profile(f.stem, json.loads(f.read_text(encoding="utf-8")))
    except Exception:
        traceback.print_exc()
    yield


app = FastAPI(title="MeetPrep API", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_methods=["*"],
    allow_headers=["*"],
)


class Turn(BaseModel):
    speaker: Literal["ai", "user"]
    text: str


class ChatRequest(BaseModel):
    clientId: str
    meetingType: str
    service: str = ""
    context: str = ""
    scenario: dict | None = None
    messages: list[Turn] = []


class EvaluateRequest(BaseModel):
    clientId: str
    meetingType: str
    service: str = ""
    context: str = ""
    transcript: list[Turn]


class BotRequest(BaseModel):
    """Chatbot général : pas de clientId obligatoire."""
    meetingType: str = ""
    service: str = ""
    context: str = ""
    messages: list[Turn] = []


class RecommendRequest(BaseModel):
    query: str


class ScenarioRequest(BaseModel):
    clientId: str
    meetingType: str
    service: str = ""
    context: str = ""
    difficulty: Literal["facile", "moyen", "difficile"] = "moyen"


class HintRequest(BaseModel):
    clientId: str
    meetingType: str
    service: str = ""
    context: str = ""
    scenario: dict | None = None
    transcript: list[Turn]
    requested: bool = True


def _index_meeting(meeting_id, date, req: EvaluateRequest, transcript, result):
    """Tâche de fond : extrait la mémoire de la réunion et l'ajoute au RAG."""
    try:
        core.save_meeting_memory(meeting_id, date, req.clientId, req.meetingType,
                                 req.service, transcript, result, req.context)
    except Exception:
        traceback.print_exc()


@app.get("/health")
def health():
    return {"status": "ok", "model": core.MODEL_NAME}


@app.post("/scenario")
def scenario(req: ScenarioRequest):
    """Prépare le scénario de la réunion (agent scénariste)."""
    try:
        return core.build_scenario(req.clientId, req.meetingType, req.service,
                                   req.difficulty, req.context)
    except Exception as e:
        traceback.print_exc()
        raise HTTPException(status_code=502, detail=f"Erreur scénariste : {type(e).__name__}: {e}"[:400])


@app.post("/hint")
def hint(req: HintRequest):
    """Indice discret du coach (agent assistant). Ne bloque jamais la réunion."""
    try:
        return core.ask_assistant(req.clientId, req.meetingType, req.service, req.scenario,
                                  [t.model_dump() for t in req.transcript], req.context, req.requested)
    except Exception as e:
        traceback.print_exc()
        return {"intervenir": False, "type": "aucun", "indice": "", "raison": str(e)[:200]}


@app.post("/chat")
def chat(req: ChatRequest):
    try:
        text = core.client_reply(req.clientId, req.meetingType,
                                 [t.model_dump() for t in req.messages],
                                 req.service, req.context, req.scenario)
    except Exception as e:
        traceback.print_exc()
        raise HTTPException(status_code=502, detail=f"Erreur modèle : {type(e).__name__}: {e}"[:400])
    return {"text": text}


@app.post("/bot")
def bot(req: BotRequest):
    """Chatbot général, nourri par la mémoire RAG globale (tous clients)."""
    try:
        # Turn.speaker : "ai" = question client, "user" = réponse manager
        # chatbot.chat attend : "user" = question, "ai" = réponse
        msgs = [
            {"type": "user" if t.speaker == "ai" else "ai", "content": t.text}
            for t in req.messages
        ]
        text = chatbot.chat(
            msgs,
            meeting_type=req.meetingType,
            service=req.service,
            context=req.context,
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        traceback.print_exc()
        raise HTTPException(status_code=502, detail=f"Erreur chatbot : {type(e).__name__}: {e}"[:400])
    return {"text": text}


@app.post("/recommend")
def recommend(req: RecommendRequest):
    """Trouve le client le plus pertinent via le RAG sémantique et le LLM."""
    try:
        best_client_id = chatbot.recommend_client(req.query)

        if not best_client_id:
            return {"bestMatch": None}

        infos = {
            "millesimal": {"name": "MILLÉSIMAL", "logo": "🍷", "sector": "Fintech & Services financiers", "description": "Vente en ligne de grands vins"},
            "altyn": {"name": "ALTYN", "logo": "🏢", "sector": "Énergie et climat", "description": "Transition énergétique"},
            "bouygues": {"name": "Bouygues Telecom", "logo": "📱", "sector": "Télécommunications", "description": "Forfaits mobiles et internet"},
            "bpi": {"name": "BPI France", "logo": "🏦", "sector": "Banque publique d'investissement", "description": "Financement et conseil aux entreprises"},
            "distalmotion": {"name": "Distalmotion", "logo": "🤖", "sector": "Chirurgie robotique", "description": "Système DEXTER®"},
            "loreal": {"name": "L'Oréal", "logo": "💄", "sector": "Cosmétiques & Luxe", "description": "Produits de beauté"},
        }

        return {
            "bestMatch": {
                "id": best_client_id,
                **infos.get(best_client_id.lower(), {"name": best_client_id, "logo": "🏢", "sector": "", "description": ""})
            }
        }
    except Exception as e:
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/evaluate")
def evaluate(req: EvaluateRequest, background: BackgroundTasks):
    transcript = [t.model_dump() for t in req.transcript]
    try:
        result = core.evaluate(req.clientId, req.meetingType, transcript, req.service, req.context)
    except Exception as e:
        traceback.print_exc()
        raise HTTPException(status_code=502, detail=f"Erreur évaluation : {type(e).__name__}: {e}"[:400])

    # Historique (data/<entreprise>/) puis mémoire RAG ; une erreur ici ne bloque pas la réponse
    try:
        path = history_store.save_meeting(req.clientId, req.meetingType, transcript, result,
                                          req.service, req.context)
        date = datetime.datetime.now().isoformat(timespec="seconds")
        background.add_task(_index_meeting, path.stem, date, req, transcript, result)
    except Exception:
        traceback.print_exc()
    return result


@app.get("/history/{client_id}")
def history(client_id: str, limit: int = 10):
    return history_store.load_meetings(client_id, limit)


@app.get("/voice/status")
def voice_status():
    return voice_analysis.status()

@app.post("/voice")
async def voice(request: Request):
    """Reçoit un extrait WAV (16 kHz, mono, 16 bits) -> stress/confiance/engagement."""
    data = await request.body()
    try:
        return await run_in_threadpool(voice_analysis.analyze_wav_bytes, data)
    except Exception as e:
        traceback.print_exc()
        raise HTTPException(status_code=503, detail=str(e)[:300])