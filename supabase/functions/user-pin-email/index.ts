type PinEmailPayload = {
  email?: string;
  userName?: string;
  businessName?: string;
  pin?: string;
  language?: "fr" | "en" | "es";
};

const corsHeaders = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "authorization, x-client-info, apikey, content-type",
  "access-control-allow-methods": "POST, OPTIONS"
};

const resendApiKey = Deno.env.get("RESEND_API_KEY") ?? Deno.env.get("CYBALGO_EMAIL_API_KEY") ?? "";
const emailFrom = Deno.env.get("CYBALGO_EMAIL_FROM") ?? "Cybalgo POS <onboarding@cybalgo.com>";
const devMode = Deno.env.get("CYBALGO_EMAIL_DEV_MODE") === "true";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "content-type": "application/json" }
  });

const normalizeEmail = (value = "") => value.trim().toLowerCase();

const escapeHtml = (value = "") =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");

const copyFor = (language: PinEmailPayload["language"]) => {
  if (language === "en") {
    return {
      subject: "Your new Cybalgo POS PIN",
      title: "Your PIN was updated",
      intro: "An administrator regenerated your Cybalgo POS access PIN for",
      codeLabel: "New PIN",
      securityTitle: "Security note",
      securityText: "Use this PIN the next time you sign in. If you did not expect this change, contact your administrator before using the account.",
      footer: "Cybalgo POS access message."
    };
  }

  if (language === "es") {
    return {
      subject: "Tu nuevo PIN de Cybalgo POS",
      title: "Tu PIN fue actualizado",
      intro: "Un administrador regenero tu PIN de acceso Cybalgo POS para",
      codeLabel: "Nuevo PIN",
      securityTitle: "Nota de seguridad",
      securityText: "Usa este PIN la proxima vez que inicies sesion. Si no esperabas este cambio, contacta a tu administrador antes de usar la cuenta.",
      footer: "Mensaje de acceso Cybalgo POS."
    };
  }

  return {
    subject: "Votre nouveau PIN Cybalgo POS",
    title: "Votre PIN a ete mis a jour",
    intro: "Un administrateur a regenere votre PIN d'acces Cybalgo POS pour",
    codeLabel: "Nouveau PIN",
    securityTitle: "Note de securite",
    securityText: "Utilisez ce PIN lors de votre prochaine connexion. Si vous n'attendiez pas ce changement, contactez votre administrateur avant d'utiliser le compte.",
    footer: "Message d'acces Cybalgo POS."
  };
};

const pinEmailHtml = (payload: Required<Pick<PinEmailPayload, "businessName" | "pin" | "userName">> & {
  language?: PinEmailPayload["language"];
}) => {
  const copy = copyFor(payload.language);
  const businessName = escapeHtml(payload.businessName);
  const userName = escapeHtml(payload.userName);
  const pin = escapeHtml(payload.pin);

  return `<!doctype html>
<html>
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${escapeHtml(copy.title)}</title>
  </head>
  <body style="margin:0;padding:0;background:#f4f0e8;font-family:Arial,Helvetica,sans-serif;color:#10202a;">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${escapeHtml(copy.codeLabel)} ${pin}</div>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f4f0e8;margin:0;padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:620px;background:#ffffff;border:1px solid #e5d8c6;border-radius:18px;overflow:hidden;box-shadow:0 18px 45px rgba(16,32,42,0.08);">
            <tr>
              <td style="background:#163f35;padding:28px 32px;color:#ffffff;">
                <div style="font-size:13px;letter-spacing:1.8px;text-transform:uppercase;font-weight:700;color:#d8efe5;">Cybalgo POS</div>
                <h1 style="margin:14px 0 0;font-size:28px;line-height:1.2;font-weight:800;color:#ffffff;">${escapeHtml(copy.title)}</h1>
              </td>
            </tr>
            <tr>
              <td style="padding:34px 32px 10px;">
                <p style="margin:0;font-size:16px;line-height:1.7;color:#2f464b;">
                  ${escapeHtml(copy.intro)} <strong style="color:#10202a;">${businessName}</strong>.
                </p>
                <p style="margin:12px 0 0;font-size:15px;line-height:1.6;color:#607174;">${userName}</p>
              </td>
            </tr>
            <tr>
              <td style="padding:22px 32px;">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#fbf8f2;border:1px solid #eadfce;border-radius:16px;">
                  <tr>
                    <td align="center" style="padding:28px 20px;">
                      <div style="font-size:13px;letter-spacing:1.6px;text-transform:uppercase;font-weight:700;color:#607174;">${escapeHtml(copy.codeLabel)}</div>
                      <div style="margin:14px 0 4px;font-size:40px;letter-spacing:10px;font-weight:800;color:#163f35;font-family:'Courier New',Courier,monospace;">${pin}</div>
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
                      <div style="font-size:15px;font-weight:800;color:#163f35;margin-bottom:6px;">${escapeHtml(copy.securityTitle)}</div>
                      <div style="font-size:14px;line-height:1.6;color:#40575b;">${escapeHtml(copy.securityText)}</div>
                    </td>
                  </tr>
                </table>
                <p style="margin:22px 0 0;font-size:13px;line-height:1.6;color:#7a8789;text-align:center;">${escapeHtml(copy.footer)}</p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
};

Deno.serve(async (request) => {
  try {
    if (request.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
    if (request.method !== "POST") return json({ ok: false, message: "Method not allowed." }, 405);

    const payload = (await request.json().catch(() => ({}))) as PinEmailPayload;
    const email = normalizeEmail(payload.email);
    const pin = payload.pin?.trim() ?? "";
    const userName = payload.userName?.trim() || email;
    const businessName = payload.businessName?.trim() || "Cybalgo POS";

    if (!email || !email.includes("@")) return json({ ok: false, message: "A valid email is required." }, 400);
    if (!/^[0-9]{4,8}$/.test(pin)) return json({ ok: false, message: "A valid numeric PIN is required." }, 400);

    if (!resendApiKey) {
      if (devMode) return json({ ok: true, sent: false, devPin: pin, message: "PIN email created in development mode." });
      return json({ ok: false, message: "Email delivery is not configured. Add RESEND_API_KEY and CYBALGO_EMAIL_FROM in Supabase secrets." }, 500);
    }

    const copy = copyFor(payload.language);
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
        html: pinEmailHtml({ businessName, userName, pin, language: payload.language }),
        text: `${copy.title}\n\n${copy.intro} ${businessName}.\n${copy.codeLabel}: ${pin}\n\n${copy.securityText}`
      })
    });

    if (!response.ok) return json({ ok: false, message: await response.text() }, 500);
    return json({ ok: true, sent: true, message: "PIN email sent." });
  } catch (error) {
    console.error(error);
    return json({ ok: false, message: error instanceof Error ? error.message : String(error) }, 500);
  }
});
