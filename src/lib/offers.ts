// Cálculo de ofertas del catálogo. Sin dependencias: lo usan el servidor (primer render, datos para Google)
// y el navegador (precios, carrito y cuenta regresiva).

export type Offer = {
  id: number;
  name: string;
  // PERCENT: % sobre el precio. AMOUNT: monto menos por cada unidad.
  type: "PERCENT" | "AMOUNT";
  value: number;
  // Unidades para que se active, sumando todos los productos de la oferta. 1 = siempre.
  minQuantity: number;
  scope: "ALL" | "CATEGORY" | "PRODUCTS";
  categoryId: number | null;
  categoryName: string | null;
  productIds: number[];
  // Fechas ISO.
  startsAt: string;
  endsAt: string;
};

export type Priced = { id: number; price: number; categoryId?: number };
export type Line = Priced & { quantity: number };

export function isActive(offer: Offer, now: number) {
  return Date.parse(offer.startsAt) <= now && now < Date.parse(offer.endsAt);
}

export function appliesTo(offer: Offer, product: Priced) {
  if (offer.scope === "ALL") return true;
  if (offer.scope === "CATEGORY") return product.categoryId === offer.categoryId;
  return offer.productIds.includes(product.id);
}

// Precio por unidad con la oferta, o null si no se puede aplicar: un descuento de S/ 10 no deja
// gratis (ni en negativo) un producto de S/ 8.
export function offerPrice(offer: Offer, price: number): number | null {
  const discounted = offer.type === "PERCENT" ? price * (1 - offer.value / 100) : price - offer.value;
  const rounded = Math.round((discounted + Number.EPSILON) * 100) / 100;
  return rounded > 0 && rounded < price ? rounded : null;
}

export type AppliedOffer = { offer: Offer; price: number };

// Las ofertas no se acumulan: de las que sirven, la del precio más bajo.
function best(offers: Offer[], product: Priced): AppliedOffer | null {
  let result: AppliedOffer | null = null;
  for (const offer of offers) {
    if (!appliesTo(offer, product)) continue;
    const price = offerPrice(offer, product.price);
    if (price !== null && (!result || price < result.price)) result = { offer, price };
  }
  return result;
}

const unitsIn = (offer: Offer, lines: Line[]) =>
  lines.reduce((sum, line) => (appliesTo(offer, line) ? sum + line.quantity : sum), 0);

// Lo que se muestra en un producto: el precio que ya vale (`direct`) y, si conviene más, el que pide llevar más
// unidades (`byQuantity`). Con `cart`, una oferta por cantidad que el carrito ya alcanzó pasa a ser el precio que vale.
export function productOffers(offers: Offer[], product: Priced, cart: Line[] = []) {
  const reached = (offer: Offer) => offer.minQuantity <= 1 || unitsIn(offer, cart) >= offer.minQuantity;
  const direct = best(
    offers.filter((o) => reached(o)),
    product,
  );
  const byQuantity = best(
    offers.filter((o) => !reached(o)),
    product,
  );
  return {
    direct,
    byQuantity: byQuantity && byQuantity.price < (direct?.price ?? product.price) ? byQuantity : null,
  };
}

export function priceCart<T extends Line>(offers: Offer[], lines: T[]) {
  const reached = offers.filter((offer) => unitsIn(offer, lines) >= offer.minQuantity);
  const priced = lines.map((line) => {
    const applied = best(reached, line);
    return { ...line, applied, unitPrice: applied?.price ?? line.price };
  });
  const cents = (n: number) => Math.round(n * 100) / 100;
  const total = cents(priced.reduce((sum, line) => sum + line.unitPrice * line.quantity, 0));
  const subtotal = cents(lines.reduce((sum, line) => sum + line.price * line.quantity, 0));

  // "Te falta 1 para…": ofertas por cantidad ya empezadas que bajarían algún precio del carrito.
  const almost = offers.flatMap((offer) => {
    const units = unitsIn(offer, lines);
    if (units === 0 || units >= offer.minQuantity) return [];
    const improves = priced.some((line) => {
      const price = appliesTo(offer, line) ? offerPrice(offer, line.price) : null;
      return price !== null && price < line.unitPrice;
    });
    return improves ? [{ offer, missing: offer.minQuantity - units }] : [];
  });

  return { lines: priced, total, subtotal, savings: cents(subtotal - total), almost };
}

// "20% de descuento" o "S/ 5.00 menos en cada uno".
export function discountLabel(offer: Offer, formatPrice: (n: number) => string) {
  return offer.type === "PERCENT" ? `${offer.value}% de descuento` : `${formatPrice(offer.value)} menos en cada uno`;
}

// Para el número grande del banner y las etiquetas: "20%" o "S/ 10" (sin decimales si no hacen falta).
export function shortDiscount(offer: Offer, formatPrice: (n: number) => string) {
  return offer.type === "PERCENT" ? `${offer.value}%` : formatPrice(offer.value).replace(/\.00$/, "");
}

// "2 d 5 h", "5 h 12 min", "12 min 30 s": siempre las dos unidades más grandes.
export function timeLeft(endsAt: string, now: number) {
  const seconds = Math.max(0, Math.ceil((Date.parse(endsAt) - now) / 1000));
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (d > 0) return `${d} d ${h} h`;
  if (h > 0) return `${h} h ${m} min`;
  if (m > 0) return `${m} min ${s} s`;
  return `${s} s`;
}

// "31 de diciembre". En hora de Perú, que es con la que se guardan las ofertas.
const END_DATE = new Intl.DateTimeFormat("es-PE", { day: "numeric", month: "long", timeZone: "America/Lima" });
export const endDateLabel = (offer: Offer) => END_DATE.format(new Date(offer.endsAt));
