"""
Agent client simulé MeetPrep — version améliorée.

Architecture LangGraph :
START -> analyse -> agent -> (tools -> agent)* -> verify
                                      verify -> agent (2 corrections max) ou END

Décisions :
- LLM Analyste : qualité, humeur, objections résolues, points forts/faibles.
- Python : confiance, difficulté, fréquence des questions challengeantes.
- LLM Client : sélection contextuelle d'une objection, Tool Calling, réponse.
- LLM Juge : contrôle du rôle, de la cohérence et de la réponse.
- RAG / historique : outils de mémoire appelés à la demande par le LLM Client.
"""

from typing import Literal

from langchain_core.messages import AIMessage, HumanMessage, SystemMessage, ToolMessage
from langchain_core.tools import tool
from langgraph.graph import END, START, MessagesState, StateGraph
from langgraph.prebuilt import ToolNode, tools_condition
from pydantic import BaseModel, Field

import history_store
import rag


# ---------------------------------------------------------------------
# Configuration
# ---------------------------------------------------------------------

MAX_RETRIES = 2
RECURSION_LIMIT = 30
CONFIANCE_MIN, CONFIANCE_MAX = 0, 10
MOTS_MIN = 4
REPONSE_REPLI = "Excusez-moi, pouvez-vous reformuler ? Je n'ai pas bien saisi."

SEUIL_HAUT = 8
SEUIL_BAS = 3
SERIE = 2

PERSONNALITE_DEFAUT = "calme"
NIVEAU_DEFAUT = "intermediaire"


PERSONNALITES = {
    "calme": {
        "label": "calme et coopératif",
        "confiance": 6,
        "comportement": (
            "Tu es aimable, posé et ouvert à la discussion. Tu écoutes, poses "
            "des questions simples et tu es prêt à avancer si le manager est clair."
        ),
    },
    "exigeant": {
        "label": "exigeant et difficile à convaincre",
        "confiance": 3,
        "comportement": (
            "Tu es direct et peu patient avec le flou. Tu demandes des preuves, "
            "des chiffres et des engagements précis."
        ),
    },
    "hesitant": {
        "label": "hésitant, a besoin d'être rassuré",
        "confiance": 4,
        "comportement": (
            "Tu doutes et hésites. Tu poses des questions sur les risques, les "
            "garanties et les conséquences si cela ne fonctionne pas."
        ),
    },
    "mecontent": {
        "label": "mécontent",
        "confiance": 2,
        "comportement": (
            "Tu es contrarié par une mauvaise expérience. Tu attends que le "
            "manager écoute, reconnaisse le problème et propose une solution."
        ),
    },
    "presse": {
        "label": "pressé",
        "confiance": 4,
        "comportement": (
            "Tu as peu de temps. Tu veux des réponses courtes et directes, "
            "et tu demandes d'aller à l'essentiel."
        ),
    },
}

NIVEAUX = {
    "debutant": {
        "label": "débutant",
        "bonus_confiance": 1,
        "frequence_questions": 0,
        "gain_max": 2,
        "comportement": (
            "Tu es coopératif et bienveillant. Tu poses peu d'objections et "
            "acceptes les explications raisonnables."
        ),
    },
    "intermediaire": {
        "label": "intermédiaire",
        "bonus_confiance": 0,
        "frequence_questions": 3,
        "gain_max": 2,
        "comportement": (
            "Tu poses des questions précises et exprimes tes objections, mais "
            "tu restes ouvert si les réponses sont convaincantes."
        ),
    },
    "avance": {
        "label": "avancé",
        "bonus_confiance": -1,
        "frequence_questions": 2,
        "gain_max": 1,
        "comportement": (
            "Tu es sceptique et exigeant. Tu demandes des preuves concrètes, "
            "des chiffres et des engagements précis."
        ),
    },
}

ORDRE_NIVEAUX = ["debutant", "intermediaire", "avance"]

QUESTIONS_CHALLENGEANTES = [
    "Pourquoi devrais-je choisir votre entreprise plutôt qu'un concurrent ?",
    "Votre prix est plus élevé que celui de votre concurrent. Pourquoi ?",
    "Comment pouvez-vous garantir le respect des délais ?",
    "Que proposez-vous si votre solution ne répond pas à mes attentes ?",
    "Quelles références clients similaires pouvez-vous me citer ?",
    "Quel retour sur investissement puis-je attendre, et à quel horizon ?",
    "Que se passe-t-il concrètement si nous arrêtons en cours de projet ?",
]

