import { NextRequest, NextResponse } from "next/server";

const LIMITS = {
  name: 100,
  email: 254,
  phone: 20,
  subject: 200,
  message: 5000,
};

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { name, email, phone, subject, message, gdprConsent } = body;

    if (!name || !email || !subject || !message) {
      return NextResponse.json(
        { error: "Câmpuri obligatorii lipsă." },
        { status: 400 }
      );
    }

    if (!gdprConsent) {
      return NextResponse.json(
        { error: "Acordul GDPR este obligatoriu." },
        { status: 400 }
      );
    }

    if (
      String(name).length > LIMITS.name ||
      String(email).length > LIMITS.email ||
      (phone && String(phone).length > LIMITS.phone) ||
      String(subject).length > LIMITS.subject ||
      String(message).length > LIMITS.message
    ) {
      return NextResponse.json(
        { error: "Un câmp depășește lungimea maximă permisă." },
        { status: 400 }
      );
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return NextResponse.json(
        { error: "Adresa de email este invalidă." },
        { status: 400 }
      );
    }

    const emailText = `
MESAJ CONTACT — ScuDiver
=========================
Nume: ${name}
Email: ${email}
Telefon: ${phone || "—"}
Subiect: ${subject}

Mesaj:
${message}

---
Trimis prin formularul de contact al site-ului scudiver.ro
Data: ${new Date().toLocaleString("ro-RO")}
    `.trim();

    const resendKey = process.env.RESEND_API_KEY;

    if (resendKey && resendKey !== "placeholder") {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: "noreply@scudiver.ro",
          to: process.env.CONTACT_EMAIL ?? "office@scudiver.ro",
          reply_to: email,
          subject: `Contact: ${subject}`,
          text: emailText,
        }),
      });

      if (!res.ok) {
        const detail = (await res.text()).slice(0, 500);
        console.error(`Resend refused contact email: HTTP ${res.status} ${detail}`);
        return NextResponse.json(
          { error: "Eroare la trimiterea mesajului. Vă rugăm contactați-ne direct." },
          { status: 500 }
        );
      }
    } else if (process.env.NODE_ENV === "production") {
      // Without a key nothing is sent: tell the visitor, never fake a success.
      console.error("RESEND_API_KEY is not set: contact email not sent");
      return NextResponse.json(
        { error: "Eroare la trimiterea mesajului. Vă rugăm contactați-ne direct." },
        { status: 500 }
      );
    } else {
      console.log("[DEV] Contact message (email not configured):\n", emailText);
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error(err);
    return NextResponse.json(
      { error: "Eroare internă. Vă rugăm încercați din nou." },
      { status: 500 }
    );
  }
}
