function trimUrl(value: string | undefined, fallback: string): string {
  return (value?.trim() || fallback).replace(/\/$/, "");
}

export const partnersConfig = {
  panelUrl: trimUrl(process.env.NEXT_PUBLIC_PANEL_URL, "http://localhost:3002"),
  apiUrl: trimUrl(process.env.NEXT_PUBLIC_API_URL, "http://localhost:8000/api/v1"),
  /** Vacío en local; en producción `.dlcperu.com.pe` para que el panel lea la cookie. */
  cookieDomain: process.env.NEXT_PUBLIC_COOKIE_DOMAIN?.trim() || "",
  referralParam: "ref",
  referralCookie: "dlc_ref",
  referralCookieDays: 30,
} as const;

const REFERRAL_CODE = /^[A-Z0-9]{4,16}$/;

export function normalizeReferralCode(value: string | null | undefined): string | null {
  const code = value?.trim().toUpperCase() ?? "";
  return REFERRAL_CODE.test(code) ? code : null;
}

export function readStoredReferral(): string | null {
  const prefix = `${partnersConfig.referralCookie}=`;
  const entry = document.cookie.split("; ").find((part) => part.startsWith(prefix));
  return normalizeReferralCode(entry ? decodeURIComponent(entry.slice(prefix.length)) : null);
}

export function storeReferral(code: string): void {
  const parts = [
    `${partnersConfig.referralCookie}=${encodeURIComponent(code)}`,
    `Max-Age=${partnersConfig.referralCookieDays * 86400}`,
    "Path=/",
    "SameSite=Lax",
  ];
  if (partnersConfig.cookieDomain) parts.push(`Domain=${partnersConfig.cookieDomain}`);
  if (window.location.protocol === "https:") parts.push("Secure");
  document.cookie = parts.join("; ");
}

export function panelUrl(path: "/registro/" | "/login/", referral?: string | null): string {
  const url = `${partnersConfig.panelUrl}${path}`;
  return referral ? `${url}?${partnersConfig.referralParam}=${referral}` : url;
}

export type ReferralSponsor = { name: string; whatsapp: string };

/** El código de la URL manda; si no hay, el que quedó guardado en la cookie. */
export function currentReferral(): string | null {
  const params = new URLSearchParams(window.location.search);
  return normalizeReferralCode(params.get(partnersConfig.referralParam)) ?? readStoredReferral();
}

/** Nombre y WhatsApp del socio dueño del código, o `null` si no es vigente. */
export async function fetchReferralSponsor(code: string): Promise<ReferralSponsor | null> {
  try {
    const response = await fetch(`${partnersConfig.apiUrl}/referrals/${code}/validate`, {
      headers: { Accept: "application/json" },
    });
    if (!response.ok) return null;

    const { data } = await response.json();
    const whatsapp = String(data?.sponsor?.whatsapp ?? "").replace(/\D/g, "");
    if (whatsapp.length < 8) return null;

    return { name: String(data.sponsor.full_name ?? ""), whatsapp };
  } catch {
    return null;
  }
}

/** 51976330336 → +51 976 330 336 */
export function formatWhatsApp(number: string): string {
  const match = /^51(\d{3})(\d{3})(\d{3})$/.exec(number);
  return match ? `+51 ${match[1]} ${match[2]} ${match[3]}` : `+${number}`;
}
