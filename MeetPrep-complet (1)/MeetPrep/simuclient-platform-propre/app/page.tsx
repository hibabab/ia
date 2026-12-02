
"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import {
  Play,
  Users,
  Target,
  LogOut,
  User,
  Building2,
  Menu,
  X,
  Briefcase,
  MessageSquareText,
  ChevronRight,
  Check,
  Clock,
  Sparkles,
  ArrowRight,
} from "lucide-react"

const meetingTypes = [
  {
    id: "decouverte",
    name: "Découverte",
    description: "Première rencontre client, identification des besoins",
    duration: "10 min",
    difficulty: "Débutant",
    icon: "🔎",
  },
  {
    id: "presentation",
    name: "Présentation",
    description: "Présentation de solution, démonstration produit",
    duration: "15 min",
    difficulty: "Intermédiaire",
    icon: "💡",
  },
  {
    id: "negociation",
    name: "Négociation",
    description: "Discussion tarifaire, conditions contractuelles",
    duration: "20 min",
    difficulty: "Avancé",
    icon: "🤝",
  },
]

const clients = [
  {
    id: "millesimal",
    name: "MILLÉSIMAL",
    sector: "Fintech & Services financiers",
    logo: "",
    description: "Vente en ligne de grands vins et champagnes fins",
  },
  {
    id: "altyn",
    name: "ALTYN",
    sector: "Énergie et climat",
    logo: "",
    description: "Transition énergétique des bâtiments et territoires",
  },
  {
    id: "bouygues",
    name: "Bouygues Telecom",
    sector: "Télécommunications",
    logo: "",
    description: "Forfaits mobiles, internet, services pro",
  },
  {
    id: "bpi",
    name: "BPI France",
    sector: "Banque publique d'investissement",
    logo: "",
    description: "Financement, investissement, conseil aux entreprises",
  },
  {
    id: "distalmotion",
    name: "Distalmotion",
    sector: "Chirurgie robotique",
    logo: "",
    description: "Système de chirurgie robotique DEXTER®",
  },
  {
    id: "loreal",
    name: "L'Oréal",
    sector: "Cosmétiques & Luxe",
    logo: "",
    description: "Cosmétiques, parfums, produits de beauté",
  },
]

