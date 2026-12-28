import type { Metadata } from "next";
import Link from "next/link";
import { getOffers, type Business } from "@/lib/api";
import { imageAt, shareImage } from "@/lib/image";
import { NODUZA_SHARE_IMAGE } from "@/lib/share";
import { clip } from "@/lib/seo";
import { themeStyle } from "@/lib/theme";
import { CartProvider } from "./cart";
import { businessContact, getBusinessOrNotFound, getStoreOrRedirect } from "./catalog";
import { OffersProvider } from "./offers";
import { BookIcon, GlobeIcon, MailIcon, MapPinIcon, WhatsAppIcon } from "./icons";

// Metadatos del catálogo: el logo del negocio es el favicon y la imagen al compartir el enlace.
// Si el negocio no tiene logo se mantienen los de Noduza. La página de producto cambia la imagen por la del producto.
export async function generateMetadata({ params }: LayoutProps<"/[businessId]">): Promise<Metadata> {
  const { businessId } = await params;
  const business = await getBusinessOrNotFound(businessId);
  const description = clip(business.description?.trim() || `Mira el catálogo de ${business.name} y haz tu pedido por WhatsApp.`);

  return {
    // En Google se lee "Sabor Urbano · Catálogo"; al compartir por WhatsApp se ve solo el nombre (openGraph).
    title: `${business.name} · Catálogo`,
    description,
    ...(business.logo && { icons: { icon: imageAt(business.logo, 320), apple: imageAt(business.logo, 320) } }),
    // Las tiendas de ejemplo no son negocios reales: no deben aparecer en Google.
    // Las páginas del negocio que no definen robots (catálogo y productos) heredan esto.
    ...(business.isDemo && { robots: { index: false, follow: true } }),
    openGraph: {
      title: business.name,
      description,
      siteName: business.name,
      locale: "es_PE",
      type: "website",
      // openGraph reemplaza entero al del layout raíz, así que la imagen de Noduza se repite como respaldo.
      images: [business.logo ? shareImage(business.logo, business.name) : NODUZA_SHARE_IMAGE],
    },
  };
}

// El layout se mantiene al navegar entre el catálogo y el detalle de producto,
// así el carrito y los colores del negocio no se vuelven a montar.
export default async function BusinessLayout({ children, params }: LayoutProps<"/[businessId]">) {
  const { businessId } = await params;
  const business = await getStoreOrRedirect(businessId);
  const { offers, now } = await getOffers(business.id);

  return (
    <div style={themeStyle(business.catalogSettings)} className="flex flex-1 flex-col bg-background font-sans text-foreground">
      {business.isDemo && <DemoBar />}
      {/* El carrito se guarda con el id: no se pierde si la tienda cambia su enlace. */}
      <OffersProvider offers={offers} serverNow={now} currency={business.currency}>
        <CartProvider
          businessId={business.id}
          businessName={business.name}
          phone={business.phone}
          address={business.address}
          currency={business.currency}
        >
          <div className="flex-1">{children}</div>
          <BusinessFooter business={business} />
        </CartProvider>
      </OffersProvider>
    </div>
  );
}

// Aviso de tienda de ejemplo: una línea arriba de todo. No flota, así que no tapa el logo ni los botones.
function DemoBar() {
  return (
    <p className="flex items-center justify-center gap-1.5 bg-neutral-900 px-3 py-1.5 text-xs font-medium text-white">
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-amber-500" />
      Tienda de ejemplo
    </p>
  );
}

function BusinessFooter({ business }: { business: Business }) {
  const { whatsapp, email, website, address } = businessContact(business);
  const contacts = [
    { link: whatsapp, icon: <WhatsAppIcon />, external: true },
    { link: email, icon: <MailIcon />, external: false },
    { link: website, icon: <GlobeIcon />, external: true },
    { link: address, icon: <MapPinIcon />, external: true },
  ].flatMap(({ link, ...rest }) => (link ? [{ ...link, ...rest }] : []));

  return (
    <footer className="border-t border-foreground/15 text-sm print:hidden">
      <div className="mx-auto grid w-full max-w-6xl gap-8 px-4 py-10 sm:grid-cols-2">
        {/* La descripción ya está en el encabezado del catálogo: aquí solo el nombre. */}
        <div>
          <p className="text-base font-semibold">{business.name}</p>
        </div>

        {contacts.length > 0 && (
          <div>
            <p className="font-semibold">Contacto</p>
            <ul className="mt-2 space-y-2">
              {contacts.map((contact) => (
                <li key={contact.href}>
                  <a
                    href={contact.href}
                    {...(contact.external && { target: "_blank", rel: "noopener noreferrer" })}
                    className="flex items-start gap-2 text-foreground/70 hover:text-foreground hover:underline"
                  >
                    <span className="mt-0.5 shrink-0">{contact.icon}</span>
                    <span className="break-all">{contact.label}</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* Espacio inferior extra para que los botones flotantes (WhatsApp y carrito) no tapen el texto. */}
      <div className="flex flex-col items-center gap-3 border-t border-foreground/15 px-4 pt-4 pb-40 text-center text-xs text-foreground/50">
        {/* Obligatorio para vender en Perú. */}
        <Link
          href={`/${business.slug}/libro-reclamaciones`}
          className="inline-flex items-center gap-1.5 rounded-md border border-foreground/20 px-3 py-1.5 text-sm font-medium text-foreground/70 hover:border-foreground/40 hover:text-foreground"
        >
          <BookIcon />
          Libro de Reclamaciones
        </Link>
        <p>
          © {new Date().getFullYear()} {business.name} · Catálogo creado con Noduza
        </p>
      </div>
    </footer>
  );
}
