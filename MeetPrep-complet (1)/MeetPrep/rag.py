"""
RAG de MeetPrep : la mémoire des clients, stockée dans ChromaDB (embeddings Gemini).

Ce qui est indexé (collection "meetprep_memory"), toujours étiqueté avec client_id :
  - profil       : une ligne par champ de la fiche entreprise (client_jsons/)
  - echange      : une question du client + la réponse du manager
  - resume       : résumé de la réunion
  - engagement   : promesse faite par le manager
  - objection    : objection exprimée par le client
  - point_faible / point_fort : issus de l'évaluation

Important : le texte envoyé au modèle d'embedding contient le NOM DU CLIENT et le TYPE
de passage. Sans cela, une question comme "les objections de ALTYN" ne pourrait pas
retrouver les bons passages, car les métadonnées ne font pas partie de l'embedding.

Quota Gemini gratuit (100 embeddings par minute) :
  - si Gemini répond 429, on attend le délai demandé puis on réessaie ;
  - un passage déjà indexé et inchangé n'est PAS ré-embeddé (relancer ne coûte rien).

Utilisation en ligne de commande :
    python rag.py            # indexe ce qui est nouveau ou modifié
    python rag.py --force    # reconstruit tous les embeddings
"""
import hashlib
import json
import os
import re
import sys
import threading
import time
from pathlib import Path

import chromadb
from dotenv import load_dotenv
from langchain_google_genai import GoogleGenerativeAIEmbeddings

BASE_DIR = Path(__file__).parent
load_dotenv(BASE_DIR / ".env")

CHROMA_PATH = str(BASE_DIR / "chroma_db")
CLIENT_JSONS_DIR = BASE_DIR / "client_jsons"   # une fiche par client : <client_id>.json
COLLECTION_NAME = "meetprep_memory"
EMBEDDING_MODEL = os.getenv("EMBEDDING_MODEL", "models/gemini-embedding-001")

TOP_K = 4              # nombre de passages renvoyés par défaut
MAX_DISTANCE = 0.7     # distance cosinus : au-delà, le passage n'est pas pertinent
BATCH_SIZE = 50        # nombre de textes envoyés d'un coup au modèle d'embedding
CLES_IGNOREES = {"sources", "entreprises_citees", "error"}  # infos techniques du scraping

KIND_LABELS = {
    "profil": "Profil client",
    "echange": "Échange",
    "resume": "Résumé de réunion",
    "engagement": "Engagement du manager",
    "objection": "Objection du client",
    "point_faible": "Point à améliorer",
    "point_fort": "Point fort",
}

_lock = threading.Lock()
_collection = None
_embedder = None
_indexed_profiles: set[str] = set()


# ------------------------------------------------------------------ base
def _get_embedder() -> GoogleGenerativeAIEmbeddings:
    global _embedder
    with _lock:
        if _embedder is None:
            _embedder = GoogleGenerativeAIEmbeddings(
                model=EMBEDDING_MODEL,
                google_api_key=os.getenv("GOOGLE_API_KEY"),
            )
        return _embedder


def _get_collection():
    global _collection
    with _lock:
        if _collection is None:
            client = chromadb.PersistentClient(path=CHROMA_PATH)
            _collection = client.get_or_create_collection(
                COLLECTION_NAME, metadata={"hnsw:space": "cosine"}
            )
        return _collection


def _short_hash(text: str) -> str:
    return hashlib.md5(text.encode("utf-8")).hexdigest()[:10]


def _where(client_id: str | None, kinds: list[str] | None) -> dict | None:
    """Construit le filtre ChromaDB. None = pas de filtre (recherche sur tout)."""
    conditions = []
    if client_id:
        conditions.append({"client_id": client_id})
    if kinds:
        conditions.append({"kind": {"$in": kinds}})
    if not conditions:
        return None
    return conditions[0] if len(conditions) == 1 else {"$and": conditions}


def _avec_retry(fonction, *args, tentatives: int = 3):
    """Appelle fonction(*args). Si Gemini répond 429 (quota), attend le délai indiqué
    puis réessaie. Toute autre erreur est relancée tout de suite."""
    for essai in range(1, tentatives + 1):
        try:
            return fonction(*args)
        except Exception as e:
            quota = "RESOURCE_EXHAUSTED" in str(e) or "429" in str(e)
            if not quota or essai == tentatives:
                raise
            m = re.search(r"retry in (\d+(?:\.\d+)?)s", str(e), re.IGNORECASE)
            attente = min(float(m.group(1)) + 2, 65) if m else 40
            print(f"[RAG] quota Gemini atteint, nouvel essai dans {attente:.0f}s "
                  f"({essai}/{tentatives - 1})")
            time.sleep(attente)


def _texte_pour_embedding(texte: str, meta: dict) -> str:
    """Ajoute le client et le type de passage au texte, pour que la recherche
    sémantique "voie" de quelle entreprise et de quel sujet il s'agit."""
    label = KIND_LABELS.get(meta.get("kind", ""), meta.get("kind", ""))
    client = meta.get("client_id", "")
    return f"{label} - client {client} : {texte}"[:2000]


