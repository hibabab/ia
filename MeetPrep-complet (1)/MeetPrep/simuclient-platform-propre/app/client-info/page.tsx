"use client"

import { useRouter, useSearchParams } from "next/navigation"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"

// ==============================
// DONNÉES CLIENTS
// ==============================

const clientsData = {
  millesimal: {
    name: "MILLÉSIMA",
    sector: "4634Z – commerce de gros (commerce interentreprises) de boissons",
    logo: "",
    products:
      "Vente en ligne de grands vins et champagnes fins (grands crus classés, vins primeurs), achat direct auprès des propriétés, environ 2,5 millions de bouteilles stockées. Fiches produits détaillées (dégustation, millésimes, notes presse), formats rares via la 'Bibliothèque impériale'. Services : conseils œnologiques (7 conseillers), coffrets cadeaux d'affaires sur mesure, événements de dégustation 'Panorama'.",
    clients: [],
    actualites: [
      "Collaboration avec Novalys Conseil (2022-2023) : intégration IA pour prédiction des ventes et tarification dynamique, portée : 234 000 références produits, 15 000 clients dans 18 pays. Résultat : amélioration gestion des stocks, hausse CA (~70 M€).",
      "Lancement en 2023 d'une gamme de spiritueux haut de gamme (~175 références), avec objectif de diversification.",
      "Ouverture d'une nouvelle boutique à New York (Upper East Side) en février 2024 (1257 2nd Avenue, 5200 sqft).",
    ],
    ca: "≈55 M€ (exercice 2023)",
    effectif: "68 (2023)",
    localisation: [
      "Siège : Bordeaux (87 quai de Paludate)",
      "USA : Boutique à New York (1257 2nd Avenue, Upper East Side)",
      "France : Saint-Tropez, Millésima La Plage au Cap Ferret",
    ],
    linkedin: [
      "https://www.linkedin.com/in/hortense-bernard-3026519",
      "https://www.linkedin.com/in/philippinedunoyer",
    ],
    historique:
      "Depuis 2022, collaboration avec Novalys Conseil sur des projets IA (prédiction des ventes, tarification dynamique), portant sur 234 000 références produits et 15 000 clients dans 18 pays. Objectif : optimisation des stocks et augmentation du CA. Projet d'une durée d'environ 18 mois, résultats positifs et perspectives de poursuite.",
    concurrents: [
      "SQLI (refonte e-commerce avec architecture headless, ReactJS + Spring Boot, performance site web)",
      "Sensefuel (moteur de recherche intelligent basé sur IA pour conversion e-commerce)",
    ],
  },

  altyn: {
    name: "ALTYN",
    sector:
      "Énergie et climat, transition énergétique, environnementale et numérique des bâtiments et des territoires",
    logo: "",
    products:
      "Conseil, ingénierie, services et travaux liés à la transition énergétique, environnementale et numérique des bâtiments et des territoires. Contrats de Performance Énergétique (CPE), audits énergétiques, gestion et maintenance des systèmes énergétiques, assistance à maîtrise d'ouvrage BIM, conseil en stratégie BIM et de BIM & CIM Management, synthèse BIM, réhabilitation lourde, d'extension et de surélévation tous corps d'état, commissionnement ou rétro-commissionnement, mise au point (GTB et CVC), exploitation avec garanties de performance, Energy Management, intégration de systèmes digitaux liés à la performance énergétique et environnementale des bâtiments.",
    clients: [
      "Sarthe Habitat",
      "Jardineries TRUFFAUT",
      "Habitat 44",
      "USH Pays-de-la-Loire",
      "Université Paris 8",
      "7 bailleurs sociaux de la région Pays de la Loire",
    ],
    actualites: [
      "Inauguration de la résidence Georges Gauthier avec Sarthe Habitat (1er IMH en Europe réhabilité selon la démarche EnergieSprong)",
      "Accompagnement de TRUFFAUT pour la gestion technique des bâtiments",
      "Réhabilitation de la résidence Bois Rochefort à Guérande avec Habitat 44 et l'USH Pays-de-la-Loire",
      "Livraison de la première réhabilitation énergétique sur une université française selon la démarche EnergieSprong à l'Université Paris 8",
    ],
    ca: "Croissance de +68% confirmée (en 2024)",
    effectif: "Recrutement de 250 personnes en CDI (annoncé en 2023)",
    localisation: ["France (Île-de-France, Grand Ouest)"],
    linkedin: [
      "Sophie LAPIERRE (Directrice communication & marketing - Directrice responsabilité sociétale des entreprises)",
    ],
    historique: "Non mentionné",
    concurrents: ["Non mentionné"],
  },

  bouygues: {
    name: "Bouygues Telecom",
    sector: "Télécommunications",
    logo: "",
    products:
      "Forfaits mobiles, offres internet (Bbox fibre, 5G box), téléphones, accessoires pour téléphones, services pour professionnels (forfaits mobiles pro, Box Pro Evolutive, standard téléphonique, cybersécurité)",
    clients: [
      "Samsung",
      "Apple",
      "Xiaomi",
      "Honor",
      "Google Pixel",
      "Deezer",
      "L'atelier de Roxane",
    ],
    actualites: [
      "Promotion des Samsung Galaxy Z Fold/Flip",
      "Lancement de l'iPhone 16",
      "Offre B&YOU Pure Fibre",
      "Nouvelle Box Wifi 7",
      "Forfait voyage 100% eSIM",
      "Kids Watch TCL MT46",
    ],
    ca: "Non mentionné",
    effectif: "10 000 conseillers et 500 boutiques",
    localisation: ["France"],
    linkedin: ["William Boutet"],
    historique: "Non mentionné",
    concurrents: ["Non mentionné"],
  },

  bpi: {
    name: "BPI France",
    sector: "Banque publique d'investissement",
    logo: "",
    products:
      "Financement (trésorerie, actifs, immatériel, projets, innovation, export, garantie), Investissement (Capital Innovation, Capital Développement, Fonds de Fonds), Conseil (Formation, Mise en réseau, Accélération), accompagnement à la création d'entreprise, soutien à l'innovation, développement à l'international",
    clients: [
      "Entreprises (TPE, PME, ETI, grandes entreprises, startups)",
      "partenaires bancaires",
      "régions",
      "réseaux d'accompagnement",
      "investisseurs institutionnels",
      "CMA CGM",
      "La France Mutualiste",
      "Compagnie Léa Nature",
      "Groupe Berdoues Parfums et Cosmétiques",
      "MagREEsource",
      "Spiko",
      "Elis",
      "Verkor",
    ],
    actualites: [
      "Plan Industrie, Plan Climat, Plan Tech",
      "Soutien aux secteurs stratégiques (Santé, Cybersécurité, Défense, French Touch)",
      "Développement de l'écosystème IA",
      "Accompagnement de la transition écologique des entreprises",
    ],
    ca: "En 2023, Bpifrance a injecté 63 milliards d'euros dans le financement de l'économie française",
    effectif: "Plus de 3 000 collaborateurs",
    localisation: ["France (50 implantations régionales)"],
    linkedin: [
      "Nicolas Parpex (Directeur French Touch Capital)",
      "Delphine Le Mintier-Jonglez (Directrice d'investissements senior Mode & Luxe)",
      "Damien d'Houdain (Directeur d'investissements senior)",
      "Malik Adouani (Directeur d'investissements)",
      "Julie Momas (Directrice de participations)",
      "Alexandre Poisson (Chargé d'investissements senior)",
      "Marie-Léa Higoa (Chargée d'investissements junior)",
      "Yona Panazol (Chargée de mission senior plan French Touch)",
      "Albane Zelmar (Chargée de suivi portefeuille et pilotage financier)",
      "Sania Kahlouche (Assistante de direction)",
    ],
    historique: "Non mentionnée",
    concurrents: [
      "Non applicable (Bpifrance est une banque publique d'investissement, pas un projet)",
    ],
  },

  distalmotion: {
    name: "Distalmotion",
    sector: "Chirurgie robotique",
    logo: "",
    products: "Système de chirurgie robotique DEXTER®",
    clients: [
      "Hôpitaux",
      "chirurgiens",
      "centres d'enseignement experts",
      "King's Health Partners",
      "CHUV Lausanne",
    ],
    actualites: [
      "Participation à divers congrès et événements (Society of Robotic Surgery, American Hernia Society, EAU - Robotic Surgery Section, etc.)",
    ],
    ca: "Non mentionné",
    effectif: "Plus de 150 employés",
    localisation: ["Lausanne, Suisse"],
    linkedin: ["Non mentionné"],
    historique: "Non mentionné",
    concurrents: ["Non mentionné"],
  },

  loreal: {
    name: "L'Oréal",
    sector: "Vente de vins et spiritueux",
    logo: "",
    products:
      "Vins grands crus classés, champagnes, vins en primeurs, vins du monde, spiritueux (Whisky, Rhum, Cognac, Armagnac, Tequila, etc.)",
    clients: [
      "Non mentionné explicitement, mais travaille avec de nombreux domaines et châteaux prestigieux (e.g., Château Margaux, Château Lafite Rothschild, Dom Pérignon, etc.)",
    ],
    actualites: [
      "Primeurs 2024 (Bordeaux, Bourgogne, Vallée du Rhône, Alsace)",
      "Offre de magnum offert dès 400€ d'achats",
    ],
    ca: "Non mentionné",
    effectif: "Non mentionné",
    localisation: ["Chais à Bordeaux"],
    linkedin: ["Non mentionné"],
    historique: "Non mentionnée",
    concurrents: [
      "Non pertinent, car il s'agit d'un site de vente de vins, pas d'un projet impliquant Novalys Conseil.",
    ],
  },
}

