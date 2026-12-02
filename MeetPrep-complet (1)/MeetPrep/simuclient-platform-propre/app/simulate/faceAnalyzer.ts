import {
  FaceLandmarker,
  PoseLandmarker,
  GestureRecognizer,
  FilesetResolver,
  DrawingUtils,
  NormalizedLandmark,
} from "@mediapipe/tasks-vision"

// ============================================================
// TYPES
// ============================================================

/** Mesure instantanée (une frame) */
export interface BehavioralAnalysis {
  face: {
    smiling: number // 0..100
    stressed: number // tension du visage 0..100
    jawOpen: number // 0..100
    emotion: string
    emotionScore: number // 0..1
    eyeContact: number // 0..100
    facingCamera: boolean
  }
  pose: { postureScore: number; isSlouching: boolean; shouldersTilt: number }
  gesture: {
    label: string
    confidence: number
    handsVisible: boolean
    touchingFace: boolean
    handMovement: number // 0..100, agitation des mains
  }
}

/** Résumé de toute la session (envoyé au LLM pour le feedback) */
export interface BehaviorSummary {
  durationSec: number
  samples: number
  smilePct: number // sourire moyen
  tensionAvg: number // tension moyenne
  eyeContactPct: number // % du temps face caméra
  postureGoodPct: number // % du temps en bonne posture
  handsVisiblePct: number
  faceTouchPct: number // % du temps main devant le visage
  fidgetLevel: number // agitation moyenne des mains
  gestures: Record<string, number> // nb d'occurrences par geste
  emotions: Record<string, number> // % par émotion
}

/** Feedback de coaching calculé à partir du résumé de session */
export interface BehaviorFeedback {
  score: number // 0..100 : présence non verbale globale
  resume: string
  points_forts: string[]
  axes: string[]
  conseils: string[]
  source: "analyseur"
}

export interface BehaviorReport {
  summary: BehaviorSummary
  feedback: BehaviorFeedback
}

interface OverlayData {
  faceBox: { x: number; y: number; w: number; h: number } | null // normalisé 0..1
  hands: NormalizedLandmark[][]
}

const newStats = () => ({
  startedAt: 0,
  n: 0,
  poseN: 0,
  smile: 0,
  tension: 0,
  eyeGood: 0,
  postureGood: 0,
  hands: 0,
  faceTouch: 0,
  move: 0,
  moveN: 0,
  gestures: {} as Record<string, number>,
  emotions: {} as Record<string, number>,
  lastGesture: "None",
})

const clamp = (v: number, a = 0, b = 100) => Math.max(a, Math.min(b, v))

// Même CDN que ta version d'origine (qui fonctionnait)
const WASM_URL = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm"
const MODELS = {
  face: "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task",
  pose: "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task",
  gesture:
    "https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task",
}

// ============================================================
// ANALYSEUR
// ============================================================

export class BehaviorAnalyzer {
  private faceLandmarker: FaceLandmarker | null = null
  private poseLandmarker: PoseLandmarker | null = null
  private gestureRecognizer: GestureRecognizer | null = null
  private lastOverlay: OverlayData = { faceBox: null, hands: [] }
  private initPromise: Promise<void> | null = null
  private disposed = false

  private stats = newStats()
  private prevWrist: { x: number; y: number } | null = null

  // ----------------------------------------------------------
  // Cycle de vie
  // ----------------------------------------------------------

  /** true quand les 3 modèles sont chargés */
  ready = false
  /** message d'erreur si le chargement a échoué */
  initError: string | null = null
  private errLogged = false

