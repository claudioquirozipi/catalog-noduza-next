"use client";

import { createContext, use, useMemo, useSyncExternalStore, type ReactNode } from "react";
import Link from "next/link";
import { priceFormatter } from "@/lib/format";
import { discountLabel, endDateLabel, isActive, productOffers, timeLeft, type Offer, type Priced } from "@/lib/offers";

// Las ofertas empiezan y terminan solas aunque la página quede abierta: el reloj avisa cada segundo, pero React
// solo vuelve a dibujar cuando cambia el texto que se lee (la lista de vigentes o la cuenta regresiva).
function subscribeToClock(onTick: () => void) {
  const timer = setInterval(onTick, 1000);
  return () => clearInterval(timer);
}

// `serverNow` es la hora del primer render: el navegador lo repite igual y después usa su propia hora.
type OffersContextValue = { active: Offer[]; serverNow: number; currency: string };

const OffersContext = createContext<OffersContextValue | null>(null);

export function OffersProvider({
  offers,
  serverNow,
  currency,
  children,
}: {
  offers: Offer[];
  serverNow: number;
  currency: string;
  children: ReactNode;
}) {
  const activeIds = (now: number) =>
    offers
      .filter((offer) => isActive(offer, now))
      .map((offer) => offer.id)
      .join(",");
  const ids = useSyncExternalStore(
    subscribeToClock,
    () => activeIds(Date.now()),
    () => activeIds(serverNow),
  );
  const value = useMemo(() => {
    const set = new Set(ids.split(",").map(Number));
    return { active: offers.filter((offer) => set.has(offer.id)), serverNow, currency };
  }, [ids, offers, serverNow, currency]);

  return <OffersContext value={value}>{children}</OffersContext>;
}

function useOffers() {
  const value = use(OffersContext);
  if (!value) throw new Error("useOffers debe usarse dentro de <OffersProvider>");
  return value;
}

export function useActiveOffers() {
  return useOffers().active;
}

function Countdown({ offer }: { offer: Offer }) {
  const { serverNow } = useOffers();
  const left = useSyncExternalStore(
    subscribeToClock,
    () => timeLeft(offer.endsAt, Date.now()),
    () => timeLeft(offer.endsAt, serverNow),
  );
  return (
    <span className="whitespace-nowrap tabular-nums" title={`Hasta el ${endDateLabel(offer)}`}>
      Termina en {left}
    </span>
  );
}

const conditionLabel = (offer: Offer) => (offer.minQuantity > 1 ? ` llevando ${offer.minQuantity} o más` : "");

function scopeLabel(offer: Offer) {
  if (offer.scope === "ALL") return "en toda la tienda";
  if (offer.scope === "CATEGORY") return `en ${offer.categoryName}`;
  return "en productos seleccionados";
}

// Más ofertas que esto empujarían los productos fuera de la pantalla: se ven las que terminan antes.
const MAX_BANNERS = 3;

export function OfferBanner({ slug }: { slug: string }) {
  const { active, currency } = useOffers();
  if (active.length === 0) return null;
  const formatPrice = priceFormatter(currency);

  return (
    <ul aria-label="Ofertas" className="mb-6 space-y-2">
      {active.slice(0, MAX_BANNERS).map((offer) => {
        const content = (
          <>
            <span className="min-w-0 wrap-break-word">
              <strong className="font-semibold">{offer.name}</strong>
              <span className="block text-sm opacity-90">
                {discountLabel(offer, formatPrice)}
                {conditionLabel(offer)}, {scopeLabel(offer)}
              </span>
            </span>
            <span className="text-sm font-semibold sm:text-right">
              <Countdown offer={offer} />
              <span className="block text-xs font-normal opacity-90">Hasta el {endDateLabel(offer)}</span>
            </span>
          </>
        );
        const className =
          "flex flex-col gap-1 rounded-lg bg-primary px-4 py-3 text-primary-foreground sm:flex-row sm:items-center sm:justify-between sm:gap-4";
        return (
          <li key={offer.id}>
            {offer.scope === "CATEGORY" ? (
              <Link href={`/${slug}?categoria=${offer.categoryId}`} scroll={false} className={`${className} transition-colors hover:bg-primary/90`}>
                {content}
              </Link>
            ) : (
              <div className={className}>{content}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

// Precio de un producto con sus ofertas. `detail` (página del producto) agrega el nombre y la cuenta regresiva.
export function ProductPrice({ product, detail = false }: { product: Priced; detail?: boolean }) {
  const { active, currency } = useOffers();
  const formatPrice = priceFormatter(currency);
  const { direct, byQuantity } = productOffers(active, product);

  return (
    <>
      <p className={detail ? "mt-2 text-2xl font-semibold" : "mt-1 font-semibold"}>
        {direct ? (
          <>
            <span className="sr-only">Precio de oferta: </span>
            {formatPrice(direct.price)}{" "}
            <span className="sr-only">Precio normal: </span>
            <s className={`font-normal text-foreground/60 ${detail ? "text-lg" : "text-sm"}`}>{formatPrice(product.price)}</s>
          </>
        ) : (
          formatPrice(product.price)
        )}
      </p>
      {detail && direct && <OfferNote offer={direct.offer} />}
      {byQuantity && (
        <p className={detail ? "mt-3 font-medium" : "text-xs text-foreground/70"}>
          {formatPrice(byQuantity.price)} c/u llevando {byQuantity.offer.minQuantity} o más
        </p>
      )}
      {detail && byQuantity && <OfferNote offer={byQuantity.offer} mix />}
    </>
  );
}

function OfferNote({ offer, mix = false }: { offer: Offer; mix?: boolean }) {
  return (
    <p className="mt-1 text-sm text-foreground/70">
      {offer.name} · <Countdown offer={offer} />
      {mix && !(offer.scope === "PRODUCTS" && offer.productIds.length === 1) && " · Puedes combinar los productos de la oferta"}
    </p>
  );
}
