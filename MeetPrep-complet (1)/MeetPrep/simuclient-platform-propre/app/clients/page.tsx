
"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import {
  Button,
} from "@/components/ui/button"
import {
  Card,
  CardContent,
} from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import {
  ArrowLeft,
  Search,
  Sparkles,
  Building2,
  ChevronRight,
  CheckCircle2,
  User,
  ArrowUpRight,
  BriefcaseBusiness,
  Target,
  WandSparkles,
  X,
} from "lucide-react"

const clients = [
  {
    id: "millesimal",
    name: "MILLÉSIMAL",
    sector: "Fintech & Services financiers",
    logo: "",
    description: "Vente en ligne de grands vins et champagnes fins",
    keywords: ["vin", "e-commerce", "digital", "retail", "luxe", "b2c", "vente", "finance"],
  },
  {
    id: "altyn",
    name: "ALTYN",
    sector: "Énergie et climat",
    logo: "",
    description: "Transition énergétique des bâtiments et territoires",
    keywords: ["énergie", "rse", "transition", "bâtiment", "environnement", "conseil", "climat"],
  },
  {
    id: "bouygues",
    name: "Bouygues Telecom",
    sector: "Télécommunications",
    logo: "",
    description: "Forfaits mobiles, internet, services professionnels",
    keywords: ["télécom", "réseau", "b2b", "grand compte", "5g", "technologie", "internet"],
  },
  {
    id: "bpi",
    name: "BPI France",
    sector: "Banque & Investissement",
    logo: "",
    description: "Financement, investissement et conseil aux entreprises",
    keywords: ["banque", "finance", "startup", "investissement", "b2b", "secteur public", "fonds"],
  },
  {
    id: "distalmotion",
    name: "Distalmotion",
    sector: "Chirurgie robotique",
    logo: "",
    description: "Solutions innovantes de chirurgie robotique",
    keywords: ["robotique", "santé", "médical", "chirurgie", "innovation", "b2b", "hôpital"],
  },
  {
    id: "loreal",
    name: "L'Oréal",
    sector: "Cosmétiques & Luxe",
    logo: "",
    description: "Cosmétiques, parfums et produits de beauté",
    keywords: ["cosmétique", "beauté", "b2c", "marketing", "digital", "luxe", "parfum"],
  },
]

