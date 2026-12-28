import type { Metadata } from "next";
import { ViewTransition } from "react";
import Link from "next/link";
import { AddToCartButton } from "../../cart";
import {
  getBusinessOrNotFound,
  getProductOrNotFound,
  productNameTransition,
  toCartProduct,
} from "../../catalog";
import { priceFormatter } from "@/lib/format";
import { shareImage } from "@/lib/image";
import { NODUZA_SHARE_IMAGE, SITE_URL } from "@/lib/share";
import { JsonLd, clip } from "@/lib/seo";
import { getOffers, type Business, type ProductDetail } from "@/lib/api";
import { isActive, productOffers, type AppliedOffer } from "@/lib/offers";
import { OfferTags } from "../../offers";
import { ProductPrice } from "../../product-price";

const productPath = (slug: string, id: number) => `/${slug}/productos/${id}`;

// Oferta que baja el precio de una sola unidad (las ofertas por cantidad no cambian el precio publicado).
async function currentOffer(business: Business, product: ProductDetail) {
  const { offers, now } = await getOffers(business.id);
  return productOffers(offers.filter((offer) => isActive(offer, now)), toCartProduct(product)).direct;
}

// Datos estructurados del producto (schema.org/Product): Google puede mostrar el precio y si hay stock.
function productJsonLd(business: Business, product: ProductDetail, offer: AppliedOffer | null) {
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    ...(product.description?.trim() && { description: product.description.trim() }),
    ...(product.imageUrl && { image: product.imageUrl }),
    ...(product.code && { sku: product.code }),
    category: product.category.name,
    offers: {
      "@type": "Offer",
      url: `${SITE_URL}${productPath(business.slug, product.id)}`,
      price: (offer?.price ?? Number(product.price)).toFixed(2),
      ...(offer && { priceValidUntil: offer.offer.endsAt }),
      priceCurrency: business.currency,
      availability: product.stock > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      seller: { "@type": "Organization", name: business.name },
    },
  };
}
import { ProductImage } from "../../product-image";

// Al compartir un producto se muestra su foto; si no tiene, el logo del negocio (y si tampoco, la imagen de Noduza).
export async function generateMetadata({ params }: PageProps<"/[businessId]/productos/[productId]">): Promise<Metadata> {
  const { businessId: key, productId } = await params;
  const business = await getBusinessOrNotFound(key);
  const product = await getProductOrNotFound(business.id, productId);
  const title = `${product.name} · ${business.name}`;
  const price = (await currentOffer(business, product))?.price ?? Number(product.price);
  const description = clip(
    product.description?.trim() || `${priceFormatter(business.currency)(price)} en ${business.name}`,
  );
  const image = product.imageUrl || business.logo;

  return {
    title,
    description,
    // Un solo enlace por producto, aunque se haya compartido con el id de la tienda o un slug viejo.
    alternates: { canonical: productPath(business.slug, product.id) },
    openGraph: {
      title,
      description,
      siteName: business.name,
      locale: "es_PE",
      type: "website",
      images: [image ? shareImage(image, product.imageUrl ? product.name : business.name) : NODUZA_SHARE_IMAGE],
    },
  };
}

export default async function ProductPage({ params }: PageProps<"/[businessId]/productos/[productId]">) {
  const { businessId: key, productId } = await params;
  const business = await getBusinessOrNotFound(key);
  const product = await getProductOrNotFound(business.id, productId);
  const cartProduct = toCartProduct(product);
  const offer = await currentOffer(business, product);

  return (
    <main className="mx-auto w-full max-w-5xl px-4 pt-6 pb-12">
      <JsonLd data={productJsonLd(business, product, offer)} />
      <Link href={`/${business.slug}`} className="text-sm text-foreground/70 hover:underline">
        ← Volver a {business.name}
      </Link>

      <div className="mt-4 grid gap-8 md:grid-cols-2">
        <div className="relative">
          <ProductImage product={product} loading="eager" sizes="(min-width: 1024px) 480px, (min-width: 768px) 50vw, 100vw" className="rounded-lg" />
          <OfferTags product={cartProduct} />
        </div>

        <div>
          <p className="text-sm text-foreground/60">{product.category.name}</p>
          <ViewTransition name={productNameTransition(product.id)} share="morph" default="none">
            <h1 className="w-fit text-3xl font-semibold">{product.name}</h1>
          </ViewTransition>
          <ProductPrice product={cartProduct} detail />
          {product.code && <p className="mt-1 text-sm text-foreground/60">Código: {product.code}</p>}

          {product.description && (
            <p className="mt-6 whitespace-pre-line text-foreground/80">{product.description}</p>
          )}

          <div className="mt-6 max-w-xs">
            <AddToCartButton product={cartProduct} />
          </div>
        </div>
      </div>
    </main>
  );
}
