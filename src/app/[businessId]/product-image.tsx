import { ViewTransition } from "react";
import { imageAt, imageSrcSet } from "@/lib/image";
import { productImageTransition } from "./catalog";
import { ImageIcon } from "./icons";

export function ProductImage({
  product,
  loading,
  sizes,
  className = "",
}: {
  product: { id: number; name: string; imageUrl: string };
  loading?: "lazy" | "eager";
  // Ancho con el que se muestra (atributo `sizes`): el navegador descarga solo el tamaño que necesita.
  sizes: string;
  className?: string;
}) {
  return (
    <ViewTransition name={productImageTransition(product.id)} share="morph" default="none">
      {product.imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- Cloudinary ya entrega la imagen optimizada (lib/image.ts)
        <img
          src={imageAt(product.imageUrl, 640)}
          srcSet={imageSrcSet(product.imageUrl, [320, 640, 1200])}
          sizes={sizes}
          alt={product.name}
          loading={loading}
          className={`aspect-square w-full object-cover ${className}`}
        />
      ) : (
        <div
          role="img"
          aria-label={`${product.name} (sin foto)`}
          className={`flex aspect-square w-full items-center justify-center bg-foreground/5 text-foreground/25 ${className}`}
        >
          <ImageIcon className="h-1/4 w-1/4" />
        </div>
      )}
    </ViewTransition>
  );
}
