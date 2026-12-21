import React from 'react';
import { AmmoHolderKind, WeaponLevel } from '../game/types';

interface WeaponSilhouetteProps {
  level: WeaponLevel;
  ammoHolder?: AmmoHolderKind;
  className?: string;
}

/**
 * Flat white vector weapon silhouettes (80-85% white, no gradients or textures)
 * representing all 6 PVC blowgun progression tiers + optional Porta-Dardos (+3) or Tambor (+6).
 */
export const WeaponSilhouette: React.FC<WeaponSilhouetteProps> = ({
  level,
  ammoHolder = 'none',
  className = 'w-44 h-12',
}) => {
  const isFive = level === 7;
  const isSniper = level === 6;
  const isDouble = level === 5;
  const hasRearGrip = level >= 2 && !isFive;
  const hasFrontGrip = level >= 3 && !isFive;
  const hasIronSight = level === 4 || level === 5;

  return (
    <svg
      viewBox="0 0 220 62"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Main PVC Barrel(s) */}
      {isFive ? (
        <>
          {/* 5-barrel PVC cluster silhouette matching the reference photo */}
          <rect x="24" y="10" width="158" height="4" rx="1" fill="currentColor" />
          <rect x="24" y="15.5" width="158" height="4" rx="1" fill="currentColor" />
          <rect x="24" y="21" width="158" height="4" rx="1" fill="currentColor" />
          <rect x="24" y="26.5" width="158" height="4" rx="1" fill="currentColor" />
          {/* 3 circular tape-wrapped spacer rings */}
          <rect x="44" y="8" width="9" height="24.5" rx="1.5" fill="currentColor" opacity="0.72" />
          <rect x="98" y="8" width="9" height="24.5" rx="1.5" fill="currentColor" opacity="0.72" />
          <rect x="152" y="8" width="9" height="24.5" rx="1.5" fill="currentColor" opacity="0.72" />
          {/* Lower parallel PVC rail + elbows */}
          <rect x="46" y="34" width="122" height="5" rx="1" fill="currentColor" />
          <rect x="44" y="30" width="6" height="9" rx="1" fill="currentColor" />
          <rect x="163" y="30" width="6" height="9" rx="1" fill="currentColor" />
          {/* Rear angled pistol grip & front vertical taped foregrip */}
          <path d="M56 38 L46 56 L55 57 L66 38 Z" fill="currentColor" />
          <rect x="148" y="38" width="9" height="19" rx="1.5" fill="currentColor" />
        </>
      ) : isDouble ? (
        <>
          <rect x="26" y="17" width="156" height="5.5" rx="1.2" fill="currentColor" />
          <rect x="26" y="24.5" width="156" height="5.5" rx="1.2" fill="currentColor" />
          {/* Tape binding notches */}
          <rect x="46" y="15.5" width="10" height="16" rx="1" fill="currentColor" opacity="0.65" />
          <rect x="104" y="15.5" width="10" height="16" rx="1" fill="currentColor" opacity="0.65" />
          <rect x="158" y="15.5" width="10" height="16" rx="1" fill="currentColor" opacity="0.65" />
        </>
      ) : (
        <rect
          x={isSniper ? 12 : 28}
          y="22"
          width={isSniper ? 196 : 152}
          height="6.5"
          rx="1.2"
          fill="currentColor"
        />
      )}

      {/* Rear curved PVC handle (L2-L6) */}
      {hasRearGrip && (
        <path
          d={
            isSniper
              ? 'M52 27 L46 49 C45.4 51.5 47 53 49.5 53 L55 53 C57 53 58.2 51.5 58.8 49.5 L64 27 Z'
              : 'M60 27 L54 49 C53.4 51.5 55 53 57.5 53 L63 53 C65 53 66.2 51.5 66.8 49.5 L72 27 Z'
          }
          fill="currentColor"
        />
      )}

      {/* Front curved PVC foregrip (L3-L6) */}
      {hasFrontGrip && (
        <path
          d={
            isSniper
              ? 'M126 27 L131 48 C131.5 50.2 133 51.5 135 51.5 L140 51.5 C142 51.5 143 50 142.6 48 L137 27 Z'
              : 'M124 27 L129 48 C129.5 50.2 131 51.5 133 51.5 L138 51.5 C140 51.5 141 50 140.6 48 L135 27 Z'
          }
          fill="currentColor"
        />
      )}

      {/* Improvised iron sights (L4 & L5) */}
      {hasIronSight && (
        <>
          <rect x="48" y="12" width="4" height="7" rx="0.8" fill="currentColor" />
          <circle cx="170" cy="12" r="4.2" stroke="currentColor" strokeWidth="2.2" />
          <line x1="170" y1="12" x2="170" y2="18" stroke="currentColor" strokeWidth="2" />
        </>
      )}

      {/* Improvised optical scope (L6 Sniper 70cm) */}
      {isSniper && (
        <>
          {/* Scope mounts */}
          <rect x="76" y="14" width="6" height="8.5" fill="currentColor" />
          <rect x="122" y="14" width="6" height="8.5" fill="currentColor" />
          {/* Main tube + eyepiece + objective bell */}
          <rect x="64" y="8" width="76" height="7.5" rx="1.5" fill="currentColor" />
          <polygon points="52,6.5 64,8 64,15.5 52,17" fill="currentColor" />
          <polygon points="140,8 156,5.5 156,18 140,15.5" fill="currentColor" />
          <rect x="99" y="5" width="7" height="3.5" rx="0.8" fill="currentColor" />
        </>
      )}

      {/* Side VERTICAL Porta-Dardos (+3) or Improvised Revolver Drum (+6) attached mid-barrel */}
      {ammoHolder === 'quiver' && (
        <g opacity="0.9">
          <rect x="88" y="29" width="24" height="4.5" rx="1" fill="currentColor" />
          {/* 3 vertical PVC tubes with vertical dart tips */}
          <rect x="90" y="18" width="4.2" height="17" rx="1" fill="currentColor" />
          <polygon points="90,35 92.1,42 94.2,35" fill="currentColor" />
          <rect x="97.8" y="18" width="4.2" height="17" rx="1" fill="currentColor" />
          <polygon points="97.8,35 99.9,42 102,35" fill="currentColor" />
          <rect x="105.6" y="18" width="4.2" height="17" rx="1" fill="currentColor" />
          <polygon points="105.6,35 107.7,42 109.8,35" fill="currentColor" />
        </g>
      )}
      {ammoHolder === 'drum' && (
        <g opacity="0.92">
          <rect x="94" y="28.5" width="12" height="4" rx="0.8" fill="currentColor" />
          <circle cx="100" cy="40.5" r="9.5" stroke="currentColor" strokeWidth="2.2" fill="none" />
          <circle cx="100" cy="40.5" r="2.1" fill="currentColor" />
          <circle cx="100" cy="34.5" r="1.7" fill="currentColor" />
          <circle cx="105.2" cy="37.5" r="1.7" fill="currentColor" />
          <circle cx="105.2" cy="43.5" r="1.7" fill="currentColor" />
          <circle cx="100" cy="46.5" r="1.7" fill="currentColor" />
          <circle cx="94.8" cy="43.5" r="1.7" fill="currentColor" />
          <circle cx="94.8" cy="37.5" r="1.7" fill="currentColor" />
        </g>
      )}
      {ammoHolder === 'belt' && (
        <g opacity="0.92">
          {/* Flexible hanging 10-dart ammo belt silhouette */}
          <rect x="86" y="28.5" width="28" height="3.2" rx="0.8" fill="currentColor" />
          <rect x="87" y="33" width="26" height="3.2" rx="0.8" fill="currentColor" />
          <rect x="88" y="37.5" width="24" height="3.2" rx="0.8" fill="currentColor" />
          <rect x="89.5" y="42" width="21" height="3.2" rx="0.8" fill="currentColor" />
          <rect x="91" y="46.5" width="18" height="3.2" rx="0.8" fill="currentColor" />
        </g>
      )}
    </svg>
  );
};

