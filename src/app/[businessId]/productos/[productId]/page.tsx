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
import type { Business, ProductDetail } from "@/lib/api";

const productPath = (slug: string, id: number) => `/${slug}/productos/${id}`;

// Datos estructurados del producto (schema.org/Product): Google puede mostrar el precio y si hay stock.
function productJsonLd(business: Business, product: ProductDetail) {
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
      price: Number(product.price).toFixed(2),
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
  const description = clip(
    product.description?.trim() || `${priceFormatter(business.currency)(Number(product.price))} en ${business.name}`,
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
  const formatPrice = priceFormatter(business.currency);

  return (
    <main className="mx-auto w-full max-w-5xl px-4 pt-6 pb-12">
      <JsonLd data={productJsonLd(business, product)} />
      <Link href={`/${business.slug}`} className="text-sm text-foreground/70 hover:underline">
        ← Volver a {business.name}
      </Link>

      <div className="mt-4 grid gap-8 md:grid-cols-2">
        <ProductImage product={product} loading="eager" sizes="(min-width: 1024px) 480px, (min-width: 768px) 50vw, 100vw" className="rounded-lg" />

        <div>
          <p className="text-sm text-foreground/60">{product.category.name}</p>
          <ViewTransition name={productNameTransition(product.id)} share="morph" default="none">
            <h1 className="w-fit text-3xl font-semibold">{product.name}</h1>
          </ViewTransition>
          <p className="mt-2 text-2xl font-semibold">{formatPrice(Number(product.price))}</p>
          {product.code && <p className="mt-1 text-sm text-foreground/60">Código: {product.code}</p>}

          {product.description && (
            <p className="mt-6 whitespace-pre-line text-foreground/80">{product.description}</p>
          )}

          <div className="mt-6 max-w-xs">
            <AddToCartButton product={toCartProduct(product)} />
          </div>
        </div>
      </div>
    </main>
  );
}
