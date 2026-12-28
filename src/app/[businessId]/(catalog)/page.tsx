import type { Metadata } from "next";
import { ViewTransition } from "react";
import Link from "next/link";
import { getCategories, getOffers, getProducts, type Business, type Product } from "@/lib/api";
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
import { imageAt } from "@/lib/image";
import { endDateLabel, isActive } from "@/lib/offers";
import { ProductImage } from "../product-image";
import { OfferBanner, OfferTags } from "../offers";
import { ProductPrice } from "../product-price";
import { catalogHref, CategoryFilter, Pagination, ProductSearch } from "./search-and-pages";


const PAGE_SIZE = 20;

// Una categoría con menos productos que esto deja su fila casi vacía. Si la mitad o más son así, "Todos" es
// una sola cuadrícula en vez de un título por categoría.
const MIN_PRODUCTS_PER_GROUP = 3;

// Lee ?page=, ?q=, ?categoria= y ?oferta= de la URL. Una categoría u oferta que no es un número se ignora.
function readParams(sp: { [key: string]: string | string[] | undefined }) {
  const page = Math.max(1, Number(sp.page) || 1);
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const id = (value: unknown) => (Number.isInteger(Number(value)) && Number(value) > 0 ? Number(value) : undefined);
  return { page, q, categoria: id(sp.categoria), oferta: id(sp.oferta) };
}

// Enlace canónico: Google cuenta como una sola página el catálogo con el id, con un slug viejo o con el actual.
// Las páginas 2, 3… y cada categoría son canónicas de sí mismas (tienen otros productos). Las búsquedas no se
// indexan: repetirían los mismos productos en miles de URLs. Una oferta es pasajera: su canónica es el catálogo.
export async function generateMetadata({ params, searchParams }: PageProps<"/[businessId]">): Promise<Metadata> {
  const { businessId: key } = await params;
  const { page, q, categoria, oferta } = readParams(await searchParams);
  const business = await getBusinessOrNotFound(key);

  return {
    alternates: { canonical: catalogHref(business.slug, oferta ? {} : { page, categoria }) },
    ...(q && { robots: { index: false, follow: true } }),
  };
}