/**
 * Flat white vector paper cone dart icon for the HUD ammo counter.
 */
export const PaperDartIcon: React.FC<{ className?: string }> = ({ className = 'w-9 h-5' }) => (
  <svg
    viewBox="0 0 48 20"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    {/* Elongated rolled paper cone pointing right */}
    <polygon points="4,4 45,10 4,16 8,10" fill="currentColor" />
    {/* Subtle rolled open-base cutout */}
    <ellipse cx="5.5" cy="10" rx="2" ry="4.5" fill="#0b0f13" opacity="0.65" />
    {/* Tiny tape band near base */}
    <line x1="12" y1="5.4" x2="12" y2="14.6" stroke="#0b0f13" strokeWidth="1.8" opacity="0.55" />
  </svg>
);

/** Flat white vector paper sheet icon matching the reference crafting HUD */
export const PaperSheetIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <path d="M5 2.5H14.5L19.5 7.5V21.5H5V2.5Z" fill="currentColor" />
    <path d="M14.5 2.5V7.5H19.5" fill="#0b0f13" opacity="0.32" />
  </svg>
);

/** Flat white vector diagonal paper strip with cut perforations matching the reference crafting HUD */
export const PaperStripIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <g transform="rotate(-45 12 12)">
      <rect x="2" y="8.5" width="20" height="7" rx="0.8" fill="currentColor" />
      <line
        x1="4.5"
        y1="10.2"
        x2="19.5"
        y2="10.2"
        stroke="#0b0f13"
        strokeWidth="1.3"
        strokeDasharray="2 2"
        opacity="0.5"
      />
      <line
        x1="4.5"
        y1="13.8"
        x2="19.5"
        y2="13.8"
        stroke="#0b0f13"
        strokeWidth="1.3"
        strokeDasharray="2 2"
        opacity="0.5"
      />
    </g>
  </svg>
);

