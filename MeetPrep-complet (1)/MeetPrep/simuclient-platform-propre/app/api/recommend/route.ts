import { NextRequest, NextResponse } from "next/server"

export const runtime = "nodejs"

const BACKEND = process.env.MEETPREP_API_URL ?? "http://localhost:8000"

export async function POST(req: NextRequest) {
  let body: any
  try { body = await req.json() } catch {
    return NextResponse.json({ error: "Requête invalide." }, { status: 400 })
  }

  const query = body?.query
  if (!query) return NextResponse.json({ error: "Query manquante." }, { status: 400 })

  try {
    // On demande au backend Python (FastAPI) de trouver le meilleur client
    const res = await fetch(`${BACKEND}/recommend`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query }),
    })

    const data = await res.json().catch(() => ({}))
    if (!res.ok) throw new Error(data?.detail || "Erreur backend")

    return NextResponse.json(data)
  } catch (error) {
    // Fallback côté Node : recherche basique
    return NextResponse.json({ error: "Fallback" }, { status: 500 })
  }
}