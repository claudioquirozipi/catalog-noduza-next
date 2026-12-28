import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { ApiError, getBusiness, getProduct, type Business, type Product } from "@/lib/api";
import { PATH_HEADER } from "@/lib/path-header";
import { whatsappDigits } from "@/lib/whatsapp";
import type { CartProduct } from "./cart";

function notFoundOn404(error: unknown): never {
  if (error instanceof ApiError && error.status === 404) notFound();
  throw error;
}

// El segmento [businessId] de la URL es la "llave" de la tienda: su slug (noduza.com/sabor-urbano),
// un slug que usó antes o su id largo (enlaces compartidos antes de que existieran los slugs).
export function getBusinessOrNotFound(key: string) {
  return getBusiness(key).catch(notFoundOn404);
}

// Para el layout: si la URL no usa el slug actual (id largo o slug viejo), redirige a la misma página
// con el slug, conservando el resto de la ruta y los parámetros (búsqueda, página, utm_*).
// Se hace en el layout porque corre antes del esqueleto de carga (loading.tsx): así el servidor responde
// con una redirección real y no con una página que después salta a otra.
// Redirección temporal (307): si la tienda vuelve a un enlace que usó antes, el navegador no debe
// tener guardada la redirección vieja.
export async function getStoreOrRedirect(key: string) {
  const business = await getBusinessOrNotFound(key);
  if (key !== business.slug) {
    // La ruta pedida llega en una cabecera desde src/proxy.ts. Si faltara, se va al inicio de la tienda.
    const requested = new URL((await headers()).get(PATH_HEADER) ?? "/", "http://localhost");
    const rest = requested.pathname.split("/").slice(2).join("/");
    redirect(`/${business.slug}${rest ? `/${rest}` : ""}${requested.search}`);
  }
  return business;
}

export function getProductOrNotFound(businessId: string, productId: string) {
  if (!/^\d+$/.test(productId)) notFound();
  return getProduct(businessId, productId).catch(notFoundOn404);
}

// Enlaces de contacto listos para usar; cada uno es null si el negocio no llenó el dato.
export function businessContact(business: Business) {
  const phoneDigits = whatsappDigits(business.phone);
  const website = business.website?.trim();
  const address = business.address?.trim();
  return {
    whatsapp: phoneDigits ? { label: business.phone!, href: `https://wa.me/${phoneDigits}` } : null,
    email: business.email ? { label: business.email, href: `mailto:${business.email}` } : null,
    website: website
      ? {
          label: website.replace(/^https?:\/\//i, "").replace(/\/$/, ""),
          href: /^https?:\/\//i.test(website) ? website : `https://${website}`,
        }
      : null,
    address: address
      ? { label: address, href: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}` }
      : null,
  };
}

export function toCartProduct(product: Product): CartProduct {
  return {
    id: product.id,
    code: product.code,
    name: product.name,
    price: Number(product.price),
    imageUrl: product.imageUrl,
    stock: product.stock,
    categoryId: product.category.id,
  };
}

// Nombres compartidos entre la tarjeta del catálogo y la página de detalle:
// React anima entre los elementos que tienen el mismo nombre (ver globals.css).
export const productImageTransition = (id: number) => `product-image-${id}`;
export const productNameTransition = (id: number) => `product-name-${id}`;