  async init(): Promise<void> {
    if (this.initPromise) return this.initPromise
    if (this.disposed) throw new Error("BehaviorAnalyzer déjà disposed")

    this.initPromise = (async () => {
      try {
        const vision = await FilesetResolver.forVisionTasks(WASM_URL)

        const build = (delegate: "GPU" | "CPU") =>
          Promise.all([
            FaceLandmarker.createFromOptions(vision, {
              baseOptions: { modelAssetPath: MODELS.face, delegate },
              runningMode: "VIDEO",
              numFaces: 1,
              outputFaceBlendshapes: true,
            }),
            PoseLandmarker.createFromOptions(vision, {
              baseOptions: { modelAssetPath: MODELS.pose, delegate },
              runningMode: "VIDEO",
              numPoses: 1,
            }),
            GestureRecognizer.createFromOptions(vision, {
              baseOptions: { modelAssetPath: MODELS.gesture, delegate },
              runningMode: "VIDEO",
              numHands: 2,
            }),
          ])

        let models
        try {
          models = await build("GPU")
        } catch (gpuErr) {
          console.warn("[Comportement] GPU indisponible, passage en CPU :", gpuErr)
          models = await build("CPU")
        }
        const [face, pose, gesture] = models

        // Si disposed entre-temps, on libère tout de suite
        if (this.disposed) {
          face.close()
          pose.close()
          gesture.close()
          return
        }

        this.faceLandmarker = face
        this.poseLandmarker = pose
        this.gestureRecognizer = gesture
        this.ready = true
        console.log("[Comportement] modèles chargés")
      } catch (err: any) {
        this.initError = String(err?.message ?? err)
        console.error("[Comportement] échec du chargement des modèles :", err)
        throw err
      }
    })()

    return this.initPromise
  }

  dispose(): void {
    this.disposed = true
    try {
      this.faceLandmarker?.close()
      this.poseLandmarker?.close()
      this.gestureRecognizer?.close()
    } catch {
      /* ignore */
    }
    this.faceLandmarker = null
    this.poseLandmarker = null
    this.gestureRecognizer = null
    this.lastOverlay = { faceBox: null, hands: [] }
  }

  // ----------------------------------------------------------
  // Session : remise à zéro et résumé
  // ----------------------------------------------------------

  resetSession(): void {
    this.stats = newStats()
    this.prevWrist = null
  }

  getSummary(): BehaviorSummary {
    const s = this.stats
    const n = Math.max(1, s.n)
    const pct = (v: number, d: number) => Math.round((v / Math.max(1, d)) * 100)
    return {
      durationSec: s.startedAt ? Math.round((Date.now() - s.startedAt) / 1000) : 0,
      samples: s.n,
      smilePct: Math.round(s.smile / n),
      tensionAvg: Math.round(s.tension / n),
      eyeContactPct: pct(s.eyeGood, n),
      postureGoodPct: pct(s.postureGood, s.poseN),
      handsVisiblePct: pct(s.hands, n),
      faceTouchPct: pct(s.faceTouch, n),
      fidgetLevel: Math.round(s.move / Math.max(1, s.moveN)),
      gestures: { ...s.gestures },
      emotions: Object.fromEntries(Object.entries(s.emotions).map(([k, v]) => [k, pct(v, n)])),
    }
  }

  // ----------------------------------------------------------
  // Feedback : calculé directement ici, sans serveur
  // ----------------------------------------------------------

