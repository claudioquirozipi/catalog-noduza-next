"use client";

import { createContext, use, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import Link from "next/link";
import { priceFormatter } from "@/lib/format";
import { endDateLabel, isActive, productOffers, shortDiscount, timeLeft, type Offer, type Priced } from "@/lib/offers";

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

export function useOffers() {
  const value = use(OffersContext);
  if (!value) throw new Error("useOffers debe usarse dentro de <OffersProvider>");
  return value;
}

export function useActiveOffers() {
  return useOffers().active;
}

// Solo el tiempo ("2 d 5 h"); el texto "Termina en" lo pone quien lo usa.
export function TimeLeft({ offer }: { offer: Offer }) {
  const { serverNow } = useOffers();
  const left = useSyncExternalStore(
    subscribeToClock,
    () => timeLeft(offer.endsAt, Date.now()),
    () => timeLeft(offer.endsAt, serverNow),
  );
  return (
    <span className="whitespace-nowrap tabular-nums" title={`Hasta el ${endDateLabel(offer)}`}>
      {left}
    </span>
  );
}

function offerDetails(offer: Offer) {
  const scope =
    offer.scope === "ALL"
      ? "En toda la tienda"
      : offer.scope === "CATEGORY"
        ? `En ${offer.categoryName}`
        : "En productos seleccionados";
  return offer.minQuantity > 1 ? `${scope}, llevando ${offer.minQuantity} o más` : scope;
}

// Más filas que estas empujarían los productos fuera de la pantalla: el resto se abre con "Ver más".
const VISIBLE_OFFERS = 3;

// Un solo bloque con una fila por oferta, primero la que termina antes. Al tocar una se ven sus productos.
export function OfferBanner({ slug, selected }: { slug: string; selected?: number }) {
  const { active, currency } = useOffers();
  const [expanded, setExpanded] = useState(false);
  if (active.length === 0) return null;
  const formatPrice = priceFormatter(currency);
  const hidden = active.length - VISIBLE_OFFERS;

  return (
    <section aria-label="Ofertas" className="mb-6 overflow-hidden rounded-xl bg-primary text-primary-foreground">
      <ul className="divide-y divide-primary-foreground/20">
        {(expanded ? active : active.slice(0, VISIBLE_OFFERS)).map((offer) => {
          const content = (
            <>
              <strong
                className={`min-w-20 shrink-0 leading-none font-extrabold tracking-tight whitespace-nowrap sm:min-w-28 ${
                  offer.type === "PERCENT" ? "text-4xl sm:text-5xl" : "text-2xl sm:text-4xl"
                }`}
              >
                {shortDiscount(offer, formatPrice)}
                <span className="sr-only"> {offer.type === "PERCENT" ? "de descuento" : "menos en cada uno"}</span>
              </strong>
              <span className="min-w-0 flex-1 text-sm leading-snug">
                <strong className="block text-base leading-tight font-semibold wrap-break-word">{offer.name}</strong>
                {offerDetails(offer)}
              </span>
              <span className="shrink-0 text-right text-xs leading-snug">
                Termina en
                <strong className="block text-sm font-semibold">
                  <TimeLeft offer={offer} />
                </strong>
              </span>
            </>
          );
          const className = "flex items-center gap-3 px-4 py-3 sm:gap-5";
          return (
            <li key={offer.id}>
              {offer.scope === "ALL" ? (
                <div className={className}>{content}</div>
              ) : (
                <Link
                  href={`/${slug}?${offer.scope === "CATEGORY" ? `categoria=${offer.categoryId}` : `oferta=${offer.id}`}`}
                  scroll={false}
                  aria-current={offer.id === selected ? "page" : undefined}
                  className={`${className} transition-colors hover:bg-primary-foreground/10 aria-[current]:bg-primary-foreground/10`}
                >
                  {content}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
      {hidden > 0 && (
        <button
          type="button"
          onClick={() => setExpanded(!expanded)}
          aria-expanded={expanded}
          className="w-full border-t border-primary-foreground/20 px-4 py-3 text-sm font-medium transition-colors hover:bg-primary-foreground/10"
        >
          {expanded ? "Ver menos" : hidden === 1 ? "Ver 1 oferta más" : `Ver ${hidden} ofertas más`}
        </button>
      )}
    </section>
  );
}

// Etiquetas sobre la foto, con el número del mismo tamaño: la del descuento que vale desde la primera unidad y
// la del que pide una cantidad. Esta lleva la condición adentro, para que nadie espere ese precio llevando uno.
export function OfferTags({ product }: { product: Priced }) {
  const { active, currency } = useOffers();
  const { direct, byQuantity } = productOffers(active, product);
  if (!direct && !byQuantity) return null;
  const formatPrice = priceFormatter(currency);
  const tag = "flex flex-wrap items-baseline justify-end gap-x-1 rounded-2xl bg-foreground px-2.5 py-1 leading-6 text-background shadow-sm";

  return (
    <div className="pointer-events-none absolute inset-x-2 top-2 flex flex-col items-end gap-1">
      {direct && (
        <span className={tag}>
          <strong className="font-bold whitespace-nowrap">-{shortDiscount(direct.offer, formatPrice)}</strong>
        </span>
      )}
      {byQuantity && (
        <span className={tag}>
          <strong className="font-bold whitespace-nowrap">-{shortDiscount(byQuantity.offer, formatPrice)}</strong>
          <span className="text-xs font-medium whitespace-nowrap">llevando {byQuantity.offer.minQuantity}+</span>
        </span>
      )}
    </div>
  );
}