CLES_ENTREE = (
    "confiance", "humeur", "objections_restantes", "objections_levees",
    "personnalite", "niveau", "tour", "qualites", "questions_restantes",
)


# ---------------------------------------------------------------------
# Structured outputs
# ---------------------------------------------------------------------

class Analyse(BaseModel):
    qualite: int = Field(
        ge=0, le=10,
        description="Qualité de la réponse manager, de 0 (inutile) à 10 (très convaincante).",
    )
    humeur: Literal["méfiant", "neutre", "intéressé", "convaincu", "agacé"]
    objections_levees: list[int] = Field(
        default_factory=list,
        description="Indices des objections restantes réellement traitées de façon convaincante.",
    )
    points_forts: list[str] = Field(default_factory=list, description="2 maximum, courts.")
    points_faibles: list[str] = Field(default_factory=list, description="2 maximum, courts.")


class Verdict(BaseModel):
    ok: bool = Field(description="True si la réponse est correcte et peut être envoyée.")
    problemes: list[str] = Field(default_factory=list)
    conseil: str = Field(default="", description="Correction à faire en une phrase.")


class ClientState(MessagesState):
    retries: int
    confiance: int
    humeur: str
    objections_restantes: list[str]
    objections_levees: list[str]
    personnalite: str
    niveau: str
    tour: int
    qualites: list[int]
    questions_restantes: list[str]
    question_du_tour: str
    analyse: dict
    verdict: dict
    judge_unavailable: bool


# ---------------------------------------------------------------------
# Utilities
# ---------------------------------------------------------------------

def _text(content) -> str:
    """Normalise le contenu texte, y compris les blocs multimodaux de certains LLM."""
    if isinstance(content, str):
        return content.strip()

    morceaux = []
    for bloc in content or []:
        if isinstance(bloc, str):
            morceaux.append(bloc)
        elif isinstance(bloc, dict) and bloc.get("type", "text") == "text":
            texte = bloc.get("text", "")
            if isinstance(texte, str):
                morceaux.append(texte)
    return "".join(morceaux).strip()


def _dernier_message_manager(messages) -> str:
    return next(
        (
            _text(m.content)
            for m in reversed(messages)
            if isinstance(m, HumanMessage) and m.name != "qc"
        ),
        "",
    )


def _derniere_reponse_client(messages) -> str:
    return next(
        (
            _text(m.content)
            for m in reversed(messages)
            if isinstance(m, AIMessage) and _text(m.content)
        ),
        "",
    )


def _borner(confiance: int) -> int:
    return max(CONFIANCE_MIN, min(CONFIANCE_MAX, int(confiance)))


def _lire(fonction, message_vide: str) -> str:
    """Ne confond pas une erreur technique avec une mémoire vide."""
    try:
        return fonction() or message_vide
    except Exception as exc:
        print(f"[TOOLS] {type(exc).__name__}: {exc}")
        return "Mémoire indisponible pour raison technique. Ne tire aucune conclusion."


# ---------------------------------------------------------------------
# State initialization and deterministic decisions
# ---------------------------------------------------------------------

def _etat_initial(state: dict) -> dict:
    personnalite = state.get("personnalite")
    if personnalite not in PERSONNALITES:
        personnalite = PERSONNALITE_DEFAUT

    niveau = state.get("niveau")
    if niveau not in NIVEAUX:
        niveau = NIVEAU_DEFAUT

    confiance = state.get("confiance")
    if confiance is None:
        confiance = _borner(
            PERSONNALITES[personnalite]["confiance"]
            + NIVEAUX[niveau]["bonus_confiance"]
        )

    questions = state.get("questions_restantes")
    return {
        "personnalite": personnalite,
        "niveau": niveau,
        "confiance": confiance,
        "humeur": state.get("humeur") or "neutre",
        "objections_restantes": list(state.get("objections_restantes") or []),
        "objections_levees": list(state.get("objections_levees") or []),
        "questions_restantes": list(
            QUESTIONS_CHALLENGEANTES if questions is None else questions
        ),
        "qualites": list(state.get("qualites") or []),
        "tour": (state.get("tour") or 0) + 1,
        "question_du_tour": "",
        "analyse": {},
    }


