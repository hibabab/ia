
"""
Analyse vocale MeetPrep
-----------------------
Audio -> Librosa + Wav2Vec2 -> Gemini -> scores 0-100

Gemini estime :
- stress
- confiance
- engagement


Les scores sont estimes par le LLM a partir des
caracteristiques vocales, pas par des formules fixes.
"""

import io
import os
import json
import threading
import wave

import numpy as np
from dotenv import load_dotenv

load_dotenv()

# ============================================================
# CONFIGURATION
# ============================================================

SAMPLE_RATE = 16000

EMOTION_MODEL = "superb/wav2vec2-base-superb-er"

SILENCE_RMS = 0.005

GOOGLE_API_KEY = os.getenv("GOOGLE_API_KEY")

MODEL_NAME = os.getenv(
    "MODEL_NAME",
    "gemini-3.5-flash-lite"
)

_state = {
    "ready": False,
    "loading": False,
    "error": None
}

_lock = threading.Lock()

_extractor = None
_emotion_model = None
_gemini = None


# ============================================================
# CHARGEMENT DES MODELES
# ============================================================

def load_models():
    """
    Charge Wav2Vec2 et initialise Gemini.
    """

    global _extractor
    global _emotion_model
    global _gemini

    with _lock:

        if _state["ready"] or _state["loading"]:
            return

        _state["loading"] = True
        _state["error"] = None

    try:

        import torch

        from transformers import (
            AutoFeatureExtractor,
            Wav2Vec2ForSequenceClassification
        )

        from google import genai

        if not GOOGLE_API_KEY:

            raise ValueError(
                "GOOGLE_API_KEY manquante dans le fichier .env"
            )

        # Deep Learning : analyse des emotions
        print("[Voix] Chargement Wav2Vec2...")

        _extractor = AutoFeatureExtractor.from_pretrained(
            EMOTION_MODEL
        )

        _emotion_model = (
            Wav2Vec2ForSequenceClassification
            .from_pretrained(EMOTION_MODEL)
        )

        _emotion_model.eval()

        # LLM : estimation des scores
        print("[Voix] Initialisation Gemini...")

        _gemini = genai.Client(
            api_key=GOOGLE_API_KEY
        )

        _state["ready"] = True

        print("[Voix] Tous les modeles sont prets.")

    except Exception as e:

        _state["error"] = (
            f"{type(e).__name__}: {e}"
        )

        print("[Voix] Erreur chargement:", _state["error"])

    finally:

        _state["loading"] = False


def start_loading_in_background():

    threading.Thread(
        target=load_models,
        daemon=True
    ).start()


def status():

    return dict(_state)


# ============================================================
# EXTRACTION DES CARACTERISTIQUES AUDIO
# ============================================================

def extract_features(audio, sr):
    """
    Extraction de caracteristiques avec Librosa.

    Retourne :
    pitch, rms, pause_ratio, jitter
    """

    import librosa

    # --------------------------------------------------------
    # Pitch : hauteur vocale
    # --------------------------------------------------------

    pitches, magnitudes = librosa.piptrack(
        y=audio,
        sr=sr
    )

    voiced = pitches[
        (pitches > 0)
        & (magnitudes > np.median(magnitudes))
    ]

    if voiced.size == 0:

        voiced = pitches[pitches > 0]

    pitch_mean = (
        float(np.mean(voiced))
        if voiced.size > 0
        else 0.0
    )

    # --------------------------------------------------------
    # Jitter : variation du pitch
    # --------------------------------------------------------

    pitch_diff = (
        np.diff(voiced)
        if voiced.size > 1
        else np.array([0.0])
    )

    jitter = (
        float(
            np.mean(np.abs(pitch_diff))
            / pitch_mean
        )
        if pitch_mean > 0
        else 0.0
    )

    # --------------------------------------------------------
    # RMS : intensite sonore
    # --------------------------------------------------------

    rms = float(
        librosa.feature.rms(y=audio)[0].mean()
    )

    # --------------------------------------------------------
    # Pauses vocales
    # --------------------------------------------------------

    non_silent = librosa.effects.split(
        audio,
        top_db=20
    )

    speech_duration = sum(
        int(end - start)
        for start, end in non_silent
    )

    pause_ratio = float(
        1 - speech_duration / len(audio)
    )

    pause_ratio = max(
        0.0,
        min(1.0, pause_ratio)
    )

    return {
        "pitch_mean": pitch_mean,
        "rms": rms,
        "pause_ratio": pause_ratio,
        "jitter": jitter
    }