// ==============================
// TYPES DE RENDEZ-VOUS
// ==============================

const meetingTypes = {
  decouverte: { name: "Découverte" },
  presentation: { name: "Présentation" },
  negociation: { name: "Négociation" },
  crise: { name: "Gestion de crise" },
  suivi: { name: "Suivi projet" },
  comite: { name: "Comité de décision" },
}

// ==============================
// COMPOSANT
// ==============================

export default function ClientInfo() {
  const router = useRouter()
  const searchParams = useSearchParams()

  const clientId = searchParams.get("client") ?? ""
  const meetingTypeId = searchParams.get("type") ?? ""

  const client = clientsData[clientId as keyof typeof clientsData]
  const meetingType =
    meetingTypes[meetingTypeId as keyof typeof meetingTypes]

  const handleLaunchSimulation = () => {
    if (!client || !meetingType) return

    router.push(
      `/simulate?client=${encodeURIComponent(clientId)}&type=${encodeURIComponent(meetingTypeId)}`
    )
  }

  if (!client || !meetingType) {
    return (
      <div className="min-h-screen bg-[#F6F8FC] flex items-center justify-center px-5">
        <Card className="w-full max-w-md rounded-2xl">
          <CardContent className="flex flex-col items-center gap-4 p-6 text-center">
            <h2 className="text-xl font-bold">
              Fiche client introuvable
            </h2>

            <p className="text-sm text-slate-500">
              Le client ou le type de rendez-vous est invalide.
            </p>

            <Button onClick={() => router.push("/")}>
              Retour à l'accueil
            </Button>
          </CardContent>
        </Card>
      </div>
    )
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
  Retour
</Button>

            <div className="hidden h-8 w-px bg-slate-200 sm:block" />

            <div>
              <h1 className="text-base font-bold tracking-tight">
                Fiche client
              </h1>

              <p className="hidden text-xs text-slate-500 sm:block">
                Préparation du rendez-vous
              </p>
            </div>
          </div>

          <Button
            onClick={handleLaunchSimulation}
            className="h-10 rounded-xl bg-blue-600 px-4 text-white hover:bg-blue-700"
          >
           
            <span className="hidden sm:inline">
              Lancer la simulation
            </span>

            <span className="sm:hidden">
              Lancer
            </span>
          </Button>

        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-7 px-5 py-8 lg:px-8 lg:py-10">

        {/* INTRO */}
        <section className="relative overflow-hidden rounded-3xl border border-slate-200 bg-[#E5F0F8] px-6 py-7 sm:px-9 sm:py-9">

          <div className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full border border-blue-200/50" />

          <div className="pointer-events-none absolute right-0 top-10 h-40 w-40 rounded-full bg-blue-300/20 blur-3xl" />

          <div className="relative z-10 flex flex-col justify-between gap-5 sm:flex-row sm:items-center">

            <div className="flex items-start gap-4">


              <div className="space-y-2">

                <Badge className="border border-blue-200 bg-white/70 text-blue-700 hover:bg-white/70">
                  Préparation commerciale
                </Badge>

                <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
                  {client.name}
                </h2>

                <p className="max-w-2xl text-sm leading-6 text-slate-600">
                  {client.sector}
                </p>

                <div className="flex flex-wrap gap-2 pt-1">
                  <Badge className="border-0 bg-blue-600 text-white hover:bg-blue-600">
                    {meetingType.name}
                  </Badge>

                  <Badge
                    variant="outline"
                    className="border-blue-200 bg-white/60 text-slate-600"
                  >
                    Fiche de préparation
                  </Badge>
                </div>

              </div>
            </div>

            <Button
              onClick={handleLaunchSimulation}
              className="h-12 rounded-xl bg-blue-600 px-6 font-semibold text-white shadow-sm hover:bg-blue-700"
            >
            
              Démarrer
            </Button>

          </div>
        </section>

        {/* CONTENT */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">

          {/* MAIN */}
          <div className="space-y-5 lg:col-span-2">

            {/* OVERVIEW */}
            <Card className="rounded-2xl border border-slate-200 bg-white shadow-sm">
              <CardHeader className="pb-3">
                <CardTitle className="text-base">
                  Présentation de l'entreprise
                </CardTitle>
              </CardHeader>

              <CardContent className="space-y-5">
                <div>
                  <p className="mb-2 text-sm font-semibold text-slate-800">
                    Secteur d'activité
                  </p>

                  <p className="text-sm leading-6 text-slate-600">
                    {client.sector}
                  </p>
                </div>

                <div className="border-t border-slate-100 pt-4">
                  <p className="mb-2 text-sm font-semibold text-slate-800">
                    Produits & Services
                  </p>

                  <p className="text-sm leading-7 text-slate-600">
                    {client.products}
                  </p>
                </div>
              </CardContent>
            </Card>

            {/* NEWS */}
            {client.actualites.length > 0 && (
              <Card className="rounded-2xl border border-slate-200 bg-white shadow-sm">
                <CardHeader className="pb-3">
                  <CardTitle className="text-base">
                    Actualités & projets
                  </CardTitle>
                </CardHeader>

                <CardContent className="space-y-3">
                  {client.actualites.map((actualite, index) => (
                    <div
                      key={index}
                      className="flex items-start gap-3 rounded-xl bg-slate-50 p-3.5"
                    >
                      <div className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-blue-500" />

                      <p className="text-sm leading-6 text-slate-600">
                        {actualite}
                      </p>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}

            {/* CLIENTS */}
            {client.clients.length > 0 && (
              <Card className="rounded-2xl border border-slate-200 bg-white shadow-sm">
                <CardHeader className="pb-3">
                  <CardTitle className="text-base">
                    Clients & partenaires
                  </CardTitle>
                </CardHeader>

                <CardContent>
                  <div className="flex flex-wrap gap-2">
                    {client.clients.map((name, index) => (
                      <Badge
                        key={index}
                        variant="outline"
                        className="rounded-lg border-slate-200 bg-slate-50 px-3 py-1.5 text-slate-600"
                      >
                        {name}
                      </Badge>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* HISTORY */}
            {client.historique !== "Non mentionné" &&
              client.historique !== "Non mentionnée" && (
                <Card className="rounded-2xl border border-blue-200 bg-white shadow-sm">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base">
                      Relation avec Novalys Conseil
                    </CardTitle>
                  </CardHeader>

                  <CardContent>
                    <div className="rounded-xl bg-blue-50 p-4">
                      <p className="text-sm leading-7 text-slate-700">
                        {client.historique}
                      </p>
                    </div>
                  </CardContent>
                </Card>
              )}

          </div>

          {/* SIDEBAR */}
          <aside className="space-y-5">

            {/* KEY METRICS */}
            <Card className="rounded-2xl border border-slate-200 bg-white shadow-sm">
              <CardHeader className="pb-3">
                <CardTitle className="text-base">
                  Informations clés
                </CardTitle>
              </CardHeader>

              <CardContent className="space-y-4">

                <div className="flex items-start gap-3 rounded-xl bg-slate-50 p-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-100 text-blue-600">
                    €
                  </div>

                  <div>
                    <p className="text-xs text-slate-500">
                      Chiffre d'affaires
                    </p>

                    <p className="mt-1 text-sm font-semibold text-slate-800">
                      {client.ca}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 rounded-xl bg-slate-50 p-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-100 text-blue-600">
                    <span className="text-sm font-bold">#</span>
                  </div>

                  <div>
                    <p className="text-xs text-slate-500">
                      Effectif
                    </p>

                    <p className="mt-1 text-sm font-semibold text-slate-800">
                      {client.effectif}
                    </p>
                  </div>
                </div>

              </CardContent>
            </Card>

            {/* LOCATION */}
            <Card className="rounded-2xl border border-slate-200 bg-white shadow-sm">
              <CardHeader className="pb-3">
                <CardTitle className="text-base">
                  Localisation
                </CardTitle>
              </CardHeader>

              <CardContent className="space-y-3">
                {client.localisation.map((location, index) => (
                  <div key={index} className="flex items-start gap-2">
                    <div className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-blue-500" />

                    <p className="text-sm leading-6 text-slate-600">
                      {location}
                    </p>
                  </div>
                ))}
              </CardContent>
            </Card>

            {/* CONTACTS */}
            {client.linkedin.length > 0 &&
              client.linkedin[0] !== "Non mentionné" && (
                <Card className="rounded-2xl border border-slate-200 bg-white shadow-sm">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base">
                      Contacts
                    </CardTitle>
                  </CardHeader>

                  <CardContent className="space-y-3">
                    {client.linkedin.map((contact, index) => (
                      <div key={index} className="text-sm">
                        {contact.startsWith("http") ? (
                          <a
                            href={contact}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-blue-600 hover:underline"
                          >
                            Profil LinkedIn ↗
                          </a>
                        ) : (
                          <p className="leading-6 text-slate-600">
                            {contact}
                          </p>
                        )}
                      </div>
                    ))}
                  </CardContent>
                </Card>
              )}

            {/* COMPETITORS */}
            {client.concurrents.length > 0 &&
              client.concurrents[0] !== "Non mentionné" &&
              !client.concurrents[0].includes("Non applicable") && (
                <Card className="rounded-2xl border border-slate-200 bg-white shadow-sm">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base">
                      Concurrents
                    </CardTitle>
                  </CardHeader>

                  <CardContent className="space-y-2">
                    {client.concurrents.map((competitor, index) => (
                      <div
                        key={index}
                        className="rounded-xl bg-slate-50 p-3 text-sm leading-6 text-slate-600"
                      >
                        {competitor}
                      </div>
                    ))}
                  </CardContent>
                </Card>
              )}

            {/* SIMULATION TIPS */}
            <Card className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="bg-[#E5F0F8] p-4">
                <h3 className="font-semibold text-slate-900">
                  Préparez votre rendez-vous
                </h3>

                <p className="mt-1 text-sm leading-6 text-slate-600">
                  Gardez ces points en tête pendant votre simulation.
                </p>
              </div>

              <CardContent className="space-y-3 p-4">
                {[
                  "Renseignez-vous sur l'entreprise et ses enjeux.",
                  "Identifiez les besoins potentiels du client.",
                  "Adaptez votre argumentation à son secteur.",
                  "Préparez-vous aux objections.",
                ].map((tip, index) => (
                  <div key={index} className="flex items-start gap-2">
                    <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-100 text-xs font-semibold text-blue-700">
                      {index + 1}
                    </div>

                    <p className="text-sm leading-6 text-slate-600">
                      {tip}
                    </p>
                  </div>
                ))}
              </CardContent>
            </Card>

          </aside>
        </div>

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