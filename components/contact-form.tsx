"use client"

import { useState, type FormEvent } from "react"
import { Check, Loader2, Send } from "lucide-react"

type Status = "idle" | "sending" | "success" | "error"

const inputClass =
  "w-full rounded-[10px] border border-white/15 bg-white/[0.06] px-4 py-3 text-[15px] text-white placeholder:text-[#8593ac] outline-none transition-colors duration-150 focus:border-[#2f6fe0] focus:bg-white/[0.09]"

export function ContactForm({ fallbackEmail }: { fallbackEmail: string }) {
  const [status, setStatus] = useState<Status>("idle")
  const [errorMessage, setErrorMessage] = useState("")

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const payload = Object.fromEntries(new FormData(form).entries())

    setStatus("sending")
    setErrorMessage("")

    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
      const result = (await response.json().catch(() => ({}))) as { ok?: boolean; error?: string }

      if (!response.ok || !result.ok) {
        setStatus("error")
        setErrorMessage(result.error ?? "No pudimos enviar tu mensaje. Inténtalo nuevamente.")
        return
      }

      form.reset()
      setStatus("success")
    } catch {
      setStatus("error")
      setErrorMessage("No pudimos enviar tu mensaje. Revisa tu conexión e inténtalo nuevamente.")
    }
  }

  if (status === "success") {
    return (
      <div className="flex w-full flex-col items-start gap-3 rounded-[14px] border border-white/15 bg-white/[0.06] p-6" role="status">
        <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#1656c9] text-white">
          <Check className="h-5 w-5" aria-hidden="true" />
        </span>
        <p className="text-[17px] font-semibold text-white">¡Mensaje enviado!</p>
        <p className="text-[14.5px] leading-[1.55] text-[#b9c5da]">
          Te responderemos con una propuesta en menos de 48 horas.
        </p>
        <button
          type="button"
          onClick={() => setStatus("idle")}
          className="mt-1 text-[14px] font-semibold text-[#cdd8ea] hover:text-white"
        >
          Enviar otro mensaje
        </button>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="flex w-full flex-col gap-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="sr-only" htmlFor="contact-name">Nombre</label>
        <input id="contact-name" name="name" required minLength={2} maxLength={100} placeholder="Nombre" autoComplete="name" className={inputClass} />
        <label className="sr-only" htmlFor="contact-email">Email</label>
        <input id="contact-email" name="email" type="email" required maxLength={200} placeholder="Email" autoComplete="email" className={inputClass} />
      </div>
      <label className="sr-only" htmlFor="contact-company">Empresa o institución</label>
      <input id="contact-company" name="company" maxLength={150} placeholder="Empresa o institución (opcional)" autoComplete="organization" className={inputClass} />
      <label className="sr-only" htmlFor="contact-message">Mensaje</label>
      <textarea
        id="contact-message"
        name="message"
        required
        minLength={10}
        maxLength={5000}
        rows={4}
        placeholder="Cuéntanos qué equipos necesitas, cantidad y plazo"
        className={`${inputClass} resize-y`}
      />
      {/* Honeypot anti-spam field, hidden from people */}
      <div className="hidden" aria-hidden="true">
        <label htmlFor="contact-website">Sitio web</label>
        <input id="contact-website" name="website" tabIndex={-1} autoComplete="off" />
      </div>

      {status === "error" && (
        <p className="text-[14px] text-[#ffb4b4]" role="alert">
          {errorMessage} También puedes escribirnos a{" "}
          <a href={`mailto:${fallbackEmail}`} className="font-semibold underline">
            {fallbackEmail}
          </a>
          .
        </p>
      )}

      <button
        type="submit"
        disabled={status === "sending"}
        className="mt-1 inline-flex items-center justify-center gap-2 self-start rounded-[10px] bg-[#1656c9] px-6 py-3.5 text-[15px] font-semibold text-white shadow-[0_8px_24px_-8px_rgba(22,86,201,0.5)] transition-colors duration-150 hover:bg-[#2f6fe0] disabled:cursor-not-allowed disabled:opacity-70"
      >
        {status === "sending" ? (
          <>
            Enviando…
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          </>
        ) : (
          <>
            Solicitar cotización
            <Send className="h-4 w-4" aria-hidden="true" />
          </>
        )}
      </button>
    </form>
  )
}
