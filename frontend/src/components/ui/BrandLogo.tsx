import { Layers } from "lucide-react";

interface BrandLogoProps {
  variant?: "dark" | "light";
  size?: "sm" | "md";
}

export function BrandLogo({ variant = "dark", size = "md" }: BrandLogoProps) {
  const iconWrap =
    variant === "light"
      ? "bg-[#B9E4E8] text-[#071B2B]"
      : "bg-[#071B2B] text-[#B9E4E8]";
  const textColor = variant === "light" ? "text-white" : "text-[#071B2B]";
  const boxSize = size === "sm" ? "w-8 h-8" : "w-9 h-9";
  const textSize = size === "sm" ? "text-lg" : "text-xl";

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <div
        className={`${boxSize} ${iconWrap} rounded-lg flex items-center justify-center shrink-0`}
      >
        <Layers className="w-5 h-5" strokeWidth={2} />
      </div>
      <span className={`${textSize} font-bold tracking-tight ${textColor}`}>
        titip<span className={textColor}>.</span>
      </span>
    </div>
  );
}