  getFeedback(summary: BehaviorSummary, voice?: { stress: number; confidence: number; engagement: number } | null): BehaviorFeedback {
    const forts: string[] = []
    const axes: string[] = []
    const conseils: string[] = []

    // Contact visuel
    if (summary.eyeContactPct >= 65) {
      forts.push(`Bon contact visuel : vous étiez face à la caméra ${summary.eyeContactPct} % du temps.`)
    } else {
      axes.push(`Contact visuel faible (${summary.eyeContactPct} %) : vous regardiez souvent ailleurs.`)
      conseils.push("Regardez l'objectif de la caméra, pas l'écran : c'est le regard de votre client.")
    }

    // Posture
    if (summary.postureGoodPct >= 70) {
      forts.push(`Posture droite et ouverte (${summary.postureGoodPct} % du temps).`)
    } else {
      axes.push(`Posture à améliorer (correcte seulement ${summary.postureGoodPct} % du temps).`)
      conseils.push("Redressez-vous : dos droit, épaules ouvertes, tête dans l'axe.")
    }

    // Tension du visage
    if (summary.tensionAvg > 40) {
      axes.push(`Visage tendu (tension moyenne ${summary.tensionAvg} %).`)
      conseils.push("Avant de répondre, expirez lentement et détendez les sourcils et la mâchoire.")
    } else if (summary.tensionAvg <= 25) {
      forts.push("Visage détendu pendant l'échange.")
    }

    // Mains
    if (summary.faceTouchPct > 10) {
      axes.push(`Main devant le visage ${summary.faceTouchPct} % du temps, ce qui peut signaler du stress.`)
      conseils.push("Posez vos mains sur la table : elles inspirent confiance et évitent les gestes parasites.")
    }
    if (summary.fidgetLevel > 60) {
      axes.push("Mains très agitées pendant la réunion.")
      conseils.push("Gardez des gestes amples et lents pour appuyer vos idées, sans gesticuler.")
    } else if (summary.handsVisiblePct >= 30 && summary.handsVisiblePct <= 70 && summary.fidgetLevel <= 40) {
      forts.push("Gestuelle naturelle et maîtrisée.")
    }

    // Sourire
    if (summary.smilePct >= 15) {
      forts.push("Expression chaleureuse qui met l'interlocuteur à l'aise.")
    } else if (summary.smilePct < 5) {
      conseils.push("Un sourire léger à l'accueil et lors des points d'accord rend l'échange plus chaleureux.")
    }

    // Voix (si disponible)
    if (voice) {
      if (voice.stress >= 65) {
        axes.push(`Votre voix montre des signes de stress (${voice.stress} %).`)
        conseils.push("Ralentissez votre débit et faites de courtes pauses entre les idées.")
      }
      if (voice.confidence >= 70) forts.push(`Voix assurée (confiance ${voice.confidence} %).`)
    }

    const score = Math.max(
      0,
      Math.min(
        100,
        Math.round(
          0.35 * summary.eyeContactPct +
            0.25 * summary.postureGoodPct +
            0.2 * (100 - summary.tensionAvg) +
            0.2 * Math.min(100, summary.smilePct * 3),
        ),
      ),
    )

    let resume =
      score >= 75
        ? "Très bonne présence non verbale : vous paraissez à l'aise et engagé."
        : score >= 55
          ? "Présence non verbale correcte, avec quelques points à travailler."
          : "Présence non verbale à renforcer : quelques réflexes simples feront une vraie différence."
    if (summary.samples < 30) resume += " La mesure est courte, interprétez ces résultats avec prudence."

    if (conseils.length === 0) conseils.push("Continuez ainsi : votre présence non verbale est solide.")

    return { score, resume, points_forts: forts, axes, conseils: conseils.slice(0, 3), source: "analyseur" }
  }

  /** Résumé + feedback en un appel (à appeler AVANT dispose()) */
  getReport(voice?: { stress: number; confidence: number; engagement: number } | null): BehaviorReport {
    const summary = this.getSummary()
    return { summary, feedback: this.getFeedback(summary, voice) }
  }

  // ----------------------------------------------------------
  // Émotion (à partir des blendshapes)
  // ----------------------------------------------------------

  private classifyEmotion(get: (n: string) => number): { label: string; score: number } {
    const avg = (a: string, b: string) => (get(a) + get(b)) / 2
    const scores: Record<string, number> = {
      Happy: Math.min(1, avg("mouthSmileLeft", "mouthSmileRight") * 1.5),
      Surprised: Math.min(
        1,
        get("jawOpen") * 0.5 + avg("eyeWideLeft", "eyeWideRight") * 0.8 + get("browInnerUp") * 0.3,
      ),
      Angry: Math.min(1, avg("browDownLeft", "browDownRight") * 1.2 + avg("noseSneerLeft", "noseSneerRight") * 0.8),
      Sad: Math.min(1, avg("mouthFrownLeft", "mouthFrownRight") * 1.2 + get("browInnerUp") * 0.4),
    }
    const sorted = Object.entries(scores).sort((a, b) => b[1] - a[1])
    const [topLabel, topScore] = sorted[0]
    if (topScore < 0.35) return { label: "Neutral", score: Math.min(0.99, 1 - topScore) }
    return { label: topLabel, score: Math.min(1, topScore) }
  }

  // ----------------------------------------------------------
  // Analyse d'une frame
  // ----------------------------------------------------------

