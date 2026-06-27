/**
 * QRDataInput: the union of all "things a customer might want their QR code to do
 * when scanned" — covers the request (URL, phone, SMS, email, WiFi, vCard, geo, plain text).
 * Each variant produces a raw payload string following the relevant URI scheme / spec,
 * which is then encoded as QR byte-mode data (UTF-8), the most broadly compatible mode
 * for mixed alphanumeric + symbol content like URLs and vCards.
 */
export type QRDataInput = {
    type: "url";
    url: string;
} | {
    type: "text";
    text: string;
} | {
    type: "phone";
    number: string;
} | {
    type: "sms";
    number: string;
    message?: string;
} | {
    type: "email";
    address: string;
    subject?: string;
    body?: string;
} | {
    type: "wifi";
    ssid: string;
    password?: string;
    encryption?: "WPA" | "WEP" | "nopass";
    hidden?: boolean;
} | {
    type: "vcard";
    firstName: string;
    lastName?: string;
    phone?: string;
    email?: string;
    organization?: string;
    url?: string;
} | {
    type: "geo";
    latitude: number;
    longitude: number;
};
export declare function buildPayload(input: QRDataInput): string;
