"use client"

import { useState, useEffect, useRef, useCallback, Suspense } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { Slider } from "@/components/ui/slider"
import { Textarea } from "@/components/ui/textarea"
import TalkingAvatar, { AVATAR_LOOKS } from "@/components/TalkingAvatar"
import { BehaviorAnalyzer, BehavioralAnalysis } from "./faceAnalyzer"
import {
  Mic, MicOff, Pause, Play, Square, Volume2, VolumeX,
  Send, Heart, Zap, Camera, CameraOff, Settings,
  Maximize, ArrowLeft, Eye,
} from "lucide-react"

// ─── Types ───────────────────────────────────────────────

interface Message {
  id: number
  speaker: "user" | "ai"
  text: string
  timestamp: string
  audioUrl?: string
}

interface EmotionState {
  stress: number
  confidence: number
  engagement: number
}

interface AIResponse {
  text: string
  emotion: "neutral" | "happy" | "concerned" | "excited" | "thinking"
  gesture: "none" | "pointing" | "nodding" | "explaining" | "listening"
}

// ─── Données clients ─────────────────────────────────────

const clientsData = {
  millesimal: {
    name: "MILLÉSIMAL",
    logo: "🍷",
    contact: "Hortense Bernard - Directrice Marketing",
    avatar: "/avatars/hortense.jpg",
  },
  altyn: {
    name: "ALTYN",
    logo: "🏢",
    contact: "Sophie Lapierre - Directrice Communication",
    avatar: "/avatars/sophie.jpg",
  },
  bouygues: {
    name: "Bouygues Telecom",
    logo: "📱",
    contact: "William Boutet - Responsable Partenariats",
    avatar: "/avatars/william.jpg",
  },
  bpi: {
    name: "BPI France",
    logo: "🏦",
    contact: "Nicolas Parpex - Directeur French Touch Capital",
    avatar: "/avatars/nicolas.jpg",
  },
  distalmotion: {
    name: "Distalmotion",
    logo: "🤖",
    contact: "Dr. Laurent Benoit - R&D Director",
    avatar: "/avatars/laurent.jpg",
  },
  loreal: {
    name: "L'Oréal",
    logo: "💄",
    contact: "Marie Dubois - Digital Innovation Manager",
    avatar: "/avatars/marie.jpg",
  },
}

const meetingTypes = {
  decouverte: { name: "Découverte", icon: "🔍" },
  presentation: { name: "Présentation", icon: "📊" },
  negociation: { name: "Négociation", icon: "🤝" },
  crise: { name: "Gestion de crise", icon: "🚨" },
  suivi: { name: "Suivi projet", icon: "📋" },
  comite: { name: "Comité de décision", icon: "👥" },
}

function readContext(): { service: string; context: string } {
  try {
    const raw = sessionStorage.getItem("meetprep_context")
    if (raw) {
      const c = JSON.parse(raw)
      return {
        service: String(c.service ?? ""),
        context: String(c.context ?? ""),
      }
    }
  } catch {}
  return { service: "", context: "" }
}

// ─── Page principale ─────────────────────────────────────

export default function SimulatePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F6F8FC] flex items-center justify-center">
          <div className="animate-spin rounded-full h-12 w-12 border-4 border-blue-100 border-t-blue-600" />
        </div>
      }
    >
      <Simulate />
    </Suspense>
  )
}

