import { NextRequest, NextResponse } from "next/server"

export const runtime = "nodejs"

const BACKEND = process.env.MEETPREP_API_URL ?? "http://localhost:8000"

export async function POST(req: NextRequest) {
  let body: any
  try { body = await req.json() } catch {
    return NextResponse.json({ error: "Requête invalide." }, { status: 400 })
  }

  const messages = Array.isArray(body?.messages)
    ? body.messages
        .slice(-20)
        .filter((m: any) => m && typeof m.content === "string" && m.content.trim())
        .map((m: any) => ({
          speaker: m.type === "user" ? "ai" : "user", // mapping vers Turn FastAPI
          text: m.content.slice(0, 4000),
        }))
    : []

  if (messages.length === 0 || messages[messages.length - 1].speaker !== "ai") {
    return NextResponse.json({ error: "Aucune question à traiter." }, { status: 400 })
  }

  try {
    const res = await fetch(`${BACKEND}/bot`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        meetingType: String(body?.meetingType ?? "").slice(0, 60),
        service: String(body?.service ?? "").slice(0, 200),
        context: String(body?.context ?? "").slice(0, 2000),
        messages,
      }),
      signal: AbortSignal.timeout(60000),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      return NextResponse.json(
        { error: data?.detail || `Erreur backend (HTTP ${res.status}).` },
        { status: 502 },
      )
    }
    return NextResponse.json({ text: data.text ?? "" })
  } catch (e: any) {
    const timedOut = e?.name === "TimeoutError" || e?.name === "AbortError"
    return NextResponse.json(
      { error: timedOut ? "Le chatbot met trop de temps à répondre." : "Backend Python injoignable." },
      { status: 504 },
    )
  }
}