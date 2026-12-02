"use client"

import { Suspense, useEffect, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import {
  Download,
  FileText,
  Clock,
  User,
  Target,
  Building2,
  Briefcase,
  ArrowLeft,
  Home,
  TrendingUp,
  CheckCircle2,
  Lightbulb,
  Activity,
  Award,
  CalendarDays,
  Video,
  AlertTriangle,
} from "lucide-react"
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Area,
  AreaChart,
} from "recharts"

const CLIENT_NAMES: Record<string, string> = {
  millesimal: "MILLÉSIMAL",
  altyn: "ALTYN",
  bouygues: "Bouygues Telecom",
  bpi: "BPI France",
  distalmotion: "Distalmotion",
  loreal: "L'Oréal",
}

const MEETING_NAMES: Record<string, string> = {
  decouverte: "Découverte",
  presentation: "Présentation",
  negociation: "Négociation",
  crise: "Gestion de crise",
  suivi: "Suivi projet",
  comite: "Comité de décision",
}

type Evaluation = {
  score: number
  resume: string
  points_positifs: string[]
  points_a_ameliorer: string[]
  justification: string
  criteres: Record<string, number>
}

type VoicePoint = {
  time: string
  stress: number
  confidence: number
  engagement: number
}

// Résumé de session produit par BehaviorAnalyzer.getReport()
type BehaviorSummary = {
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

type BehaviorFeedback = {
  score: number
  resume: string
  points_forts: string[]
  axes: string[]
  conseils: string[]
}

type BehaviorReport = {
  summary: BehaviorSummary
  feedback: BehaviorFeedback
}

// Mesures échantillonnées pendant la simulation (une par ~0,5 s)
type BehaviorPoint = {
  face?: { smiling?: number; stressed?: number; eyeContact?: number }
  pose?: { postureScore?: number }
}

type BehaviorChartPoint = {
  time: string
  eyeContact: number
  tension: number
  posture: number
}

const formatDuration = (seconds: number) =>
  `${Math.floor(seconds / 60)} min ${seconds % 60} s`

const mmss = (sec: number) =>
  `${String(Math.floor(sec / 60)).padStart(2, "0")}:${String(Math.floor(sec % 60)).padStart(2, "0")}`

// Transforme la timeline en points de graphique (max ~60 points, moyennés)
function buildBehaviorChart(timeline: BehaviorPoint[], durationSec: number): BehaviorChartPoint[] {
  if (!timeline.length) return []
  const maxPoints = 60
  const bucket = Math.max(1, Math.ceil(timeline.length / maxPoints))
  const secPerSample = durationSec > 0 ? durationSec / timeline.length : 0.5
  const out: BehaviorChartPoint[] = []

  for (let i = 0; i < timeline.length; i += bucket) {
    const slice = timeline.slice(i, i + bucket)
    const avg = (fn: (p: BehaviorPoint) => number) =>
      Math.round(slice.reduce((a, p) => a + fn(p), 0) / slice.length)

    out.push({
      time: mmss(i * secPerSample),
      eyeContact: avg((p) => p.face?.eyeContact ?? 0),
      tension: avg((p) => p.face?.stressed ?? 0),
      posture: avg((p) => p.pose?.postureScore ?? 0),
    })
  }
  return out
}

function Gauge({
  label,
  value,
  invert = false,
  hint,
}: {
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
        <span className="text-sm text-slate-700">{label}</span>
        <span className="text-sm font-semibold text-slate-800">{v}%</span>
      </div>
      <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${v}%` }} />
      </div>
      {hint && <p className="text-[11px] text-slate-400 mt-1">{hint}</p>}
    </div>
  )
}

export default function ReportPage() {
  return (
    <Suspense fallback={null}>
      <Report />
    </Suspense>
  )
}

function Report() {
  const router = useRouter()
  const searchParams = useSearchParams()

  const clientId = searchParams?.get("client") || ""
  const meetingTypeId = searchParams?.get("type") || ""
  const duration = Number.parseInt(searchParams?.get("duration") || "0") || 0

  const [loaded, setLoaded] = useState(false)
  const [manager, setManager] = useState("Manager")
  const [evaluation, setEvaluation] = useState<Evaluation | null>(null)
  const [voice, setVoice] = useState<VoicePoint[]>([])
  const [behavior, setBehavior] = useState<BehaviorReport | null>(null)
  const [behaviorChart, setBehaviorChart] = useState<BehaviorChartPoint[]>([])
  const [service, setService] = useState("")
  const [context, setContext] = useState("")
  const [today, setToday] = useState("")

  useEffect(() => {
    const read = (key: string) => {
      try {
        const raw = sessionStorage.getItem(key)
        return raw ? JSON.parse(raw) : null
      } catch {
        return null
      }
    }

    setEvaluation(read("meetprep_evaluation"))
    setVoice(read("meetprep_voice") ?? [])

    // Présence non verbale (résumé + feedback) et sa courbe dans le temps
    const b = read("meetprep:behavior")
    if (b?.summary && b?.feedback && b.summary.samples > 0) {
      setBehavior(b)
      const timeline = read("meetprep_behavior")
      if (Array.isArray(timeline)) {
        setBehaviorChart(buildBehaviorChart(timeline, b.summary.durationSec || duration))
      }
    }

    const c = read("meetprep_context")
    setService(c?.service ?? "")
    setContext(c?.context ?? "")

    try {
      const u = JSON.parse(localStorage.getItem("user") || "null")
      if (u?.name) setManager(u.name)
    } catch {}

    setToday(new Date().toLocaleDateString("fr-FR"))
    setLoaded(true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (!loaded) return null

  if (!evaluation) {
    return (
      <div className="min-h-screen bg-[#F6F8FC] flex items-center justify-center px-4">
        <Card className="max-w-md w-full text-center border border-slate-200 shadow-sm rounded-2xl">
          <CardHeader>
            <div className="mx-auto w-14 h-14 rounded-2xl bg-blue-50 flex items-center justify-center mb-3">
              <FileText className="w-7 h-7 text-blue-600" />
            </div>
            <CardTitle className="text-xl font-bold text-slate-800">Aucun rapport disponible</CardTitle>
          </CardHeader>

          <CardContent className="space-y-5">
            <p className="text-sm text-slate-500 leading-relaxed">
              Le rapport est généré à partir de l'évaluation du serveur. Terminez d'abord une simulation pour
              consulter vos résultats.
            </p>

            <Button onClick={() => router.push("/")} className="w-full bg-blue-600 hover:bg-blue-700 rounded-xl">
              <Home className="w-4 h-4 mr-2" />
              Retour à l'accueil
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  const c = evaluation.criteres || {}

  const skillsData = [
    { skill: "Clarté", score: c.clarte ?? 0 },
    { skill: "Pertinence", score: c.pertinence ?? 0 },
    { skill: "Objections", score: c.objections ?? 0 },
    { skill: "Posture", score: c.posture ?? 0 },
    { skill: "Gestion du stress", score: c.gestion_stress ?? 0 },
  ]

  const score = evaluation.score ?? 0

  const scoreLabel = score >= 80 ? "Excellent" : score >= 60 ? "Bien" : "À améliorer"

  const scoreColor = score >= 80 ? "text-emerald-600" : score >= 60 ? "text-blue-600" : "text-orange-600"

  const scoreBadge =
    score >= 80
      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
      : score >= 60
        ? "bg-blue-50 text-blue-700 border-blue-200"
        : "bg-orange-50 text-orange-700 border-orange-200"

  const bScore = behavior?.feedback.score ?? 0
  const bScoreColor = bScore >= 75 ? "text-emerald-600" : bScore >= 55 ? "text-amber-600" : "text-red-600"
  const topEmotion = behavior
    ? Object.entries(behavior.summary.emotions).sort((a, b) => b[1] - a[1])[0]
    : undefined
  const topGestures = behavior
    ? Object.entries(behavior.summary.gestures)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
    : []

  return (
    <div className="min-h-screen bg-[#F6F8FC]">
      {/* HEADER */}
      <header className="bg-white border-b border-slate-200 px-4 py-4 print:hidden">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              onClick={() => router.back()}
              className="text-slate-600 hover:text-blue-600 hover:bg-blue-50 rounded-xl"
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              Retour
            </Button>

            <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center">
              <FileText className="w-5 h-5 text-blue-600" />
            </div>

            <div>
              <h1 className="text-xl font-bold text-slate-800">Rapport de simulation</h1>
              <p className="text-sm text-slate-500">Analyse des performances et recommandations</p>
            </div>
          </div>

          <div className="flex items-center gap-3 w-full sm:w-auto">
            <Button
              onClick={() => window.print()}
              className="flex-1 sm:flex-none bg-blue-600 hover:bg-blue-700 rounded-xl"
            >
              <Download className="w-4 h-4 mr-2" />
              Imprimer / PDF
            </Button>

            <Button
              variant="outline"
              onClick={() => router.push("/")}
              className="rounded-xl border-slate-200 text-slate-600"
            >
              <Home className="w-4 h-4 mr-2" />
              Accueil
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-8 print:px-0 print:py-4">
        {/* RAPPORT PRINCIPAL */}
        <Card className="mb-7 border border-slate-200 shadow-sm rounded-2xl overflow-hidden">
          <div className="h-1.5 bg-blue-600" />

          <CardHeader className="p-6">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div className="space-y-4">
                <div>
                  <Badge className="bg-blue-50 text-blue-700 border border-blue-100 hover:bg-blue-50 mb-3">
                    Rapport de performance
                  </Badge>

                  <CardTitle className="text-2xl font-bold text-slate-800">Résultats de la simulation</CardTitle>

                  <p className="text-sm text-slate-500 mt-1">Voici le bilan de votre entretien simulé.</p>
                </div>

                <div className="flex flex-wrap gap-x-6 gap-y-3 text-sm text-slate-600">
                  <div className="flex items-center gap-2">
                    <User className="w-4 h-4 text-blue-500" />
                    <span>{manager}</span>
                  </div>

                  <div className="flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-blue-500" />
                    <span>{CLIENT_NAMES[clientId] ?? clientId}</span>
                  </div>

                  <div className="flex items-center gap-2">
                    <Target className="w-4 h-4 text-blue-500" />
                    <span>{MEETING_NAMES[meetingTypeId] ?? meetingTypeId}</span>
                  </div>

                  {service && (
                    <div className="flex items-center gap-2">
                      <Briefcase className="w-4 h-4 text-blue-500" />
                      <span>{service}</span>
                    </div>
                  )}

                  <div className="flex items-center gap-2">
                    <CalendarDays className="w-4 h-4 text-blue-500" />
                    <span>{today}</span>
                  </div>

                  {duration > 0 && (
                    <div className="flex items-center gap-2">
                      <Clock className="w-4 h-4 text-blue-500" />
                      <span>{formatDuration(duration)}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* SCORE */}
              <div className="flex items-center gap-5 lg:border-l lg:border-slate-200 lg:pl-8">
                <div className="w-20 h-20 rounded-2xl bg-blue-50 flex items-center justify-center">
                  <Award className="w-10 h-10 text-blue-600" />
                </div>

                <div>
                  <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Score global</p>

                  <div className={`text-4xl font-bold ${scoreColor} mt-1`}>
                    {score}
                    <span className="text-lg text-slate-400">/100</span>
                  </div>

                  <Badge className={`mt-2 border ${scoreBadge}`}>{scoreLabel}</Badge>
                </div>
              </div>
            </div>
          </CardHeader>
        </Card>

        {/* GRAPHIQUES */}
        <div className="grid lg:grid-cols-2 gap-6 mb-7">
          {/* ANALYSE VOCALE */}
          <Card className="border border-slate-200 shadow-sm rounded-2xl print:break-inside-avoid">
            <CardHeader className="pb-2">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center">
                  <Activity className="w-5 h-5 text-blue-600" />
                </div>

                <div>
                  <CardTitle className="text-base font-bold text-slate-800">Évolution de la voix</CardTitle>
                  <p className="text-xs text-slate-500 mt-1">Analyse pendant la simulation</p>
                </div>
              </div>
            </CardHeader>

            <CardContent className="pt-4">
              {voice.length > 0 ? (
                <>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={voice}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                        <XAxis
                          dataKey="time"
                          tick={{ fill: "#64748B", fontSize: 12 }}
                          axisLine={{ stroke: "#CBD5E1" }}
                        />
                        <YAxis
                          domain={[0, 100]}
                          tick={{ fill: "#64748B", fontSize: 12 }}
                          axisLine={{ stroke: "#CBD5E1" }}
                        />
                        <Tooltip />

                        <Area
                          type="monotone"
                          dataKey="confidence"
                          name="Confiance"
                          stroke="#10B981"
                          fill="#10B981"
                          fillOpacity={0.12}
                          strokeWidth={2}
                        />

                        <Area
                          type="monotone"
                          dataKey="engagement"
                          name="Engagement"
                          stroke="#3B82F6"
                          fill="#3B82F6"
                          fillOpacity={0.12}
                          strokeWidth={2}
                        />

                        <Area
                          type="monotone"
                          dataKey="stress"
                          name="Stress"
                          stroke="#F97316"
                          fill="#F97316"
                          fillOpacity={0.12}
                          strokeWidth={2}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="flex flex-wrap justify-center gap-5 mt-4 text-xs text-slate-600">
                    <div className="flex items-center gap-2">
                      <div className="w-2.5 h-2.5 bg-emerald-500 rounded-full" />
                      Confiance
                    </div>

                    <div className="flex items-center gap-2">
                      <div className="w-2.5 h-2.5 bg-blue-500 rounded-full" />
                      Engagement
                    </div>

                    <div className="flex items-center gap-2">
                      <div className="w-2.5 h-2.5 bg-orange-500 rounded-full" />
                      Stress
                    </div>
                  </div>
                </>
              ) : (
                <div className="py-12 text-center">
                  <Activity className="w-10 h-10 text-slate-300 mx-auto mb-3" />
                  <p className="text-sm font-medium text-slate-600">Aucune mesure vocale disponible</p>
                  <p className="text-xs text-slate-400 mt-2 max-w-sm mx-auto leading-relaxed">
                    L'analyse vocale n'était pas active : micro coupé, modèle vocal non chargé ou serveur Python
                    indisponible.
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* COMPÉTENCES */}
          <Card className="border border-slate-200 shadow-sm rounded-2xl print:break-inside-avoid">
            <CardHeader className="pb-2">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-indigo-50 flex items-center justify-center">
                  <TrendingUp className="w-5 h-5 text-indigo-600" />
                </div>

                <div>
                  <CardTitle className="text-base font-bold text-slate-800">Analyse par compétence</CardTitle>
                  <p className="text-xs text-slate-500 mt-1">Évaluation des différentes compétences</p>
                </div>
              </div>
            </CardHeader>

            <CardContent className="pt-4">
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={skillsData} layout="vertical" margin={{ left: 15, right: 15 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis type="number" domain={[0, 100]} tick={{ fill: "#64748B", fontSize: 12 }} />
                    <YAxis dataKey="skill" type="category" width={110} tick={{ fill: "#475569", fontSize: 12 }} />
                    <Tooltip />
                    <Bar dataKey="score" name="Score" fill="#3B82F6" radius={[0, 6, 6, 0]} barSize={20} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* PRÉSENCE NON VERBALE */}
        <Card className="mb-7 border border-slate-200 shadow-sm rounded-2xl overflow-hidden print:break-inside-avoid">
          <div className="h-1 bg-fuchsia-500" />

          <CardHeader>
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-fuchsia-50 flex items-center justify-center">
                  <Video className="w-5 h-5 text-fuchsia-600" />
                </div>

                <div>
                  <CardTitle className="text-base font-bold text-slate-800">Présence non verbale</CardTitle>
                  <p className="text-xs text-slate-500 mt-1">
                    {behavior
                      ? "Analyse de la caméra sur toute la simulation"
                      : "Aucune donnée caméra pour cette simulation"}
                  </p>
                </div>
              </div>

              {behavior && (
                <div className="text-right shrink-0">
                  <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Score</p>
                  <div className={`text-3xl font-bold ${bScoreColor}`}>
                    {bScore}
                    <span className="text-base text-slate-400">/100</span>
                  </div>
                </div>
              )}
            </div>
          </CardHeader>

          {behavior ? (
            <CardContent className="space-y-6">
              {behavior.feedback.resume && (
                <div className="bg-fuchsia-50/60 border border-fuchsia-100 rounded-xl p-4">
                  <p className="text-sm font-medium text-slate-800 leading-relaxed">{behavior.feedback.resume}</p>
                </div>
              )}

              <div className="grid lg:grid-cols-2 gap-6">
                {/* Jauges */}
                <div className="space-y-4">
                  <Gauge label="Contact visuel" value={behavior.summary.eyeContactPct} hint="Cible : 65 % ou plus" />
                  <Gauge label="Posture correcte" value={behavior.summary.postureGoodPct} hint="Cible : 70 % ou plus" />
                  <Gauge
                    label="Tension du visage"
                    value={behavior.summary.tensionAvg}
                    invert
                    hint="Plus c'est bas, mieux c'est"
                  />
                  <Gauge label="Expression chaleureuse" value={Math.min(100, behavior.summary.smilePct * 3)} />
                  <Gauge
                    label="Main sur le visage"
                    value={behavior.summary.faceTouchPct}
                    invert
                    hint="Cible : moins de 10 %"
                  />
                  <Gauge label="Agitation des mains" value={behavior.summary.fidgetLevel} invert />
                </div>

                {/* Courbe dans le temps */}
                <div>
                  {behaviorChart.length > 1 ? (
                    <>
                      <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">
                        Évolution pendant la réunion
                      </p>
                      <div className="h-56">
                        <ResponsiveContainer width="100%" height="100%">
                          <AreaChart data={behaviorChart}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                            <XAxis dataKey="time" tick={{ fill: "#64748B", fontSize: 11 }} />
                            <YAxis domain={[0, 100]} tick={{ fill: "#64748B", fontSize: 11 }} />
                            <Tooltip />
                            <Area
                              type="monotone"
                              dataKey="eyeContact"
                              name="Contact visuel"
                              stroke="#3B82F6"
                              fill="#3B82F6"
                              fillOpacity={0.1}
                              strokeWidth={2}
                            />
                            <Area
                              type="monotone"
                              dataKey="posture"
                              name="Posture"
                              stroke="#10B981"
                              fill="#10B981"
                              fillOpacity={0.1}
                              strokeWidth={2}
                            />
                            <Area
                              type="monotone"
                              dataKey="tension"
                              name="Tension"
                              stroke="#F97316"
                              fill="#F97316"
                              fillOpacity={0.1}
                              strokeWidth={2}
                            />
                          </AreaChart>
                        </ResponsiveContainer>
                      </div>
                      <div className="flex flex-wrap justify-center gap-5 mt-3 text-xs text-slate-600">
                        <div className="flex items-center gap-2">
                          <div className="w-2.5 h-2.5 bg-blue-500 rounded-full" />
                          Contact visuel
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="w-2.5 h-2.5 bg-emerald-500 rounded-full" />
                          Posture
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="w-2.5 h-2.5 bg-orange-500 rounded-full" />
                          Tension
                        </div>
                      </div>
                    </>
                  ) : (
                    <div className="h-full flex items-center justify-center text-xs text-slate-400 text-center py-8">
                      Pas assez de mesures pour tracer une courbe.
                    </div>
                  )}
                </div>
              </div>

              {(topEmotion || topGestures.length > 0) && (
                <div className="flex flex-wrap gap-x-8 gap-y-2 text-xs text-slate-500">
                  {topEmotion && (
                    <span>
                      Expression dominante :{" "}
                      <span className="font-semibold text-slate-700">{topEmotion[0]}</span> ({topEmotion[1]} % du
                      temps)
                    </span>
                  )}
                  {topGestures.length > 0 && (
                    <span>
                      Gestes détectés :{" "}
                      <span className="font-semibold text-slate-700">
                        {topGestures.map(([g, n]) => `${g} ×${n}`).join(", ")}
                      </span>
                    </span>
                  )}
                  <span>{behavior.summary.samples} mesures</span>
                </div>
              )}

              <div className="grid md:grid-cols-2 gap-6">
                {/* Points forts */}
                <div>
                  <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-3">Points forts</p>
                  {behavior.feedback.points_forts?.length ? (
                    <ul className="space-y-2">
                      {behavior.feedback.points_forts.map((p, i) => (
                        <li
                          key={i}
                          className="flex items-start gap-3 bg-emerald-50/60 border border-emerald-100 rounded-xl p-3"
                        >
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 mt-0.5 flex-shrink-0" />
                          <span className="text-sm text-slate-700 leading-relaxed">{p}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-slate-500">Aucun point fort relevé.</p>
                  )}
                </div>

                {/* Axes */}
                <div>
                  <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-3">
                    Axes d'amélioration
                  </p>
                  {behavior.feedback.axes?.length ? (
                    <ul className="space-y-2">
                      {behavior.feedback.axes.map((p, i) => (
                        <li
                          key={i}
                          className="flex items-start gap-3 bg-amber-50/60 border border-amber-100 rounded-xl p-3"
                        >
                          <AlertTriangle className="w-4 h-4 text-amber-600 mt-0.5 flex-shrink-0" />
                          <span className="text-sm text-slate-700 leading-relaxed">{p}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-slate-500">Aucun axe d'amélioration majeur.</p>
                  )}
                </div>
              </div>

              {behavior.feedback.conseils?.length > 0 && (
                <div className="p-4 rounded-xl bg-blue-50/70 border border-blue-100">
                  <div className="flex items-center gap-2 mb-2">
                    <Lightbulb className="w-4 h-4 text-blue-600" />
                    <p className="text-sm font-semibold text-blue-900">Conseils pour la prochaine fois</p>
                  </div>
                  <ul className="space-y-1.5 text-sm text-slate-700 list-disc pl-5">
                    {behavior.feedback.conseils.map((cText, i) => (
                      <li key={i}>{cText}</li>
                    ))}
                  </ul>
                </div>
              )}

              <p className="text-[11px] text-slate-400">
                Ces mesures sont des indicateurs de présence non verbale, pas une mesure fiable de l'état émotionnel.
              </p>
            </CardContent>
          ) : (
            <CardContent>
              <p className="text-xs text-slate-400 leading-relaxed">
                La caméra n'était pas active ou aucun visage n'a été détecté pendant la simulation.
              </p>
            </CardContent>
          )}
        </Card>

        {/* SYNTHÈSE */}
        <Card className="mb-7 border border-slate-200 shadow-sm rounded-2xl print:break-inside-avoid">
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center">
                <FileText className="w-5 h-5 text-blue-600" />
              </div>

              <div>
                <CardTitle className="text-base font-bold text-slate-800">Synthèse de l'évaluation</CardTitle>
                <p className="text-xs text-slate-500 mt-1">Résumé global de votre performance</p>
              </div>
            </div>
          </CardHeader>

          <CardContent className="space-y-4">
            {evaluation.resume && (
              <div className="bg-blue-50/70 border border-blue-100 rounded-xl p-4">
                <p className="text-sm font-medium text-slate-800 leading-relaxed">{evaluation.resume}</p>
              </div>
            )}

            {evaluation.justification && (
              <p className="text-sm text-slate-600 leading-relaxed">{evaluation.justification}</p>
            )}

            {context && (
              <div className="border-t border-slate-100 pt-4">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">
                  Consignes données au client simulé
                </p>
                <p className="text-sm text-slate-600 leading-relaxed">{context}</p>
              </div>
            )}

            {!evaluation.resume && !evaluation.justification && !context && (
              <p className="text-sm text-slate-500">Aucune synthèse disponible.</p>
            )}
          </CardContent>
        </Card>

        {/* POINTS FORTS ET RECOMMANDATIONS */}
        <div className="grid md:grid-cols-2 gap-6">
          {/* POINTS FORTS */}
          <Card className="border border-slate-200 shadow-sm rounded-2xl print:break-inside-avoid">
            <CardHeader className="pb-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 flex items-center justify-center">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                </div>

                <div>
                  <CardTitle className="text-base font-bold text-slate-800">Points forts</CardTitle>
                  <p className="text-xs text-slate-500 mt-1">Vos réussites pendant la simulation</p>
                </div>
              </div>
            </CardHeader>

            <CardContent>
              {evaluation.points_positifs?.length ? (
                <ul className="space-y-3">
                  {evaluation.points_positifs.map((p, i) => (
                    <li
                      key={i}
                      className="flex items-start gap-3 bg-emerald-50/60 border border-emerald-100 rounded-xl p-3"
                    >
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 mt-0.5 flex-shrink-0" />
                      <span className="text-sm text-slate-700 leading-relaxed">{p}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-slate-500 py-4">Aucun point fort relevé.</p>
              )}
            </CardContent>
          </Card>

          {/* RECOMMANDATIONS */}
          <Card className="border border-slate-200 shadow-sm rounded-2xl print:break-inside-avoid">
            <CardHeader className="pb-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-50 flex items-center justify-center">
                  <Lightbulb className="w-5 h-5 text-amber-600" />
                </div>

                <div>
                  <CardTitle className="text-base font-bold text-slate-800">Recommandations</CardTitle>
                  <p className="text-xs text-slate-500 mt-1">Axes d'amélioration proposés</p>
                </div>
              </div>
            </CardHeader>

            <CardContent>
              {evaluation.points_a_ameliorer?.length ? (
                <ul className="space-y-3">
                  {evaluation.points_a_ameliorer.map((p, i) => (
                    <li
                      key={i}
                      className="flex items-start gap-3 bg-amber-50/60 border border-amber-100 rounded-xl p-3"
                    >
                      <Lightbulb className="w-4 h-4 text-amber-600 mt-0.5 flex-shrink-0" />
                      <span className="text-sm text-slate-700 leading-relaxed">{p}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-slate-500 py-4">Aucune recommandation disponible.</p>
              )}
            </CardContent>
          </Card>
        </div>

        {/* FOOTER */}
        <div className="mt-8 text-center text-xs text-slate-400 print:mt-4">
          <p>Rapport généré par SimuClient</p>
        </div>
      </main>

      {/* STYLE IMPRESSION */}
      <style jsx global>{`
        @media print {
          body {
            background: white !important;
          }

          header {
            display: none !important;
          }

          main {
            max-width: 100% !important;
            padding: 0 !important;
          }

          .recharts-responsive-container {
            page-break-inside: avoid;
          }

          .card {
            break-inside: avoid;
          }
        }
      `}</style>
    </div>
  )
}