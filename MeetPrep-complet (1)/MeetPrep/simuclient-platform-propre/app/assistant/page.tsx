
"use client"

import { useState, useEffect, useRef } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import {
  ArrowLeft,
  Bot,
  Brain,
  Play,
  RotateCcw,
  Send,
  Sparkles,
  User,
  MessageSquare,
  Lightbulb,
  ChevronRight,
  Building2,
  WandSparkles,
  X,
} from "lucide-react"

interface ChatMessage {
  id: number
  type: "user" | "ai"
  content: string
  timestamp: Date
}

const SUGGESTIONS = [
  {
    icon: "",
    title: "Découverte client",
    hint: "Techniques d'écoute",
    prompt: "Comment améliorer ma technique de découverte client ?",
  },
  {
    icon: "",
    title: "Objections MILLÉSIMAL",
    hint: "Vente de vin en ligne",
    prompt: "Quelles objections puis-je rencontrer avec MILLÉSIMAL ?",
  },
  {
    icon: "",
    title: "Négocier avec BPI France",
    hint: "Secteur public",
    prompt: "Comment négocier avec BPI France ?",
  },
  {
    icon: "",
    title: "Présenter à L'Oréal",
    hint: "Cosmétique",
    prompt: "Conseils pour présenter à L'Oréal ?",
  },
  {
    icon: "",
    title: "Gestion de crise",
    hint: "Client mécontent",
    prompt: "Quelles sont les meilleures pratiques pour gérer une crise client ?",
  },
  {
    icon: "",
    title: "Préparer ma simulation",
    hint: "Avant de démarrer",
    prompt: "Comment me préparer pour ma prochaine simulation ?",
  },
]