  analyze(video: HTMLVideoElement, timestamp: number): BehavioralAnalysis | null {
    if (this.disposed) return null
    if (!this.faceLandmarker || !this.poseLandmarker || !this.gestureRecognizer) return null
    // CRUCIAL : sans dimensions valides, les modèles plantent silencieusement
    if (video.videoWidth === 0 || video.videoHeight === 0 || video.readyState < 2) return null

    // --- VISAGE ---
    let face: BehavioralAnalysis["face"] = {
      smiling: 0,
      stressed: 0,
      jawOpen: 0,
      emotion: "Neutral",
      emotionScore: 0,
      eyeContact: 0,
      facingCamera: false,
    }
    let faceBox: OverlayData["faceBox"] = null
    let nose: { x: number; y: number } | null = null
    let faceFound = false
    let yawOk = false

    let faceResult: ReturnType<FaceLandmarker["detectForVideo"]>
    try {
      faceResult = this.faceLandmarker.detectForVideo(video, timestamp)
    } catch (err) {
      if (!this.errLogged) {
        this.errLogged = true
        console.error("[Comportement] detectForVideo a échoué :", err)
      }
      return null
    }

    if (faceResult.faceLandmarks?.length) {
      faceFound = true
      const pts = faceResult.faceLandmarks[0]
      nose = { x: pts[1].x, y: pts[1].y }

      // Orientation de la tête (yaw) : nez (1) entre les joues (234 / 454)
      const width = pts[454].x - pts[234].x
      if (width > 0) {
        const ratio = (pts[1].x - pts[234].x) / width // 0.5 = face caméra
        yawOk = ratio > 0.35 && ratio < 0.65
      }

      const xs = pts.map((p) => p.x)
      const ys = pts.map((p) => p.y)
      const minX = Math.min(...xs),
        maxX = Math.max(...xs)
      const minY = Math.min(...ys),
        maxY = Math.max(...ys)
      const padX = (maxX - minX) * 0.08,
        padY = (maxY - minY) * 0.12
      faceBox = { x: minX - padX, y: minY - padY, w: maxX - minX + 2 * padX, h: maxY - minY + 2 * padY }
    }

    if (faceResult.faceBlendshapes?.length) {
      const shapes = faceResult.faceBlendshapes[0].categories
      const get = (name: string) => shapes.find((s) => s.categoryName === name)?.score || 0
      const avg = (a: string, b: string) => (get(a) + get(b)) / 2
      const emo = this.classifyEmotion(get)

      // Regard : écart horizontal / vertical par rapport à la caméra
      const horiz = Math.abs(avg("eyeLookOutLeft", "eyeLookInRight") - avg("eyeLookInLeft", "eyeLookOutRight"))
      const vert = Math.abs(avg("eyeLookUpLeft", "eyeLookUpRight") - avg("eyeLookDownLeft", "eyeLookDownRight"))
      const gazeScore = clamp(100 - Math.max(horiz, vert) * 250)
      const eyeContact = yawOk ? Math.round(gazeScore) : Math.round(gazeScore * 0.3)

      // Tension : sourcils froncés, yeux plissés, lèvres serrées, bouche tombante
      const tension = clamp(
        (avg("browDownLeft", "browDownRight") * 0.4 +
          avg("eyeSquintLeft", "eyeSquintRight") * 0.2 +
          get("mouthPressLeft") * 0.125 +
          get("mouthPressRight") * 0.125 +
          avg("mouthFrownLeft", "mouthFrownRight") * 0.15) *
          250,
      )

      face = {
        smiling: Math.round(avg("mouthSmileLeft", "mouthSmileRight") * 100),
        stressed: Math.round(tension),
        jawOpen: Math.round(get("jawOpen") * 100),
        emotion: emo.label,
        emotionScore: emo.score,
        eyeContact,
        facingCamera: yawOk,
      }
    }

    // --- POSTURE (normalisée par la largeur des épaules) ---
    let pose: BehavioralAnalysis["pose"] = { postureScore: 0, isSlouching: false, shouldersTilt: 0 }
    let poseFound = false
    try {
      const poseResult = this.poseLandmarker.detectForVideo(video, timestamp)
      if (poseResult.landmarks?.length) {
        const lm = poseResult.landmarks[0]
        const n0 = lm[0],
          ls = lm[11],
          rs = lm[12]
        if (n0 && ls && rs) {
          const shoulderW = Math.max(0.05, Math.abs(ls.x - rs.x))
          const neckRatio = ((ls.y + rs.y) / 2 - n0.y) / shoulderW // ~0.6+ si droit
          const tilt = Math.abs(ls.y - rs.y) / shoulderW
          pose = {
            isSlouching: neckRatio < 0.45,
            shouldersTilt: Math.round(tilt * 100),
            postureScore: Math.round(clamp(100 - Math.max(0, 0.65 - neckRatio) * 200 - tilt * 80)),
          }
          poseFound = true
        }
      }
    } catch {
      /* ignore frame */
    }

    // --- GESTES ---
    const gesture: BehavioralAnalysis["gesture"] = {
      label: "None",
      confidence: 0,
      handsVisible: false,
      touchingFace: false,
      handMovement: 0,
    }
    let hands: NormalizedLandmark[][] = []
    try {
      const g = this.gestureRecognizer.recognizeForVideo(video, timestamp)
      hands = g.landmarks ?? []
      if (g.gestures?.length) {
        const top = g.gestures[0][0]
        gesture.label = top.categoryName
        gesture.confidence = Math.round(top.score * 100)
      }
      gesture.handsVisible = hands.length > 0

      if (hands.length > 0) {
        const wrist = hands[0][0]
        if (this.prevWrist) {
          const d = Math.hypot(wrist.x - this.prevWrist.x, wrist.y - this.prevWrist.y)
          gesture.handMovement = Math.round(clamp(d * 1500)) // à calibrer si besoin
        }
        this.prevWrist = { x: wrist.x, y: wrist.y }

        if (nose) {
          const n = nose
          gesture.touchingFace = hands.some((h) => Math.hypot(h[8].x - n.x, h[8].y - n.y) < 0.1)
        }
      } else {
        this.prevWrist = null
      }
    } catch {
      /* ignore frame */
    }

    // --- AGRÉGATION DE SESSION ---
    if (faceFound) {
      const s = this.stats
      if (!s.startedAt) s.startedAt = Date.now()
      s.n++
      s.smile += face.smiling
      s.tension += face.stressed
      if (face.eyeContact >= 60) s.eyeGood++
      s.emotions[face.emotion] = (s.emotions[face.emotion] ?? 0) + 1

      if (poseFound) {
        s.poseN++
        if (pose.postureScore >= 60) s.postureGood++
      }
      if (gesture.handsVisible) {
        s.hands++
        s.move += gesture.handMovement
        s.moveN++
      }
      if (gesture.touchingFace) s.faceTouch++

      // Un geste est compté à chaque changement, pas à chaque frame
      const current = gesture.confidence >= 60 ? gesture.label : "None"
      if (current !== "None" && current !== s.lastGesture) {
        s.gestures[current] = (s.gestures[current] ?? 0) + 1
      }
      s.lastGesture = current
    }

    this.lastOverlay = { faceBox, hands }
    return { face, pose, gesture }
  }

