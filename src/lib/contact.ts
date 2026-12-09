// WhatsApp de soporte de Noduza (el mismo que usa "Mi plan" en el panel de Angular, src/app/plan/payment-info.ts).
// Con código de país y sin espacios ni "+".
export const NODUZA_WHATSAPP = "51978690120";

// Enlace de WhatsApp a Noduza con un mensaje listo.
export function noduzaWhatsappLink(message: string): string {
  return `https://wa.me/${NODUZA_WHATSAPP}?text=${encodeURIComponent(message)}`;
}
