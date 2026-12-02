import {
  Beer, Cake, Citrus, Coffee, Cookie, Croissant, CupSoda, GlassWater, IceCreamCone, Leaf, Milk, Salad, Sandwich, Soup, Sparkles,
  UtensilsCrossed, type LucideIcon,
} from "lucide-react";

export const CATEGORY_ICONS: Record<string, LucideIcon> = {
  Coffee, Milk, Sparkles, Leaf, UtensilsCrossed, Cookie, CupSoda, IceCream: IceCreamCone, Croissant, Sandwich, Cake, Soup, GlassWater, Beer, Citrus, Salad,
};

export const CATEGORY_ICON_OPTIONS = Object.keys(CATEGORY_ICONS);

export function categoryIcon(name?: string | null): LucideIcon {
  return (name && CATEGORY_ICONS[name]) || Coffee;
}

export function CategoryIcon({ name, className }: { name?: string | null; className?: string }) {
  const I = categoryIcon(name);
  return <I className={className ?? "size-5"} />;
}