def _upsert(chunks: list[tuple[str, str, dict]], force: bool = False) -> int:
    """chunks : [(id, texte, métadonnées)]. Renvoie le nombre de passages réellement embeddés.
    - upsert : pas de doublon si on réenregistre ;
    - sans force, un passage déjà présent avec le même texte est ignoré (aucun quota consommé) ;
    - le document stocké est le texte original ; seul l'embedding utilise le préfixe."""
    chunks = [c for c in chunks if c[1].strip()]
    if not chunks:
        return 0

    collection = _get_collection()
    if not force:
        deja: dict[str, str] = {}
        for debut in range(0, len(chunks), BATCH_SIZE):
            res = collection.get(ids=[c[0] for c in chunks[debut:debut + BATCH_SIZE]],
                                 include=["documents"])
            deja.update(zip(res["ids"], res["documents"]))
        chunks = [c for c in chunks if deja.get(c[0]) != c[1][:2000]]

    for debut in range(0, len(chunks), BATCH_SIZE):
        lot = chunks[debut:debut + BATCH_SIZE]
        embeddings = _avec_retry(
            _get_embedder().embed_documents,
            [_texte_pour_embedding(c[1], c[2]) for c in lot],
        )
        collection.upsert(
            ids=[c[0] for c in lot],
            documents=[c[1][:2000] for c in lot],
            embeddings=embeddings,
            metadatas=[{k: str(v) for k, v in c[2].items()} for c in lot],
        )
    return len(chunks)


# ------------------------------------------------------------------ indexation
def index_client_profile(client_id: str, data: dict, force: bool = False) -> int:
    """Indexe la fiche entreprise (une seule fois par démarrage, sauf force=True).
    Supprime les champs qui n'existent plus, n'embedde que ce qui est nouveau ou modifié.
    Renvoie le nombre de passages embeddés."""
    if not data or (client_id in _indexed_profiles and not force):
        return 0

    chunks = []
    for key, value in data.items():
        if key in CLES_IGNOREES or value in (None, "", "Not found"):
            continue
        if not isinstance(value, str):
            value = json.dumps(value, ensure_ascii=False)
        chunks.append((f"profil:{client_id}:{_short_hash(str(key))}", f"{key} : {value}",
                       {"client_id": client_id, "kind": "profil", "source": str(key)}))

    collection = _get_collection()
    voulus = {c[0] for c in chunks}
    existants = collection.get(where=_where(client_id, ["profil"]), include=["metadatas"])["ids"]
    obsoletes = [i for i in existants if i not in voulus]
    if obsoletes:
        collection.delete(ids=obsoletes)

    nombre = _upsert(chunks, force=force)
    _indexed_profiles.add(client_id)
    return nombre


def index_all_profiles(force: bool = False) -> int:
    """Indexe TOUTES les fiches de client_jsons/ (à appeler au démarrage du serveur).
    Sans cela, seuls les clients déjà utilisés dans une réunion existent dans le RAG."""
    if not CLIENT_JSONS_DIR.exists():
        print(f"[RAG] dossier introuvable : {CLIENT_JSONS_DIR}")
        return 0

    total = 0
    for fichier in sorted(CLIENT_JSONS_DIR.glob("*.json")):
        try:
            data = json.loads(fichier.read_text(encoding="utf-8"))
            total += index_client_profile(fichier.stem, data, force=force)
        except Exception as e:
            print(f"[RAG] {fichier.name} ignoré : {type(e).__name__}: {e}")
    return total


def save_meeting(meeting_id: str, date: str, client_id: str, meeting_type: str, service: str,
                 transcript: list[dict], evaluation: dict | None = None,
                 memory: dict | None = None, force: bool = False) -> int:
    """Découpe une réunion en morceaux étiquetés et les enregistre. Renvoie leur nombre.
    transcript : [{"speaker": "ai" | "user", "text": "..."}]"""
    base = {"client_id": client_id, "meeting_type": meeting_type, "service": service or "",
            "date": date, "meeting_id": meeting_id}
    compteurs: dict[str, int] = {}
    chunks: list[tuple[str, str, dict]] = []

    def add(kind: str, text: str) -> None:
        text = (text or "").strip()
        if not text:
            return
        n = compteurs.get(kind, 0)
        compteurs[kind] = n + 1
        chunks.append((f"{meeting_id}:{kind}:{n}", text, {**base, "kind": kind}))

    # 1. échanges : question du client + réponse du manager
    question = None
    for t in transcript:
        if t["speaker"] == "ai":
            question = t["text"]
        elif question is not None:
            add("echange", f"Client : {question}\nManager : {t['text']}")
            question = None

    # 2. mémoire extraite par le LLM
    memory = memory or {}
    add("resume", memory.get("resume", ""))
    for e in memory.get("engagements", []):
        add("engagement", str(e))
    for o in memory.get("objections", []):
        add("objection", str(o))

    # 3. évaluation
    evaluation = evaluation or {}
    for p in evaluation.get("points_a_ameliorer", []):
        add("point_faible", str(p))
    for p in evaluation.get("points_positifs", []):
        add("point_fort", str(p))

    _upsert(chunks, force=force)
    return len(chunks)


