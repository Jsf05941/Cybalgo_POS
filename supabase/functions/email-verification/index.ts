type VerificationPayload = {
  action?: "start" | "verify";
  email?: string;
  code?: string;
  businessName?: string;
  ownerName?: string;
  language?: "fr" | "en" | "es";
};

const corsHeaders = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "authorization, x-client-info, apikey, content-type",
  "access-control-allow-methods": "POST, OPTIONS"
};

const rawSupabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
const supabaseUrl = rawSupabaseUrl.startsWith("http")
  ? rawSupabaseUrl
  : "https://efawjpdzpjvqsuhaqtwk.supabase.co";
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const verificationSecret = Deno.env.get("CYBALGO_EMAIL_VERIFICATION_SECRET") ?? serviceRoleKey;
const resendApiKey = Deno.env.get("RESEND_API_KEY") ?? Deno.env.get("CYBALGO_EMAIL_API_KEY") ?? "";
const emailFrom = Deno.env.get("CYBALGO_EMAIL_FROM") ?? "Cybalgo POS <onboarding@cybalgo.com>";
const devMode = Deno.env.get("CYBALGO_EMAIL_DEV_MODE") === "true";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "content-type": "application/json" }
  });

const normalizeEmail = (value = "") => value.trim().toLowerCase();

