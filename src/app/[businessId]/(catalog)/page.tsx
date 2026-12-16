import type { Metadata } from "next";
import { ViewTransition } from "react";
import Link from "next/link";
import { getCategories, getProducts, type Business, type Product } from "@/lib/api";
import { SITE_URL } from "@/lib/share";
import { JsonLd } from "@/lib/seo";
import { AddToCartButton } from "../cart";
import {
  businessContact,
  getBusinessOrNotFound,
  productNameTransition,
  toCartProduct,
} from "../catalog";
import { MapPinIcon } from "../icons";
import { ExpandableDescription, ShareCatalogButton } from "./header-actions";
import { priceFormatter } from "@/lib/format";
import { ProductImage } from "../product-image";
import { catalogHref, CategoryFilter, Pagination, ProductSearch } from "./search-and-pages";


const PAGE_SIZE = 20;

// Lee ?page=, ?q= y ?categoria= de la URL. Una categoría que no es un número se ignora.
function readParams(sp: { [key: string]: string | string[] | undefined }) {
  const page = Math.max(1, Number(sp.page) || 1);
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const categoria = Number(sp.categoria);
  return { page, q, categoria: Number.isInteger(categoria) && categoria > 0 ? categoria : undefined };
}

// Enlace canónico: Google cuenta como una sola página el catálogo con el id, con un slug viejo o con el actual.
// Las páginas 2, 3… y cada categoría son canónicas de sí mismas (tienen otros productos). Las búsquedas no se
// indexan: repetirían los mismos productos en miles de URLs.
export async function generateMetadata({ params, searchParams }: PageProps<"/[businessId]">): Promise<Metadata> {
  const { businessId: key } = await params;
  const { page, q, categoria } = readParams(await searchParams);
  const business = await getBusinessOrNotFound(key);

  return {
    alternates: { canonical: catalogHref(business.slug, { page, categoria }) },
    ...(q && { robots: { index: false, follow: true } }),
  };
}

export default async function CatalogPage({ params, searchParams }: PageProps<"/[businessId]">) {
  const { businessId: key } = await params;
  const { page, q, categoria: categoriaParam } = readParams(await searchParams);

  // Los enlaces viejos (id largo o slug anterior) ya los redirige el layout al slug actual.
  const business = await getBusinessOrNotFound(key);
  const { slug } = business;
  const categories = await getCategories(business.id);
  // Una categoría que ya no existe o quedó vacía (enlace viejo) muestra todos los productos.
  const categoria = categories.some((c) => c.id === categoriaParam) ? categoriaParam : undefined;
  const products = await getProducts(business.id, page, PAGE_SIZE, q, categoria);

  const totalPages = Math.max(1, Math.ceil(products.total / PAGE_SIZE));
  const formatPrice = priceFormatter(business.currency);
  // Un negocio sin productos no necesita buscador.
  const showSearch = q !== "" || products.total > 0;
  // Con una sola categoría los filtros y los títulos no aportan nada.
  const showCategories = categories.length > 1;
  // En "Todos" los productos van bajo el título de su categoría (la API los manda ordenados por categoría).
  const groups = showCategories && !categoria ? groupByCategory(products.items) : [{ name: null, items: products.items }];

  return (
    <>
    <BusinessHeader business={business} />
    <main className="mx-auto w-full max-w-6xl px-4 pt-6 pb-12">
      <JsonLd data={storeJsonLd(business)} />
      {/* Sin WhatsApp el carrito no aparece (ver cart.tsx): se explica en vez de dejar al comprador sin saber cómo pedir. */}
      {!businessContact(business).whatsapp && (
        <p className="mb-6 max-w-2xl rounded-lg border border-foreground/15 bg-foreground/5 px-4 py-3 text-sm text-foreground/80">
          Esta tienda todavía no recibe pedidos por aquí. Puedes ver sus productos y escribirle por sus redes sociales.
        </p>
      )}

      {showSearch && <ProductSearch slug={slug} q={q} />}
      {showCategories && <CategoryFilter slug={slug} q={q} categories={categories} active={categoria} />}

      {q && products.total > 0 && (
        <p className="mb-4 text-sm text-foreground/70">
          {products.total} {products.total === 1 ? "resultado" : "resultados"} para «{q}» ·{" "}
          <Link href={catalogHref(slug, { categoria })} className="underline">
            Quitar búsqueda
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
        <div className="space-y-10">
          {groups.map((group, i) => (
            <section key={`${group.name}-${i}`} aria-label={group.name ?? undefined}>
              {group.name && <h2 className="mb-4 text-lg font-semibold sm:text-xl">{group.name}</h2>}
              <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
                {group.items.map((product) => (
                  <ProductCard key={product.id} slug={slug} product={product} formatPrice={formatPrice} />
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}

      {totalPages > 1 && <Pagination slug={slug} q={q} categoria={categoria} page={page} totalPages={totalPages} />}
    </main>
    </>
  );
}

// Junta los productos seguidos de la misma categoría. Si una categoría sigue en la página siguiente,
// esa página repite su título: así se sabe qué se está viendo.
function groupByCategory(items: Product[]) {
  const groups: { name: string | null; items: Product[] }[] = [];
  for (const product of items) {
    const last = groups.at(-1);
    if (last && last.name === product.category.name) last.items.push(product);
    else groups.push({ name: product.category.name, items: [product] });
  }
  return groups;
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

// Encabezado: logo a la izquierda; nombre, descripción y dirección a la derecha, sobre una franja del
// color principal que va de borde a borde de la pantalla. El texto usa el color legible sobre ese fondo
// (primary-foreground: blanco o negro según el color). Para escribir a la tienda está el botón flotante
// de WhatsApp (cart.tsx), así que aquí no se repite.
function BusinessHeader({ business }: { business: Business }) {
  const { address } = businessContact(business);

  return (
    <header className="bg-primary text-primary-foreground">
      <div className="mx-auto flex w-full max-w-6xl items-start gap-4 px-4 py-6 sm:gap-6 sm:py-10">
        {business.logo ? (
          // eslint-disable-next-line @next/next/no-img-element -- las imágenes ya vienen optimizadas desde Cloudinary
          <img
            src={business.logo}
            alt=""
            className="h-20 w-20 shrink-0 rounded-full bg-background object-cover ring-4 ring-primary-foreground/25 sm:h-28 sm:w-28"
          />
        ) : (
          <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-primary-foreground text-3xl font-semibold text-primary sm:h-28 sm:w-28 sm:text-4xl">
            {business.name.charAt(0).toUpperCase()}
          </div>
        )}

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
            <h1 className="text-2xl font-semibold sm:text-3xl">{business.name}</h1>
            <ShareCatalogButton url={`${SITE_URL}/${business.slug}`} businessName={business.name} />
          </div>
          {business.description && <ExpandableDescription text={business.description} />}
          {address && (
            <a
              href={address.href}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 flex w-fit items-start gap-1.5 text-sm text-primary-foreground/80 hover:text-primary-foreground hover:underline"
            >
              <MapPinIcon className="mt-0.5 h-4 w-4 shrink-0" />
              {address.label}
            </a>
          )}
        </div>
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
        {/* Sin la categoría en la tarjeta: ya está en el título del grupo o en el filtro elegido. */}
        <div className="px-3 pt-3">
          <ViewTransition name={productNameTransition(product.id)} share="morph" default="none">
            <h3 className="w-fit font-medium group-hover:underline">{product.name}</h3>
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