def _ajuster_niveau(etat: dict, qualite: int) -> str:
    """Monte/baisse le niveau après deux scores consécutifs extrêmes."""
    scores = (etat["qualites"] + [qualite])[-SERIE:]
    position = ORDRE_NIVEAUX.index(etat["niveau"])
    changement = ""

    if len(scores) == SERIE:
        if all(s >= SEUIL_HAUT for s in scores) and position < len(ORDRE_NIVEAUX) - 1:
            etat["niveau"] = ORDRE_NIVEAUX[position + 1]
            changement = "monte"
        elif all(s <= SEUIL_BAS for s in scores) and position > 0:
            etat["niveau"] = ORDRE_NIVEAUX[position - 1]
            changement = "baisse"

    etat["qualites"] = [] if changement else scores
    return changement


def _choisir_question_challenge(etat: dict) -> str:
    """
    Python décide SI une question challengeante est prévue.
    La liste tourne pour éviter de toujours commencer par la même question.
    Le LLM Client la reformule dans sa personnalité.
    """
    frequence = NIVEAUX[etat["niveau"]]["frequence_questions"]
    tour = etat["tour"]
    restantes = etat["questions_restantes"]

    if not frequence or tour % frequence != 0 or not restantes:
        return ""

    # Rotation déterministe : la sélection n'est pas toujours la première.
    question = restantes.pop(0)
    return question


def _consigne_etat(state: dict) -> str:
    personnalité = PERSONNALITES.get(
        state.get("personnalite"), PERSONNALITES[PERSONNALITE_DEFAUT]
    )
    niveau = NIVEAUX.get(state.get("niveau"), NIVEAUX[NIVEAU_DEFAUT])
    restantes = state.get("objections_restantes") or []
    levees = state.get("objections_levees") or []
    question = state.get("question_du_tour") or ""

    lignes = [
        "ÉTAT INTERNE DU CLIENT — informations privées, ne les révèle jamais.",
        f"- Personnalité : {personnalité['label']}. {personnalité['comportement']}",
        f"- Exigence : {niveau['label']}. {niveau['comportement']}",
        f"- Confiance : {state.get('confiance', 5)}/10.",
        f"- Humeur : {state.get('humeur') or 'neutre'}.",
        (
            "- Confiance basse : reste distant et sceptique. "
            "Confiance élevée : sois plus ouvert, sans accepter automatiquement."
        ),
    ]

    if question:
        lignes.append(
            "- QUESTION CHALLENGEANTE à poser ce tour : "
            f"« {question} ». Reformule naturellement selon ta personnalité. "
            "Pose cette question et n'en ajoute pas une deuxième."
        )
    elif restantes:
        lignes.append(
            "- Objections encore ouvertes : "
            + " ; ".join(restantes)
            + ". Choisis celle qui est la plus pertinente pour le dernier échange. "
            "Ne les énumère pas et n'en soulève qu'une seule si le contexte s'y prête."
        )
    else:
        lignes.append(
            "- Toutes les objections prévues sont résolues. "
            "Tu peux avancer vers une décision ou poser une question naturelle."
        )

    if levees:
        lignes.append(
            "- Objections déjà résolues : "
            + " ; ".join(levees)
            + ". N'y reviens pas sauf si le manager apporte une contradiction."
        )

    return "\n".join(lignes)


# ---------------------------------------------------------------------
# Memory tools
# ---------------------------------------------------------------------

def build_tools(client_id: str, service: str = ""):
    @tool
    def search_memory(query: str) -> str:
        """Recherche un souvenir pertinent de réunions passées, engagement, objection ou profil."""
        focused_query = f"{service} : {query}" if service else query
        return _lire(
            lambda: rag.search_text(client_id, focused_query),
            "Aucun souvenir pertinent retrouvé.",
        )

    @tool
    def last_meetings() -> str:
        """Consulte le résumé des réunions précédentes avec ce manager."""
        return _lire(
            lambda: history_store.load_history_context(client_id),
            "Aucune réunion précédente enregistrée.",
        )

    @tool
    def get_client_profile() -> str:
        """Consulte la fiche de l'entreprise cliente : secteur, taille, enjeux et besoins."""
        return _lire(
            lambda: rag.get_profile_text(client_id),
            "Profil client indisponible.",
        )

    @tool
    def list_commitments() -> str:
        """Retrouve les engagements précédemment pris par le manager."""
        return _lire(
            lambda: rag.format_hits(rag.list_passages(client_id, ["engagement"])),
            "Aucun engagement enregistré.",
        )

    @tool
    def list_objections() -> str:
        """Retrouve les objections exprimées dans les réunions passées."""
        return _lire(
            lambda: rag.format_hits(rag.list_passages(client_id, ["objection"])),
            "Aucune ancienne objection enregistrée.",
        )

    return [search_memory, last_meetings, get_client_profile, list_commitments, list_objections]