export default function Assistant() {
  const router = useRouter()

  const [user, setUser] = useState<any>(null)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [inputMessage, setInputMessage] = useState("")
  const [isTyping, setIsTyping] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const messagesRef = useRef<ChatMessage[]>([])
  const bottomRef = useRef<HTMLDivElement>(null)

  // USER
  useEffect(() => {
    try {
      const saved = localStorage.getItem("user")
      const userData = saved
        ? JSON.parse(saved)
        : { name: "Test", email: "", role: "Manager" }

      setUser(userData)
    } catch {
      setUser({ name: "Test", email: "", role: "Manager" })
    }
  }, [])

  // AUTO SCROLL
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [messages, isTyping])

  // ADD MESSAGE
  const addMessage = (type: "user" | "ai", content: string) => {
    const message: ChatMessage = {
      id: messagesRef.current.length + 1,
      type,
      content,
      timestamp: new Date(),
    }

    messagesRef.current = [...messagesRef.current, message]
    setMessages(messagesRef.current)
  }

  // SEND MESSAGE
  const sendMessage = async (override?: string) => {
    const text = (override ?? inputMessage).trim()

    if (!text || isTyping) return

    setError(null)
    setInputMessage("")

    addMessage("user", text)
    setIsTyping(true)

    try {
      const res = await fetch("/api/assistant", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          userName: user?.name,
          messages: messagesRef.current.map((m) => ({
            type: m.type,
            content: m.content,
          })),
        }),
      })

      const data = await res.json().catch(() => ({}))

      if (!res.ok) {
        throw new Error(
          data?.error || `Erreur du serveur (HTTP ${res.status})`
        )
      }

      addMessage("ai", data.text || "Je n'ai pas pu générer de réponse.")
    } catch (e: any) {
      setError(
        e?.message || "Impossible de contacter l'assistant."
      )
    } finally {
      setIsTyping(false)
    }
  }

  // RESET
  const resetConversation = () => {
    messagesRef.current = []
    setMessages([])
    setError(null)
    setInputMessage("")
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-[#F6F8FC] flex items-center justify-center">
        <div className="h-12 w-12 animate-spin rounded-full border-4 border-blue-100 border-t-blue-600" />
      </div>
    )
  }

  const firstName = (user.name || "").split(" ")[0]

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
                <Bot className="h-5 w-5" />
              </div>

              <div>
                <h1 className="text-base font-bold tracking-tight">
                  Assistant IA
                </h1>

                <p className="hidden text-xs text-slate-500 sm:block">
                  Votre coach commercial personnel
                </p>
              </div>

            </div>
          </div>

          <div className="flex items-center gap-2">

            <Badge className="border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-50">
              <span className="mr-2 h-2 w-2 rounded-full bg-emerald-500" />
              En ligne
            </Badge>

            <div className="hidden items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-2 sm:flex">
              <div className="flex h-7 w-7 items-center justify-center rounded-full bg-blue-100 text-blue-700">
                <User className="h-4 w-4" />
              </div>

              <span className="text-sm font-medium text-slate-700">
                Manager
              </span>
            </div>

          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-8 px-5 py-8 lg:px-8 lg:py-10">

        {/* INTRO */}
        <section className="relative overflow-hidden rounded-3xl border border-slate-200 bg-[#E5F0F8] px-6 py-8 sm:px-9 sm:py-10">

          {/* DECORATION */}
          <div className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full border border-blue-200/50" />
          <div className="pointer-events-none absolute -right-10 -top-14 h-52 w-52 rounded-full border border-blue-200/40" />
          <div className="pointer-events-none absolute right-12 top-12 h-24 w-24 rounded-full bg-blue-300/20 blur-2xl" />

          <div className="relative z-10 flex flex-col justify-between gap-5 md:flex-row md:items-end">

            <div className="space-y-3">

              <Badge className="border border-blue-200 bg-white/70 text-blue-700 hover:bg-white/70">
                <Sparkles className="mr-1.5 h-3.5 w-3.5" />
                Coaching intelligent
              </Badge>

              <h2 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
                Votre coach{" "}
                <span className="text-blue-600">commercial IA</span>
              </h2>

              <p className="max-w-2xl text-sm leading-6 text-slate-600 sm:text-base">
                Préparez vos rendez-vous, améliorez vos techniques de vente
                et apprenez à gérer les objections grâce à votre assistant intelligent.
              </p>

            </div>

            <Button
              variant="outline"
              onClick={resetConversation}
              disabled={messages.length === 0 && !error}
              className="h-11 w-fit shrink-0 rounded-xl border-blue-200 bg-white/80 text-slate-700 hover:bg-white"
            >
              <RotateCcw className="mr-2 h-4 w-4" />
              Nouvelle conversation
            </Button>

          </div>
        </section>

        {/* MAIN CONTENT */}
        <div className="grid gap-6 lg:grid-cols-4">

          {/* LEFT SIDEBAR */}
          <aside className="space-y-5 lg:col-span-1">

            {/* SUGGESTIONS */}
            <Card className="rounded-2xl border border-slate-200 bg-white shadow-sm">

              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                    <Lightbulb className="h-4 w-4" />
                  </div>
                  Suggestions
                </CardTitle>
              </CardHeader>

              <CardContent className="space-y-2">

                {SUGGESTIONS.map((s) => (
                  <button
                    key={s.title}
                    type="button"
                    disabled={isTyping}
                    onClick={() => sendMessage(s.prompt)}
                    className="group flex w-full items-center gap-3 rounded-xl border border-slate-100 bg-white p-3 text-left transition-all hover:border-blue-200 hover:bg-blue-50/50 hover:shadow-sm disabled:opacity-50"
                  >

                  
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-slate-800">
                        {s.title}
                      </p>

                      <p className="truncate text-xs text-slate-500">
                        {s.hint}
                      </p>
                    </div>

                    <ChevronRight className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-1 group-hover:text-blue-600" />

                  </button>
                ))}

              </CardContent>
            </Card>

            {/* SIMULATION CARD */}
            <Card className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">

              <div className="bg-[#E5F0F8] p-5">

                <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-blue-600 text-white">
                  <Building2 className="h-5 w-5" />
                </div>

                <h3 className="font-bold text-slate-900">
                  Prêt à pratiquer ?
                </h3>

                <p className="mt-2 text-sm leading-6 text-slate-600">
                  Mettez vos conseils en pratique lors d'une simulation avec un client IA.
                </p>

              </div>

              <CardContent className="p-4">

                <Button
                  onClick={() => router.push("/")}
                  className="h-11 w-full rounded-xl bg-blue-600 font-semibold text-white hover:bg-blue-700"
                >
                  <Play className="mr-2 h-4 w-4" />
                  Lancer une simulation
                </Button>

              </CardContent>
            </Card>

          </aside>

          {/* CHAT */}
          <Card className="flex min-h-[650px] flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm lg:col-span-3">

            {/* CHAT HEADER */}
            <CardHeader className="border-b border-slate-100 bg-white px-5 py-5 sm:px-6">

              <div className="flex items-center justify-between gap-3">

                <div className="flex items-center gap-3">

                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm shadow-blue-600/20">
                    <Bot className="h-5 w-5" />
                  </div>

                  <div>
                    <CardTitle className="text-base">
                      Assistant IA SimuClient
                    </CardTitle>

                    <p className="mt-1 text-xs text-slate-500">
                      Spécialisé en accompagnement commercial
                    </p>
                  </div>

                </div>

                <Badge
                  variant="secondary"
                  className="hidden rounded-lg bg-blue-50 text-blue-700 sm:inline-flex"
                >
                  <Sparkles className="mr-1.5 h-3.5 w-3.5" />
                  IA
                </Badge>

              </div>
            </CardHeader>

            {/* CHAT BODY */}
            <CardContent className="flex flex-1 flex-col p-4 sm:p-5">

              <div className="mb-4 flex-1 overflow-y-auto rounded-2xl border border-slate-100 bg-[#F6F8FC] p-4 sm:p-5">

                {/* EMPTY STATE */}
                {messages.length === 0 && (
                  <div className="flex min-h-[420px] flex-col items-center justify-center py-6 text-center">

                    <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-600 text-white shadow-lg shadow-blue-600/20">
                      <Brain className="h-8 w-8" />
                    </div>

                    <h3 className="mb-2 text-lg font-bold text-slate-900">
                      Bonjour {firstName} !
                    </h3>

                    <p className="mb-7 max-w-md text-sm leading-6 text-slate-500">
                      Je vous aide à préparer vos réunions clients et à progresser
                      en négociation. Choisissez une suggestion ou posez votre question.
                    </p>

                    {/* QUICK SUGGESTIONS */}
                    <div className="grid w-full max-w-xl grid-cols-1 gap-3 sm:grid-cols-2">

                      {SUGGESTIONS.slice(0, 4).map((s) => (
                        <button
                          key={s.title}
                          type="button"
                          disabled={isTyping}
                          onClick={() => sendMessage(s.prompt)}
                          className="rounded-xl border border-slate-200 bg-white p-4 text-left transition-all hover:border-blue-200 hover:bg-blue-50/50 hover:shadow-sm disabled:opacity-50"
                        >
                          <div className="mb-1 text-sm font-semibold text-slate-800">
                            {s.icon} {s.title}
                          </div>

                          <p className="text-xs text-slate-500">
                            {s.hint}
                          </p>
                        </button>
                      ))}

                    </div>
                  </div>
                )}

                {/* MESSAGES */}
                {messages.map((message) => (
                  <div
                    key={message.id}
                    className={`mb-5 flex ${
                      message.type === "user"
                        ? "justify-end"
                        : "justify-start"
                    }`}
                  >

                    <div
                      className={`flex max-w-[90%] items-start gap-2 sm:max-w-[80%] ${
                        message.type === "user"
                          ? "flex-row-reverse"
                          : ""
                      }`}
                    >

                      {/* AVATAR */}
                      <div
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                          message.type === "user"
                            ? "bg-blue-100 text-blue-700"
                            : "bg-blue-600 text-white"
                        }`}
                      >
                        {message.type === "user" ? (
                          <User className="h-4 w-4" />
                        ) : (
                          <Bot className="h-4 w-4" />
                        )}
                      </div>

                      {/* MESSAGE */}
                      <div
                        className={`rounded-2xl px-4 py-3 ${
                          message.type === "user"
                            ? "rounded-tr-sm bg-blue-600 text-white"
                            : "rounded-tl-sm border border-slate-200 bg-white text-slate-800 shadow-sm"
                        }`}
                      >

                        <p className="whitespace-pre-wrap text-sm leading-7">
                          {message.content}
                        </p>

                        <p
                          className={`mt-2 text-[11px] ${
                            message.type === "user"
                              ? "text-blue-100"
                              : "text-slate-400"
                          }`}
                        >
                          {message.timestamp.toLocaleTimeString("fr-FR", {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </p>

                      </div>
                    </div>
                  </div>
                ))}

                {/* TYPING INDICATOR */}
                {isTyping && (
                  <div className="mb-5 flex justify-start">

                    <div className="flex items-start gap-2">

                      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-white">
                        <Bot className="h-4 w-4" />
                      </div>

                      <div className="rounded-2xl rounded-tl-sm border border-slate-200 bg-white px-4 py-3 shadow-sm">

                        <div className="flex items-center gap-1">
                          <span className="h-2 w-2 animate-bounce rounded-full bg-blue-400" />
                          <span className="h-2 w-2 animate-bounce rounded-full bg-blue-400 [animation-delay:100ms]" />
                          <span className="h-2 w-2 animate-bounce rounded-full bg-blue-400 [animation-delay:200ms]" />
                        </div>

                      </div>
                    </div>
                  </div>
                )}

                <div ref={bottomRef} />

              </div>

              {/* ERROR */}
              {error && (
                <div className="mb-3 flex items-start justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">

                  <p>{error}</p>

                  <button
                    onClick={() => setError(null)}
                    className="shrink-0 rounded-md p-1 hover:bg-red-100"
                  >
                    <X className="h-4 w-4" />
                  </button>

                </div>
              )}

              {/* INPUT */}
              <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm transition focus-within:border-blue-300 focus-within:ring-2 focus-within:ring-blue-100">

                <Input
                  value={inputMessage}
                  onChange={(e) => setInputMessage(e.target.value)}
                  placeholder="Posez votre question..."
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault()
                      sendMessage()
                    }
                  }}
                  disabled={isTyping}
                  className="h-11 flex-1 border-0 bg-transparent shadow-none focus-visible:ring-0"
                />

                <Button
                  onClick={() => sendMessage()}
                  disabled={!inputMessage.trim() || isTyping}
                  className="h-11 w-11 shrink-0 rounded-xl bg-blue-600 p-0 text-white hover:bg-blue-700"
                >
                  {isTyping ? (
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                </Button>

              </div>

              <p className="mt-2 text-center text-xs text-slate-400">
                Assistant IA · Vos réponses sont générées automatiquement
              </p>

            </CardContent>
          </Card>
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