const supabaseRest = async (path: string, init: RequestInit = {}) => {
  if (!supabaseUrl || !serviceRoleKey) throw new Error("Supabase backend is not configured.");
  const response = await fetch(`${supabaseUrl}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: serviceRoleKey,
      authorization: `Bearer ${serviceRoleKey}`,
      "content-type": "application/json",
      ...(init.headers ?? {})
    }
  });

  if (!response.ok) throw new Error(await response.text());
  return response;
};

const generateCode = () => String(crypto.getRandomValues(new Uint32Array(1))[0] % 1000000).padStart(6, "0");

const hashCode = async (email: string, code: string) => {
  const bytes = new TextEncoder().encode(`${normalizeEmail(email)}:${code.trim()}:${verificationSecret}`);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest)).map((byte) => byte.toString(16).padStart(2, "0")).join("");
};

const escapeHtml = (value: string) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");

const verificationEmailHtml = (content: {
  businessName: string;
  code: string;
  eyebrow: string;
  title: string;
  intro: string;
  codeLabel: string;
  expiry: string;
  securityTitle: string;
  securityText: string;
  footer: string;
}) => {
  const safeBusinessName = escapeHtml(content.businessName);
  const safeCode = escapeHtml(content.code);

  return `<!doctype html>
<html>
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${escapeHtml(content.title)}</title>
  </head>
  <body style="margin:0;padding:0;background:#f4f0e8;font-family:Arial,Helvetica,sans-serif;color:#10202a;">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">
      ${escapeHtml(content.intro)} ${safeCode}
    </div>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f4f0e8;margin:0;padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:620px;background:#ffffff;border:1px solid #e5d8c6;border-radius:18px;overflow:hidden;box-shadow:0 18px 45px rgba(16,32,42,0.08);">
            <tr>
              <td style="background:#163f35;padding:28px 32px;color:#ffffff;">
                <div style="font-size:13px;letter-spacing:1.8px;text-transform:uppercase;font-weight:700;color:#d8efe5;">Cybalgo POS</div>
                <h1 style="margin:14px 0 0;font-size:28px;line-height:1.2;font-weight:800;color:#ffffff;">${escapeHtml(content.title)}</h1>
              </td>
            </tr>
            <tr>
              <td style="padding:34px 32px 10px;">
                <div style="display:inline-block;background:#f4f0e8;border-radius:999px;padding:8px 12px;font-size:12px;letter-spacing:1.2px;text-transform:uppercase;font-weight:700;color:#51666a;">${escapeHtml(content.eyebrow)}</div>
                <p style="margin:22px 0 0;font-size:16px;line-height:1.7;color:#2f464b;">
                  ${escapeHtml(content.intro)} <strong style="color:#10202a;">${safeBusinessName}</strong>.
                </p>
              </td>
            </tr>
            <tr>
              <td style="padding:22px 32px;">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#fbf8f2;border:1px solid #eadfce;border-radius:16px;">
                  <tr>
                    <td align="center" style="padding:28px 20px;">
                      <div style="font-size:13px;letter-spacing:1.6px;text-transform:uppercase;font-weight:700;color:#607174;">${escapeHtml(content.codeLabel)}</div>
                      <div style="margin:14px 0 10px;font-size:38px;letter-spacing:9px;font-weight:800;color:#163f35;font-family:'Courier New',Courier,monospace;">${safeCode}</div>
                      <div style="font-size:14px;color:#607174;">${escapeHtml(content.expiry)}</div>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td style="padding:4px 32px 34px;">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#eef7f3;border-radius:14px;">
                  <tr>
                    <td style="padding:18px 20px;">
                      <div style="font-size:15px;font-weight:800;color:#163f35;margin-bottom:6px;">${escapeHtml(content.securityTitle)}</div>
                      <div style="font-size:14px;line-height:1.6;color:#40575b;">${escapeHtml(content.securityText)}</div>
                    </td>
                  </tr>
                </table>
                <p style="margin:22px 0 0;font-size:13px;line-height:1.6;color:#7a8789;text-align:center;">
                  ${escapeHtml(content.footer)}
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
};

const emailCopy = (language: VerificationPayload["language"], businessName: string, code: string) => {
  if (language === "en") {
    return {
      subject: "Confirm your Cybalgo POS email",
      text: `Your Cybalgo POS verification code for ${businessName} is ${code}. It expires in 10 minutes. If you did not request this, you can ignore this email.`,
      html: verificationEmailHtml({
        businessName,
        code,
        eyebrow: "Email confirmation",
        title: "Confirm your email",
        intro: "Use this secure code to confirm the email address for",
        codeLabel: "Verification code",
        expiry: "This code expires in 10 minutes.",
        securityTitle: "Security note",
        securityText: "If you did not request this code, you can safely ignore this email. Your Cybalgo POS account will not be activated without the code.",
        footer: "Cybalgo POS helps businesses run checkout, inventory, reporting, and accounting sync."
      })
    };
  }

  if (language === "es") {
    return {
      subject: "Confirma tu email de Cybalgo POS",
      text: `Tu codigo de verificacion Cybalgo POS para ${businessName} es ${code}. Expira en 10 minutos. Si no solicitaste este codigo, puedes ignorar este email.`,
      html: verificationEmailHtml({
        businessName,
        code,
        eyebrow: "Confirmacion email",
        title: "Confirma tu email",
        intro: "Usa este codigo seguro para confirmar el email de",
        codeLabel: "Codigo de verificacion",
        expiry: "Este codigo expira en 10 minutos.",
        securityTitle: "Nota de seguridad",
        securityText: "Si no solicitaste este codigo, puedes ignorar este email. Tu cuenta Cybalgo POS no sera activada sin el codigo.",
        footer: "Cybalgo POS ayuda a empresas con caja, inventario, reportes y sincronizacion contable."
      })
    };
  }

  return {
    subject: "Confirmez votre email Cybalgo POS",
    text: `Votre code de verification Cybalgo POS pour ${businessName} est ${code}. Il expire dans 10 minutes. Si vous n'avez pas demande ce code, vous pouvez ignorer cet email.`,
    html: verificationEmailHtml({
      businessName,
      code,
      eyebrow: "Confirmation email",
      title: "Confirmez votre email",
      intro: "Utilisez ce code securise pour confirmer l'adresse email de",
      codeLabel: "Code de verification",
      expiry: "Ce code expire dans 10 minutes.",
      securityTitle: "Note de securite",
      securityText: "Si vous n'avez pas demande ce code, vous pouvez ignorer cet email. Votre compte Cybalgo POS ne sera pas active sans le code.",
      footer: "Cybalgo POS aide les entreprises a gerer la caisse, le stock, les rapports et la synchronisation comptable."
    })
  };
};

const sendEmail = async (email: string, businessName: string, code: string, language: VerificationPayload["language"]) => {
  if (!resendApiKey) {
    if (devMode) return { sent: false, devCode: code };
    throw new Error("Email delivery is not configured. Add RESEND_API_KEY and CYBALGO_EMAIL_FROM in Supabase secrets.");
  }

  const copy = emailCopy(language, businessName || "Cybalgo POS", code);
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      authorization: `Bearer ${resendApiKey}`,
      "content-type": "application/json"
    },
    body: JSON.stringify({
      from: emailFrom,
      to: [email],
      subject: copy.subject,
      html: copy.html,
      text: copy.text
    })
  });

  if (!response.ok) throw new Error(await response.text());
  return { sent: true };
};

