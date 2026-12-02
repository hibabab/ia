
"use client"

import { useEffect, useState, type ReactNode } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import {
  ArrowLeft,
  History as HistoryIcon,
  Search,
  Sparkles,
  Building2,
  ChevronRight,
  ChevronLeft,
  TrendingUp,
  MessageSquare,
  CalendarDays,
  Target,
  Trophy,
  RefreshCw,
  X,
  AlertCircle,
  BriefcaseBusiness,
  User,
} from "lucide-react"

// --------------------------------------------------
// CLIENTS
// --------------------------------------------------

const clients = [
  {
    id: "millesimal",
    name: "MILLÉSIMAL",
    sector: "Fintech & Services financiers",
    description: "Vente en ligne de grands vins et champagnes fins",
    color: "#6366F1",
  },
  {
    id: "altyn",
    name: "ALTYN",
    sector: "Énergie et climat",
    description: "Transition énergétique des bâtiments et territoires",
    color: "#0EA5E9",
  },
  {
    id: "bouygues",
    name: "Bouygues Telecom",
    sector: "Télécommunications",
    description: "Forfaits mobiles, internet et services professionnels",
    color: "#F59E0B",
  },
  {
    id: "bpi",
    name: "BPI France",
    sector: "Banque & Investissement",
    description: "Financement, investissement et conseil aux entreprises",
    color: "#10B981",
  },
  {
    id: "distalmotion",
    name: "Distalmotion",
    sector: "Chirurgie robotique",
    description: "Solutions innovantes de chirurgie robotique",
    color: "#EC4899",
  },
  {
    id: "loreal",
    name: "L'Oréal",
    sector: "Cosmétiques & Luxe",
    description: "Cosmétiques, parfums et produits de beauté",
    color: "#8B5CF6",
  },
]

// --------------------------------------------------
// TYPES
// --------------------------------------------------

interface Message {
  speaker: string
  message: string
}

interface Evaluation {
  score?: number
  resume?: string
  points_a_ameliorer?: string[]
}

interface Meeting {
  date?: string
  meeting_type?: string
  service?: string
  context?: string
  transcript?: Message[]
  evaluation?: Evaluation
}

// --------------------------------------------------
// PAGE
// --------------------------------------------------

