import Image from "next/image";
import type { Tone } from "@/lib/rayons";
import { cn } from "@/lib/utils";

/**
 * Emplacement photo. En attendant les images IA (docs/images-a-generer.md), il affiche
 * un aplat de couleur vive avec un léger dégradé et un reflet, au format exact de la future photo.
 * Dès qu'un `src` est fourni, la vraie photo (next/image) prend la place.
 */
export function PhotoSlot({
  slot,
  tone,
  src,
  alt = "",
  sizes = "100vw",
  priority = false,
  className,
  imageClassName,
}: {
  /** Identifiant documenté dans docs/images-a-generer.md */
  slot: string;
  tone: Tone;
  src?: string;
  alt?: string;
  sizes?: string;
  priority?: boolean;
  className?: string;
  imageClassName?: string;
}) {
  return (
    <div data-image-slot={slot} className={cn("absolute inset-0 overflow-hidden", className)}>
      {src ? (
        <Image src={src} alt={alt} fill sizes={sizes} priority={priority} className={cn("object-cover", imageClassName)} />
      ) : (
        <div
          aria-hidden="true"
          className={cn("absolute inset-0", imageClassName)}
          style={{
            backgroundImage: `radial-gradient(110% 80% at 78% 12%, rgb(255 255 255 / 0.32), rgb(255 255 255 / 0) 55%), radial-gradient(90% 70% at 15% 100%, rgb(0 0 0 / 0.22), rgb(0 0 0 / 0) 60%), linear-gradient(150deg, ${tone[0]}, ${tone[1]})`,
          }}
        />
      )}
    </div>
  );
}