# ---------------------------------------------------------------------
# Agent graph
# ---------------------------------------------------------------------

def build_client_agent(llm, client_id: str, service: str = "", verifier_llm=None):
    tools = build_tools(client_id, service)
    llm_with_tools = llm.bind_tools(tools)
    analyst = llm.with_structured_output(Analyse)
    judge = (verifier_llm or llm).with_structured_output(Verdict)

    # ---------------------- ANALYST NODE ----------------------
    def analyser(etat: dict, manager: str, precedent: str) -> dict:
        objections = etat["objections_restantes"]
        liste = "\n".join(f"{i}. {obj}" for i, obj in enumerate(objections)) or "(aucune)"

        try:
            analyse: Analyse = analyst.invoke(
                f"""Tu es un analyste de réunion commerciale.
Analyse la réponse du MANAGER et produis uniquement le résultat structuré.

Dernière réponse du client :
{precedent}

Réponse du manager :
{manager}

Objections encore ouvertes (indices à utiliser exactement) :
{liste}

Consignes :
- Évalue le contenu, pas la politesse ni la longueur.
- Une objection est levée seulement si la réponse la traite de façon convaincante.
- N'indique comme levées que les indices de la liste.
- Détermine l'humeur probable du client après cette réponse.
- Donne au maximum 2 points forts et 2 points faibles, factuels et concis.
"""
            )
        except Exception as exc:
            print(f"[ANALYST] {type(exc).__name__}: {exc}")
            return {}

        qualité = max(0, min(10, analyse.qualite))
        if len(manager.split()) < MOTS_MIN:
            qualité = min(qualité, 2)

        # Score 0 -> baisse, 5 -> stable, 10 -> hausse.
        variation = round((qualité - 5) / 2.5)
        variation = min(variation, NIVEAUX[etat["niveau"]]["gain_max"])
        etat["confiance"] = _borner(etat["confiance"] + variation)
        etat["humeur"] = analyse.humeur

        # Validation des indices reçus du LLM, pour éviter les indices invalides.
        indices = {
            i for i in analyse.objections_levees
            if isinstance(i, int) and 0 <= i < len(objections)
        }
        résolues = [objections[i] for i in sorted(indices)]
        etat["objections_restantes"] = [
            objection for i, objection in enumerate(objections) if i not in indices
        ]
        etat["objections_levees"] += résolues

        changement = _ajuster_niveau(etat, qualité)

        return {
            "qualite": qualité,
            "humeur": analyse.humeur,
            "confiance": etat["confiance"],
            "personnalite": etat["personnalite"],
            "niveau": etat["niveau"],
            "niveau_change": changement,
            "objections_levees": résolues,
            "objections_restantes": list(etat["objections_restantes"]),
            "points_forts": analyse.points_forts[:2],
            "points_faibles": analyse.points_faibles[:2],
        }

    def analyse_node(state: ClientState):
        etat = _etat_initial(state)
        manager = _dernier_message_manager(state["messages"])
        precedent = _derniere_reponse_client(state["messages"])

        # Au tout premier tour, il n'existe pas encore de réponse client à analyser.
        if manager and precedent:
            etat["analyse"] = analyser(etat, manager, precedent)

        etat["question_du_tour"] = _choisir_question_challenge(etat)
        return etat

    # ---------------------- CLIENT / TOOL CALLING NODE ----------------------
    def agent_node(state: ClientState):
        messages = list(state["messages"])
        consigne = _consigne_etat(state)

        if messages and isinstance(messages[0], SystemMessage):
            messages[0] = SystemMessage(
                content=f"{_text(messages[0].content)}\n\n{consigne}"
            )
        else:
            messages.insert(0, SystemMessage(content=consigne))

        return {"messages": [llm_with_tools.invoke(messages)]}

    # ---------------------- JUDGE NODE ----------------------
    def verify_node(state: ClientState):
        messages = state["messages"]
        answer = _text(messages[-1].content)
        retries = state.get("retries", 0)

        manager = _dernier_message_manager(messages)
        tool_results = "\n".join(
            _text(message.content)
            for message in messages
            if isinstance(message, ToolMessage)
        ) or "(aucun souvenir consulté)"

        try:
            verdict: Verdict = judge.invoke(
                f"""Tu es le contrôleur qualité d'un client simulé pour un entraînement commercial.
Évalue uniquement la réponse proposée et renvoie le résultat structuré.

Dernière intervention du manager :
{manager}

Informations récupérées par les outils :
{tool_results}

Réponse du client à contrôler :
{answer}

Vérifie :
1. Le client reste dans son rôle et ne conseille pas le manager.
2. Aucun souvenir, engagement ou fait passé n'est inventé.
3. La réponse réagit bien au message du manager.
4. La réponse est naturelle, courte (3 phrases maximum) et orale.
5. Elle ne révèle pas qu'il s'agit d'une IA, ni les outils ou la mémoire.
6. Elle ne pose pas plusieurs questions à la fois.

Si la réponse est acceptable, ok=True. Sinon, explique les problèmes et donne une
instruction de correction brève.
"""
            )
        except Exception as exc:
            print(f"[JUDGE] {type(exc).__name__}: {exc}")
            # En cas d'indisponibilité du juge, ne bloque pas la simulation.
            return {"judge_unavailable": True}

        if verdict.ok or retries >= MAX_RETRIES:
            return {"verdict": verdict.model_dump()}

        feedback = (
            "[Contrôle qualité] Réponse refusée. "
            f"Problèmes : {'; '.join(verdict.problemes)}. "
            f"Correction demandée : {verdict.conseil} "
            "Réécris uniquement ta réponse comme un vrai client."
        )
        return {
            "messages": [HumanMessage(content=feedback, name="qc")],
            "retries": retries + 1,
            "verdict": verdict.model_dump(),
        }

    def after_verify(state: ClientState):
        dernier = state["messages"][-1]
        if isinstance(dernier, HumanMessage) and dernier.name == "qc":
            return "agent"
        return END

    # ---------------------- GRAPH ----------------------
    graph = StateGraph(ClientState)

    graph.add_node("analyse", analyse_node)
    graph.add_node("agent", agent_node)
    graph.add_node("tools", ToolNode(tools))
    graph.add_node("verify", verify_node)

    graph.add_edge(START, "analyse")
    graph.add_edge("analyse", "agent")
    graph.add_conditional_edges(
        "agent",
        tools_condition,
        {"tools": "tools", END: "verify"},
    )
    graph.add_edge("tools", "agent")
    graph.add_conditional_edges(
        "verify",
        after_verify,
        {"agent": "agent", END: END},
    )

    return graph.compile()