/** Flat white elongated paper-cone dart icon (rolled cone triangle with subtle spiral seam) */
export const PaperDartDiagonalIcon: React.FC<{ className?: string }> = ({
  className = 'w-6 h-6',
}) => (
  <svg
    viewBox="0 0 28 28"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    {/* Elongated narrow cone triangle pointing to top-right (25, 3) */}
    <path d="M25.5 2.5 L3.8 18.2 L9.8 24.2 Z" fill="currentColor" />
    {/* Open rolled-paper rear mouth ellipse */}
    <ellipse
      cx="6.8"
      cy="21.2"
      rx="4.2"
      ry="1.7"
      transform="rotate(45 6.8 21.2)"
      fill="#0b0f13"
      opacity="0.42"
    />
    {/* Subtle spiral rolled-paper overlap seams */}
    <line x1="10.2" y1="14.2" x2="13.8" y2="17.8" stroke="#0b0f13" strokeWidth="1.15" opacity="0.38" />
    <line x1="15.8" y1="9.8" x2="18.2" y2="12.2" stroke="#0b0f13" strokeWidth="1.05" opacity="0.34" />
  </svg>
);

/** Bottom-right stylized vector emblem: white rolled paper dart flying toward bullseye target */
export const DartTargetEmblem: React.FC<{ className?: string }> = ({ className = 'w-20 h-9' }) => (
  <svg
    viewBox="0 0 84 36"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <path d="M31 18 L5 11.5 L5 24.5 Z" fill="currentColor" />
    <ellipse cx="5.4" cy="18" rx="1.9" ry="6.2" fill="#0b0f13" opacity="0.4" />
    <line x1="13" y1="13.6" x2="11.5" y2="22.4" stroke="#0b0f13" strokeWidth="1.2" opacity="0.38" />
    <line x1="20" y1="15.3" x2="19" y2="20.7" stroke="#0b0f13" strokeWidth="1.1" opacity="0.35" />
    <line x1="34" y1="18" x2="43" y2="18" stroke="currentColor" strokeWidth="2.2" />
    <polygon points="42,14.5 48,18 42,21.5" fill="currentColor" />
    <circle cx="65" cy="18" r="13" stroke="currentColor" strokeWidth="2.4" />
    <circle cx="65" cy="18" r="7.5" stroke="currentColor" strokeWidth="2.2" />
    <circle cx="65" cy="18" r="2.8" fill="currentColor" />
    <line x1="65" y1="18" x2="77" y2="6" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
    <polygon points="75,4 81,2 79,8" fill="currentColor" />
  </svg>
);

