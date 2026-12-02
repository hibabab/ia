"use client"

import { Suspense, useState, useEffect } from "react"
import { useRouter, useSearchParams } from "next/navigation"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"

import {
  ArrowLeft,
  Home,
  Download,
  RotateCcw,
  TrendingUp,
  CheckCircle,
  AlertTriangle,
  Target,
  Clock,
  Award,
  Sparkles,
  CalendarDays,
  UserRound,
  Building2,
  Handshake,
  Video,
  Eye,
  Activity,
  Smile,
  Hand,
  Lightbulb,
} from "lucide-react"

// ============================================================
// DONNÉES
// ============================================================

const clientsData = {
  millesimal: { name: "MILLÉSIMAL", logo: "🍷" },
  altyn: { name: "ALTYN", logo: "🏢" },
  bouygues: { name: "Bouygues Telecom", logo: "📱" },
  bpi: { name: "BPI France", logo: "🏦" },
  distalmotion: { name: "Distalmotion", logo: "🤖" },
  loreal: { name: "L'Oréal", logo: "💄" },
}

const meetingTypes = {
  decouverte: { name: "Découverte", icon: "🔍" },
  presentation: { name: "Présentation", icon: "📊" },
  negociation: { name: "Négociation", icon: "🤝" },
  crise: { name: "Gestion de crise", icon: "🚨" },
  suivi: { name: "Suivi projet", icon: "📋" },
  comite: { name: "Comité de décision", icon: "👥" },
}

// Résumé de session produit par BehaviorAnalyzer.getSummary()
interface BehaviorSummary {
  durationSec: number
  samples: number
  smilePct: number
  tensionAvg: number
  eyeContactPct: number
  postureGoodPct: number
  handsVisiblePct: number
  faceTouchPct: number
  fidgetLevel: number
  gestures: Record<string, number>
  emotions: Record<string, number>
}

// Feedback produit par /behavior-feedback (LLM ou règles)
interface BehaviorFeedback {
  score: number
  resume: string
  points_forts: string[]
  axes: string[]
  conseils: string[]
  source?: "llm" | "regles" | "analyseur"
}

interface BehaviorData {
  summary: BehaviorSummary
  feedback: BehaviorFeedback
}

// ============================================================
// JAUGE (feedback comportemental)
// ============================================================

function Gauge({
  icon,
  label,
  value,
  invert = false,
  hint,
}: {
  icon: React.ReactNode
  label: string
  value: number
  invert?: boolean // true : plus c'est bas, mieux c'est
  hint?: string
}) {
  const v = Math.max(0, Math.min(100, Math.round(value)))
  const good = invert ? 100 - v : v
  const color = good >= 70 ? "bg-emerald-500" : good >= 45 ? "bg-amber-500" : "bg-red-500"

  return (
    <div>
      <div className="flex items-center justify-between mb-1.5">
        <div className="flex items-center gap-2 text-sm text-slate-700">
          <span className="text-slate-400">{icon}</span>
          {label}
        </div>
        <span className="text-sm font-semibold text-slate-800">{v}%</span>
      </div>
      <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
        <div className={`h-full rounded-full ${color} transition-all duration-700`} style={{ width: `${v}%` }} />
      </div>
      {hint && <p className="text-[11px] text-slate-400 mt-1">{hint}</p>}
    </div>
  )
}

// ============================================================
// PAGE
// ============================================================