# ============================================================
# DETECTION DES EMOTIONS DEEP LEARNING
# ============================================================

def analyze_emotions(audio, sr):
    """
    Wav2Vec2 retourne les probabilites des emotions.
    """

    import torch

    inputs = _extractor(
        audio,
        sampling_rate=sr,
        return_tensors="pt",
        padding=True
    )

    with torch.no_grad():

        logits = _emotion_model(
            **inputs
        ).logits

        probabilities = torch.softmax(
            logits,
            dim=-1
        ).numpy()[0]

    # Labels du modele
    emotion_mapping = {
        "neu": "neutral",
        "hap": "happy",
        "ang": "angry",
        "sad": "sad"
    }

    emotions = {
        "neutral": 0.0,
        "happy": 0.0,
        "angry": 0.0,
        "sad": 0.0
    }

    for index, probability in enumerate(probabilities):

        label = str(
            _emotion_model.config.id2label.get(
                index,
                ""
            )
        ).lower()

        emotion = emotion_mapping.get(
            label[:3],
            label
        )

        if emotion in emotions:

            emotions[emotion] = float(
                probability
            )

    return emotions


# ============================================================
# ESTIMATION DES SCORES PAR GEMINI
# ============================================================

def estimate_scores_with_llm(
    features,
    emotions,
    context=""
):
    """
    Gemini estime les scores vocaux entre 0 et 100.

    Aucune formule fixe Python ne calcule les scores.
    """

    if _gemini is None:

        raise RuntimeError(
            "Gemini n'est pas initialise."
        )

    data = {
        "voice_features": features,
        "emotion_probabilities": emotions,
        "context": context
    }

    prompt = f"""
Tu es un expert en analyse vocale et comportementale.

Tu dois estimer le comportement vocal d'une personne
a partir de caracteristiques extraites de sa voix
et de probabilites d'emotions detectees par un
modele Deep Learning.

DONNEES AUDIO :

{json.dumps(data, ensure_ascii=False, indent=2)}

ESTIME LES 4 SCORES ENTRE 0 ET 100 :

1. STRESS
Estime le niveau de stress vocal.
Analyse notamment :
- la variation de la hauteur vocale (pitch)
- l'instabilite vocale (jitter)
- les probabilites d'emotions
- le volume et les pauses

0 = voix tres calme
100 = signes vocaux de stress tres eleves

2. CONFIANCE
Estime l'assurance exprimee par la voix.

Analyse notamment :
- la stabilite vocale
- la fluidite
- le ton
- les emotions
- la regularite de la parole

0 = voix semblant tres hesitante
100 = voix semblant tres assuree

3. ENGAGEMENT
Estime l'implication vocale dans la communication.

Analyse notamment :
- la continuite de la parole
- la proportion de pauses
- les emotions
- la dynamique vocale

0 = implication vocale tres faible
100 = implication vocale tres elevee


Analyse notamment :
- l'intensite RMS
- la hauteur vocale
- la dynamique
- les emotions



IMPORTANT :

- Tu dois estimer les scores toi-meme.
- Ne calcule pas les scores par une formule fixe.
- Interprete l'ensemble des caracteristiques.
- Les probabilites d'emotions sont des indices,
  pas des certitudes.

- Ne confonds pas confiance et joie.
- Une voix calme peut etre tres confiante.

- Si les donnees sont insuffisantes, donne une
  estimation prudente.
- Les scores representent une estimation vocale,
  pas une certitude sur l'etat psychologique.

Retourne uniquement un JSON valide :

{{
    "stress": 0,
    "confidence": 0,
    "engagement": 0,
    
    "conseil": "Conseil court pour ameliorer la communication",
    "interpretation": "Interpretation courte de la voix"
}}

Tous les scores doivent etre des entiers entre 0 et 100.
"""

    response = _gemini.models.generate_content(
        model=MODEL_NAME,
        contents=prompt
    )

    response_text = response.text.strip()

    # --------------------------------------------------------
    # Nettoyage JSON
    # --------------------------------------------------------

    if response_text.startswith("```"):

        response_text = (
            response_text
            .replace("```json", "")
            .replace("```", "")
            .strip()
        )

    scores = json.loads(response_text)

    # --------------------------------------------------------
    # Validation des scores
    # --------------------------------------------------------

    score_names = [
        "stress",
        "confidence",
        "engagement",

       
    ]

    for name in score_names:

        if name not in scores:

            raise ValueError(
                f"Score manquant : {name}"
            )

        scores[name] = max(
            0,
            min(
                100,
                int(scores[name])
            )
        )

    return scores


