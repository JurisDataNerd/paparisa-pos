import { cn } from "@/lib/format";

export function Logo({
  className = "size-10",
  variant = "mark",
}: {
  className?: string;
  variant?: "mark" | "full";
}) {
  const src = variant === "full" ? "/logo-paparisa.png" : "/logo-paparisa-1.png";
  const alt = variant === "full" ? "Paparisa Bandrey" : "Logo Paparisa";
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={alt} className={cn("object-contain select-none", className)} />
  );
}
