import { cn } from "cn";
import Image from "next/image";

interface LandingImageProps {
  name: string;
  alt: string;
  sizes: string;
  className?: string;
}

export function LandingImage({ name, alt, sizes, className }: LandingImageProps) {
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