# ------------------------------------------------------------------ recherche
def search(client_id: str | None, query: str, k: int = TOP_K,
           kinds: list[str] | None = None, max_distance: float | None = MAX_DISTANCE) -> list[dict]:
    """Passages les plus proches de la requête.
    - client_id renseigné : uniquement ce client
    - client_id = None    : tous les clients (recherche globale)
    - max_distance = None : aucun seuil (utile pour classer, pas pour filtrer)"""
    try:
        res = _get_collection().query(
            query_embeddings=[_avec_retry(_get_embedder().embed_query, query, tentatives=2)],
            n_results=k, where=_where(client_id, kinds),
            include=["documents", "metadatas", "distances"],
        )
    except Exception as e:
        print(f"[RAG] recherche impossible : {type(e).__name__}: {e}")
        return []

    hits = []
    for text, meta, dist in zip(res["documents"][0], res["metadatas"][0], res["distances"][0]):
        if max_distance is None or dist <= max_distance:
            hits.append({"text": text, "distance": round(dist, 3), **meta})
    return hits


def list_passages(client_id: str, kinds: list[str], limit: int = 10) -> list[dict]:
    """Passages d'un client pour certains types (ex. engagement, objection), du plus récent
    au plus ancien. Pas de recherche sémantique : aucun embedding, donc aucun quota."""
    res = _get_collection().get(where=_where(client_id, kinds), include=["documents", "metadatas"])
    passages = [{"text": d, **m} for d, m in zip(res["documents"], res["metadatas"])]
    passages.sort(key=lambda p: p.get("date", ""), reverse=True)
    return passages[:limit]


def format_hits(hits: list[dict], show_client: bool = False) -> str:
    """Formate les passages pour le LLM : [type | client | date | réunion] texte."""
    lines = []
    for h in hits:
        tags = [KIND_LABELS.get(h.get("kind", ""), h.get("kind", ""))]
        if show_client and h.get("client_id"):
            tags.append(h["client_id"])
        if h.get("date"):
            tags.append(h["date"][:10])
        if h.get("meeting_type"):
            tags.append(h["meeting_type"])
        lines.append(f"- [{' | '.join(tags)}] {h['text']}")
    return "\n".join(lines)


def search_text(client_id: str | None, query: str, k: int = TOP_K,
                kinds: list[str] | None = None) -> str:
    """Même chose que search(), mais formaté en texte pour le LLM."""
    return format_hits(search(client_id, query, k, kinds), show_client=client_id is None)


# ------------------------------------------------------------------ clients
def list_clients() -> list[str]:
    """Identifiants de tous les clients qui ont un profil dans le RAG."""
    res = _get_collection().get(where=_where(None, ["profil"]), include=["metadatas"])
    return sorted({m["client_id"] for m in res["metadatas"] if m.get("client_id")})


def get_profile_text(client_id: str) -> str:
    """Toute la fiche d'un client, une ligne par champ."""
    res = _get_collection().get(where=_where(client_id, ["profil"]), include=["documents"])
    return "\n".join(f"- {d}" for d in sorted(res["documents"]))


def rank_clients(query: str, top: int = 5, k: int = 40) -> list[tuple[str, float]]:
    """Classe les clients par proximité sémantique avec la requête (profils uniquement).
    Score d'un client = moyenne de ses 3 meilleurs passages (1 - distance).
    On ne filtre pas par seuil : ici on veut un classement, pas un tri pertinent/non pertinent."""
    hits = search(None, query, k=k, kinds=["profil"], max_distance=None)

    similarites: dict[str, list[float]] = {}
    for h in hits:
        if h.get("client_id"):
            similarites.setdefault(h["client_id"], []).append(1 - h["distance"])

    scores = {}
    for client_id, sims in similarites.items():
        meilleures = sorted(sims, reverse=True)[:3]
        scores[client_id] = sum(meilleures) / len(meilleures)

    return sorted(scores.items(), key=lambda x: x[1], reverse=True)[:top]


# ------------------------------------------------------------------ ré-indexation
def reindex_history(force: bool = False) -> int:
    """Ré-indexe data/<entreprise>/meeting_*.json (échanges + évaluation, sans appel LLM)."""
    import history_store

    total = 0
    for f in sorted(history_store.DATA_DIR.rglob("meeting_*.json")):
        try:
            m = json.loads(f.read_text(encoding="utf-8"))
            transcript = [{"speaker": "ai" if t["speaker"] == "Client" else "user", "text": t["message"]}
                          for t in m.get("transcript", [])]
            total += save_meeting(f.stem, m.get("date", ""), m.get("client_id", f.parent.name),
                                  m.get("meeting_type", ""), "", transcript, m.get("evaluation"),
                                  force=force)
        except Exception as e:
            print(f"[RAG] {f.name} ignoré : {type(e).__name__}: {e}")
    return total


if __name__ == "__main__":
    forcer = "--force" in sys.argv
    print(f"{index_all_profiles(force=forcer)} passages de profils embeddés.")
    print(f"{reindex_history(force=forcer)} morceaux d'historique traités.")