/** Flat vector silhouette of the Karambit melee weapon */
export const KarambitSilhouette: React.FC<{ className?: string }> = ({
  className = 'w-28 h-11',
}) => (
  <svg
    viewBox="0 0 138 80"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <path
      fillRule="evenodd"
      clipRule="evenodd"
      fill="currentColor"
      d="
        M 9 27
        C 25 9, 53 3, 77 14
        L 79.5 13
        C 83.5 15, 87 18.5, 91 21.5
        C 99.5 25, 109.5 32.5, 118 44
        C 122.5 50.5, 125.5 56, 126.5 62
        C 127 65.5, 125.8 69.5, 126.2 74.5
        C 126.3 75.8, 124.8 75.8, 121.8 74.2
        C 116 76.4, 108 75.2, 103.5 70.2
        C 99.5 65.6, 99.2 58.8, 102.2 53.5
        C 103 50.2, 100.2 46.8, 95.2 46.5
        C 95.4 41.2, 91.5 37.2, 85.4 37.2
        C 84.5 31.4, 79.2 27.6, 72.5 29.2
        C 69.2 30, 66.2 32, 64 34.4
        L 61.5 31.4
        C 61.8 29.6, 60.4 27.8, 58 26.2
        C 45.5 18.2, 27.5 17.5, 9 27 Z
        M 113.5 53.5
        A 8.5 8.5 0 1 0 113.5 70.5
        A 8.5 8.5 0 1 0 113.5 53.5 Z
      "
    />
  </svg>
);

/** Compact vectorized diagonal paper dart icon for the HUD Ammo Holder (Porta-Dardos) rarity square */
export const DartSlotBadgeIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <path
      d="M3.5 19.5 L15.8 5.2 C17.3 4.3 19.3 5.2 20.1 7.2 C20.4 8.2 20.3 9.2 19.8 9.8 L3.5 19.5 Z"
      fill="#09090b"
      fillOpacity="0.34"
      stroke="#09090b"
      strokeWidth="1.9"
      strokeLinejoin="round"
    />
    <path d="M14.5 6.8 L19.5 7.4" stroke="#09090b" strokeWidth="1.5" strokeLinecap="round" />
    <path d="M9.6 12.6 L13.8 13.0" stroke="#09090b" strokeWidth="1.4" strokeLinecap="round" />
  </svg>
);

/** Compact vectorized revolver drum icon for the HUD Ammo Holder (Tambor +6) rarity square */
export const DrumSlotBadgeIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <circle
      cx="12"
      cy="12"
      r="8.2"
      fill="#09090b"
      fillOpacity="0.32"
      stroke="#09090b"
      strokeWidth="1.9"
    />
    <circle cx="12" cy="12" r="1.7" fill="#09090b" />
    <circle cx="12" cy="7.2" r="1.45" fill="#09090b" />
    <circle cx="16.1" cy="9.6" r="1.45" fill="#09090b" />
    <circle cx="16.1" cy="14.4" r="1.45" fill="#09090b" />
    <circle cx="12" cy="16.8" r="1.45" fill="#09090b" />
    <circle cx="7.9" cy="14.4" r="1.45" fill="#09090b" />
    <circle cx="7.9" cy="9.6" r="1.45" fill="#09090b" />
  </svg>
);

/** Compact vectorized 10-dart flexible belt icon for the HUD Ammo Holder (Cinturão +10) rarity square */
export const BeltSlotBadgeIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <rect x="2.8" y="6.5" width="3.2" height="11" rx="1" fill="#09090b" fillOpacity="0.32" stroke="#09090b" strokeWidth="1.4" />
    <rect x="7.4" y="5.8" width="3.2" height="12.4" rx="1" fill="#09090b" fillOpacity="0.32" stroke="#09090b" strokeWidth="1.4" />
    <rect x="12.0" y="5.8" width="3.2" height="12.4" rx="1" fill="#09090b" fillOpacity="0.32" stroke="#09090b" strokeWidth="1.4" />
    <rect x="16.6" y="6.5" width="3.2" height="11" rx="1" fill="#09090b" fillOpacity="0.32" stroke="#09090b" strokeWidth="1.4" />
    <line x1="2.2" y1="9.4" x2="21.2" y2="9.4" stroke="#09090b" strokeWidth="1.8" strokeLinecap="round" />
    <line x1="2.2" y1="14.6" x2="21.2" y2="14.6" stroke="#09090b" strokeWidth="1.8" strokeLinecap="round" />
  </svg>
);