# ============================================================
# ANALYSE COMPLETE D'UN ECHANTILLON AUDIO
# ============================================================

def analyze_samples(
    audio,
    sr=SAMPLE_RATE,
    context=""
):
    """
    Pipeline :

    Audio
      -> Caracteristiques Librosa
      -> Emotions Wav2Vec2
      -> Estimation Gemini
      -> Scores 0-100
    """

    audio = audio.astype(
        np.float32
    )

    # --------------------------------------------------------
    # Verification duree
    # --------------------------------------------------------

    if audio.size < sr:

        return {
            "ready": True,
            "speaking": False
        }

    # --------------------------------------------------------
    # Detection silence
    # --------------------------------------------------------

    level = float(
        np.sqrt(
            np.mean(audio ** 2)
        )
    )

    if level < SILENCE_RMS:

        return {
            "ready": True,
            "speaking": False
        }

    # --------------------------------------------------------
    # Normalisation audio pour Deep Learning
    # --------------------------------------------------------

    peak = float(
        np.max(np.abs(audio))
    )

    normalized_audio = (
        audio / peak
        if peak > 0
        else audio
    )

    # --------------------------------------------------------
    # Extraction des caracteristiques
    # --------------------------------------------------------

    features = extract_features(
        audio,
        sr
    )

    # --------------------------------------------------------
    # Detection emotions
    # --------------------------------------------------------

    emotions = analyze_emotions(
        normalized_audio,
        sr
    )

    # --------------------------------------------------------
    # ESTIMATION LLM
    # --------------------------------------------------------

    scores = estimate_scores_with_llm(
        features=features,
        emotions=emotions,
        context=context
    )

    # --------------------------------------------------------
    # RETOUR FRONTEND
    # --------------------------------------------------------

    return {
        "ready": True,
        "speaking": True,

        # Scores estimes par Gemini
        "stress": scores["stress"],
        "confidence": scores["confidence"],
        "engagement": scores["engagement"],
      
        "conseil": scores.get(
            "conseil",
            ""
        ),

        "interpretation": scores.get(
            "interpretation",
            ""
        ),

        # Donnees du Deep Learning
        "details": {
            "emotions": {
                key: round(value, 3)
                for key, value in emotions.items()
            },

            "pitch_hz": round(
                features["pitch_mean"],
                1
            ),

            "jitter": round(
                features["jitter"],
                4
            ),

            "pause_ratio": round(
                features["pause_ratio"],
                3
            ),

            "rms": round(
                features["rms"],
                4
            )
        }
    }


# ============================================================
# ANALYSE WAV ENVOYE PAR LE NAVIGATEUR
# ============================================================

def analyze_wav_bytes(
    data,
    context=""
):
    """
    Recoit un WAV PCM 16 bits depuis le navigateur.
    """

    # --------------------------------------------------------
    # Modeles pas encore charges
    # --------------------------------------------------------

    if not _state["ready"]:

        if _state["error"]:

            raise RuntimeError(
                "Modeles indisponibles : "
                + _state["error"]
            )

        start_loading_in_background()

        return {
            "ready": False,
            "loading": True
        }

    # --------------------------------------------------------
    # Lecture WAV
    # --------------------------------------------------------

    with wave.open(
        io.BytesIO(data),
        "rb"
    ) as wav:

        sr = wav.getframerate()
        channels = wav.getnchannels()
        width = wav.getsampwidth()

        frames = wav.readframes(
            wav.getnframes()
        )

    if width != 2:

        raise ValueError(
            "WAV PCM 16 bits attendu"
        )

    audio = np.frombuffer(
        frames,
        dtype=np.int16
    ).astype(np.float32) / 32768.0

    # --------------------------------------------------------
    # Stereo -> Mono
    # --------------------------------------------------------

    if channels > 1:

        audio = audio.reshape(
            -1,
            channels
        ).mean(axis=1)

    # --------------------------------------------------------
    # Resampling -> 16000 Hz
    # --------------------------------------------------------

    if sr != SAMPLE_RATE:

        import librosa

        audio = librosa.resample(
            audio,
            orig_sr=sr,
            target_sr=SAMPLE_RATE
        )

    # --------------------------------------------------------
    # Analyse + estimation LLM
    # --------------------------------------------------------

    return analyze_samples(
        audio=audio,
        sr=SAMPLE_RATE,
        context=context
    )
