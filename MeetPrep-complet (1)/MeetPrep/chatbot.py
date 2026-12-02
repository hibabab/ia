"""
Chatbot général de préparation de réunion (MeetPrep) — SANS clientId.

Recherche RAG globale sur toute la collection ChromaDB (tous clients).
Si l'utilisateur mentionne une entreprise dans sa question
("compare ALTYN et L'Oréal", "les objections de MILLÉSIMAL"),
la recherche sémantique remonte les passages correspondants grâce
aux métadonnées client_id indexées.
"""
import os
from pathlib import Path

from dotenv import load_dotenv
from langchain_google_genai import ChatGoogleGenerativeAI

import rag

BASE_DIR = Path(__file__).parent
load_dotenv(BASE_DIR / ".env")

CHAT_MODEL = os.getenv("MODEL_NAME", "gemini-3.5-flash-lite")

SYSTEM_PROMPT = """Tu es l'assistant de préparation de réunion de Novalys Conseil (MeetPrep).
Tu aides un manager commercial à préparer ses réunions clients : découverte, proposition
commerciale, négociation, gestion de crise, suivi de projet, comité de décision.

Règles :
- Réponds TOUJOURS en français, de façon concrète et actionnable.
- Texte simple, pas de titres markdown ni de gras. Pour une liste, utilise des tirets.
- Reste bref : 6 à 10 lignes maximum, sauf demande explicite de détail.
- Appuie-toi UNIQUEMENT sur le CONTEXTE fourni ci-dessous (extraits de la mémoire RAG).
  Si l'information n'y est pas, dis-le clairement ("Je n'ai pas cette information dans
  la mémoire") et propose une question à poser pendant la réunion pour l'obtenir.
  N'invente jamais.
- Tu peux comparer plusieurs clients si la question le demande : utilise alors les
  passages de chaque client remontés par le contexte.
- Donne des conseils pratiques : questions à poser, phrases types, erreurs à éviter.
- Si la question n'a aucun rapport avec la vente, la relation client ou la préparation
  de réunions, ramène poliment la discussion sur ce sujet."""


# ------------------------------------------------------------------ RAG global
def _recherche_globale(query: str, k: int = 6) -> list[dict]:
    """Recherche sur TOUTE la collection, sans filtre client_id."""
    try:
        res = rag._get_collection().query(
            query_embeddings=[rag._get_embedder().embed_query(query)],
            n_results=k,
            include=["documents", "metadatas", "distances"],
        )
    except Exception as e:
        print(f"[CHATBOT] recherche globale impossible : {e}")
        return []
    hits = []
    for text, meta, dist in zip(res["documents"][0], res["metadatas"][0], res["distances"][0]):
        if dist <= rag.MAX_DISTANCE:
            hits.append({"text": text, "distance": round(dist, 3), **meta})
    return hits


def _formater_hits(hits: list[dict]) -> str:
    """Formate les passages avec leurs métadonnées (client, type, date)."""
    lines = []
    for h in hits:
        tags = [rag.KIND_LABELS.get(h.get("kind", ""), h.get("kind", ""))]
        if h.get("client_id"):
            tags.append(h["client_id"])
        if h.get("date"):
            tags.append(h["date"][:10])
        if h.get("meeting_type"):
            tags.append(h["meeting_type"])
        lines.append(f"- [{' | '.join(tags)}] {h['text']}")
    return "\n".join(lines)


def _contexte(question: str, meeting_type: str) -> str:
    """Contexte = extraits RAG globaux (aucun clientId requis)."""
    hits = _recherche_globale(question, k=6)
    if not hits:
        return ("Aucun passage pertinent trouvé dans la mémoire. "
                "Réponds à partir de bonnes pratiques commerciales générales.")
    entete = f"Type de réunion visé : {meeting_type or 'non précisé'}."
    return entete + "\n\n=== EXTRAITS DE LA MÉMOIRE (RAG, tous clients) ===\n" + _formater_hits(hits)


# ------------------------------------------------------------------ extraction texte
def _texte_depuis_reponse(reponse) -> str:
    """Gemini 3.x renvoie soit une str, soit une liste de blocs {type, text}.
    On ne garde que les blocs de type 'text' (on ignore les signatures)."""
    contenu = getattr(reponse, "content", reponse)

    if isinstance(contenu, str):
        return contenu.strip()

    if isinstance(contenu, list):
        morceaux = []
        for bloc in contenu:
            if isinstance(bloc, str):
                morceaux.append(bloc)
            elif isinstance(bloc, dict):
                if bloc.get("type") == "text" and isinstance(bloc.get("text"), str):
                    morceaux.append(bloc["text"])
                elif "text" in bloc and isinstance(bloc.get("text"), str) and "type" not in bloc:
                    morceaux.append(bloc["text"])
        return "".join(morceaux).strip()

    return str(contenu).strip()