/** Compact vectorized tapered mouthpiece (bocal) icon for the HUD Mouthpiece rarity square */
export const MouthpieceSlotBadgeIcon: React.FC<{ className?: string }> = ({
  className = 'w-4 h-4',
}) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <path
      d="M4.5 9.2 L16.2 5.4 L19.6 5.4 C20.8 8.8 20.8 15.2 19.6 18.6 L16.2 18.6 L4.5 15.0 C3.6 13.4 3.6 10.8 4.5 9.2 Z"
      fill="#09090b"
      fillOpacity="0.26"
      stroke="#09090b"
      strokeWidth="1.8"
      strokeLinejoin="round"
    />
    {/* Wide dark mouth rim on the right */}
    <path
      d="M15.8 5.4 L19.5 5.4 C20.7 8.8 20.7 15.2 19.5 18.6 L15.8 18.6 C17.1 15.0 17.1 9.0 15.8 5.4 Z"
      fill="#09090b"
    />
    {/* Narrow tube opening on the left */}
    <ellipse cx="4.5" cy="12.1" rx="1.2" ry="2.8" fill="#09090b" />
  </svg>
);

/** Crisp X icon shown inside an incompatible weapon accessory slot */
export const IncompatibleSlotXIcon: React.FC<{ className?: string }> = ({
  className = 'w-3.5 h-3.5',
}) => (
  <svg
    viewBox="0 0 16 16"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <path
      d="M4 4 L12 12 M12 4 L4 12"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
    />
  </svg>
);

/** Compact vector energy drink can icon (Brown Capy / Energético) */
export const EnergyCanIcon: React.FC<{ className?: string }> = ({
  className = 'w-5 h-5',
}) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <rect x="6.5" y="4.5" width="11" height="15.5" rx="2.2" fill="currentColor" fillOpacity="0.22" stroke="currentColor" strokeWidth="1.6" />
    <path d="M8.2 4.5 L9.2 2.8 H14.8 L15.8 4.5" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
    <path d="M6.5 7.5 H17.5" stroke="currentColor" strokeWidth="1.1" opacity="0.55" />
    <path
      d="M12.8 8.8 L9.9 13.1 H12.2 L11.2 17.2 L14.4 12.6 H12.0 L12.8 8.8 Z"
      fill="currentColor"
    />
  </svg>
);

/** Compact diagonal vector chocolate bar icon (POBRICKERS / Chocolate) */
export const ChocolateBarIcon: React.FC<{ className?: string }> = ({
  className = 'w-5 h-5',
}) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <g transform="rotate(-38 12 12)">
      <rect x="5.5" y="4" width="13" height="16" rx="1.6" fill="currentColor" fillOpacity="0.22" stroke="currentColor" strokeWidth="1.5" />
      <path d="M9.8 4 V20 M14.2 4 V20 M5.5 9.3 H18.5 M5.5 14.7 H18.5" stroke="currentColor" strokeWidth="1.2" opacity="0.75" />
      <rect x="6.6" y="5.1" width="2.2" height="3.1" rx="0.4" fill="currentColor" fillOpacity="0.55" />
      <rect x="10.9" y="5.1" width="2.2" height="3.1" rx="0.4" fill="currentColor" fillOpacity="0.55" />
      <rect x="15.2" y="5.1" width="2.2" height="3.1" rx="0.4" fill="currentColor" fillOpacity="0.55" />
      <rect x="6.6" y="10.4" width="2.2" height="3.1" rx="0.4" fill="currentColor" fillOpacity="0.45" />
      <rect x="10.9" y="10.4" width="2.2" height="3.1" rx="0.4" fill="currentColor" fillOpacity="0.45" />
      <rect x="15.2" y="10.4" width="2.2" height="3.1" rx="0.4" fill="currentColor" fillOpacity="0.45" />
    </g>
  </svg>
);

