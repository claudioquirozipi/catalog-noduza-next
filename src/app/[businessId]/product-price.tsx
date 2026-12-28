"use client";

import { priceFormatter } from "@/lib/format";
import { productOffers, type Offer, type Priced } from "@/lib/offers";
import { useCartItems } from "./cart";
import { TimeLeft, useOffers } from "./offers";

// Precio de un producto con sus ofertas y lo que ya hay en el carrito: al llegar a la cantidad de una oferta, el
// precio normal se tacha y queda el nuevo. `detail` (página del producto) agrega el nombre y la cuenta regresiva.
export function ProductPrice({ product, detail = false }: { product: Priced; detail?: boolean }) {
  const { active, currency } = useOffers();
  const formatPrice = priceFormatter(currency);
  const { direct, byQuantity } = productOffers(active, product, useCartItems());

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
      {!detail && direct && direct.offer.minQuantity > 1 && (
        <p className="mt-0.5 text-xs text-foreground/80">c/u por llevar {direct.offer.minQuantity} o más</p>
      )}
      {detail && direct && <OfferNote offer={direct.offer} />}
      {byQuantity && (
        <p className={detail ? "mt-3 font-medium" : "mt-0.5 text-xs text-foreground/80"}>
          <strong className="font-semibold">{formatPrice(byQuantity.price)}</strong> c/u llevando{" "}
          {byQuantity.offer.minQuantity} o más
        </p>
      )}
      {detail && byQuantity && <OfferNote offer={byQuantity.offer} mix />}
    </>
  );
}

function OfferNote({ offer, mix = false }: { offer: Offer; mix?: boolean }) {
  return (
    <p className="mt-1 text-sm text-foreground/70">
      {offer.name} · Termina en <TimeLeft offer={offer} />
      {mix && !(offer.scope === "PRODUCTS" && offer.productIds.length === 1) && " · Puedes combinar los productos de la oferta"}
    </p>
  );
}