# ---------------------------------------------------------------------
# One conversation turn
# ---------------------------------------------------------------------

def run_turn(
    graph,
    messages: list,
    etat: dict | None = None,
    objections: list[str] | None = None,
    personnalite: str = PERSONNALITE_DEFAUT,
    niveau: str = NIVEAU_DEFAUT,
) -> tuple[str, dict]:
    """
    Exécute un tour de réunion.

    messages : historique LangChain (SystemMessage / HumanMessage / AIMessage).
    etat : état du tour précédent ; None au premier tour.
    objections : objections initiales, utilisées seulement au premier tour.
    personnalite et niveau : choix initiaux, utilisés seulement au premier tour.

    Retour :
        (réponse_client, nouvel_etat)
    """
    ancien_etat = dict(etat or {})
    entrée = {
        "messages": messages,
        **{clé: ancien_etat[clé] for clé in CLES_ENTREE if clé in ancien_etat},
    }

    if "objections_restantes" not in entrée:
        entrée["objections_restantes"] = list(objections or [])

    if "personnalite" not in entrée:
        if personnalite not in PERSONNALITES:
            print(f"[CLIENT] Personnalité inconnue : {personnalite}. Défaut utilisé.")
            personnalite = PERSONNALITE_DEFAUT
        entrée["personnalite"] = personnalite

    if "niveau" not in entrée:
        if niveau not in NIVEAUX:
            print(f"[CLIENT] Niveau inconnu : {niveau}. Défaut utilisé.")
            niveau = NIVEAU_DEFAUT
        entrée["niveau"] = niveau

    try:
        result = graph.invoke(
            entrée,
            config={"recursion_limit": RECURSION_LIMIT},
        )
    except Exception as exc:
        print(f"[CLIENT] {type(exc).__name__}: {exc}")
        return REPONSE_REPLI, ancien_etat

    réponse = _text(result["messages"][-1].content)
    nouvel_etat = {
        clé: result[clé]
        for clé in (*CLES_ENTREE, "analyse", "verdict")
        if clé in result
    }

    return réponse or REPONSE_REPLI, nouvel_etat
