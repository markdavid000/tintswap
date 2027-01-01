import { cn } from "cn";
import Image from "next/image";

interface LandingImageProps {
  name: string;
  alt: string;
  sizes: string;
  className?: string;
  dark?: boolean;
}

export function LandingImage({ name, alt, sizes, className, dark = false }: LandingImageProps) {
  if (!dark) {
    return (
      <Image
        src={`/landing/${name}.webp`}
        alt={alt}
        fill
        sizes={sizes}
        className={cn("object-cover", className)}
      />
    );
  }
  return (
    <>
      <Image
        src={`/landing/${name}.webp`}
        alt={alt}
        fill
        sizes={sizes}
        className={cn("object-cover dark:hidden", className)}
      />
      <Image
        src={`/landing/${name}-dark.webp`}
        alt={alt}
        fill
        sizes={sizes}
        className={cn("hidden object-cover dark:block", className)}
      />
    </>
  );
}