export default function ClientsDirectory() {
  const router = useRouter()

  const [searchQuery, setSearchQuery] = useState("")
  const [productInput, setProductInput] = useState("")
  const [recommendation, setRecommendation] = useState<any>(null)
  const [isRecommending, setIsRecommending] = useState(false)
  const [recommendationError, setRecommendationError] = useState("")

  const filteredClients = clients.filter((client) => {
    const query = searchQuery.toLowerCase().trim()

    return (
      client.name.toLowerCase().includes(query) ||
      client.sector.toLowerCase().includes(query) ||
      client.description.toLowerCase().includes(query) ||
      client.keywords.some((keyword) => keyword.toLowerCase().includes(query))
    )
  })

  const handleRecommend = async () => {
    if (!productInput.trim()) return

    setIsRecommending(true)
    setRecommendation(null)
    setRecommendationError("")

    try {
      const res = await fetch("/api/recommend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: productInput }),
      })

      if (res.ok) {
        const data = await res.json()

        if (data.bestMatch) {
          const matchedClient =
            clients.find((client) => client.id === data.bestMatch.id) ||
            data.bestMatch

          setRecommendation(matchedClient)
          return
        }
      }

      // Fallback local
      const words = productInput
        .toLowerCase()
        .split(/\s+/)
        .filter((word) => word.length > 2)

      let bestMatch = null
      let maxScore = 0

      clients.forEach((client) => {
        let score = 0

        words.forEach((word) => {
          if (client.keywords.some((keyword) => keyword.includes(word))) {
            score += 2
          }

          if (client.name.toLowerCase().includes(word)) {
            score += 3
          }

          if (client.sector.toLowerCase().includes(word)) {
            score += 1
          }

          if (client.description.toLowerCase().includes(word)) {
            score += 1
          }
        })

        if (score > maxScore) {
          maxScore = score
          bestMatch = client
        }
      })

      if (bestMatch) {
        setRecommendation(bestMatch)
      } else {
        setRecommendationError(
          "Aucun client correspondant n'a été trouvé. Essayez de préciser votre solution."
        )
      }
    } catch (error) {
      setRecommendationError(
        "La recommandation IA est temporairement indisponible. Veuillez réessayer."
      )
    } finally {
      setIsRecommending(false)
    }
  }

  const handleSimulate = (clientId: string) => {
    router.push(`/client-info?client=${clientId}&type=decouverte`)
  }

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
                <Building2 className="h-5 w-5" />
              </div>

              <div>
                <h1 className="text-base font-bold tracking-tight">
                  Annuaire clients
                </h1>
                <p className="hidden text-xs text-slate-500 sm:block">
                  Votre espace de simulation commerciale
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

        {/* INTRO */}
        <section className="flex flex-col justify-between gap-5 md:flex-row md:items-end">
          <div className="space-y-3">
            <Badge className="border-0 bg-blue-50 text-blue-700 hover:bg-blue-50">
              <BriefcaseBusiness className="mr-1.5 h-3.5 w-3.5" />
              Espace commercial
            </Badge>

            <h2 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
              Choisissez votre{" "}
              <span className="text-blue-600">client</span>
            </h2>

            <p className="max-w-2xl text-sm leading-6 text-slate-500 sm:text-base">
              Explorez les profils clients et entraînez-vous à vos rendez-vous
              commerciaux grâce à l'intelligence artificielle.
            </p>
          </div>

          <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100">
              <Building2 className="h-5 w-5 text-slate-600" />
            </div>
            <div>
              <p className="text-2xl font-bold">{clients.length}</p>
              <p className="text-xs text-slate-500">Profils disponibles</p>
            </div>
          </div>
        </section>

        {/* AI RECOMMENDATION */}
       <section>
  <Card className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">

    {/* AI RECOMMENDATION */}
    <div className="relative overflow-hidden bg-[#E5F0F8] px-6 py-8 sm:px-9 sm:py-10">

      {/* Décoration */}
      <div className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full border border-blue-200/50" />
      <div className="pointer-events-none absolute -right-10 -top-14 h-52 w-52 rounded-full border border-blue-200/40" />
      <div className="pointer-events-none absolute right-12 top-12 h-24 w-24 rounded-full bg-blue-300/20 blur-2xl" />

      <div className="relative z-10 max-w-3xl space-y-4">

        {/* Badge */}
        <div className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-white/70 px-3 py-1.5 text-xs font-medium text-blue-700">
          <Sparkles className="h-3.5 w-3.5" />
          Recommandation intelligente
        </div>

        {/* Title & description */}
        <div className="space-y-2">
          <h3 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Trouvez le client idéal pour votre solution
          </h3>

          <p className="max-w-xl text-sm leading-6 text-slate-600 sm:text-base">
            Décrivez votre produit ou service. Notre IA analyse les profils
            clients pour identifier celui qui correspond le mieux à votre offre.
          </p>
        </div>

        {/* Input & button */}
        <div className="flex flex-col gap-2 pt-2 sm:flex-row">
          <div className="relative flex-1">
            <WandSparkles className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />

            <Input
              placeholder="Ex. : Une solution d'IA pour automatiser le reporting..."
              value={productInput}
              onChange={(e) => setProductInput(e.target.value)}
              onKeyDown={(e) =>
                e.key === "Enter" && handleRecommend()
              }
              className="h-12 rounded-xl border-slate-200 bg-white pl-11 text-slate-900 placeholder:text-slate-400 focus-visible:ring-2 focus-visible:ring-blue-400"
            />
          </div>

          <Button
            onClick={handleRecommend}
            disabled={!productInput.trim() || isRecommending}
            className="h-12 rounded-xl bg-blue-600 px-6 font-semibold text-white shadow-sm hover:bg-blue-700"
          >
            {isRecommending ? (
              <>
                <span className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                Analyse en cours...
              </>
            ) : (
              <>
                Analyser mon offre
                <ArrowUpRight className="ml-2 h-4 w-4" />
              </>
            )}
          </Button>
        </div>

        {/* Info */}
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <Target className="h-3.5 w-3.5 text-blue-600" />
          Recommandation basée sur la pertinence de votre offre
        </div>

      </div>
    </div>

    {/* RESULT */}
    <CardContent className="p-5 sm:p-6">

      {recommendation && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 sm:p-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">

            <div className="flex items-start gap-4">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-emerald-100 bg-white text-emerald-700 shadow-sm">
                <Building2 className="h-6 w-6" />
              </div>

              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h4 className="text-lg font-bold text-slate-900">
                    {recommendation.name}
                  </h4>

                  <Badge className="border border-emerald-200 bg-emerald-100 text-emerald-700 hover:bg-emerald-100">
                    <CheckCircle2 className="mr-1 h-3.5 w-3.5" />
                    Client recommandé
                  </Badge>
                </div>

                <p className="text-sm font-medium text-slate-600">
                  {recommendation.sector}
                </p>

                <p className="text-sm text-slate-500">
                  {recommendation.description}
                </p>
              </div>
            </div>

            <Button
              onClick={() => handleSimulate(recommendation.id)}
              className="h-11 w-full rounded-xl bg-blue-600 px-5 hover:bg-blue-700 sm:w-auto"
            >
              Démarrer la simulation
              <ChevronRight className="ml-2 h-4 w-4" />
            </Button>

          </div>
        </div>
      )}

      {/* ERROR */}
      {recommendationError && (
        <div className="flex items-start justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          <p>{recommendationError}</p>

          <button
            onClick={() => setRecommendationError("")}
            className="text-amber-600 hover:text-amber-900"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

    </CardContent>
  </Card>
</section>
        {/* DIRECTORY */}
        <section className="space-y-5">

          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="space-y-1">
              <h3 className="text-xl font-bold tracking-tight text-slate-900">
                Nos profils clients
              </h3>
              <p className="text-sm text-slate-500">
                Sélectionnez une entreprise pour commencer votre entraînement.
              </p>
            </div>

            <Badge
              variant="secondary"
              className="w-fit rounded-lg bg-white px-3 py-2 text-slate-600"
            >
              {filteredClients.length} résultat
              {filteredClients.length > 1 ? "s" : ""}
            </Badge>
          </div>

          {/* SEARCH */}
          <div className="relative max-w-xl">
            <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />

            <Input
              placeholder="Rechercher un client, un secteur..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-12 rounded-xl border-slate-200 bg-white pl-11 shadow-sm focus-visible:ring-blue-500"
            />

            {searchQuery && (
              <button
                onClick={() => setSearchQuery("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* CLIENT CARDS */}
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">

            {filteredClients.map((client) => (
              <Card
                key={client.id}
                className="group overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition-all duration-200 hover:-translate-y-1 hover:border-blue-200 hover:shadow-lg hover:shadow-blue-900/5"
              >
                <CardContent className="flex h-full flex-col p-5">

                  <div className="mb-5 flex items-start justify-between gap-3">
                    <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-50 ring-1 ring-slate-100 transition-colors group-hover:bg-blue-50">
                      {client.logo ? (
                        <span className="text-3xl">{client.logo}</span>
                      ) : (
                        <Building2 className="h-6 w-6 text-slate-400 transition-colors group-hover:text-blue-600" />
                      )}
                    </div>

                    <Badge
                      variant="outline"
                      className="max-w-[65%] rounded-lg border-slate-200 bg-slate-50 px-2.5 py-1 text-right text-xs font-medium text-slate-600"
                    >
                      {client.sector}
                    </Badge>
                  </div>

                  <h4 className="text-lg font-bold tracking-tight text-slate-900">
                    {client.name}
                  </h4>

                  <p className="mt-2 flex-1 text-sm leading-6 text-slate-500">
                    {client.description}
                  </p>

                  <div className="mt-5 border-t border-slate-100 pt-4">
                    <Button
                      variant="outline"
                      onClick={() => handleSimulate(client.id)}
                      className="h-10 w-full justify-between rounded-xl border-slate-200 bg-white text-slate-700 transition-all hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700"
                    >
                      <span>Simuler un rendez-vous</span>
                      <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                    </Button>
                  </div>

                </CardContent>
              </Card>
            ))}

          </div>

          {/* EMPTY STATE */}
          {filteredClients.length === 0 && (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-16 text-center">
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100">
                <Search className="h-5 w-5 text-slate-400" />
              </div>

              <h4 className="font-semibold text-slate-800">
                Aucun client trouvé
              </h4>

              <p className="mt-1 text-sm text-slate-500">
                Aucun résultat pour « {searchQuery} ».
              </p>

              <Button
                variant="outline"
                onClick={() => setSearchQuery("")}
                className="mt-4 rounded-xl"
              >
                Réinitialiser la recherche
              </Button>
            </div>
          )}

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
