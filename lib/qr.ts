import QR from "qrcode";
export const qrSvg = (text: string) => QR.toString(text, { type: "svg", margin: 2, errorCorrectionLevel: "M", color: { dark: "#0c1022", light: "#ffffff" } });