function Simulate() {
  const router = useRouter()
  const searchParams = useSearchParams()

  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const audioContextRef = useRef<AudioContext | null>(null)
  const analyserRef = useRef<AnalyserNode | null>(null)
  const animationFrameRef = useRef<number | null>(null)

  // États simulation
  const [user, setUser] = useState<any>(null)
  const [isRecording, setIsRecording] = useState(false)
  const [isPaused, setIsPaused] = useState(false)
  const [isVideoEnabled, setIsVideoEnabled] = useState(true)
  const [isAudioEnabled, setIsAudioEnabled] = useState(true)
  const [simulationTime, setSimulationTime] = useState(0)
  const [volumeLevel, setVolumeLevel] = useState(0)
  const [messages, setMessages] = useState<Message[]>([])
  const [currentAIResponse, setCurrentAIResponse] = useState<AIResponse | null>(null)
  const [emotions, setEmotions] = useState<EmotionState>({
    stress: 0,
    confidence: 0,
    engagement: 0,
  })
  const [voiceStatus, setVoiceStatus] = useState("En attente de votre voix…")
  const [voiceTip, setVoiceTip] = useState("")

  // Analyse comportementale
  const behaviorAnalyzerRef = useRef<BehaviorAnalyzer | null>(null)
  const [behaviorData, setBehaviorData] = useState<BehavioralAnalysis | null>(null)
  const behaviorTimelineRef = useRef<BehavioralAnalysis[]>([])
  const behaviorTimerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const behaviorTickRef = useRef(0)
  const [behaviorStatus, setBehaviorStatus] = useState<"loading" | "ready" | "error">("loading")
  const [behaviorError, setBehaviorError] = useState("")

  // Avatar IA
  const [avatarEmotion, setAvatarEmotion] = useState<
    "neutral" | "happy" | "concerned" | "excited" | "thinking"
  >("neutral")
  const [avatarSpeaking, setAvatarSpeaking] = useState(false)
  const [avatarVolume, setAvatarVolume] = useState([75])
  const [aiVoiceEnabled, setAiVoiceEnabled] = useState(true)
  const aiVoiceEnabledRef = useRef(true)
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null)

  // Conversation
  const [userInput, setUserInput] = useState("")
  const [isThinking, setIsThinking] = useState(false)
  const [isListening, setIsListening] = useState(false)
  const [isEnding, setIsEnding] = useState(false)
  const [aiError, setAiError] = useState<string | null>(null)
  const messagesRef = useRef<Message[]>([])
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const recognitionRef = useRef<any>(null)
  const capCtxRef = useRef<AudioContext | null>(null)
  const capProcRef = useRef<ScriptProcessorNode | null>(null)
  const capGainRef = useRef<GainNode | null>(null)
  const pcmChunksRef = useRef<Float32Array[]>([])
  const pcmCountRef = useRef(0)
  const voiceTimerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const voiceBusyRef = useRef(false)
  const voiceT0Ref = useRef(0)
  const voiceTimelineRef = useRef<
    { time: string; stress: number; confidence: number; engagement: number }[]
  >([])
  const avatarSpeakingRef = useRef(false)
  const [voiceMode, setVoiceMode] = useState(true)
  const finalTextRef = useRef("")
  const silenceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const handleUserResponseRef = useRef<(text?: string) => void>(() => {})
  const stoppedRef = useRef(false)

  // Scénario et coach
  const scenarioRef = useRef<any>(null)
  const [hint, setHint] = useState<{
    intervenir: boolean
    indice?: string
    type?: string
  } | null>(null)
  const [hintLoading, setHintLoading] = useState(false)

  // Paramètres
  const clientId = searchParams?.get("client") || ""
  const meetingTypeId = searchParams?.get("type") || ""
  const client = clientsData[clientId as keyof typeof clientsData]
  const meetingType = meetingTypes[meetingTypeId as keyof typeof meetingTypes]
  const contactName = client?.contact.split(" - ")[0] ?? ""

  // ─── Initialisation utilisateur ────────────────────────

  useEffect(() => {
    const userData =
      (() => {
        try {
          const saved = localStorage.getItem("user")
          return saved && JSON.parse(saved) ? saved : null
        } catch {
          return null
        }
      })() ?? JSON.stringify({ name: "Test", email: "", role: "Manager" })

    setUser(JSON.parse(userData))
  }, [router])

  useEffect(() => {
    avatarSpeakingRef.current = avatarSpeaking
  }, [avatarSpeaking])

  // ─── Analyse vocale ─────────────────────────────────────

  const encodeWav = (samples: Float32Array, sampleRate: number) => {
    const buffer = new ArrayBuffer(44 + samples.length * 2)
    const view = new DataView(buffer)

    const writeStr = (o: number, str: string) => {
      for (let i = 0; i < str.length; i++) {
        view.setUint8(o + i, str.charCodeAt(i))
      }
    }

    writeStr(0, "RIFF")
    view.setUint32(4, 36 + samples.length * 2, true)
    writeStr(8, "WAVE")
    writeStr(12, "fmt ")
    view.setUint32(16, 16, true)
    view.setUint16(20, 1, true)
    view.setUint16(22, 1, true)
    view.setUint32(24, sampleRate, true)
    view.setUint32(28, sampleRate * 2, true)
    view.setUint16(32, 2, true)
    view.setUint16(34, 16, true)
    writeStr(36, "data")
    view.setUint32(40, samples.length * 2, true)

    for (let i = 0; i < samples.length; i++) {
      const v = Math.max(-1, Math.min(1, samples[i]))
      view.setInt16(44 + i * 2, v < 0 ? v * 0x8000 : v * 0x7fff, true)
    }

    return buffer
  }

  const sendVoiceChunk = useCallback(async () => {
    const SR = 16000
    if (voiceBusyRef.current || pcmCountRef.current < SR * 3) return

    const total = pcmCountRef.current
    const samples = new Float32Array(total)
    let offset = 0

    for (const c of pcmChunksRef.current) {
      samples.set(c, offset)
      offset += c.length
    }

    pcmChunksRef.current = []
    pcmCountRef.current = 0
    voiceBusyRef.current = true

    try {
      const res = await fetch("/api/voice", {
        method: "POST",
        headers: { "Content-Type": "audio/wav" },
        body: encodeWav(samples, SR),
      })

      const data = await res.json().catch(() => ({}))

      if (!res.ok) {
        setVoiceStatus(data?.detail || "Analyse vocale indisponible")
      } else if (data.ready === false) {
        setVoiceStatus("Chargement du modèle vocal…")
      } else if (!data.speaking) {
        setVoiceStatus("En attente de votre voix…")
      } else {
        setVoiceStatus("Analyse vocale active")
        setVoiceTip(data.conseil || "")

        const sec = Math.round((Date.now() - voiceT0Ref.current) / 1000)

        voiceTimelineRef.current.push({
          time: `${String(Math.floor(sec / 60)).padStart(2, "0")}:${String(sec % 60).padStart(2, "0")}`,
          stress: data.stress,
          confidence: data.confidence,
          engagement: data.engagement,
        })

        setEmotions((prev) => {
          const first = prev.stress === 0 && prev.confidence === 0 && prev.engagement === 0
          const mix = (a: number, b: number) => (first ? b : a * 0.4 + b * 0.6)

          return {
            stress: mix(prev.stress, data.stress),
            confidence: mix(prev.confidence, data.confidence),
            engagement: mix(prev.engagement, data.engagement),
          }
        })
      }
    } catch {
      setVoiceStatus("Serveur d'analyse vocale injoignable")
    } finally {
      voiceBusyRef.current = false
    }
  }, [])

  const stopVoiceCapture = useCallback(() => {
    if (voiceTimerRef.current) clearInterval(voiceTimerRef.current)
    voiceTimerRef.current = null

    try {
      capProcRef.current?.disconnect()
      capGainRef.current?.disconnect()
      capCtxRef.current?.close()
    } catch {}

    capProcRef.current = null
    capGainRef.current = null
    capCtxRef.current = null
    pcmChunksRef.current = []
    pcmCountRef.current = 0
  }, [])

  const startVoiceCapture = useCallback(
    (stream: MediaStream) => {
      try {
        voiceT0Ref.current = Date.now()
        voiceTimelineRef.current = []

        const ctx = new AudioContext({ sampleRate: 16000 })
        if (ctx.state === "suspended") ctx.resume()

        const source = ctx.createMediaStreamSource(stream)
        const proc = ctx.createScriptProcessor(4096, 1, 1)
        const gain = ctx.createGain()
        gain.gain.value = 0

        proc.onaudioprocess = (e) => {
          if (avatarSpeakingRef.current) return

          const data = new Float32Array(e.inputBuffer.getChannelData(0))
          pcmChunksRef.current.push(data)
          pcmCountRef.current += data.length

          if (pcmCountRef.current > 16000 * 12) {
            const dropped = pcmChunksRef.current.shift()
            pcmCountRef.current -= dropped?.length ?? 0
          }
        }

        source.connect(proc)
        proc.connect(gain)
        gain.connect(ctx.destination)

        capCtxRef.current = ctx
        capProcRef.current = proc
        capGainRef.current = gain
        voiceTimerRef.current = setInterval(sendVoiceChunk, 5000)
      } catch (e) {
        console.error("Capture audio impossible:", e)
        setVoiceStatus("Analyse vocale indisponible (utilisez Chrome ou Edge)")
      }
    },
    [sendVoiceChunk]
  )

  // ─── Analyse comportementale ────────────────────────────

  const startBehaviorAnalysis = useCallback(() => {
    if (!behaviorAnalyzerRef.current) {
      setBehaviorStatus("loading")
      setBehaviorError("")
      behaviorAnalyzerRef.current = new BehaviorAnalyzer()
      behaviorAnalyzerRef.current
        .init()
        .then(() => setBehaviorStatus("ready"))
        .catch((err) => {
          console.error("Erreur init modèle comportemental", err)
          setBehaviorStatus("error")
          setBehaviorError(String(err?.message ?? err))
        })
    }

    // Nouvelle session : on repart de zéro
    behaviorAnalyzerRef.current.resetSession()
    behaviorTimelineRef.current = []
    behaviorTickRef.current = 0

    if (behaviorTimerRef.current) clearInterval(behaviorTimerRef.current)

    behaviorTimerRef.current = setInterval(() => {
      const video = videoRef.current
      const analyzer = behaviorAnalyzerRef.current

      if (!video || !analyzer || video.readyState < 2) return

      const result = analyzer.analyze(video, performance.now())

      if (canvasRef.current && result) {
        analyzer.drawOverlay(canvasRef.current, video, result)
      }

      behaviorTickRef.current++

      if (result && behaviorTickRef.current % 4 === 0) {
        setBehaviorData(result)
        behaviorTimelineRef.current.push(result)
      }
    }, 120)
  }, [])

  const stopBehaviorAnalysis = useCallback(() => {
    if (behaviorTimerRef.current) clearInterval(behaviorTimerRef.current)
    behaviorTimerRef.current = null
  }, [])

  // ─── Caméra et microphone ──────────────────────────────

  const analyzeAudio = useCallback(() => {
    if (!analyserRef.current) return

    const dataArray = new Uint8Array(analyserRef.current.frequencyBinCount)

    const analyze = () => {
      if (!analyserRef.current) return

      analyserRef.current.getByteFrequencyData(dataArray)

      const average = dataArray.reduce((a, b) => a + b) / dataArray.length
      const normalizedVolume = (average / 255) * 100

      setVolumeLevel(normalizedVolume)
      animationFrameRef.current = requestAnimationFrame(analyze)
    }

    analyze()
  }, [])

  const initializeMedia = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: isVideoEnabled ? { width: { ideal: 1280 }, height: { ideal: 720 } } : false,
        audio: isAudioEnabled,
      })

      streamRef.current = stream

      if (videoRef.current && isVideoEnabled) {
        videoRef.current.srcObject = stream
      }

      if (isAudioEnabled) {
        audioContextRef.current = new AudioContext()

        if (audioContextRef.current.state === "suspended") {
          await audioContextRef.current.resume()
        }

        analyserRef.current = audioContextRef.current.createAnalyser()
        const source = audioContextRef.current.createMediaStreamSource(stream)
        source.connect(analyserRef.current)
        analyserRef.current.fftSize = 256

        analyzeAudio()
        startVoiceCapture(stream)
      }
    } catch (error) {
      console.error("Erreur accès média:", error)
    }
  }, [isVideoEnabled, isAudioEnabled, startVoiceCapture, analyzeAudio])

  // ─── Génération réponse IA ──────────────────────────────

  const generateAIResponse = useCallback(
    async (history: Message[]): Promise<AIResponse> => {
      const controller = new AbortController()
      const timeout = setTimeout(() => controller.abort(), 120000)

      let res: Response

      try {
        res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            clientId,
            meetingType: meetingTypeId,
            ...readContext(),
            scenario: scenarioRef.current,
            messages: history.map((m) => ({
              speaker: m.speaker,
              text: m.text,
            })),
          }),
        })
      } catch (e: any) {
        throw new Error(
          e?.name === "AbortError"
            ? "Le serveur IA ne répond pas (délai de 120 s dépassé)."
            : "Impossible de joindre le serveur IA."
        )
      } finally {
        clearTimeout(timeout)
      }

      const data = await res.json().catch(() => ({}))

      if (!res.ok) {
        throw new Error(
          data?.detail || data?.error || `Serveur IA indisponible (HTTP ${res.status})`
        )
      }

      let emotion: AIResponse["emotion"] = "neutral"
      let gesture: AIResponse["gesture"] = "none"

      switch (meetingTypeId) {
        case "crise":
          emotion = Math.random() > 0.5 ? "concerned" : "neutral"
          gesture = "explaining"
          break
        case "negociation":
          emotion = Math.random() > 0.7 ? "thinking" : "neutral"
          gesture = "pointing"
          break
        case "presentation":
          emotion = "happy"
          gesture = "explaining"
          break
        default:
          emotion = "neutral"
          gesture = "listening"
      }

      return { text: data.text, emotion, gesture }
    },
    [clientId, meetingTypeId]
  )

  // ─── Synthèse vocale ────────────────────────────────────

  useEffect(() => {
    if (!("speechSynthesis" in window)) return
    speechSynthesis.getVoices()
    speechSynthesis.onvoiceschanged = () => speechSynthesis.getVoices()
  }, [])

  const speakText = useCallback(
    (text: string) => {
      if (!("speechSynthesis" in window) || !aiVoiceEnabledRef.current) return

      const synth = window.speechSynthesis
      synth.cancel()

      const utterance = new SpeechSynthesisUtterance(text)
      const voices = synth.getVoices()

      const frVoice =
        voices.find((v) => v.lang === "fr-FR") ||
        voices.find((v) => v.lang.toLowerCase().startsWith("fr"))

      if (frVoice) utterance.voice = frVoice

      utterance.lang = "fr-FR"
      utterance.rate = 0.95
      utterance.pitch = 1
      utterance.volume = Math.max(0.05, avatarVolume[0] / 100)

      utterance.onstart = () => setAvatarSpeaking(true)
      utterance.onend = () => setAvatarSpeaking(false)

      utterance.onerror = (e) => {
        console.warn("Synthèse vocale:", e.error)
        setAvatarSpeaking(false)

        if (e.error === "not-allowed") {
          setAiError(
            "Le navigateur a bloqué la voix : cliquez sur « 🔊 Écouter » sous le message du client."
          )
        }
      }

      utteranceRef.current = utterance
      synth.speak(utterance)
      synth.resume()
    },
    [avatarVolume]
  )

  // ─── Gestion des messages ───────────────────────────────

  const addMessage = useCallback((speaker: "user" | "ai", text: string) => {
    const message: Message = {
      id: messagesRef.current.length + 1,
      speaker,
      text,
      timestamp: new Date().toLocaleTimeString(),
    }

    messagesRef.current = [...messagesRef.current, message]
    setMessages(messagesRef.current)

    return message
  }, [])

  // ─── Démarrer simulation ────────────────────────────────

  const startSimulation = useCallback(async () => {
    stoppedRef.current = false
    setIsRecording(true)
    setIsPaused(false)
    setAiError(null)
    setHint(null)

    await initializeMedia()
    startBehaviorAnalysis()

    timerRef.current = setInterval(() => {
      setSimulationTime((prev) => prev + 1)
    }, 1000)

    try {
      setIsThinking(true)

      try {
        const scenRes = await fetch("/api/scenario", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            clientId,
            meetingType: meetingTypeId,
            ...readContext(),
            difficulty: "moyen",
          }),
        })

        if (scenRes.ok) scenarioRef.current = await scenRes.json()
      } catch {
        scenarioRef.current = null
      }

      const welcome = await generateAIResponse([])

      setCurrentAIResponse(welcome)
      addMessage("ai", welcome.text)
      setAvatarEmotion(welcome.emotion)
      speakText(welcome.text)
    } catch (error: any) {
      setAiError(error?.message || "Erreur de connexion au serveur Python")
    } finally {
      setIsThinking(false)
    }
  }, [
    initializeMedia,
    generateAIResponse,
    speakText,
    addMessage,
    clientId,
    meetingTypeId,
    startBehaviorAnalysis,
  ])

  // ─── Réponse utilisateur ────────────────────────────────

  const handleUserResponse = useCallback(
    async (override?: string) => {
      const text = (override ?? userInput).trim()

      if (!text || !isRecording || isPaused || isThinking) return

      if ("speechSynthesis" in window) speechSynthesis.cancel()

      setAiError(null)
      setUserInput("")
      finalTextRef.current = ""

      addMessage("user", text)

      try {
        setIsThinking(true)
        setAvatarEmotion("thinking")

        const aiResponse = await generateAIResponse(messagesRef.current)

        setCurrentAIResponse(aiResponse)
        addMessage("ai", aiResponse.text)
        setAvatarEmotion(aiResponse.emotion)
        speakText(aiResponse.text)
      } catch (error: any) {
        setAvatarEmotion("neutral")
        setAiError(error?.message || "Erreur de connexion au serveur Python")
      } finally {
        setIsThinking(false)
      }
    },
    [userInput, isRecording, isPaused, isThinking, generateAIResponse, speakText, addMessage]
  )

  handleUserResponseRef.current = handleUserResponse

  // ─── Coach Live ─────────────────────────────────────────

  const requestHint = useCallback(async () => {
    if (hintLoading || !isRecording) return

    setHintLoading(true)

    try {
      const res = await fetch("/api/hint", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientId,
          meetingType: meetingTypeId,
          ...readContext(),
          scenario: scenarioRef.current,
          transcript: messagesRef.current.map((m) => ({
            speaker: m.speaker,
            text: m.text,
          })),
          requested: true,
        }),
      })

      const data = await res.json().catch(() => ({}))
      setHint(data?.indice !== undefined ? data : { intervenir: false })
    } catch {
      setHint({ intervenir: false })
    } finally {
      setHintLoading(false)
    }
  }, [clientId, meetingTypeId, isRecording, hintLoading])

  // ─── Dictée vocale ──────────────────────────────────────

  const toggleDictation = () => {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition

    if (!SR) {
      setAiError("La dictée vocale n'est pas supportée par ce navigateur (utilisez Chrome ou Edge).")
      return
    }

    setAiError(null)
    setVoiceMode((v) => !v)
  }

  useEffect(() => {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition

    const shouldListen =
      !!SR && voiceMode && isRecording && !isPaused && !isThinking && !avatarSpeaking

    if (!shouldListen) return

    let stopped = false
    const rec = new SR()

    rec.lang = "fr-FR"
    rec.continuous = true
    rec.interimResults = true

    rec.onresult = (e: any) => {
      let interim = ""

      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i]

        if (r.isFinal) {
          finalTextRef.current += (finalTextRef.current ? " " : "") + r[0].transcript.trim()
        } else {
          interim += r[0].transcript
        }
      }

      const full = (finalTextRef.current + (interim ? " " + interim.trim() : "")).trim()

      setUserInput(full)

      if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current)

      silenceTimerRef.current = setTimeout(() => {
        if (full) {
          finalTextRef.current = ""
          handleUserResponseRef.current(full)
        }
      }, 2500)
    }

    rec.onend = () => {
      if (!stopped && !stoppedRef.current) {
        try {
          rec.start()
        } catch {}
      }
    }

    rec.onerror = (e: any) => {
      if (e.error === "no-speech" || e.error === "aborted") return

      stopped = true
      setIsListening(false)
      setVoiceMode(false)

      setAiError(
        e.error === "not-allowed" || e.error === "service-not-allowed"
          ? "Micro refusé : autorisez le micro dans la barre d'adresse du navigateur."
          : e.error === "network"
            ? "La dictée vocale nécessite une connexion internet."
            : `Dictée impossible (${e.error}). Vous pouvez taper votre réponse.`
      )
    }

    try {
      rec.start()
      recognitionRef.current = rec
      setIsListening(true)
    } catch {}

    return () => {
      stopped = true
      rec.onend = null

      try {
        rec.stop()
      } catch {}

      setIsListening(false)
    }
  }, [voiceMode, isRecording, isPaused, isThinking, avatarSpeaking])

  // ─── Contrôles ──────────────────────────────────────────

  const togglePause = () => {
    setIsPaused(!isPaused)

    if (speechSynthesis.speaking) {
      if (isPaused) {
        speechSynthesis.resume()
      } else {
        speechSynthesis.pause()
      }
    }
  }

  const toggleVideo = async () => {
    setIsVideoEnabled(!isVideoEnabled)

    if (streamRef.current) {
      const videoTrack = streamRef.current.getVideoTracks()[0]
      if (videoTrack) videoTrack.enabled = !isVideoEnabled
    }
  }

  const toggleAudio = () => {
    setIsAudioEnabled(!isAudioEnabled)

    if (streamRef.current) {
      const audioTrack = streamRef.current.getAudioTracks()[0]
      if (audioTrack) audioTrack.enabled = !isAudioEnabled
    }
  }

  // ─── Nettoyage ──────────────────────────────────────────

  const cleanupAll = useCallback(() => {
    stoppedRef.current = true

    if (timerRef.current) clearInterval(timerRef.current)
    timerRef.current = null

    if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current)
    silenceTimerRef.current = null

    stopVoiceCapture()
    stopBehaviorAnalysis()

    try {
      recognitionRef.current?.stop()
    } catch {}

    recognitionRef.current = null

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop())
    }

    streamRef.current = null

    if (audioContextRef.current) {
      audioContextRef.current.close().catch(() => {})
    }

    audioContextRef.current = null

    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current)
    }

    animationFrameRef.current = null

    if ("speechSynthesis" in window) speechSynthesis.cancel()

    utteranceRef.current = null
    behaviorAnalyzerRef.current?.dispose()
    behaviorAnalyzerRef.current = null
  }, [stopVoiceCapture, stopBehaviorAnalysis])

  // ─── Terminer et évaluer ────────────────────────────────

  const endSimulation = async () => {
    if (isEnding) return
    setIsEnding(true)

    // 1. Résumé caméra AVANT cleanupAll(), qui détruit l'analyseur

    // 2. Moyennes de la voix, transmises au coach comportemental
    const vt = voiceTimelineRef.current
    const voiceAvg = vt.length
      ? {
          stress: Math.round(vt.reduce((a, v) => a + v.stress, 0) / vt.length),
          confidence: Math.round(vt.reduce((a, v) => a + v.confidence, 0) / vt.length),
          engagement: Math.round(vt.reduce((a, v) => a + v.engagement, 0) / vt.length),
        }
      : null

    // Rapport comportemental calculé directement dans l'analyseur (AVANT cleanupAll)
    const behaviorReport = behaviorAnalyzerRef.current?.getReport(voiceAvg) ?? null
    sessionStorage.removeItem("meetprep:behavior")
    if (behaviorReport && behaviorReport.summary.samples > 0) {
      try {
        sessionStorage.setItem("meetprep:behavior", JSON.stringify(behaviorReport))
      } catch (error) {
        console.error("[Comportement] sauvegarde impossible :", error)
      }
    } else {
      console.warn("[Comportement] aucune mesure : visage non détecté")
    }

    // 3. Moyennes pour l'évaluation du texte
    let behavioralAvg: any = null
    if (behaviorTimelineRef.current.length > 0) {
      const faces = behaviorTimelineRef.current.map((b) => b.face)
      const poses = behaviorTimelineRef.current.map((b) => b.pose)

      behavioralAvg = {
        avgFace: {
          smiling: faces.reduce((acc, f) => acc + (f?.smiling || 0), 0) / faces.length,
          stressed: faces.reduce((acc, f) => acc + (f?.stressed || 0), 0) / faces.length,
          eyeContact: faces.reduce((acc, f) => acc + (f?.eyeContact || 0), 0) / faces.length,
        },
        avgPose: {
          postureScore: poses.reduce((acc, p) => acc + (p?.postureScore || 0), 0) / poses.length,
        },
      }
    }

    try {
      sessionStorage.setItem("meetprep_voice", JSON.stringify(voiceTimelineRef.current))
      sessionStorage.setItem("meetprep_behavior", JSON.stringify(behaviorTimelineRef.current))
    } catch {}

    const transcript = messagesRef.current.map((m) => ({
      speaker: m.speaker,
      text: m.text,
    }))

    cleanupAll()

    sessionStorage.removeItem("meetprep_evaluation")
    // 4. Évaluation texte et feedback comportemental en parallèle
    const evaluatePromise = (async () => {
      try {
        const res = await fetch("/api/evaluate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            clientId,
            meetingType: meetingTypeId,
            ...readContext(),
            transcript,
            behavioralData: behavioralAvg,
          }),
        })

        if (res.ok) {
          sessionStorage.setItem("meetprep_evaluation", JSON.stringify(await res.json()))
        }
      } catch (error) {
        console.error("Erreur évaluation:", error)
      }
    })()

    await evaluatePromise

    router.push(`/feedback?client=${clientId}&type=${meetingTypeId}&duration=${simulationTime}`)
  }

  useEffect(() => {
    return () => cleanupAll()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // ─── Fonctions d'affichage ──────────────────────────────

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60)
    const secs = seconds % 60

    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`
  }

  const getEmotionColor = (value: number) => {
    if (value > 70) return "text-emerald-600"
    if (value > 40) return "text-amber-600"
    return "text-red-600"
  }

  const getAvatarStyle = () => {
    let transform = "scale(1)"
    let filter = "brightness(1)"

    if (avatarSpeaking) transform = "scale(1.05)"

    switch (avatarEmotion) {
      case "happy":
        filter = "brightness(1.1) saturate(1.2)"
        break
      case "concerned":
        filter = "brightness(0.9) saturate(0.8)"
        break
      case "excited":
        filter = "brightness(1.2) saturate(1.3)"
        break
      case "thinking":
        filter = "brightness(0.95) saturate(0.9)"
        break
    }

    return {
      transform,
      filter,
      transition: "all 0.3s ease",
    }
  }

  const cardClass = "bg-white border border-slate-200 shadow-sm rounded-2xl overflow-hidden"
  const cardHeaderClass = "px-5 py-4 border-b border-slate-100"
  const cardTitleClass = "flex items-center gap-2 text-slate-800 text-sm font-semibold"

  if (!user || !client || !meetingType) {
    return (
      <div className="min-h-screen bg-[#F6F8FC] flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-blue-100 border-t-blue-600" />
      </div>
    )
  }

  // ─── Interface ──────────────────────────────────────────

  return (
    <div className="min-h-screen bg-[#F6F8FC] text-slate-900">
      {/* HEADER */}
      <header className="sticky top-0 z-50 border-b border-slate-200 bg-white/90 backdrop-blur-xl">
        <div className="max-w-[1600px] mx-auto px-4 sm:px-6 py-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <Button
                variant="ghost"
                onClick={() => router.push("/")}
                className="h-9 w-9 p-0 rounded-xl text-slate-600 hover:bg-slate-100"
              >
                <ArrowLeft className="w-4 h-4" />
              </Button>

              <div className="min-w-0">
                <h1 className="text-sm sm:text-base font-bold text-slate-900 truncate">
                  Simulation Live
                </h1>

                <div className="flex items-center gap-2 flex-wrap mt-0.5">
                  <span className="text-xs text-slate-500 truncate">{client.name}</span>
                  <span className="hidden sm:inline text-slate-300">•</span>
                  <span className="text-xs text-slate-500">
                    {meetingType.icon} {meetingType.name}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              <div className="hidden sm:flex items-center gap-2 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl">
                <div
                  className={`w-2 h-2 rounded-full ${
                    isRecording && !isPaused ? "bg-red-500 animate-pulse" : "bg-slate-400"
                  }`}
                />
                <span className="text-xs font-medium text-slate-600">
                  {isPaused ? "En pause" : isRecording ? "En direct" : "Prêt"}
                </span>
              </div>

              <div className="flex items-center gap-1.5 px-3 py-2 bg-blue-50 rounded-xl">
                <span className="text-xs text-blue-600 font-medium">Temps</span>
                <span className="font-mono font-bold text-blue-700 text-sm">
                  {formatTime(simulationTime)}
                </span>
              </div>

              {isRecording && (
                <Button
                  variant="outline"
                  onClick={togglePause}
                  className="h-9 w-9 p-0 rounded-xl border-slate-200 text-slate-600"
                >
                  {isPaused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
                </Button>
              )}

              <Button
                variant="destructive"
                onClick={endSimulation}
                disabled={!isRecording || isEnding}
                className="h-9 px-3 sm:px-4 rounded-xl text-xs sm:text-sm bg-red-600 hover:bg-red-700"
              >
                <Square className="w-3.5 h-3.5 sm:mr-2" />
                <span className="hidden sm:inline">{isEnding ? "Évaluation..." : "Terminer"}</span>
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* CONTENU */}
      <main className="max-w-[1600px] mx-auto px-4 sm:px-6 py-5 sm:py-7">
        {/* INTRODUCTION */}
        <div className="mb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Badge className="bg-blue-100 text-blue-700 hover:bg-blue-100 border-0 rounded-lg">
                Simulation interactive
              </Badge>
              {isRecording && (
                <Badge className="bg-red-50 text-red-600 border border-red-100 rounded-lg">
                  <span className="w-1.5 h-1.5 rounded-full bg-red-500 mr-1.5 animate-pulse" />
                  LIVE
                </Badge>
              )}
            </div>

            <h2 className="text-xl sm:text-2xl font-bold text-slate-900">
              Votre réunion avec {contactName}
            </h2>

            <p className="text-sm text-slate-500 mt-1">
              Entraînez-vous dans un environnement de réunion client réaliste.
            </p>
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-500">
            <Eye className="w-4 h-4 text-blue-500" />
            <span>Analyse vocale et comportementale activée</span>
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          {/* COLONNE PRINCIPALE */}
          <div className="xl:col-span-8 space-y-5">
            {/* VIDÉOS */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* AVATAR CLIENT */}
              <Card className={cardClass}>
                <CardHeader className={cardHeaderClass}>
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[11px] uppercase tracking-wider font-semibold text-slate-400 mb-1">
                        Votre interlocuteur
                      </p>
                      <CardTitle className="text-sm font-semibold text-slate-800 truncate">
                        {contactName}
                      </CardTitle>
                      <p className="text-xs text-slate-500 mt-0.5 truncate">{client.name}</p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {avatarSpeaking && (
                        <div className="flex items-center gap-1">
                          <span className="w-1.5 h-3 bg-blue-500 rounded-full animate-pulse" />
                          <span className="w-1.5 h-4 bg-blue-500 rounded-full animate-pulse delay-100" />
                          <span className="w-1.5 h-2 bg-blue-500 rounded-full animate-pulse delay-200" />
                        </div>
                      )}
                      <Badge className="bg-blue-50 text-blue-700 border border-blue-100 hover:bg-blue-50 text-[10px] capitalize">
                        {avatarEmotion}
                      </Badge>
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="p-4">
                  <div className="relative w-full h-64 sm:h-72 bg-gradient-to-br from-blue-50 via-indigo-50 to-slate-100 rounded-xl overflow-hidden flex items-center justify-center">
                    <div style={getAvatarStyle()} className="absolute inset-0 flex items-end justify-center">
                      <TalkingAvatar
                        look={AVATAR_LOOKS[clientId] ?? AVATAR_LOOKS.millesimal}
                        speaking={avatarSpeaking}
                        thinking={isThinking}
                        emotion={avatarEmotion}
                        className="h-full w-auto"
                      />
                    </div>

                    <span className="absolute top-3 right-3 text-xl bg-white shadow-sm rounded-xl p-2">
                      {client.logo}
                    </span>

                    <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between">
                      <span className="text-xs font-medium text-white bg-slate-900/60 backdrop-blur-sm px-3 py-1.5 rounded-lg">
                        {client.name}
                      </span>

                      {isThinking && (
                        <span className="flex items-center gap-1.5 text-xs text-white bg-blue-600 px-3 py-1.5 rounded-lg">
                          <span className="w-1.5 h-1.5 bg-white rounded-full animate-bounce" />
                          Réflexion...
                        </span>
                      )}
                    </div>

                    <div className="absolute top-3 left-3 flex items-center gap-1.5">
                      <span className="w-2 h-2 bg-emerald-500 rounded-full" />
                      <span className="text-[10px] font-medium text-slate-600 bg-white/90 px-2 py-1 rounded-md">
                        Client IA
                      </span>
                    </div>

                    <div className="absolute bottom-3 right-3 flex gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 w-8 p-0 bg-white/95 border-white rounded-lg shadow-sm"
                        title={aiVoiceEnabled ? "Couper la voix du client" : "Activer la voix du client"}
                        onClick={() => {
                          const next = !aiVoiceEnabled
                          setAiVoiceEnabled(next)
                          aiVoiceEnabledRef.current = next
                          if (!next && "speechSynthesis" in window) {
                            speechSynthesis.cancel()
                          }
                        }}
                      >
                        {aiVoiceEnabled ? (
                          <Volume2 className="w-4 h-4 text-slate-700" />
                        ) : (
                          <VolumeX className="w-4 h-4 text-slate-700" />
                        )}
                      </Button>

                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 w-8 p-0 bg-white/95 border-white rounded-lg shadow-sm"
                        title="Paramètres vocaux"
                      >
                        <Settings className="w-4 h-4 text-slate-700" />
                      </Button>
                    </div>
                  </div>

                  <div className="mt-4">
                    <div className="flex justify-between items-center mb-2">
                      <span className="text-xs font-medium text-slate-600">Volume de la voix</span>
                      <span className="text-xs font-semibold text-blue-600">{avatarVolume[0]}%</span>
                    </div>
                    <Slider value={avatarVolume} onValueChange={setAvatarVolume} max={100} step={1} className="w-full" />
                  </div>
                </CardContent>
              </Card>

              {/* VIDÉO UTILISATEUR */}
              <Card className={cardClass}>
                <CardHeader className={cardHeaderClass}>
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[11px] uppercase tracking-wider font-semibold text-slate-400 mb-1">
                        Votre caméra
                      </p>
                      <CardTitle className="text-sm font-semibold text-slate-800 truncate">
                        {user.name}
                      </CardTitle>
                      <p className="text-xs text-slate-500 mt-0.5">Analyse de votre comportement</p>
                    </div>

                    <Badge
                      className={
                        isRecording
                          ? "bg-emerald-50 text-emerald-700 border border-emerald-100"
                          : "bg-slate-100 text-slate-500 border border-slate-200"
                      }
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full mr-1.5 ${
                          isRecording ? "bg-emerald-500 animate-pulse" : "bg-slate-400"
                        }`}
                      />
                      {isRecording ? "Live" : "Arrêté"}
                    </Badge>
                  </div>
                </CardHeader>

                <CardContent className="p-4">
                  <div className="relative">
                    {isVideoEnabled ? (
                      <>
                        <video
                          ref={videoRef}
                          autoPlay
                          muted
                          playsInline
                          className="w-full h-64 sm:h-72 bg-slate-100 rounded-xl object-cover"
                        />
                        <canvas
                          ref={canvasRef}
                          className="absolute inset-0 w-full h-full rounded-xl object-cover pointer-events-none"
                        />
                      </>
                    ) : (
                      <div className="w-full h-64 sm:h-72 bg-slate-100 rounded-xl flex flex-col items-center justify-center gap-3">
                        <div className="w-16 h-16 rounded-2xl bg-slate-200 flex items-center justify-center">
                          <CameraOff className="w-8 h-8 text-slate-500" />
                        </div>
                        <p className="text-sm text-slate-500">Caméra désactivée</p>
                      </div>
                    )}

                    {/* Volume */}
                    <div className="absolute top-3 left-3 flex flex-col gap-1 pointer-events-none">
                      <span className="text-[10px] font-semibold text-slate-700 bg-white/90 rounded-md px-2 py-1 shadow-sm">
                        Volume : {Math.round(volumeLevel)}%
                      </span>
                      <div className="relative h-20 w-2 rounded-full bg-white/80 overflow-hidden ml-1">
                        <div
                          className="absolute bottom-0 left-0 right-0 bg-emerald-500 transition-[height] duration-100"
                          style={{ height: `${Math.min(100, volumeLevel * 2)}%` }}
                        />
                      </div>
                    </div>

                    {/* Statut caméra et audio */}
                    <div className="absolute top-3 right-3 bg-slate-900/70 backdrop-blur-sm text-white text-[10px] px-2.5 py-1.5 rounded-lg pointer-events-none">
                      <div className="flex items-center gap-1.5">
                        <Camera className="w-3 h-3" />
                        Vidéo : {isVideoEnabled ? "HD" : "OFF"}
                      </div>
                      <div className="flex items-center gap-1.5 mt-1">
                        <Mic className="w-3 h-3" />
                        Audio : {isAudioEnabled ? "ON" : "OFF"}
                      </div>
                    </div>

                    {/* Contrôles caméra et micro */}
                    <div className="absolute bottom-3 left-3 flex gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={toggleVideo}
                        className="h-9 w-9 p-0 rounded-lg bg-white/95 border-white shadow-sm"
                        title={isVideoEnabled ? "Désactiver la caméra" : "Activer la caméra"}
                      >
                        {isVideoEnabled ? (
                          <Camera className="w-4 h-4 text-slate-700" />
                        ) : (
                          <CameraOff className="w-4 h-4 text-red-600" />
                        )}
                      </Button>

                      <Button
                        size="sm"
                        variant="outline"
                        onClick={toggleAudio}
                        className="h-9 w-9 p-0 rounded-lg bg-white/95 border-white shadow-sm"
                        title={isAudioEnabled ? "Couper le microphone" : "Activer le microphone"}
                      >
                        {isAudioEnabled ? (
                          <Mic className="w-4 h-4 text-slate-700" />
                        ) : (
                          <MicOff className="w-4 h-4 text-red-600" />
                        )}
                      </Button>
                    </div>

                    <div className="absolute bottom-3 right-3">
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-9 w-9 p-0 rounded-lg bg-white/95 border-white shadow-sm"
                        title="Plein écran"
                        onClick={() => {
                          if (videoRef.current?.requestFullscreen) {
                            videoRef.current.requestFullscreen()
                          }
                        }}
                      >
                        <Maximize className="w-4 h-4 text-slate-700" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* TRANSCRIPTION */}
            <Card className={cardClass}>
              <CardHeader className={cardHeaderClass}>
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <CardTitle className={cardTitleClass}>
                      <div className="w-8 h-8 rounded-lg bg-blue-50 flex items-center justify-center">
                        <Mic className="w-4 h-4 text-blue-600" />
                      </div>
                      Transcription de la réunion
                    </CardTitle>
                    <p className="text-xs text-slate-500 mt-1 ml-10">
                      Historique des échanges en temps réel
                    </p>
                  </div>

                  <Badge variant="outline" className="text-xs border-slate-200 text-slate-500">
                    {messages.length} messages
                  </Badge>
                </div>
              </CardHeader>

              <CardContent className="p-4">
                <div className="h-56 sm:h-64 overflow-y-auto space-y-4 bg-slate-50 border border-slate-100 p-4 rounded-xl">
                  {messages.length === 0 && (
                    <div className="h-full flex flex-col items-center justify-center text-center">
                      <div className="w-12 h-12 rounded-2xl bg-white border border-slate-200 flex items-center justify-center mb-3">
                        <Send className="w-5 h-5 text-slate-400" />
                      </div>
                      <p className="text-sm font-medium text-slate-600">Aucun échange pour le moment</p>
                      <p className="text-xs text-slate-400 mt-1">
                        Démarrez la simulation pour commencer la réunion.
                      </p>
                    </div>
                  )}

                  {messages.map((message) => (
                    <div
                      key={message.id}
                      className={`flex ${message.speaker === "ai" ? "justify-start" : "justify-end"}`}
                    >
                      <div className="max-w-[85%] sm:max-w-[75%]">
                        <div
                          className={`flex items-center gap-2 mb-1 ${
                            message.speaker === "user" ? "justify-end" : "justify-start"
                          }`}
                        >
                          <span className="text-[11px] font-semibold text-slate-600">
                            {message.speaker === "ai" ? contactName : user.name.split(" ")[0]}
                          </span>
                          <span className="text-[10px] text-slate-400">{message.timestamp}</span>
                        </div>

                        <div
                          className={`px-4 py-3 rounded-2xl text-sm leading-relaxed shadow-sm ${
                            message.speaker === "ai"
                              ? "bg-white border border-slate-200 text-slate-700 rounded-tl-sm"
                              : "bg-blue-600 text-white rounded-tr-sm"
                          }`}
                        >
                          {message.text}

                          {message.speaker === "ai" && (
                            <button
                              type="button"
                              onClick={() => speakText(message.text)}
                              className="mt-2 flex items-center gap-1.5 text-xs text-blue-600 hover:text-blue-800 font-medium"
                            >
                              <Volume2 className="w-3.5 h-3.5" />
                              Écouter
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}

                  {avatarSpeaking && (
                    <div className="flex justify-start">
                      <div className="bg-white border border-slate-200 px-4 py-3 rounded-2xl rounded-tl-sm">
                        <div className="flex items-center gap-1.5">
                          <span className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" />
                          <span className="w-2 h-2 bg-blue-500 rounded-full animate-bounce delay-100" />
                          <span className="w-2 h-2 bg-blue-500 rounded-full animate-bounce delay-200" />
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* PANNEAU LATÉRAL */}
          <aside className="xl:col-span-4 space-y-5">
            {/* CONTRÔLES */}
            <Card className={cardClass}>
              <CardHeader className={cardHeaderClass}>
                <CardTitle className={cardTitleClass}>
                  <div className="w-8 h-8 rounded-lg bg-blue-50 flex items-center justify-center">
                    <Settings className="w-4 h-4 text-blue-600" />
                  </div>
                  Contrôle de la simulation
                </CardTitle>
              </CardHeader>

              <CardContent className="p-5 space-y-4">
                {!isRecording ? (
                  <>
                    <div className="rounded-xl bg-blue-50 border border-blue-100 p-4">
                      <div className="flex items-start gap-3">
                        <div className="w-9 h-9 rounded-lg bg-white flex items-center justify-center shrink-0">
                          <Play className="w-4 h-4 text-blue-600" />
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-slate-800">Prêt à commencer ?</p>
                          <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                            Activez votre caméra et votre microphone pour lancer la simulation.
                          </p>
                        </div>
                      </div>
                    </div>

                    <Button
                      onClick={startSimulation}
                      className="w-full h-11 rounded-xl bg-blue-600 hover:bg-blue-700 text-sm font-semibold shadow-sm shadow-blue-200"
                      size="lg"
                    >
                      <Play className="w-4 h-4 mr-2" />
                      Démarrer la simulation
                    </Button>
                  </>
                ) : (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between rounded-xl bg-slate-50 border border-slate-100 p-3">
                      <div className="flex items-center gap-2">
                        <span
                          className={`w-2 h-2 rounded-full ${
                            isPaused ? "bg-amber-500" : "bg-emerald-500 animate-pulse"
                          }`}
                        />
                        <span className="text-xs font-medium text-slate-700">
                          {isPaused ? "Simulation en pause" : "Simulation en cours"}
                        </span>
                      </div>
                      <span className="font-mono text-sm font-bold text-slate-800">
                        {formatTime(simulationTime)}
                      </span>
                    </div>

                    <Button
                      onClick={togglePause}
                      variant="outline"
                      className="w-full h-10 rounded-xl border-slate-200 text-slate-700 hover:bg-slate-50"
                    >
                      {isPaused ? <Play className="w-4 h-4 mr-2" /> : <Pause className="w-4 h-4 mr-2" />}
                      {isPaused ? "Reprendre la réunion" : "Mettre en pause"}
                    </Button>

                    {aiError && (
                      <div className="text-xs text-red-600 bg-red-50 border border-red-100 rounded-xl p-3">
                        {aiError}
                      </div>
                    )}

                    {voiceMode && isListening && !isPaused && (
                      <div className="flex items-center gap-2 text-xs text-emerald-700 bg-emerald-50 border border-emerald-100 rounded-xl p-3">
                        <Mic className="w-4 h-4 shrink-0" />
                        Je vous écoute… l'envoi est automatique après un court silence.
                      </div>
                    )}

                    <div className="space-y-2">
                      <label className="text-xs font-semibold text-slate-700">Votre réponse</label>

                      <Textarea
                        value={userInput}
                        onChange={(e) => setUserInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && !e.shiftKey) {
                            e.preventDefault()
                            handleUserResponse()
                          }
                        }}
                        placeholder="Écrivez ou dictez votre réponse au client..."
                        rows={4}
                        disabled={isPaused}
                        className="resize-none rounded-xl border-slate-200 bg-slate-50 focus-visible:ring-blue-500 text-sm"
                      />

                      <div className="flex gap-2">
                        <Button
                          onClick={toggleDictation}
                          title={
                            voiceMode
                              ? "Désactiver la transcription vocale"
                              : "Activer la transcription vocale"
                          }
                          variant="outline"
                          className={`h-10 w-11 p-0 rounded-xl border-slate-200 ${
                            voiceMode ? "text-emerald-600 bg-emerald-50" : "text-slate-500"
                          }`}
                        >
                          {voiceMode ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
                        </Button>

                        <Button
                          onClick={() => handleUserResponse()}
                          disabled={isThinking || !userInput.trim() || isPaused}
                          className="flex-1 h-10 rounded-xl bg-blue-600 hover:bg-blue-700 text-sm"
                        >
                          <Send className="w-4 h-4 mr-2" />
                          {isThinking ? "Réflexion..." : "Envoyer"}
                        </Button>
                      </div>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* AUDIO LIVE */}
            <Card className={cardClass}>
              <CardHeader className={cardHeaderClass}>
                <CardTitle className={cardTitleClass}>
                  <div className="w-8 h-8 rounded-lg bg-violet-50 flex items-center justify-center">
                    <Volume2 className="w-4 h-4 text-violet-600" />
                  </div>
                  Audio Live
                </CardTitle>
              </CardHeader>

              <CardContent className="p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-500">Niveau sonore du microphone</span>
                  <span className="text-sm font-bold text-slate-800">{Math.round(volumeLevel)}%</span>
                </div>

                <Progress value={volumeLevel} className="h-2.5" />

                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span
                      className={`w-2 h-2 rounded-full ${
                        volumeLevel > 10 ? "bg-emerald-500" : "bg-slate-300"
                      }`}
                    />
                    <span className="text-xs text-slate-500">
                      {isAudioEnabled ? "Microphone activé" : "Microphone désactivé"}
                    </span>
                  </div>

                  <Badge
                    className={
                      isAudioEnabled
                        ? "bg-emerald-50 text-emerald-700 border border-emerald-100"
                        : "bg-slate-100 text-slate-500 border border-slate-200"
                    }
                  >
                    {isAudioEnabled ? "Actif" : "Inactif"}
                  </Badge>
                </div>
              </CardContent>
            </Card>

            {/* ANALYSE VOCALE */}
            <Card className={cardClass}>
              <CardHeader className={cardHeaderClass}>
                <CardTitle className={cardTitleClass}>
                  <div className="w-8 h-8 rounded-lg bg-rose-50 flex items-center justify-center">
                    <Heart className="w-4 h-4 text-rose-600" />
                  </div>
                  Analyse vocale
                </CardTitle>
                <p className="text-xs text-slate-500 mt-1 ml-10">Indicateurs émotionnels en temps réel</p>
              </CardHeader>

              <CardContent className="p-5 space-y-4">
                {Object.entries(emotions).map(([key, value]) => {
                  const labels: Record<string, string> = {
                    stress: "Stress",
                    confidence: "Confiance",
                    engagement: "Engagement",
                  }

                  return (
                    <div key={key}>
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-medium text-slate-600">{labels[key] || key}</span>
                        <span
                          className={`text-xs font-bold ${
                            key === "stress" ? getEmotionColor(100 - value) : getEmotionColor(value)
                          }`}
                        >
                          {Math.round(value)}%
                        </span>
                      </div>
                      <Progress
                        value={value}
                        className={`h-2 ${key === "stress" ? "[&>div]:bg-rose-500" : ""}`}
                      />
                    </div>
                  )
                })}

                <div className="pt-3 border-t border-slate-100">
                  <p className="text-xs text-slate-500 flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-blue-500" />
                    {voiceStatus}
                  </p>

                  {voiceTip && (
                    <div className="mt-3 flex items-start gap-2 bg-blue-50 border border-blue-100 rounded-xl p-3">
                      <Zap className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                      <p className="text-xs text-blue-700 leading-relaxed">{voiceTip}</p>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* ANALYSE COMPORTEMENTALE */}
            <Card className={cardClass}>
              <CardHeader className={cardHeaderClass}>
                <CardTitle className={cardTitleClass}>
                  <div className="w-8 h-8 rounded-lg bg-indigo-50 flex items-center justify-center">
                    <Eye className="w-4 h-4 text-indigo-600" />
                  </div>
                  Analyse comportementale
                </CardTitle>
                <p className="text-xs text-slate-500 mt-1 ml-10">Analyse du visage et de la posture</p>
              </CardHeader>

              <CardContent className="p-5 space-y-4">
                {!behaviorData ? (
                  behaviorStatus === "error" ? (
                    <div className="text-xs text-red-600 bg-red-50 border border-red-100 rounded-xl p-3 break-words">
                      Le modèle d'analyse n'a pas pu se charger : {behaviorError || "erreur inconnue"}
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 text-xs text-slate-500 bg-slate-50 rounded-xl p-3">
                      <span className="w-2 h-2 bg-blue-500 rounded-full animate-pulse" />
                      {!isRecording
                        ? "Démarrez la simulation pour lancer l'analyse."
                        : behaviorStatus === "loading"
                          ? "Chargement du modèle d'analyse (première fois : quelques secondes)..."
                          : "Modèle prêt. Placez votre visage face à la caméra, avec une bonne lumière."}
                    </div>
                  )
                ) : (
                  <>
                    <div>
                      <div className="flex justify-between text-xs mb-2">
                        <span className="text-slate-600 font-medium">Contact visuel</span>
                        <span className="font-bold text-blue-600">{behaviorData.face.eyeContact}%</span>
                      </div>
                      <Progress value={behaviorData.face.eyeContact} className="h-2 [&>div]:bg-blue-500" />
                    </div>

                    <div>
                      <div className="flex justify-between text-xs mb-2">
                        <span className="text-slate-600 font-medium">Sourire</span>
                        <span className="font-bold text-indigo-600">{behaviorData.face.smiling}%</span>
                      </div>
                      <Progress value={behaviorData.face.smiling} className="h-2 [&>div]:bg-indigo-500" />
                    </div>

                    <div>
                      <div className="flex justify-between text-xs mb-2">
                        <span className="text-slate-600 font-medium">Tension du visage</span>
                        <span className="font-bold text-orange-600">{behaviorData.face.stressed}%</span>
                      </div>
                      <Progress value={behaviorData.face.stressed} className="h-2 [&>div]:bg-orange-500" />
                    </div>

                    <div>
                      <div className="flex justify-between text-xs mb-2">
                        <span className="text-slate-600 font-medium">Qualité de la posture</span>
                        <span className="font-bold text-emerald-600">
                          {behaviorData.pose.postureScore}/100
                        </span>
                      </div>
                      <Progress value={behaviorData.pose.postureScore} className="h-2 [&>div]:bg-emerald-500" />
                    </div>

                    <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                      <span className="text-xs text-slate-500">Geste détecté</span>
                      <Badge variant="outline" className="text-xs border-slate-200 text-slate-600">
                        {behaviorData.gesture.label === "None" ? "Aucun" : behaviorData.gesture.label}
                      </Badge>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>

            {/* COACH LIVE */}
            <Card className={cardClass}>
              <CardHeader className={cardHeaderClass}>
                <CardTitle className={cardTitleClass}>
                  <div className="w-8 h-8 rounded-lg bg-amber-50 flex items-center justify-center">
                    <Zap className="w-4 h-4 text-amber-600" />
                  </div>
                  Coach Live
                  <Badge className="ml-auto bg-amber-50 text-amber-700 border border-amber-100 hover:bg-amber-50">
                    Assistant IA
                  </Badge>
                </CardTitle>
              </CardHeader>

              <CardContent className="p-5 space-y-3">
                <div className="bg-amber-50 border border-amber-100 rounded-xl p-4">
                  <div className="flex items-start gap-2">
                    <Zap className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <p className="text-xs text-amber-900 leading-relaxed">
                      {emotions.stress > 60
                        ? "Respirez profondément. Prenez votre temps pour répondre."
                        : emotions.confidence < 50
                          ? "Maintenez le contact visuel. Votre expertise est précieuse."
                          : "Excellente posture ! Continuez à écouter activement."}
                    </p>
                  </div>
                </div>

                <Button
                  onClick={requestHint}
                  disabled={hintLoading || !isRecording}
                  size="sm"
                  variant="outline"
                  className="w-full h-10 rounded-xl border-amber-200 text-amber-700 hover:bg-amber-50"
                >
                  <Zap className="w-4 h-4 mr-2" />
                  {hintLoading ? "Analyse en cours..." : "Demander un conseil à l'IA"}
                </Button>

                {hint?.intervenir && hint.indice && (
                  <div className="bg-blue-50 border border-blue-100 rounded-xl p-3">
                    <p className="text-xs font-semibold text-blue-800 mb-1">Conseil de votre coach</p>
                    <p className="text-xs text-blue-700 leading-relaxed">{hint.indice}</p>
                  </div>
                )}

                {!isRecording && (
                  <p className="text-[11px] text-slate-400 text-center">
                    Démarrez la simulation pour utiliser le coach.
                  </p>
                )}
              </CardContent>
            </Card>
          </aside>
        </div>

        {/* FOOTER */}
        <div className="mt-6 flex flex-col sm:flex-row items-center justify-between gap-2 border-t border-slate-200 pt-4">
          <p className="text-xs text-slate-400">
            MeetPrep · Plateforme de simulation intelligente de réunions clients
          </p>
          <p className="text-xs text-slate-400">
            {client.name} · {meetingType.name}
          </p>
        </div>
      </main>
    </div>
  )
}