  // ----------------------------------------------------------
  // Dessin (cadre du visage, émotion, mains)
  // ----------------------------------------------------------

  drawOverlay(canvas: HTMLCanvasElement, video: HTMLVideoElement, analysis: BehavioralAnalysis | null) {
    const ctx = canvas.getContext("2d")
    if (!ctx) return
    if (video.videoWidth === 0 || video.videoHeight === 0) return
    if (canvas.width !== video.videoWidth) canvas.width = video.videoWidth
    if (canvas.height !== video.videoHeight) canvas.height = video.videoHeight
    ctx.clearRect(0, 0, canvas.width, canvas.height)

    const W = canvas.width,
      H = canvas.height
    const { faceBox, hands } = this.lastOverlay

    if (faceBox && analysis) {
      const x = faceBox.x * W,
        y = faceBox.y * H,
        w = faceBox.w * W,
        h = faceBox.h * H
      // Vert si le regard est face caméra, orange sinon
      ctx.strokeStyle = analysis.face.facingCamera ? "#22c55e" : "#f59e0b"
      ctx.lineWidth = Math.max(2, W / 320)
      ctx.strokeRect(x, y, w, h)

      ctx.font = `bold ${Math.round(W / 28)}px sans-serif`
      ctx.fillStyle = "#d946ef"
      ctx.fillText(`${analysis.face.emotion} (${analysis.face.emotionScore.toFixed(2)})`, x, Math.max(20, y - 8))
    }

    const du = new DrawingUtils(ctx)
    for (const hand of hands) {
      du.drawConnectors(hand, GestureRecognizer.HAND_CONNECTIONS, { color: "#f3f4f6", lineWidth: 2 })
      du.drawLandmarks(hand, { color: "#ef4444", fillColor: "#ef4444", radius: 3 })
    }
  }
}