const startVerification = async (payload: VerificationPayload) => {
  const email = normalizeEmail(payload.email);
  if (!email || !email.includes("@")) return json({ ok: false, message: "A valid email is required." }, 400);

  const now = new Date();
  const expiresAt = new Date(now.getTime() + 10 * 60 * 1000);
  const code = generateCode();
  const codeHash = await hashCode(email, code);

  await supabaseRest(`email_verifications?email=eq.${encodeURIComponent(email)}&status=eq.pending`, {
    method: "PATCH",
    body: JSON.stringify({ status: "expired" })
  });

  await supabaseRest("email_verifications", {
    method: "POST",
    headers: { prefer: "return=minimal" },
    body: JSON.stringify({
      email,
      code_hash: codeHash,
      status: "pending",
      expires_at: expiresAt.toISOString()
    })
  });

  const delivery = await sendEmail(email, payload.businessName ?? "Cybalgo POS", code, payload.language);
  return json({
    ok: true,
    sent: delivery.sent,
    expiresAt: expiresAt.toISOString(),
    devCode: "devCode" in delivery ? delivery.devCode : undefined,
    message: delivery.sent ? "Verification code sent." : "Verification code created in development mode."
  });
};

const verifyCode = async (payload: VerificationPayload) => {
  const email = normalizeEmail(payload.email);
  const code = payload.code?.trim() ?? "";
  if (!email || !code) return json({ ok: false, message: "Email and verification code are required." }, 400);

  const response = await supabaseRest(
    `email_verifications?email=eq.${encodeURIComponent(email)}&status=eq.pending&expires_at=gt.${encodeURIComponent(new Date().toISOString())}&select=id,code_hash,attempts&order=created_at.desc&limit=1`
  );
  const rows = (await response.json()) as Array<{ id: string; code_hash: string; attempts: number }>;
  const row = rows[0];
  if (!row) return json({ ok: false, message: "Verification code expired or not found." }, 400);
  if (row.attempts >= 5) {
    await supabaseRest(`email_verifications?id=eq.${encodeURIComponent(row.id)}`, {
      method: "PATCH",
      body: JSON.stringify({ status: "expired" })
    });
    return json({ ok: false, message: "Too many attempts. Request a new code." }, 429);
  }

  const codeHash = await hashCode(email, code);
  if (codeHash !== row.code_hash) {
    await supabaseRest(`email_verifications?id=eq.${encodeURIComponent(row.id)}`, {
      method: "PATCH",
      body: JSON.stringify({ attempts: row.attempts + 1 })
    });
    return json({ ok: false, message: "Invalid verification code." }, 400);
  }

  await supabaseRest(`email_verifications?id=eq.${encodeURIComponent(row.id)}`, {
    method: "PATCH",
    body: JSON.stringify({
      status: "verified",
      verified_at: new Date().toISOString()
    })
  });

  return json({ ok: true, message: "Email verified." });
};

Deno.serve(async (request) => {
  try {
    if (request.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
    if (request.method !== "POST") return json({ ok: false, message: "Method not allowed." }, 405);

    const payload = (await request.json().catch(() => ({}))) as VerificationPayload;
    if (payload.action === "start") return await startVerification(payload);
    if (payload.action === "verify") return await verifyCode(payload);
    return json({ ok: false, message: "Unknown verification action." }, 400);
  } catch (error) {
    console.error(error);
    return json({ ok: false, message: error instanceof Error ? error.message : String(error) }, 500);
  }
});
