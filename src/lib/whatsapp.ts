// Número para los enlaces wa.me/<número>: solo dígitos y con código de país.
// Desde el 2026-12-09 el panel y la API guardan el WhatsApp con código de país (+51 …), pero las tiendas
// anteriores pueden tenerlo sin él ("987654321"): a un celular peruano de 9 dígitos se le agrega el 51.
// Devuelve "" si la tienda no tiene número.
export function whatsappDigits(phone: string | null | undefined): string {
  const digits = phone?.replace(/\D/g, "") ?? "";
  return /^9\d{8}$/.test(digits) ? `51${digits}` : digits;
}