export default function Home() {
  const router = useRouter()

  const [user, setUser] = useState<any>(null)
  const [selectedClient, setSelectedClient] = useState("")
  const [selectedMeetingType, setSelectedMeetingType] = useState("")
  const [service, setService] = useState("")
  const [context, setContext] = useState("")
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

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

  const handleLaunchSimulation = () => {
    if (selectedClient && selectedMeetingType) {
      sessionStorage.setItem(
        "meetprep_context",
        JSON.stringify({
          service: service.trim(),
          context: context.trim(),
        })
      )

      router.push(
        `/client-info?client=${selectedClient}&type=${selectedMeetingType}`
      )
    }
  }

  const getDifficultyStyle = (difficulty: string) => {
    switch (difficulty) {
      case "Débutant":
        return "bg-emerald-50 text-emerald-700 border-emerald-100"
      case "Intermédiaire":
        return "bg-amber-50 text-amber-700 border-amber-100"
      case "Avancé":
        return "bg-orange-50 text-orange-700 border-orange-100"
      default:
        return "bg-slate-100 text-slate-600 border-slate-200"
    }
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-[#F6F8FC] flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-blue-100 border-t-blue-600" />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#F6F8FC] text-slate-900">

      {/* HEADER */}
      <header className="sticky top-0 z-50 border-b border-slate-200 bg-white/90 backdrop-blur-xl">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex h-[72px] items-center justify-between">

            {/* Logo */}
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm shadow-blue-600/20">
                <Users className="h-5 w-5" />
              </div>

              <div>
                <h1 className="text-lg font-bold tracking-tight text-slate-900">
                  SimuClient
                </h1>
                <p className="text-xs text-slate-500">
                  by Novalys Conseil
                </p>
              </div>
            </div>

            {/* Desktop navigation */}
            <div className="hidden lg:flex items-center gap-7">

              <nav className="flex items-center gap-6">
                <a
                  href="/clients"
                  className="text-sm font-medium text-slate-500 transition-colors hover:text-blue-600"
                >
                  Annuaire Clients
                </a>

                <a
                  href="/history"
                  className="text-sm font-medium text-slate-500 transition-colors hover:text-blue-600"
                >
                  Historique
                </a>

                <a
                  href="/assistant"
                  className="text-sm font-medium text-slate-500 transition-colors hover:text-blue-600"
                >
                  Assistant
                </a>
              </nav>

              <div className="h-8 w-px bg-slate-200" />

              <div className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-100 text-blue-700">
                  <User className="h-4 w-4" />
                </div>

                <div className="leading-tight">
                  <p className="text-sm font-semibold text-slate-800">
                    {user.name}
                  </p>
                  <p className="text-xs text-slate-500">
                    {user.role || "Manager"}
                  </p>
                </div>
              </div>
            </div>

            {/* Mobile */}
            <div className="flex items-center gap-2 lg:hidden">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-100 text-blue-700">
                <User className="h-4 w-4" />
              </div>

              <Button
                variant="ghost"
                size="sm"
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="rounded-lg p-2"
              >
                {mobileMenuOpen ? (
                  <X className="h-5 w-5" />
                ) : (
                  <Menu className="h-5 w-5" />
                )}
              </Button>
            </div>

          </div>

          {/* Mobile menu */}
          {mobileMenuOpen && (
            <div className="border-t border-slate-100 py-4 lg:hidden">
              <nav className="flex flex-col gap-1">
                {[
                  ["Annuaire Clients", "/clients"],
                  ["Historique", "/history"],
                  ["Assistant", "/assistant"],
                ].map(([label, href]) => (
                  <a
                    key={href}
                    href={href}
                    onClick={() => setMobileMenuOpen(false)}
                    className="rounded-lg px-3 py-3 text-sm font-medium text-slate-600 hover:bg-blue-50 hover:text-blue-700"
                  >
                    {label}
                  </a>
                ))}
              </nav>
            </div>
          )}
        </div>
      </header>

      {/* MAIN */}
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10">

        {/* HERO */}
        <section className="mb-9">
          <div className="relative overflow-hidden rounded-3xl border border-blue-100 bg-[#E5F0F8] px-6 py-8 sm:px-9 sm:py-10">

            {/* Decorations */}
            <div className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full border border-blue-200/50" />
            <div className="pointer-events-none absolute -right-10 -top-14 h-52 w-52 rounded-full border border-blue-200/40" />

            <div className="relative z-10 max-w-3xl">

              <Badge className="mb-4 border border-blue-200 bg-white/70 text-blue-700 hover:bg-white/70">
                <Sparkles className="mr-1.5 h-3.5 w-3.5" />
                Formation interactive
              </Badge>

              <h2 className="text-2xl font-bold leading-tight tracking-tight text-slate-900 sm:text-3xl lg:text-4xl">
                Bienvenue {user.name.split(" ")[0]} !
                <br />
                <span className="text-blue-700">
                  Préparez votre prochain rendez-vous
                </span>
              </h2>

              <p className="mt-4 max-w-2xl text-sm leading-6 text-slate-600 sm:text-base">
                Entraînez-vous dans des situations commerciales réalistes.
                Sélectionnez votre client, définissez votre objectif et
                échangez avec un client simulé par intelligence artificielle.
              </p>

              <div className="mt-6 flex flex-wrap gap-3">
                <div className="inline-flex items-center gap-2 rounded-xl border border-blue-100 bg-white/80 px-3 py-2 text-sm text-slate-700">
                  <Building2 className="h-4 w-4 text-blue-600" />
                  {clients.length} entreprises
                </div>

                <div className="inline-flex items-center gap-2 rounded-xl border border-blue-100 bg-white/80 px-3 py-2 text-sm text-slate-700">
                  <Target className="h-4 w-4 text-blue-600" />
                  {meetingTypes.length} scénarios
                </div>
              </div>

            </div>
          </div>
        </section>

        {/* STATS */}
        <section className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-3">

          <Card className="rounded-2xl border-slate-200 bg-white shadow-sm">
            <CardContent className="flex items-center gap-4 p-5">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                <Building2 className="h-5 w-5" />
              </div>

              <div>
                <p className="text-2xl font-bold text-slate-900">
                  {clients.length}
                </p>
                <p className="text-sm text-slate-500">
                  Profils clients
                </p>
              </div>
            </CardContent>
          </Card>

          <Card className="rounded-2xl border-slate-200 bg-white shadow-sm">
            <CardContent className="flex items-center gap-4 p-5">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                <Target className="h-5 w-5" />
              </div>

              <div>
                <p className="text-2xl font-bold text-slate-900">
                  {meetingTypes.length}
                </p>
                <p className="text-sm text-slate-500">
                  Types de réunions
                </p>
              </div>
            </CardContent>
          </Card>

          <Card className="rounded-2xl border-slate-200 bg-white shadow-sm">
            <CardContent className="flex items-center gap-4 p-5">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                <Sparkles className="h-5 w-5" />
              </div>

              <div>
                <p className="text-2xl font-bold text-slate-900">
                  IA
                </p>
                <p className="text-sm text-slate-500">
                  Client intelligent simulé
                </p>
              </div>
            </CardContent>
          </Card>

        </section>

        {/* CONTEXT FORM */}
        <Card className="mb-8 overflow-hidden rounded-2xl border-slate-200 bg-white shadow-sm">

          <CardHeader className="border-b border-slate-100 bg-white p-5 sm:p-6">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                <Briefcase className="h-5 w-5" />
              </div>

              <div>
                <CardTitle className="text-lg text-slate-900 sm:text-xl">
                  1. Préparez votre contexte
                </CardTitle>

                <CardDescription className="mt-1 leading-5 text-slate-500">
                  Personnalisez la simulation selon votre service et les
                  objectifs du rendez-vous.
                </CardDescription>
              </div>
            </div>
          </CardHeader>

          <CardContent className="space-y-5 p-5 sm:p-6">

            {/* Service */}
            <div className="space-y-2">
              <label
                htmlFor="service"
                className="text-sm font-semibold text-slate-700"
              >
                Service ou solution à présenter
              </label>

              <Input
                id="service"
                value={service}
                onChange={(e) => setService(e.target.value)}
                maxLength={80}
                placeholder="Ex. : Data & IA, Cybersécurité, Cloud, Refonte e-commerce..."
                className="h-11 rounded-xl border-slate-200 bg-slate-50/50 focus-visible:ring-blue-500"
              />

              <p className="text-xs text-slate-400">
                Précisez ce que vous souhaitez proposer au client.
              </p>
            </div>

            {/* Context */}
            <div className="space-y-2">
              <label
                htmlFor="context"
                className="flex items-center gap-2 text-sm font-semibold text-slate-700"
              >
                <MessageSquareText className="h-4 w-4 text-blue-600" />
                Contexte et consignes
              </label>

              <Textarea
                id="context"
                value={context}
                onChange={(e) => setContext(e.target.value)}
                maxLength={600}
                rows={4}
                placeholder="Ex. : Le client est mécontent du retard de livraison. Il veut des engagements chiffrés sur le budget et challenge la sécurité des données..."
                className="resize-none rounded-xl border-slate-200 bg-slate-50/50 leading-6 focus-visible:ring-blue-500"
              />

              <div className="flex items-center justify-between">
                <p className="text-xs text-slate-400">
                  Ces informations guident le comportement du client simulé.
                </p>

                <p className="text-xs tabular-nums text-slate-400">
                  {context.length}/600
                </p>
              </div>
            </div>

          </CardContent>
        </Card>

        {/* SELECTION */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 lg:gap-8">

          {/* CLIENTS */}
          <Card className="rounded-2xl border-slate-200 bg-white shadow-sm">

            <CardHeader className="border-b border-slate-100 p-5 sm:p-6">
              <div className="flex items-start gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                  <Building2 className="h-5 w-5" />
                </div>

                <div>
                  <CardTitle className="text-lg text-slate-900">
                    2. Sélectionnez un client
                  </CardTitle>

                  <CardDescription className="mt-1">
                    Choisissez l'entreprise que vous souhaitez rencontrer.
                  </CardDescription>
                </div>
              </div>
            </CardHeader>

            <CardContent className="p-4 sm:p-5">
              <div className="grid gap-3">

                {clients.map((client) => {
                  const isSelected = selectedClient === client.id

                  return (
                    <button
                      key={client.id}
                      type="button"
                      onClick={() => setSelectedClient(client.id)}
                      className={`w-full rounded-xl border p-4 text-left transition-all duration-200 ${
                        isSelected
                          ? "border-blue-400 bg-[#E5F0F8] ring-2 ring-blue-100"
                          : "border-slate-200 bg-white hover:border-blue-200 hover:bg-slate-50"
                      }`}
                    >
                      <div className="flex items-center gap-3">

                        <div
                          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
                            isSelected
                              ? "bg-white text-blue-600"
                              : "bg-slate-100 text-slate-500"
                          }`}
                        >
                          <Building2 className="h-5 w-5" />
                        </div>

                        <div className="min-w-0 flex-1">
                          <h3 className="truncate text-sm font-semibold text-slate-900">
                            {client.name}
                          </h3>

                          <p className="mt-0.5 truncate text-xs font-medium text-blue-600">
                            {client.sector}
                          </p>

                          <p className="mt-1 line-clamp-2 text-xs leading-5 text-slate-500">
                            {client.description}
                          </p>
                        </div>

                        <div
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-all ${
                            isSelected
                              ? "border-blue-600 bg-blue-600 text-white"
                              : "border-slate-300 bg-white"
                          }`}
                        >
                          {isSelected && <Check className="h-3 w-3" />}
                        </div>

                      </div>
                    </button>
                  )
                })}

              </div>
            </CardContent>
          </Card>

          {/* MEETING TYPES */}
          <Card className="rounded-2xl border-slate-200 bg-white shadow-sm">

            <CardHeader className="border-b border-slate-100 p-5 sm:p-6">
              <div className="flex items-start gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                  <Target className="h-5 w-5" />
                </div>

                <div>
                  <CardTitle className="text-lg text-slate-900">
                    3. Type de réunion
                  </CardTitle>

                  <CardDescription className="mt-1">
                    Choisissez l'objectif de votre rendez-vous commercial.
                  </CardDescription>
                </div>
              </div>
            </CardHeader>

            <CardContent className="p-4 sm:p-5">
              <div className="grid gap-3">

                {meetingTypes.map((meeting) => {
                  const isSelected = selectedMeetingType === meeting.id

                  return (
                    <button
                      key={meeting.id}
                      type="button"
                      onClick={() => setSelectedMeetingType(meeting.id)}
                      className={`w-full rounded-xl border p-4 text-left transition-all duration-200 ${
                        isSelected
                          ? "border-blue-400 bg-[#E5F0F8] ring-2 ring-blue-100"
                          : "border-slate-200 bg-white hover:border-blue-200 hover:bg-slate-50"
                      }`}
                    >
                      <div className="flex items-start gap-3">

                        <div
                          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-xl ${
                            isSelected ? "bg-white" : "bg-slate-100"
                          }`}
                        >
                          {meeting.icon}
                        </div>

                        <div className="min-w-0 flex-1">

                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-sm font-semibold text-slate-900">
                              {meeting.name}
                            </h3>

                            <Badge
                              variant="outline"
                              className={`text-[10px] ${getDifficultyStyle(meeting.difficulty)}`}
                            >
                              {meeting.difficulty}
                            </Badge>
                          </div>

                          <p className="mt-1 text-xs leading-5 text-slate-500">
                            {meeting.description}
                          </p>

                          <div className="mt-3 flex items-center gap-1.5 text-xs font-medium text-slate-500">
                            <Clock className="h-3.5 w-3.5 text-blue-500" />
                            {meeting.duration}
                          </div>

                        </div>

                        <div
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-all ${
                            isSelected
                              ? "border-blue-600 bg-blue-600 text-white"
                              : "border-slate-300 bg-white"
                          }`}
                        >
                          {isSelected && <Check className="h-3 w-3" />}
                        </div>

                      </div>
                    </button>
                  )
                })}

              </div>
            </CardContent>
          </Card>

        </div>

        {/* SUMMARY */}
        {(selectedClient || selectedMeetingType) && (
          <Card className="mt-6 rounded-2xl border-blue-100 bg-white shadow-sm">
            <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">

              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                  Votre simulation
                </p>

                <div className="mt-2 flex flex-wrap items-center gap-2">
                  {selectedClient && (
                    <Badge className="border-blue-100 bg-blue-50 text-blue-700 hover:bg-blue-50">
                      <Building2 className="mr-1 h-3 w-3" />
                      {clients.find((c) => c.id === selectedClient)?.name}
                    </Badge>
                  )}

                  {selectedMeetingType && (
                    <Badge className="border-indigo-100 bg-indigo-50 text-indigo-700 hover:bg-indigo-50">
                      <Target className="mr-1 h-3 w-3" />
                      {meetingTypes.find((m) => m.id === selectedMeetingType)?.name}
                    </Badge>
                  )}
                </div>
              </div>

              <p className="text-xs text-slate-500">
                {selectedClient && selectedMeetingType
                  ? "Votre configuration est prête."
                  : "Complétez les sélections pour continuer."}
              </p>

            </CardContent>
          </Card>
        )}

        {/* LAUNCH */}
        <div className="mt-8 flex flex-col items-center">

          <Button
            onClick={handleLaunchSimulation}
            disabled={!selectedClient || !selectedMeetingType}
            className="h-12 w-full rounded-xl bg-blue-600 px-6 text-base font-semibold text-white shadow-sm shadow-blue-600/20 transition-all hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto sm:min-w-[340px]"
            size="lg"
          >
            <Play className="mr-2 h-4 w-4 fill-current" />
            Voir les infos client et lancer
            <ArrowRight className="ml-2 h-4 w-4" />
          </Button>

          <p className="mt-3 text-xs text-slate-400">
            Sélectionnez un client et un type de réunion pour démarrer.
          </p>

        </div>

        {/* FOOTER */}
        <footer className="mt-12 border-t border-slate-200 py-6">
          <p className="text-center text-xs text-slate-400">
            SimuClient · Novalys Conseil · Simulation commerciale intelligente
          </p>
        </footer>

      </main>
    </div>
  )
}