# ------------------------------------------------------------------ API principale
def chat(messages: list[dict], meeting_type: str = "",
         service: str = "", context: str = "") -> str:
    """Répond à la dernière question en s'appuyant sur le RAG global."""
    if not messages:
        raise ValueError("Aucun message fourni.")

    derniere_question = next(
        (m["content"] for m in reversed(messages) if m.get("type") == "user"), ""
    )
    if not derniere_question.strip():
        raise ValueError("Aucune question utilisateur dans l'historique.")

    contexte = _contexte(derniere_question, meeting_type)

    if context.strip():
        contexte += f"\n\n=== CONSIGNES DU MANAGER ===\n{context.strip()}"
    if service.strip():
        contexte += f"\n\nService/produit Novalys à pousser : {service.strip()}"

    contents = []
    for m in messages[-12:]:
        role = "user" if m.get("type") == "user" else "model"
        text = (m.get("content") or "").strip()
        if text:
            contents.append({"role": role, "parts": [{"text": text[:4000]}]})

    if contents and contents[-1]["role"] == "user":
        contents[-1]["parts"][0]["text"] = (
            f"{contents[-1]['parts'][0]['text']}\n\n"
            f"[CONTEXTE INTERNE — à utiliser pour répondre]\n{contexte}"
        )

    llm = ChatGoogleGenerativeAI(
        model=CHAT_MODEL,
        google_api_key=os.getenv("GOOGLE_API_KEY"),
        max_output_tokens=900,
    )

    reponse = llm.invoke(
        [("system", SYSTEM_PROMPT)]
        + [(("human" if c["role"] == "user" else "ai"), c["parts"][0]["text"]) for c in contents]
    )

    return _texte_depuis_reponse(reponse)


# ------------------------------------------------------------------ Recommandation sémantique pure
def recommend_client(query: str) -> str | None:
    """
    Trouve le meilleur client pour un service donné en utilisant le RAG et le LLM.
    Zéro mot-clé : on demande à l'IA de comprendre le sens de la requête.
    """
    # 1. Recherche sémantique globale dans ChromaDB (on prend plus de résultats)
    hits = _recherche_globale(query, k=30)
    if not hits:
        return None

    # 2. On extrait les clients qui apparaissent dans ces résultats
    from collections import Counter
    client_counts = Counter(h.get("client_id") for h in hits if h.get("client_id"))
    candidats = list(client_counts.keys())
    
    if not candidats:
        return None

    # 3. On prépare le contexte pour le LLM avec les descriptions des clients candidats
    context_str = "Voici les clients candidats extraits de la base de données :\n"
    for c in candidats:
        profils = [h["text"] for h in hits if h.get("client_id") == c and h.get("kind") == "profil"]
        desc = " | ".join(profils[:5]) # On prend les 5 premiers champs
        context_str += f"- Client {c} : {desc}\n"

    # 4. On demande au LLM de choisir le meilleur client
    prompt = f"""Tu es un expert commercial.
    L'utilisateur veut proposer le service/produit suivant : "{query}"
    
    Voici les clients disponibles dans notre base de données avec leurs descriptions :
    {context_str}
    
    En te basant UNIQUEMENT sur le sens et la pertinence sémantique, quel est le SEUL client le plus adapté à cette offre ?
    Réponds uniquement par l'identifiant du client (par exemple : bpi, altyn, loreal). Ne donne aucune autre explication."""

    try:
        llm = ChatGoogleGenerativeAI(
            model=CHAT_MODEL,
            google_api_key=os.getenv("GOOGLE_API_KEY"),
            max_output_tokens=20, # Réponse très courte attendue
        )
        reponse = llm.invoke([("human", prompt)])
        choix = _texte_depuis_reponse(reponse).strip().lower()
        
        # On nettoie la réponse pour être sûr qu'elle correspond à un de nos candidats
        for c in candidats:
            if c.lower() in choix:
                return c
    except Exception as e:
        print(f"[CHATBOT] Erreur recommandation LLM : {e}")

    # Si le LLM échoue, on prend le client qui avait le plus de résultats RAG
    return candidats[0]