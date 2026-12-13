import { NextResponse } from "next/server"
import { Resend } from "resend"
import { z } from "zod"

export const runtime = "nodejs"

const contactSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(200),
  company: z.string().trim().max(150).optional().default(""),
  message: z.string().trim().min(10).max(5000),
  // Honeypot: real users never fill this hidden field.
  website: z.string().optional().default(""),
})

type LogLevel = "info" | "warn" | "error"

function log(level: LogLevel, event: string, data: Record<string, unknown> = {}) {
  const entry = JSON.stringify({
    level,
    event,
    scope: "contact",
    timestamp: new Date().toISOString(),
    ...data,
  })
  if (level === "error") console.error(entry)
  else if (level === "warn") console.warn(entry)
  else console.info(entry)
}

export async function POST(request: Request) {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    log("warn", "contact.invalid_body")
    return NextResponse.json({ ok: false, error: "Solicitud inválida." }, { status: 400 })
  }

  const parsed = contactSchema.safeParse(body)
  if (!parsed.success) {
    log("warn", "contact.validation_failed", {
      fields: parsed.error.issues.map((issue) => issue.path.join(".")),
    })
    return NextResponse.json(
      { ok: false, error: "Revisa los datos del formulario." },
      { status: 400 },
    )
  }

  const { name, email, company, message, website } = parsed.data

  if (website) {
    log("warn", "contact.honeypot_triggered")
    // Pretend success so bots don't retry.
    return NextResponse.json({ ok: true })
  }

  const apiKey = process.env.RESEND_API_KEY
  const from = process.env.CONTACT_FROM_EMAIL
  const to = process.env.CONTACT_TO_EMAIL ?? "contacto@rentbyte.cl"

  if (!apiKey || !from) {
    log("error", "contact.missing_config", {
      hasApiKey: Boolean(apiKey),
      hasFrom: Boolean(from),
    })
    return NextResponse.json(
      { ok: false, error: "El servicio de correo no está disponible." },
      { status: 500 },
    )
  }

  const resend = new Resend(apiKey)
  const startedAt = Date.now()

  try {
    const { data, error } = await resend.emails.send({
      from,
      to,
      replyTo: email,
      subject: `Nueva solicitud de cotización - ${company || name}`,
      text: [
        `Nombre: ${name}`,
        `Email: ${email}`,
        `Empresa / institución: ${company || "-"}`,
        "",
        "Mensaje:",
        message,
      ].join("\n"),
    })

    if (error) {
      log("error", "contact.email_failed", {
        provider: "resend",
        to,
        errorName: error.name,
        errorMessage: error.message,
        statusCode: error.statusCode,
        durationMs: Date.now() - startedAt,
      })
      return NextResponse.json(
        { ok: false, error: "No pudimos enviar tu mensaje. Inténtalo nuevamente." },
        { status: 502 },
      )
    }

    log("info", "contact.email_sent", {
      provider: "resend",
      emailId: data?.id,
      to,
      durationMs: Date.now() - startedAt,
    })
    return NextResponse.json({ ok: true })
  } catch (err) {
    log("error", "contact.email_exception", {
      provider: "resend",
      to,
      errorMessage: err instanceof Error ? err.message : String(err),
      durationMs: Date.now() - startedAt,
    })
    return NextResponse.json(
      { ok: false, error: "No pudimos enviar tu mensaje. Inténtalo nuevamente." },
      { status: 500 },
    )
  }
}