function FeedbackContent() {
  const router = useRouter()
  const searchParams = useSearchParams()

  const [user, setUser] = useState<any>(null)

  const clientId = searchParams?.get("client") || ""
  const meetingTypeId = searchParams?.get("type") || ""
  const duration = Number.parseInt(searchParams?.get("duration") || "0")

  const client = clientsData[clientId as keyof typeof clientsData]
  const meetingType = meetingTypes[meetingTypeId as keyof typeof meetingTypes]

  // Scores et feedback provenant de l'évaluation Python
  const [scores, setScores] = useState({
    global: 0,
    clarte: 0,
    pertinence: 0,
    objections: 0,
    posture: 0,
    stress: 100,
  })

  const [feedback, setFeedback] = useState<{ pointsForts: string[]; ameliorations: string[] }>({
    pointsForts: [],
    ameliorations: [],
  })

  // Feedback comportemental (caméra + LLM)
  const [behavior, setBehavior] = useState<BehaviorData | null>(null)

  // Récupération de l'évaluation
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem("meetprep_evaluation")
      if (!raw) return

      const ev = JSON.parse(raw)
      const c = ev.criteres || {}

      setScores({
        global: ev.score ?? 0,
        clarte: c.clarte ?? 0,
        pertinence: c.pertinence ?? 0,
        objections: c.objections ?? 0,
        posture: c.posture ?? 0,
        stress: 100 - (c.gestion_stress ?? 0),
      })

      setFeedback({
        pointsForts: ev.points_positifs ?? [],
        ameliorations: ev.points_a_ameliorer ?? [],
      })
    } catch (error) {
      console.error("Évaluation illisible:", error)
    }
  }, [])

  // Récupération du feedback comportemental
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem("meetprep:behavior")
      if (!raw) return
      const parsed = JSON.parse(raw)
      if (parsed?.summary && parsed?.feedback) setBehavior(parsed)
    } catch (error) {
      console.error("Feedback comportemental illisible:", error)
    }
  }, [])

  // Récupération de l'utilisateur
  useEffect(() => {
    try {
      const saved = localStorage.getItem("user")
      setUser(saved ? JSON.parse(saved) : { name: "Test", email: "", role: "Manager" })
    } catch {
      setUser({ name: "Test", email: "", role: "Manager" })
    }
  }, [])

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60)
    const secs = seconds % 60
    return `${mins} min ${secs} s`
  }

  const getScoreColor = (score: number) => {
    if (score >= 80) return "text-emerald-600"
    if (score >= 60) return "text-amber-600"
    return "text-red-600"
  }

  const getScoreBadge = (score: number) => {
    if (score >= 90) return { label: "Excellent", color: "bg-emerald-50 text-emerald-700 border-emerald-200" }
    if (score >= 80) return { label: "Très bien", color: "bg-blue-50 text-blue-700 border-blue-200" }
    if (score >= 70) return { label: "Bien", color: "bg-amber-50 text-amber-700 border-amber-200" }
    if (score >= 60) return { label: "Correct", color: "bg-orange-50 text-orange-700 border-orange-200" }
    return { label: "À améliorer", color: "bg-red-50 text-red-700 border-red-200" }
  }

  if (!user || !client || !meetingType) {
    return (
      <div className="min-h-screen bg-[#F6F8FC] flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="animate-spin rounded-full h-10 w-10 border-4 border-blue-100 border-t-blue-600" />
          <p className="text-sm text-slate-500">Chargement des résultats...</p>
        </div>
      </div>
    )
  }

  const scoreBadge = getScoreBadge(scores.global)

  const hasBehavior = !!behavior && behavior.summary.samples > 0
  const bSummary = behavior?.summary
  const bFeedback = behavior?.feedback
  const topEmotion = bSummary ? Object.entries(bSummary.emotions).sort((a, b) => b[1] - a[1])[0] : undefined
  const behaviorScoreColor =
    (bFeedback?.score ?? 0) >= 75 ? "text-emerald-600" : (bFeedback?.score ?? 0) >= 55 ? "text-amber-600" : "text-red-600"

  return (
    <div className="min-h-screen bg-[#F6F8FC] text-slate-900">
      {/* Header */}
      <header className="sticky top-0 z-50 border-b border-slate-200/80 bg-white/90 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between gap-4">
            {/* Partie gauche */}
            <div className="flex items-center gap-3 min-w-0">
              <Button
                variant="ghost"
                onClick={() => router.push("/")}
                className="h-10 w-10 p-0 rounded-xl text-slate-600 hover:text-blue-600 hover:bg-blue-50 shrink-0"
              >
                <Home className="w-5 h-5" />
              </Button>

              <div className="h-8 w-px bg-slate-200 hidden sm:block" />

              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900">Résultats de simulation</h1>

                  <Badge variant="outline" className="hidden sm:inline-flex bg-blue-50 text-blue-700 border-blue-100">
                    <Sparkles className="w-3 h-3 mr-1" />
                    Évaluation IA
                  </Badge>
                </div>

                <div className="flex items-center gap-2 flex-wrap mt-1">
                  <span className="text-xs sm:text-sm text-slate-500">{client.name}</span>
                  <span className="text-slate-300">•</span>
                  <span className="text-xs sm:text-sm text-slate-500">{meetingType.name}</span>
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="flex items-center gap-2 shrink-0">
              <Button
                variant="outline"
                onClick={() =>
                  router.push(`/report?client=${clientId}&type=${meetingTypeId}&duration=${duration}&score=${scores.global}`)
                }
                className="h-10 rounded-xl border-slate-200 bg-white hover:bg-blue-50 hover:text-blue-700 hover:border-blue-200"
                size="sm"
              >
                <Download className="w-4 h-4 sm:mr-2" />
                <span className="hidden sm:inline">Rapport PDF</span>
                <span className="sm:hidden">PDF</span>
              </Button>

              <Button
                onClick={() => router.push(`/simulate?client=${clientId}&type=${meetingTypeId}`)}
                className="h-10 rounded-xl bg-blue-600 hover:bg-blue-700 shadow-sm shadow-blue-600/20"
                size="sm"
              >
                <RotateCcw className="w-4 h-4 sm:mr-2" />
                <span className="hidden sm:inline">Refaire</span>
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* Contenu principal */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
        {/* Introduction */}
        <div className="mb-7">
          <div className="flex items-center gap-2 text-sm text-slate-500 mb-2">
            <span>Simulation</span>
            <span>/</span>
            <span className="text-blue-600 font-medium">Résultats</span>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">Votre performance</h2>
              <p className="text-sm sm:text-base text-slate-500 mt-1">
                Retrouvez votre évaluation et les conseils générés par l'intelligence artificielle.
              </p>
            </div>

            <Badge variant="outline" className={`${scoreBadge.color} px-3 py-1.5 rounded-lg font-semibold w-fit`}>
              {scoreBadge.label}
            </Badge>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Colonne principale */}
          <div className="lg:col-span-2 space-y-6">
            {/* Score global */}
            <Card className="border border-slate-200 shadow-sm rounded-2xl overflow-hidden bg-white">
              <CardContent className="p-6 sm:p-8">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                  <div>
                    <div className="flex items-center gap-2 mb-3">
                      <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center">
                        <Award className="w-5 h-5 text-blue-600" />
                      </div>

                      <div>
                        <p className="text-sm font-semibold text-slate-700">Score global</p>
                        <p className="text-xs text-slate-400">Résultat de votre simulation</p>
                      </div>
                    </div>

                    <div className="flex items-baseline gap-2">
                      <span className={`text-5xl sm:text-6xl font-bold tracking-tight ${getScoreColor(scores.global)}`}>
                        {scores.global}
                      </span>
                      <span className="text-xl text-slate-400 font-medium">/100</span>
                    </div>

                    <p className="text-sm text-slate-500 mt-2">
                      {scores.global >= 80
                        ? "Très bonne performance ! Continuez sur cette lancée."
                        : scores.global >= 60
                          ? "Bon travail. Quelques points peuvent encore être améliorés."
                          : "Continuez à vous entraîner pour améliorer vos performances."}
                    </p>
                  </div>

                  {/* Indicateur visuel */}
                  <div className="w-full sm:w-52">
                    <div className="flex justify-between text-xs text-slate-500 mb-2">
                      <span>Performance</span>
                      <span className="font-semibold text-slate-700">{scores.global}%</span>
                    </div>

                    <div className="h-3 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-blue-600 transition-all duration-700"
                        style={{ width: `${Math.min(100, Math.max(0, scores.global))}%` }}
                      />
                    </div>

                    <div className="flex justify-between mt-2 text-[11px] text-slate-400">
                      <span>0</span>
                      <span>50</span>
                      <span>100</span>
                    </div>
                  </div>
                </div>

                <Separator className="my-6 bg-slate-100" />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="flex items-center gap-3 rounded-xl bg-slate-50 border border-slate-100 p-4">
                    <div className="w-10 h-10 rounded-xl bg-blue-100 flex items-center justify-center shrink-0">
                      <Clock className="w-5 h-5 text-blue-600" />
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">Durée de simulation</p>
                      <p className="font-semibold text-slate-800">{formatDuration(duration)}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 rounded-xl bg-slate-50 border border-slate-100 p-4">
                    <div className="w-10 h-10 rounded-xl bg-indigo-100 flex items-center justify-center shrink-0">
                      <Target className="w-5 h-5 text-indigo-600" />
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">Objectif de la réunion</p>
                      <p className="font-semibold text-slate-800">{meetingType.name}</p>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Points forts */}
            <Card className="border border-slate-200 shadow-sm rounded-2xl bg-white">
              <CardHeader className="pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-50 flex items-center justify-center">
                    <CheckCircle className="w-5 h-5 text-emerald-600" />
                  </div>
                  <div>
                    <CardTitle className="text-lg text-slate-900">Points forts</CardTitle>
                    <CardDescription className="text-slate-500">
                      Les éléments positifs identifiés pendant votre échange
                    </CardDescription>
                  </div>
                </div>
              </CardHeader>

              <CardContent>
                {feedback.pointsForts.length > 0 ? (
                  <div className="space-y-3">
                    {feedback.pointsForts.map((point, index) => (
                      <div
                        key={index}
                        className="flex items-start gap-3 p-3 rounded-xl bg-emerald-50/60 border border-emerald-100"
                      >
                        <CheckCircle className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
                        <p className="text-sm text-slate-700 leading-relaxed">{point}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-slate-400 py-3">Aucun point fort renseigné pour cette simulation.</p>
                )}
              </CardContent>
            </Card>

            {/* Points d'amélioration */}
            <Card className="border border-slate-200 shadow-sm rounded-2xl bg-white">
              <CardHeader className="pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-50 flex items-center justify-center">
                    <AlertTriangle className="w-5 h-5 text-amber-600" />
                  </div>
                  <div>
                    <CardTitle className="text-lg text-slate-900">Points d'amélioration</CardTitle>
                    <CardDescription className="text-slate-500">Les aspects à travailler pour progresser</CardDescription>
                  </div>
                </div>
              </CardHeader>

              <CardContent>
                {feedback.ameliorations.length > 0 ? (
                  <div className="space-y-3">
                    {feedback.ameliorations.map((point, index) => (
                      <div
                        key={index}
                        className="flex items-start gap-3 p-3 rounded-xl bg-amber-50/60 border border-amber-100"
                      >
                        <AlertTriangle className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" />
                        <p className="text-sm text-slate-700 leading-relaxed">{point}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-slate-400 py-3">Aucun point d'amélioration renseigné pour cette simulation.</p>
                )}
              </CardContent>
            </Card>

            {/* Présence non verbale (caméra + IA) */}
            <Card className="border border-slate-200 shadow-sm rounded-2xl bg-white overflow-hidden">
              <div className="h-1 bg-fuchsia-500" />

              <CardHeader className="pb-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-fuchsia-50 flex items-center justify-center">
                      <Video className="w-5 h-5 text-fuchsia-600" />
                    </div>
                    <div>
                      <CardTitle className="text-lg text-slate-900">Présence non verbale</CardTitle>
                      <CardDescription className="text-slate-500">
                        {hasBehavior
                          ? "Analyse de la caméra sur toute la simulation"
                          : "Aucune donnée caméra pour cette simulation (caméra désactivée ou visage non détecté)."}
                      </CardDescription>
                    </div>
                  </div>

                  {hasBehavior && bFeedback && (
                    <div className="text-right shrink-0">
                      <div className="flex items-baseline justify-end gap-1">
                        <span className={`text-3xl font-bold ${behaviorScoreColor}`}>{bFeedback.score}</span>
                        <span className="text-sm text-slate-400">/100</span>
                      </div>
                      <Badge variant="outline" className="mt-1 bg-fuchsia-50 text-fuchsia-700 border-fuchsia-100">
                        <Sparkles className="w-3 h-3 mr-1" />
                        {bFeedback.source === "llm" ? "IA" : "Analyse caméra"}
                      </Badge>
                    </div>
                  )}
                </div>
              </CardHeader>

              {hasBehavior && bSummary && bFeedback && (
                <CardContent className="space-y-6">
                  {bFeedback.resume && <p className="text-sm text-slate-600 leading-relaxed">{bFeedback.resume}</p>}

                  {/* Jauges */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
                    <Gauge
                      icon={<Eye className="w-4 h-4" />}
                      label="Contact visuel"
                      value={bSummary.eyeContactPct}
                      hint="Cible : 65 % ou plus"
                    />
                    <Gauge
                      icon={<Activity className="w-4 h-4" />}
                      label="Posture correcte"
                      value={bSummary.postureGoodPct}
                      hint="Cible : 70 % ou plus"
                    />
                    <Gauge
                      icon={<Activity className="w-4 h-4" />}
                      label="Tension du visage"
                      value={bSummary.tensionAvg}
                      invert
                      hint="Plus c'est bas, mieux c'est"
                    />
                    <Gauge
                      icon={<Smile className="w-4 h-4" />}
                      label="Expression chaleureuse"
                      value={Math.min(100, bSummary.smilePct * 3)}
                    />
                    <Gauge
                      icon={<Hand className="w-4 h-4" />}
                      label="Main sur le visage"
                      value={bSummary.faceTouchPct}
                      invert
                      hint="Cible : moins de 10 %"
                    />
                    <Gauge
                      icon={<Hand className="w-4 h-4" />}
                      label="Agitation des mains"
                      value={bSummary.fidgetLevel}
                      invert
                    />
                  </div>

                  {topEmotion && (
                    <p className="text-xs text-slate-500">
                      Expression dominante : <span className="font-semibold text-slate-700">{topEmotion[0]}</span> (
                      {topEmotion[1]} % du temps) · {bSummary.samples} mesures
                    </p>
                  )}

                  <Separator className="bg-slate-100" />

                  {bFeedback.points_forts?.length > 0 && (
                    <div className="space-y-2">
                      {bFeedback.points_forts.map((p, i) => (
                        <div
                          key={i}
                          className="flex items-start gap-3 p-3 rounded-xl bg-emerald-50/60 border border-emerald-100"
                        >
                          <CheckCircle className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
                          <p className="text-sm text-slate-700 leading-relaxed">{p}</p>
                        </div>
                      ))}
                    </div>
                  )}

                  {bFeedback.axes?.length > 0 && (
                    <div className="space-y-2">
                      {bFeedback.axes.map((p, i) => (
                        <div
                          key={i}
                          className="flex items-start gap-3 p-3 rounded-xl bg-amber-50/60 border border-amber-100"
                        >
                          <AlertTriangle className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" />
                          <p className="text-sm text-slate-700 leading-relaxed">{p}</p>
                        </div>
                      ))}
                    </div>
                  )}

                  {bFeedback.conseils?.length > 0 && (
                    <div className="p-4 rounded-xl bg-blue-50/70 border border-blue-100">
                      <div className="flex items-center gap-2 mb-2">
                        <Lightbulb className="w-4 h-4 text-blue-600" />
                        <p className="text-sm font-semibold text-blue-900">Conseils pour la prochaine fois</p>
                      </div>
                      <ul className="space-y-1.5 text-sm text-slate-700 list-disc pl-5">
                        {bFeedback.conseils.map((c, i) => (
                          <li key={i}>{c}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <p className="text-[11px] text-slate-400">
                    Ces mesures sont des indicateurs de présence non verbale, pas une mesure fiable de votre état émotionnel.
                  </p>
                </CardContent>
              )}
            </Card>
          </div>

          {/* Sidebar */}
          <aside className="space-y-6">
            {/* Résumé de session */}
            <Card className="border border-slate-200 shadow-sm rounded-2xl bg-white">
              <CardHeader>
                <div className="flex items-center gap-2">
                  <div className="w-9 h-9 rounded-xl bg-blue-50 flex items-center justify-center">
                    <TrendingUp className="w-5 h-5 text-blue-600" />
                  </div>
                  <CardTitle className="text-lg text-slate-900">Résumé de la session</CardTitle>
                </div>
              </CardHeader>

              <CardContent className="space-y-5">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-lg bg-slate-100 flex items-center justify-center shrink-0">
                    <UserRound className="w-4 h-4 text-slate-500" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs text-slate-500 mb-1">Participant</p>
                    <p className="font-semibold text-sm text-slate-800 truncate">{user.name}</p>
                    <p className="text-xs text-slate-400 mt-0.5">{user.role}</p>
                  </div>
                </div>

                <Separator className="bg-slate-100" />

                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-lg bg-slate-100 flex items-center justify-center shrink-0">
                    <Building2 className="w-4 h-4 text-slate-500" />
                  </div>
                  <div>
                    <p className="text-xs text-slate-500 mb-1">Client simulé</p>
                    <p className="font-semibold text-sm text-slate-800">{client.name}</p>
                  </div>
                </div>

                <Separator className="bg-slate-100" />

                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-lg bg-slate-100 flex items-center justify-center shrink-0">
                    <Handshake className="w-4 h-4 text-slate-500" />
                  </div>
                  <div>
                    <p className="text-xs text-slate-500 mb-1">Type de réunion</p>
                    <p className="font-semibold text-sm text-slate-800">{meetingType.name}</p>
                  </div>
                </div>

                <Separator className="bg-slate-100" />

                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-lg bg-slate-100 flex items-center justify-center shrink-0">
                    <Clock className="w-4 h-4 text-slate-500" />
                  </div>
                  <div>
                    <p className="text-xs text-slate-500 mb-1">Durée</p>
                    <p className="font-semibold text-sm text-slate-800">{formatDuration(duration)}</p>
                  </div>
                </div>

                <Separator className="bg-slate-100" />

                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-lg bg-slate-100 flex items-center justify-center shrink-0">
                    <CalendarDays className="w-4 h-4 text-slate-500" />
                  </div>
                  <div>
                    <p className="text-xs text-slate-500 mb-1">Date</p>
                    <p className="font-semibold text-sm text-slate-800">{new Date().toLocaleDateString("fr-FR")}</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Recommandations IA */}
            <Card className="border border-blue-100 shadow-sm rounded-2xl bg-white overflow-hidden">
              <div className="h-1 bg-blue-600" />

              <CardHeader>
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center">
                    <Sparkles className="w-5 h-5 text-blue-600" />
                  </div>
                  <div>
                    <CardTitle className="text-lg text-slate-900">Recommandations IA</CardTitle>
                    <CardDescription>Conseils pour votre progression</CardDescription>
                  </div>
                </div>
              </CardHeader>

              <CardContent>
                <div className="space-y-4 text-sm">
                  <div className="p-3 rounded-xl bg-blue-50/70 border border-blue-100">
                    <p className="font-semibold text-blue-900 mb-1">Formation suggérée</p>
                    <p className="text-slate-600 leading-relaxed">
                      Module "Gestion des objections" adapté au secteur {client.name}.
                    </p>
                  </div>

                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                    <p className="font-semibold text-slate-800 mb-1">Prochaine simulation</p>
                    <p className="text-slate-600 leading-relaxed">
                      Essayez une réunion de
                      {meetingTypeId === "decouverte"
                        ? " présentation"
                        : meetingTypeId === "presentation"
                          ? " négociation"
                          : " suivi projet"}{" "}
                      avec le même client.
                    </p>
                  </div>

                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                    <p className="font-semibold text-slate-800 mb-1">Ressources</p>
                    <p className="text-slate-600 leading-relaxed">
                      Consultez la fiche client détaillée et les success stories Novalys Conseil.
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </aside>
        </div>

        {/* Retour */}
        <div className="mt-8 flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-slate-200 pt-6">
          <Button
            variant="ghost"
            onClick={() => router.push("/")}
            className="text-slate-600 hover:text-blue-600 hover:bg-blue-50 rounded-xl"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Retour à l'accueil
          </Button>

          <p className="text-xs text-slate-400 text-center">Résultats générés par l'intelligence artificielle de MeetPrep.</p>
        </div>
      </main>
    </div>
  )
}

// useSearchParams doit être dans un Suspense pour que le build Next.js passe
export default function Feedback() {
  return (
    <Suspense fallback={null}>
      <FeedbackContent />
    </Suspense>
  )
}