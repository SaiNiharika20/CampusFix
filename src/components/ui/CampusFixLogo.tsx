interface LogoProps {
  variant?: "light" | "dark";
  size?: "sm" | "md";
}

export function CampusFixLogo({ variant = "dark", size = "md" }: LogoProps) {
  const iconSize = size === "sm" ? 26 : 30;
  const textColor = variant === "light" ? "text-white" : "text-[#0B1F3A]";
  const markBg = variant === "light" ? "#14B8A6" : "#0B1F3A";
  const markAccent = variant === "light" ? "#0B1F3A" : "#14B8A6";

  return (
    <span className={`inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 select-none ${textColor}`}>
      <svg
        width={iconSize}
        height={iconSize}
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect width="32" height="32" rx="8" fill={markBg} />
        <path
          d="M16 6L24 11V21L16 26L8 21V11L16 6Z"
          stroke={variant === "light" ? "#0B1F3A" : "#FFFFFF"}
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
        <path
          d="M12.5 16.5L15 19L20 13.5"
          stroke={markAccent}
          strokeWidth="2.25"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span className={`font-bold tracking-tight ${size === "sm" ? "text-base" : "text-lg"}`}>
        Campus Fix
      </span>
    </span>
  );
}
