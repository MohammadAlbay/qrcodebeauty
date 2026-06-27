/**
 * QRDataInput: the union of all "things a customer might want their QR code to do
 * when scanned" — covers the request (URL, phone, SMS, email, WiFi, vCard, geo, plain text).
 * Each variant produces a raw payload string following the relevant URI scheme / spec,
 * which is then encoded as QR byte-mode data (UTF-8), the most broadly compatible mode
 * for mixed alphanumeric + symbol content like URLs and vCards.
 */
export type QRDataInput =
  | { type: "url"; url: string }
  | { type: "text"; text: string }
  | { type: "phone"; number: string }
  | { type: "sms"; number: string; message?: string }
  | { type: "email"; address: string; subject?: string; body?: string }
  | { type: "wifi"; ssid: string; password?: string; encryption?: "WPA" | "WEP" | "nopass"; hidden?: boolean }
  | { type: "vcard"; firstName: string; lastName?: string; phone?: string; email?: string; organization?: string; url?: string }
  | { type: "geo"; latitude: number; longitude: number };

/** Escapes characters that are special in the vCard/WiFi MECARD-style formats. */
function escapeFieldValue(value: string): string {
  return value.replace(/([\\:;,])/g, "\\$1");
}

export function buildPayload(input: QRDataInput): string {
  switch (input.type) {
    case "url": {
      // Normalize: assume https if no scheme given, since that's overwhelmingly the
      // correct default for an invitation-platform use case (einv.ly links).
      const hasScheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(input.url);
      return hasScheme ? input.url : `https://${input.url}`;
    }

    case "text":
      return input.text;

    case "phone": {
      const cleaned = input.number.replace(/[^\d+]/g, "");
      return `tel:${cleaned}`;
    }

    case "sms": {
      const cleaned = input.number.replace(/[^\d+]/g, "");
      const body = input.message ? `?body=${encodeURIComponent(input.message)}` : "";
      return `sms:${cleaned}${body}`;
    }

    case "email": {
      const params: string[] = [];
      if (input.subject) params.push(`subject=${encodeURIComponent(input.subject)}`);
      if (input.body) params.push(`body=${encodeURIComponent(input.body)}`);
      const query = params.length ? `?${params.join("&")}` : "";
      return `mailto:${input.address}${query}`;
    }

    case "wifi": {
      const encryption = input.encryption ?? "WPA";
      const parts = [
        `WIFI:T:${encryption === "nopass" ? "nopass" : encryption}`,
        `S:${escapeFieldValue(input.ssid)}`,
      ];
      if (encryption !== "nopass" && input.password) {
        parts.push(`P:${escapeFieldValue(input.password)}`);
      }
      if (input.hidden) parts.push("H:true");
      return parts.join(";") + ";;";
    }

    case "vcard": {
      const lines = ["BEGIN:VCARD", "VERSION:3.0"];
      const fullName = [input.firstName, input.lastName].filter(Boolean).join(" ");
      lines.push(`N:${escapeFieldValue(input.lastName ?? "")};${escapeFieldValue(input.firstName)};;;`);
      lines.push(`FN:${escapeFieldValue(fullName)}`);
      if (input.organization) lines.push(`ORG:${escapeFieldValue(input.organization)}`);
      if (input.phone) lines.push(`TEL:${input.phone}`);
      if (input.email) lines.push(`EMAIL:${input.email}`);
      if (input.url) lines.push(`URL:${input.url}`);
      lines.push("END:VCARD");
      return lines.join("\n");
    }

    case "geo":
      return `geo:${input.latitude},${input.longitude}`;

    default: {
      const exhaustiveCheck: never = input;
      throw new Error(`QRCodeBeauty: unsupported data input type: ${JSON.stringify(exhaustiveCheck)}`);
    }
  }
}
