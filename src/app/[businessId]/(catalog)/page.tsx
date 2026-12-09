import type { Metadata } from "next";
import { ViewTransition } from "react";
import Link from "next/link";
import { getProducts, type Business, type Product } from "@/lib/api";
import { SITE_URL } from "@/lib/share";
import { JsonLd } from "@/lib/seo";
import { AddToCartButton } from "../cart";
import {
  businessContact,
  getBusinessOrNotFound,
  productNameTransition,
  toCartProduct,
} from "../catalog";
import { MapPinIcon, WhatsAppIcon } from "../icons";
import { priceFormatter } from "@/lib/format";
import { ProductImage } from "../product-image";
import { catalogHref, Pagination, ProductSearch } from "./search-and-pages";

const PAGE_SIZE = 20;

// Enlace canónico: Google cuenta como una sola página el catálogo con el id, con un slug viejo o con el actual.
// Las páginas 2, 3… son canónicas de sí mismas (tienen otros productos). Las búsquedas no se indexan:
// repetirían los mismos productos en miles de URLs.
export async function generateMetadata({ params, searchParams }: PageProps<"/[businessId]">): Promise<Metadata> {
  const { businessId: key } = await params;
  const { page: pageParam, q: qParam } = await searchParams;
  const business = await getBusinessOrNotFound(key);
  const page = Math.max(1, Number(pageParam) || 1);
  const searching = typeof qParam === "string" && qParam.trim() !== "";

  return {
    alternates: { canonical: page > 1 ? `/${business.slug}?page=${page}` : `/${business.slug}` },
    ...(searching && { robots: { index: false, follow: true } }),
  };
}

export default async function CatalogPage({ params, searchParams }: PageProps<"/[businessId]">) {
  const { businessId: key } = await params;
  const { page: pageParam, q: qParam } = await searchParams;
  const page = Math.max(1, Number(pageParam) || 1);
  const q = typeof qParam === "string" ? qParam.trim() : "";

  // Los enlaces viejos (id largo o slug anterior) ya los redirige el layout al slug actual.
  const business = await getBusinessOrNotFound(key);
  const { slug } = business;
  const products = await getProducts(business.id, page, PAGE_SIZE, q);

  const totalPages = Math.max(1, Math.ceil(products.total / PAGE_SIZE));
  const formatPrice = priceFormatter(business.currency);
  // Un negocio sin productos no necesita buscador.
  const showSearch = q !== "" || products.total > 0;

  return (
    <main className="mx-auto w-full max-w-6xl px-4 pt-4 pb-12">
      <JsonLd data={storeJsonLd(business)} />
      <BusinessHeader business={business} />

      {showSearch && <ProductSearch slug={slug} q={q} />}

      {q && products.total > 0 && (
        <p className="mb-4 text-sm text-foreground/70">
          {products.total} {products.total === 1 ? "resultado" : "resultados"} para «{q}» ·{" "}
          <Link href={catalogHref(slug, {})} className="underline">
            Ver todos
          </Link>
        </p>
      )}

      {products.items.length === 0 ? (
        q ? (
          <p className="text-foreground/70">
            No encontramos productos para «{q}».{" "}
            <Link href={catalogHref(slug, {})} className="underline">
              Ver todos los productos
            </Link>
          </p>
        ) : (
          <p className="text-foreground/70">Este negocio aún no tiene productos.</p>
        )
      ) : (
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {products.items.map((product) => (
            <ProductCard key={product.id} slug={slug} product={product} formatPrice={formatPrice} />
          ))}
        </ul>
      )}

      {totalPages > 1 && <Pagination slug={slug} q={q} page={page} totalPages={totalPages} />}
    </main>
  );
}

// Datos estructurados de la tienda (schema.org/Store): nombre, logo, teléfono y dirección para Google.
function storeJsonLd(business: Business) {
  return {
    "@context": "https://schema.org",
    "@type": "Store",
    name: business.name,
    url: `${SITE_URL}/${business.slug}`,
    ...(business.description && { description: business.description }),
    ...(business.logo && { logo: business.logo, image: business.logo }),
    ...(business.phone && { telephone: business.phone }),
    ...(business.email && { email: business.email }),
    ...(business.address?.trim() && { address: business.address.trim() }),
    ...(business.website?.trim() && { sameAs: [businessContact(business).website!.href] }),
  };
}

// Portada con el color principal del negocio y el logo superpuesto.
function BusinessHeader({ business }: { business: Business }) {
  const { whatsapp, address } = businessContact(business);

  return (
    <header className="mb-8">
      <div className="h-28 rounded-2xl bg-linear-to-br from-primary to-primary/60 sm:h-44" />
      <div className="px-4 sm:px-6">
        {business.logo ? (
          // eslint-disable-next-line @next/next/no-img-element -- las imágenes ya vienen optimizadas desde Cloudinary
          <img
            src={business.logo}
            alt=""
            className="-mt-12 h-24 w-24 rounded-full bg-background object-cover ring-4 ring-background sm:-mt-14 sm:h-28 sm:w-28"
          />
        ) : (
          <div className="-mt-12 flex h-24 w-24 items-center justify-center rounded-full bg-primary text-4xl font-semibold text-primary-foreground ring-4 ring-background sm:-mt-14 sm:h-28 sm:w-28">
            {business.name.charAt(0).toUpperCase()}
          </div>
        )}
        <h1 className="mt-3 text-2xl font-semibold sm:text-3xl">{business.name}</h1>
        {business.description && <p className="mt-1 max-w-2xl text-foreground/70">{business.description}</p>}

        {(whatsapp || address) && (
          <div className="mt-4 flex flex-wrap gap-2 text-sm">
            {whatsapp && (
              <a
                href={whatsapp.href}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1.5 rounded-full bg-primary px-3 py-1.5 font-medium text-primary-foreground transition-colors hover:bg-primary/90"
              >
                <WhatsAppIcon />
                Escríbenos
              </a>
            )}
            {address && (
              <a
                href={address.href}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1.5 rounded-full border border-foreground/20 px-3 py-1.5 text-foreground/80 transition-colors hover:bg-foreground/5"
              >
                <MapPinIcon />
                {address.label}
              </a>
            )}
          </div>
        )}

        {/* Sin WhatsApp el carrito no aparece (ver cart.tsx): se explica en vez de dejar al comprador sin saber cómo pedir. */}
        {!whatsapp && (
          <p className="mt-4 max-w-2xl rounded-lg border border-foreground/15 bg-foreground/5 px-4 py-3 text-sm text-foreground/80">
            Esta tienda todavía no recibe pedidos por aquí. Puedes ver sus productos y escribirle por sus redes sociales.
          </p>
        )}
      </div>
    </header>
  );
}

function ProductCard({
  slug,
  product,
  formatPrice,
}: {
  slug: string;
  product: Product;
  formatPrice: (n: number) => string;
}) {
  return (
    <li className="overflow-hidden rounded-lg border border-foreground/15">
      <Link href={`/${slug}/productos/${product.id}`} className="group block">
        <ProductImage product={product} loading="lazy" />
        <div className="px-3 pt-3">
          <p className="text-xs text-foreground/60">{product.category.name}</p>
          <ViewTransition name={productNameTransition(product.id)} share="morph" default="none">
            <h2 className="w-fit font-medium group-hover:underline">{product.name}</h2>
          </ViewTransition>
        </div>
      </Link>
      <div className="px-3 pb-3">
        <p className="mt-1 font-semibold">{formatPrice(Number(product.price))}</p>
        <AddToCartButton product={toCartProduct(product)} />
      </div>
    </li>
  );
}
