import React, { useId } from "react";

export const AURA_ICON_SVG_DATA_URI =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100' fill='none'%3E%3Cdefs%3E%3ClinearGradient id='bg' x1='8' y1='6' x2='92' y2='94' gradientUnits='userSpaceOnUse'%3E%3Cstop offset='0%25' stop-color='%231E293B'/%3E%3Cstop offset='100%25' stop-color='%230F172A'/%3E%3C/linearGradient%3E%3ClinearGradient id='ring' x1='18' y1='18' x2='82' y2='82' gradientUnits='userSpaceOnUse'%3E%3Cstop offset='0%25' stop-color='%2338BDF8'/%3E%3Cstop offset='50%25' stop-color='%23818CF8'/%3E%3Cstop offset='100%25' stop-color='%23C084FC'/%3E%3C/linearGradient%3E%3ClinearGradient id='core' x1='30' y1='26' x2='70' y2='74' gradientUnits='userSpaceOnUse'%3E%3Cstop offset='0%25' stop-color='%2367E8F9'/%3E%3Cstop offset='55%25' stop-color='%23818CF8'/%3E%3Cstop offset='100%25' stop-color='%23E879F9'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect x='4' y='4' width='92' height='92' rx='24' fill='url(%23bg)'/%3E%3Ccircle cx='50' cy='50' r='33' stroke='url(%23ring)' stroke-width='4.5' stroke-opacity='0.35'/%3E%3Cpath d='M50 17 A33 33 0 1 1 20.5 64.5' stroke='url(%23ring)' stroke-width='5.5' stroke-linecap='round'/%3E%3Cpath d='M50 25 C52.8 40.5 59.5 47.2 75 50 C59.5 52.8 52.8 59.5 50 75 C47.2 59.5 40.5 52.8 25 50 C40.5 47.2 47.2 40.5 50 25 Z' fill='url(%23core)'/%3E%3Ccircle cx='72' cy='28' r='4.5' fill='%2367E8F9'/%3E%3C/svg%3E";

interface AuraLogoProps {
  className?: string;
}

export const AuraLogo: React.FC<AuraLogoProps> = ({
  className = "w-7 h-7",
}) => {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const bgId = `aura-bg-${uid}`;
  const ringId = `aura-ring-${uid}`;
  const coreId = `aura-core-${uid}`;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 100 100"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <linearGradient
          id={bgId}
          x1="8"
          y1="6"
          x2="92"
          y2="94"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#1E293B" />
          <stop offset="100%" stopColor="#0F172A" />
        </linearGradient>
        <linearGradient
          id={ringId}
          x1="18"
          y1="18"
          x2="82"
          y2="82"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="50%" stopColor="#818CF8" />
          <stop offset="100%" stopColor="#C084FC" />
        </linearGradient>
        <linearGradient
          id={coreId}
          x1="30"
          y1="26"
          x2="70"
          y2="74"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#67E8F9" />
          <stop offset="55%" stopColor="#818CF8" />
          <stop offset="100%" stopColor="#E879F9" />
        </linearGradient>
      </defs>
      <rect x="4" y="4" width="92" height="92" rx="24" fill={`url(#${bgId})`} />
      <circle
        cx="50"
        cy="50"
        r="33"
        stroke={`url(#${ringId})`}
        strokeWidth="4.5"
        strokeOpacity="0.35"
      />
      <path
        d="M50 17 A33 33 0 1 1 20.5 64.5"
        stroke={`url(#${ringId})`}
        strokeWidth="5.5"
        strokeLinecap="round"
      />
      <path
        d="M50 25 C52.8 40.5 59.5 47.2 75 50 C59.5 52.8 52.8 59.5 50 75 C47.2 59.5 40.5 52.8 25 50 C40.5 47.2 47.2 40.5 50 25 Z"
        fill={`url(#${coreId})`}
      />
      <circle cx="72" cy="28" r="4.5" fill="#67E8F9" />
    </svg>
  );
};