export default async function CatalogPage({ params, searchParams }: PageProps<"/[businessId]">) {
  const { businessId: key } = await params;
  const { page, q, categoria: categoriaParam, oferta: ofertaParam } = readParams(await searchParams);

  // Los enlaces viejos (id largo o slug anterior) ya los redirige el layout al slug actual.
  const business = await getBusinessOrNotFound(key);
  const { slug } = business;
  const categories = await getCategories(business.id);
  // Una categoría que ya no existe o quedó vacía (enlace viejo) muestra todos los productos.
  const categoria = categories.some((c) => c.id === categoriaParam) ? categoriaParam : undefined;
  // Una oferta que ya terminó (enlace viejo) también muestra todos los productos.
  const { offers, now } = await getOffers(business.id);
  const offer = offers.find((o) => o.id === ofertaParam && isActive(o, now));
  const products = await getProducts(business.id, page, PAGE_SIZE, q, categoria, offer?.id);

  const totalPages = Math.max(1, Math.ceil(products.total / PAGE_SIZE));
  // Un negocio sin productos no necesita buscador.
  const showSearch = q !== "" || !!offer || products.total > 0;
  // Con una sola categoría los filtros y los títulos no aportan nada.
  const showCategories = categories.length > 1;
  // En "Todos" los productos van bajo el título de su categoría (la API los manda ordenados por categoría),
  // salvo que haya muy pocos por categoría o sea una búsqueda: ahí van juntos y la tarjeta dice su categoría.
  const showingAll = showCategories && !categoria && !offer;
  const smallCategories = categories.filter((c) => c.productCount < MIN_PRODUCTS_PER_GROUP).length;
  const grouped = showingAll && !q && smallCategories < categories.length / 2;
  const groups = grouped ? groupByCategory(products.items) : [{ name: null, items: products.items }];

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

      <OfferBanner slug={slug} selected={offer?.id} />

      {showSearch && <ProductSearch slug={slug} q={q} />}
      {showCategories && <CategoryFilter slug={slug} q={q} categories={categories} active={offer ? null : categoria} />}

      {offer && (
        <p className="mb-4 text-sm text-foreground/70">
          Productos de «{offer.name}», hasta el {endDateLabel(offer)} ·{" "}
          <Link href={catalogHref(slug, {})} scroll={false} className="underline">
            Ver todos
          </Link>
        </p>
      )}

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
          <p className="text-foreground/70">
            {offer ? "Esta oferta no tiene productos disponibles por ahora." : "Este negocio aún no tiene productos."}
          </p>
        )
      ) : (
        <div className="space-y-10">
          {groups.map((group, i) => (
            <section key={`${group.name}-${i}`} aria-label={group.name ?? undefined}>
              {group.name && <h2 className="mb-4 text-lg font-semibold sm:text-xl">{group.name}</h2>}
              <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
                {group.items.map((product) => (
                  <ProductCard
                    key={product.id}
                    slug={slug}
                    product={product}
                    showCategory={showCategories && !categoria && !grouped}
                  />
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}

      {totalPages > 1 && <Pagination slug={slug} q={q} categoria={categoria} oferta={offer?.id} page={page} totalPages={totalPages} />}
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

// Encabezado de la tienda. Para escribirle está el botón flotante de WhatsApp (cart.tsx), así que aquí no se repite.
// - Con portada: la foto arriba, el logo montado sobre su borde y el texto debajo, sobre el fondo del catálogo.
//   El texto no va encima de la foto porque con muchas imágenes no se leería.
// - Sin portada: franja del color principal de borde a borde, con el texto en el color legible sobre él.
function BusinessHeader({ business }: { business: Business }) {
  const desktop = business.catalogSettings?.coverDesktopUrl;
  const mobile = business.catalogSettings?.coverMobileUrl;
  const share = { url: `${SITE_URL}/${business.slug}`, businessName: business.name };

  if (desktop || mobile) {
    return (
      <header className="mx-auto w-full max-w-6xl sm:px-4 sm:pt-4">
        <div className="relative">
          <CoverImage desktop={desktop} mobile={mobile} />
          <div className="absolute top-3 right-3">
            <ShareCatalogButton {...share} onCover />
          </div>
        </div>
        <div className="flex flex-col gap-3 px-4 sm:flex-row sm:gap-6 sm:px-6">
          <BusinessLogo business={business} className="relative -mt-12 ring-background sm:-mt-10" />
          <div className="min-w-0 flex-1 sm:pt-4">
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{business.name}</h1>
            <BusinessInfo business={business} />
          </div>
        </div>
      </header>
    );
  }

  return (
    <header className="bg-primary text-primary-foreground">
      <div className="mx-auto flex w-full max-w-6xl items-start gap-4 px-4 py-6 sm:gap-6 sm:py-10">
        <BusinessLogo business={business} className="ring-primary-foreground/25" />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <h1 className="min-w-0 text-2xl font-bold tracking-tight wrap-break-word sm:text-3xl">{business.name}</h1>
            <ShareCatalogButton {...share} />
          </div>
          <BusinessInfo business={business} />
        </div>
      </div>
    </header>
  );
}

// El navegador descarga solo la portada de su tamaño de pantalla. Si la tienda subió una sola, sirve para ambos.
// Las proporciones (2:1 en celular, 4:1 en computadora) son las que sugiere el panel al subirlas.
function CoverImage({ desktop, mobile }: { desktop?: string | null; mobile?: string | null }) {
  const small = mobile ? imageAt(mobile, 1080) : imageAt(desktop!, 1920);
  const large = imageAt((desktop || mobile)!, 1920);
  return (
    <picture>
      <source media="(min-width: 640px)" srcSet={large} />
      <img
        src={small}
        alt=""
        fetchPriority="high"
        className="aspect-2/1 w-full bg-foreground/5 object-cover sm:aspect-4/1 sm:rounded-2xl"
      />
    </picture>
  );
}

function BusinessLogo({ business, className }: { business: Business; className: string }) {
  const size = "h-20 w-20 shrink-0 rounded-full ring-4 sm:h-28 sm:w-28";
  return business.logo ? (
    // eslint-disable-next-line @next/next/no-img-element -- Cloudinary ya entrega la imagen optimizada (lib/image.ts)
    <img src={imageAt(business.logo, 320)} alt="" className={`${size} bg-background object-cover ${className}`} />
  ) : (
    <div
      className={`${size} flex items-center justify-center bg-primary-foreground text-3xl font-semibold text-primary sm:text-4xl ${className}`}
    >
      {business.name.charAt(0).toUpperCase()}
    </div>
  );
}

function BusinessInfo({ business }: { business: Business }) {
  const { address } = businessContact(business);
  return (
    <>
      {business.description && <ExpandableDescription text={business.description} />}
      {address && (
        <a
          href={address.href}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-2 flex w-fit items-start gap-1.5 text-sm opacity-80 hover:underline hover:opacity-100"
        >
          <MapPinIcon className="mt-0.5 h-4 w-4 shrink-0" />
          {address.label}
        </a>
      )}
    </>
  );
}

function ProductCard({
  slug,
  product,
  showCategory,
}: {
  slug: string;
  product: Product;
  // Solo si no se ve ya en el título del grupo o en el filtro elegido.
  showCategory: boolean;
}) {
  const cartProduct = toCartProduct(product);
  return (
    <li className="flex flex-col overflow-hidden rounded-xl border border-foreground/10 transition-shadow hover:shadow-md">
      <Link href={`/${slug}/productos/${product.id}`} className="group block">
        <div className="relative">
          <ProductImage
            product={product}
            loading="lazy"
            sizes="(min-width: 1024px) 270px, (min-width: 640px) 33vw, 50vw"
          />
          <OfferTags product={cartProduct} />
        </div>
        <div className="px-3 pt-3">
          {showCategory && <p className="mb-0.5 truncate text-xs text-foreground/60">{product.category.name}</p>}
          <ViewTransition name={productNameTransition(product.id)} share="morph" default="none">
            <h3 className="w-fit font-medium group-hover:underline">{product.name}</h3>
          </ViewTransition>
        </div>
      </Link>
      {/* Al fondo de la tarjeta: los botones de una fila quedan alineados aunque un nombre ocupe dos líneas. */}
      <div className="mt-auto px-3 pb-3">
        <ProductPrice product={cartProduct} />
        <AddToCartButton product={cartProduct} />
      </div>
    </li>
  );
}