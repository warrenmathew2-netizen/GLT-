import React from "react";

interface GlobalLegalLogoProps {
  variant?: "sidebar" | "compact" | "certificate";
  className?: string;
}

/**
 * Precision vector mark for Global Legal Translations:
 * True geometric circle (cx=50, cy=50, r=38) in deep navy (#0B2149) with
 * clean left/right breaks and a sweeping tapered wave ribbon extending past
 * the right meridian, paired with wide-tracked uppercase wordmark typography.
 */
export const GlobalLegalLogo: React.FC<GlobalLegalLogoProps> = ({
  variant = "sidebar",
  className = "",
}) => {
  const emblemSize =
    variant === "certificate"
      ? "w-[72px] h-16"
      : variant === "compact"
        ? "w-10 h-9"
        : "w-12 h-11";

  const emblem = (
    <svg
      viewBox="0 0 112 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`${emblemSize} shrink-0`}
      aria-hidden="true"
    >
      {/* Upper circular arc on true circle (cx=50, cy=50, r=38): 168deg clockwise to 346deg */}
      <path
        d="M 12.83 57.90 A 38 38 0 0 1 86.87 40.81"
        stroke="#0B2149"
        strokeWidth="4.3"
        strokeLinecap="butt"
      />
      {/* Lower circular arc on true circle (cx=50, cy=50, r=38): 2deg clockwise to 147deg */}
      <path
        d="M 87.98 51.33 A 38 38 0 0 1 18.13 70.70"
        stroke="#0B2149"
        strokeWidth="4.3"
        strokeLinecap="butt"
      />
      {/* Sweeping tapered wave ribbon intersecting lower-left rim and extending past right meridian */}
      <path
        d="M 15.6 66.2 C 33.5 68.8 48.0 59.5 63.5 51.4 C 78.2 43.8 92.2 44.2 107.2 52.8 C 94.0 48.6 80.5 49.4 66.5 57.8 C 51.5 66.8 38.2 75.4 19.6 72.4 L 15.6 66.2 Z"
        fill="#0B2149"
      />
    </svg>
  );

  if (variant === "certificate") {
    return (
      <div className={`flex flex-col items-center text-center ${className}`}>
        {emblem}
        <div className="mt-2.5 leading-tight text-[#0B2149]">
          <div className="text-[11px] font-medium tracking-[0.38em] uppercase pl-[0.38em]">
            Global Legal
          </div>
          <div className="text-[11px] font-medium tracking-[0.38em] uppercase pl-[0.38em] mt-0.5">
            Translations
          </div>
        </div>
      </div>
    );
  }

  if (variant === "compact") {
    return (
      <div className={`flex items-center gap-2.5 ${className}`}>
        {emblem}
        <span className="text-[13px] font-semibold tracking-tight text-[#0B2149] whitespace-nowrap">
          Global Legal Translations
        </span>
      </div>
    );
  }

  return (
    <div className={`flex items-center gap-3 ${className}`}>
      {emblem}
      <div className="leading-snug text-[#0B2149] min-w-0">
        <div className="text-[11px] font-semibold tracking-[0.22em] uppercase whitespace-nowrap">
          Global Legal
        </div>
        <div className="text-[11px] font-semibold tracking-[0.22em] uppercase whitespace-nowrap">
          Translations
        </div>
      </div>
    </div>
  );
};