export default function History() {
  const router = useRouter()

  const [clientId, setClientId] = useState("millesimal")
  const [meetings, setMeetings] = useState<Meeting[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [refreshKey, setRefreshKey] = useState(0)

  const [searchQuery, setSearchQuery] = useState("")
  const [filterType, setFilterType] = useState("all")

  // PAGINATION
  const [currentPage, setCurrentPage] = useState(1)
  const ITEMS_PER_PAGE = 5

  // --------------------------------------------------
  // FETCH HISTORY
  // --------------------------------------------------

  useEffect(() => {
    let cancelled = false

    async function fetchHistory() {
      setLoading(true)
      setError("")

      try {
        const res = await fetch(`/api/history/${clientId}`, {
          cache: "no-store",
        })

        if (!res.ok) {
          throw new Error("Impossible de récupérer l'historique.")
        }

        const data = await res.json()

        const history = Array.isArray(data)
          ? data
          : data.history || data.meetings || []

        if (!cancelled) {
          setMeetings([...history].reverse())
          setCurrentPage(1)
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Une erreur est survenue."
          )
          setMeetings([])
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    fetchHistory()

    return () => {
      cancelled = true
    }
  }, [clientId, refreshKey])

  // --------------------------------------------------
  // STATISTICS
  // --------------------------------------------------

  const evaluatedMeetings = meetings.filter(
    (meeting) => typeof meeting.evaluation?.score === "number"
  )

  const averageScore =
    evaluatedMeetings.length > 0
      ? Math.round(
          evaluatedMeetings.reduce(
            (total, meeting) =>
              total + (meeting.evaluation?.score ?? 0),
            0
          ) / evaluatedMeetings.length
        )
      : 0

  const totalMessages = meetings.reduce(
    (total, meeting) =>
      total + (meeting.transcript?.length || 0),
    0
  )

  // --------------------------------------------------
  // FILTER
  // --------------------------------------------------

  const filteredMeetings = meetings.filter((meeting) => {
    const query = searchQuery.toLowerCase().trim()

    const matchesSearch =
      !query ||
      meeting.service?.toLowerCase().includes(query) ||
      meeting.context?.toLowerCase().includes(query) ||
      meeting.evaluation?.resume?.toLowerCase().includes(query) ||
      meeting.meeting_type?.toLowerCase().includes(query)

    const matchesType =
      filterType === "all" ||
      meeting.meeting_type === filterType

    return matchesSearch && matchesType
  })

  // --------------------------------------------------
  // PAGINATION
  // --------------------------------------------------

  const totalPages = Math.max(
    1,
    Math.ceil(filteredMeetings.length / ITEMS_PER_PAGE)
  )

  const safeCurrentPage = Math.min(currentPage, totalPages)

  const startIndex = (safeCurrentPage - 1) * ITEMS_PER_PAGE

  const paginatedMeetings = filteredMeetings.slice(
    startIndex,
    startIndex + ITEMS_PER_PAGE
  )

  const startItem =
    filteredMeetings.length === 0 ? 0 : startIndex + 1

  const endItem = Math.min(
    startIndex + ITEMS_PER_PAGE,
    filteredMeetings.length
  )

  const selectedClient = clients.find(
    (client) => client.id === clientId
  )

  // --------------------------------------------------
  // HELPERS
  // --------------------------------------------------

  const formatDate = (date?: string) => {
    if (!date) return "Date inconnue"

    const parsed = new Date(date)

    if (isNaN(parsed.getTime())) return date

    return parsed.toLocaleDateString("fr-FR", {
      day: "numeric",
      month: "long",
      year: "numeric",
    })
  }

  const getMeetingType = (type?: string) => {
    switch (type) {
      case "decouverte":
        return "Découverte"
      case "negociation":
        return "Négociation"
      case "suivi":
        return "Suivi"
      case "presentation":
        return "Présentation"
      default:
        return type || "Réunion"
    }
  }

  const getScoreColor = (score?: number) => {
    if (score === undefined) return "#64748B"
    if (score >= 80) return "#10B981"
    if (score >= 60) return "#F59E0B"
    return "#EF4444"
  }

  const handleViewDetails = (meeting: Meeting) => {
    const originalIndex = meetings.indexOf(meeting)

    sessionStorage.setItem(
      "history_meeting",
      JSON.stringify(meeting)
    )

    router.push(
      `/history/details?client=${clientId}&index=${originalIndex}`
    )
  }

  const handleSearch = (value: string) => {
    setSearchQuery(value)
    setCurrentPage(1)
  }

  const handleFilter = (value: string) => {
    setFilterType(value)
    setCurrentPage(1)
  }

  const handleClientChange = (id: string) => {
    setClientId(id)
    setSearchQuery("")
    setFilterType("all")
    setCurrentPage(1)
  }

  // --------------------------------------------------
  // UI
  // --------------------------------------------------

  return (
    <div className="min-h-screen bg-[#F6F8FC] text-slate-900">

      {/* HEADER */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur-xl">
        <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between px-5 lg:px-8">

          <div className="flex items-center gap-4">

            <Button
              variant="ghost"
              size="sm"
              onClick={() => router.push("/")}
              className="rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            >
              <ArrowLeft className="mr-2 h-4 w-4" />
              Retour
            </Button>

            <div className="hidden h-8 w-px bg-slate-200 sm:block" />

            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white shadow-lg shadow-blue-600/20">
                <HistoryIcon className="h-5 w-5" />
              </div>

              <div>
                <h1 className="text-base font-bold tracking-tight">
                  Historique
                </h1>
                <p className="hidden text-xs text-slate-500 sm:block">
                  Suivi de vos simulations commerciales
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-full bg-blue-100 text-blue-700">
              <User className="h-4 w-4" />
            </div>

            <span className="hidden text-sm font-medium text-slate-700 sm:block">
              Manager
            </span>
          </div>

        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-10 px-5 py-8 lg:px-8 lg:py-12">

        {/* INTRO - BLUE FRAME */}
        <section className="relative overflow-hidden rounded-3xl border border-slate-200 bg-[#E5F0F8] px-6 py-8 sm:px-9 sm:py-10">

          {/* DECORATION */}
          <div className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full border border-blue-200/50" />
          <div className="pointer-events-none absolute -right-10 -top-14 h-52 w-52 rounded-full border border-blue-200/40" />
          <div className="pointer-events-none absolute right-12 top-12 h-24 w-24 rounded-full bg-blue-300/20 blur-2xl" />

          <div className="relative z-10 flex flex-col justify-between gap-5 md:flex-row md:items-end">

            <div className="space-y-3">

              <Badge className="border border-blue-200 bg-white/70 text-blue-700 hover:bg-white/70">
                <BriefcaseBusiness className="mr-1.5 h-3.5 w-3.5" />
                Espace commercial
              </Badge>

              <h2 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
                Consultez votre{" "}
                <span className="text-blue-600">
                  historique
                </span>
              </h2>

              <p className="max-w-2xl text-sm leading-6 text-slate-600 sm:text-base">
                Retrouvez vos simulations, analysez vos performances
                et suivez votre progression après chaque rendez-vous.
              </p>

            </div>

            <Button
              variant="outline"
              onClick={() => setRefreshKey((prev) => prev + 1)}
              disabled={loading}
              className="h-11 w-fit shrink-0 rounded-xl border-blue-200 bg-white/80 text-slate-700 hover:bg-white"
            >
              <RefreshCw
                className={`mr-2 h-4 w-4 ${
                  loading ? "animate-spin" : ""
                }`}
              />
              Actualiser
            </Button>

          </div>
        </section>

        {/* CLIENT SELECTION */}
        <section className="space-y-4">

          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">

            <div className="space-y-1">
              <h3 className="text-xl font-bold tracking-tight text-slate-900">
                Vos clients
              </h3>

              <p className="text-sm text-slate-500">
                Sélectionnez un client pour consulter ses simulations.
              </p>
            </div>

            <Badge
              variant="secondary"
              className="w-fit rounded-lg bg-white px-3 py-2 text-slate-600"
            >
              {clients.length} profils disponibles
            </Badge>

          </div>

          {/* CLIENT CARDS */}
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-6">

            {clients.map((client) => {
              const isSelected = client.id === clientId

              return (
                <button
                  key={client.id}
                  onClick={() => handleClientChange(client.id)}
                  className={`rounded-2xl border p-4 text-left transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${
                    isSelected
                      ? "border-blue-500 bg-blue-50 shadow-sm ring-2 ring-blue-100"
                      : "border-slate-200 bg-white hover:border-blue-200"
                  }`}
                >
                  <div
                    className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl text-white"
                    style={{ backgroundColor: client.color }}
                  >
                    <Building2 className="h-5 w-5" />
                  </div>

                  <p className="truncate text-sm font-bold text-slate-900">
                    {client.name}
                  </p>

                  <p className="mt-1 line-clamp-2 text-xs leading-5 text-slate-500">
                    {client.sector}
                  </p>

                  {isSelected && (
                    <Badge className="mt-3 border-0 bg-blue-600 text-white hover:bg-blue-600">
                      Sélectionné
                    </Badge>
                  )}
                </button>
              )
            })}

          </div>
        </section>

        {/* STATISTICS */}
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">

          <StatCard
            title="Total des réunions"
            value={meetings.length}
            description="Simulations réalisées"
            icon={<CalendarDays className="h-5 w-5" />}
            color="text-blue-600"
            bg="bg-blue-50"
          />

          <StatCard
            title="Score moyen"
            value={
              evaluatedMeetings.length > 0
                ? `${averageScore}%`
                : "—"
            }
            description="Performance globale"
            icon={<TrendingUp className="h-5 w-5" />}
            color="text-emerald-600"
            bg="bg-emerald-50"
          />

          <StatCard
            title="Réunions évaluées"
            value={evaluatedMeetings.length}
            description="Analyses disponibles"
            icon={<Trophy className="h-5 w-5" />}
            color="text-amber-600"
            bg="bg-amber-50"
          />

          <StatCard
            title="Messages échangés"
            value={totalMessages}
            description="Toutes les simulations"
            icon={<MessageSquare className="h-5 w-5" />}
            color="text-violet-600"
            bg="bg-violet-50"
          />

        </section>

        {/* HISTORY SECTION */}
        <section className="space-y-5">

          {/* SECTION HEADER */}
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">

            <div className="space-y-1">
              <h3 className="text-xl font-bold tracking-tight text-slate-900">
                Historique des réunions
              </h3>

              <p className="text-sm text-slate-500">
                {selectedClient?.name} · Retrouvez vos précédentes simulations.
              </p>
            </div>

            <Badge
              variant="secondary"
              className="w-fit rounded-lg bg-white px-3 py-2 text-slate-600"
            >
              {filteredMeetings.length} résultat
              {filteredMeetings.length > 1 ? "s" : ""}
            </Badge>

          </div>

          {/* SEARCH + FILTER */}
          <div className="flex flex-col gap-3 sm:flex-row">

            <div className="relative flex-1">
              <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />

              <Input
                placeholder="Rechercher une réunion..."
                value={searchQuery}
                onChange={(e) => handleSearch(e.target.value)}
                className="h-12 rounded-xl border-slate-200 bg-white pl-11 shadow-sm focus-visible:ring-blue-500"
              />

              {searchQuery && (
                <button
                  onClick={() => handleSearch("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            <select
              value={filterType}
              onChange={(e) => handleFilter(e.target.value)}
              className="h-12 rounded-xl border border-slate-200 bg-white px-4 text-sm text-slate-700 shadow-sm outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
            >
              <option value="all">Tous les types</option>
              <option value="decouverte">Découverte</option>
              <option value="negociation">Négociation</option>
              <option value="suivi">Suivi</option>
              <option value="presentation">Présentation</option>
            </select>

          </div>

          {/* HISTORY CONTENT */}
          <Card className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">

            <CardContent className="p-5 sm:p-6">

              {loading ? (

                <div className="flex flex-col items-center justify-center py-16">
                  <div className="mb-4 h-10 w-10 animate-spin rounded-full border-4 border-blue-100 border-t-blue-600" />

                  <p className="text-sm text-slate-500">
                    Chargement de l'historique...
                  </p>
                </div>

              ) : error ? (

                <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center">

                  <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-red-100 text-red-600">
                    <AlertCircle className="h-5 w-5" />
                  </div>

                  <h4 className="font-semibold text-red-800">
                    Impossible de charger l'historique
                  </h4>

                  <p className="mt-2 text-sm text-red-600">
                    {error}
                  </p>

                  <Button
                    onClick={() => setRefreshKey((prev) => prev + 1)}
                    className="mt-4 rounded-xl bg-blue-600 hover:bg-blue-700"
                  >
                    <RefreshCw className="mr-2 h-4 w-4" />
                    Réessayer
                  </Button>

                </div>

              ) : filteredMeetings.length === 0 ? (

                <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 py-16 text-center">

                  <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-slate-400 shadow-sm">
                    <HistoryIcon className="h-5 w-5" />
                  </div>

                  <h4 className="font-semibold text-slate-800">
                    Aucune simulation trouvée
                  </h4>

                  <p className="mx-auto mt-1 max-w-md text-sm leading-6 text-slate-500">
                    {searchQuery || filterType !== "all"
                      ? "Aucune réunion ne correspond à votre recherche. Modifiez vos filtres pour voir d'autres résultats."
                      : `Vous n'avez pas encore réalisé de simulation avec ${selectedClient?.name}.`}
                  </p>

                  {(searchQuery || filterType !== "all") && (
                    <Button
                      variant="outline"
                      onClick={() => {
                        handleSearch("")
                        handleFilter("all")
                      }}
                      className="mt-4 rounded-xl border-slate-200 bg-white"
                    >
                      Réinitialiser les filtres
                    </Button>
                  )}

                </div>

              ) : (

                <div className="space-y-4">

                  {/* MEETING CARDS */}
                  {paginatedMeetings.map((meeting, index) => {
                    const score = meeting.evaluation?.score
                    const scoreColor = getScoreColor(score)

                    return (
                      <article
                        key={`${meeting.date || "meeting"}-${startIndex + index}`}
                        className="group rounded-2xl border border-slate-200 bg-white p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-lg hover:shadow-blue-900/5 sm:p-6"
                      >

                        {/* CARD HEADER */}
                        <div className="mb-5 flex flex-col justify-between gap-4 sm:flex-row sm:items-start">

                          <div className="flex items-start gap-3">

                            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                              <CalendarDays className="h-5 w-5" />
                            </div>

                            <div className="space-y-1">
                              <h4 className="font-bold text-slate-900">
                                {getMeetingType(meeting.meeting_type)}
                              </h4>

                              <p className="text-sm text-slate-500">
                                {formatDate(meeting.date)}
                              </p>
                            </div>

                          </div>

                          <div className="flex flex-wrap items-center gap-2">

                            <Badge
                              variant="secondary"
                              className="rounded-lg bg-slate-100 px-3 py-1.5 text-slate-600"
                            >
                              <MessageSquare className="mr-1.5 h-3.5 w-3.5" />
                              {meeting.transcript?.length || 0} messages
                            </Badge>

                            {score !== undefined && (
                              <Badge
                                className="rounded-lg border-0 px-3 py-1.5"
                                style={{
                                  backgroundColor: `${scoreColor}15`,
                                  color: scoreColor,
                                }}
                              >
                                <Trophy className="mr-1.5 h-3.5 w-3.5" />
                                {score}/100
                              </Badge>
                            )}

                          </div>
                        </div>

                        {/* SERVICE / CONTEXT */}
                        {(meeting.service || meeting.context) && (
                          <div className="mb-5 rounded-xl bg-slate-50 p-4">

                            {meeting.service && (
                              <p className="mb-1 text-sm text-slate-700">
                                <span className="font-semibold">
                                  Solution :
                                </span>{" "}
                                {meeting.service}
                              </p>
                            )}

                            {meeting.context && (
                              <p className="text-sm leading-6 text-slate-500">
                                {meeting.context}
                              </p>
                            )}

                          </div>
                        )}

                        {/* AI SUMMARY */}
                        {meeting.evaluation?.resume && (
                          <div className="mb-5">

                            <div className="mb-2 flex items-center gap-2">
                              <Sparkles className="h-4 w-4 text-blue-600" />

                              <h5 className="text-sm font-semibold text-slate-800">
                                Résumé de l'évaluation
                              </h5>
                            </div>

                            <p className="text-sm leading-7 text-slate-500">
                              {meeting.evaluation.resume}
                            </p>

                          </div>
                        )}

                        {/* IMPROVEMENT POINTS */}
                        {meeting.evaluation?.points_a_ameliorer &&
                          meeting.evaluation.points_a_ameliorer.length > 0 && (
                            <div className="mb-5 rounded-2xl border border-amber-200 bg-amber-50/70 p-4">

                              <div className="mb-3 flex items-center gap-2">
                                <Target className="h-4 w-4 text-amber-600" />

                                <h5 className="text-sm font-semibold text-amber-800">
                                  Axes d'amélioration
                                </h5>
                              </div>

                              <ul className="space-y-2">
                                {meeting.evaluation.points_a_ameliorer.map(
                                  (point, pointIndex) => (
                                    <li
                                      key={pointIndex}
                                      className="flex items-start gap-2 text-sm leading-6 text-amber-900"
                                    >
                                      <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" />
                                      {point}
                                    </li>
                                  )
                                )}
                              </ul>

                            </div>
                          )}

                        {/* CARD FOOTER */}
                        <div className="flex flex-col justify-between gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center">

                          <div className="flex items-center gap-2 text-xs text-slate-400">
                            <Sparkles className="h-3.5 w-3.5 text-blue-500" />
                            Analyse générée par l'IA
                          </div>

                          <Button
                            variant="outline"
                            onClick={() => handleViewDetails(meeting)}
                            className="h-10 w-full rounded-xl border-slate-200 bg-white text-slate-700 transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700 sm:w-auto"
                          >
                            Voir les détails
                            <ChevronRight className="ml-2 h-4 w-4 transition-transform group-hover:translate-x-1" />
                          </Button>

                        </div>

                      </article>
                    )
                  })}

                  {/* PAGINATION */}
                  {totalPages > 1 && (
                    <div className="mt-6 flex flex-col items-center justify-between gap-4 border-t border-slate-100 pt-5 sm:flex-row">

                      {/* RESULTS INFO */}
                      <p className="text-sm text-slate-500">
                        Affichage de{" "}
                        <span className="font-semibold text-slate-700">
                          {startItem}–{endItem}
                        </span>{" "}
                        sur{" "}
                        <span className="font-semibold text-slate-700">
                          {filteredMeetings.length}
                        </span>{" "}
                        réunions
                      </p>

                      {/* PAGINATION BUTTONS */}
                      <div className="flex items-center gap-1.5">

                        {/* PREVIOUS */}
                        <Button
                          variant="outline"
                          size="icon"
                          disabled={safeCurrentPage === 1}
                          onClick={() =>
                            setCurrentPage((page) => Math.max(1, page - 1))
                          }
                          className="h-9 w-9 rounded-lg border-slate-200 bg-white"
                        >
                          <ChevronLeft className="h-4 w-4" />
                        </Button>

                        {/* PAGE NUMBERS */}
                        {Array.from(
                          { length: totalPages },
                          (_, i) => i + 1
                        ).map((page) => (
                          <Button
                            key={page}
                            variant={page === safeCurrentPage ? "default" : "outline"}
                            onClick={() => setCurrentPage(page)}
                            className={`h-9 min-w-9 rounded-lg px-3 ${
                              page === safeCurrentPage
                                ? "bg-blue-600 text-white hover:bg-blue-700"
                                : "border-slate-200 bg-white text-slate-700 hover:bg-blue-50 hover:text-blue-700"
                            }`}
                          >
                            {page}
                          </Button>
                        ))}

                        {/* NEXT */}
                        <Button
                          variant="outline"
                          size="icon"
                          disabled={safeCurrentPage === totalPages}
                          onClick={() =>
                            setCurrentPage((page) =>
                              Math.min(totalPages, page + 1)
                            )
                          }
                          className="h-9 w-9 rounded-lg border-slate-200 bg-white"
                        >
                          <ChevronRight className="h-4 w-4" />
                        </Button>

                      </div>
                    </div>
                  )}

                </div>
              )}

            </CardContent>
          </Card>
        </section>

        {/* FOOTER */}
        <footer className="border-t border-slate-200 pt-6 pb-2">
          <p className="text-center text-xs text-slate-400">
            MeetPrep · Plateforme intelligente de simulation commerciale
          </p>
        </footer>

      </main>
    </div>
  )
}

// --------------------------------------------------
// STAT CARD
// --------------------------------------------------

function StatCard({
  title,
  value,
  description,
  icon,
  color,
  bg,
}: {
  title: string
  value: string | number
  description: string
  icon: ReactNode
  color: string
  bg: string
}) {
  return (
    <Card className="rounded-2xl border border-slate-200 bg-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
      <CardContent className="p-5">

        <div className="mb-4 flex items-center justify-between">

          <p className="text-sm font-medium text-slate-500">
            {title}
          </p>

          <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${bg} ${color}`}>
            {icon}
          </div>

        </div>

        <p className="text-3xl font-bold tracking-tight text-slate-900">
          {value}
        </p>

        <p className="mt-1 text-xs text-slate-500">
          {description}
        </p>

      </CardContent>
    </Card>
  )
}
