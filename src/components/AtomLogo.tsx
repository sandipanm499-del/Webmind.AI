/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useId } from 'react';

export type ColorAnimationMode = 'video-match' | 'monochrome' | 'gerua' | 'chromatic' | 'aurora' | 'neon' | 'solar';

export interface AtomLogoProps {
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  isSpinning?: boolean;
  className?: string;
  glow?: boolean;
  animMode?: ColorAnimationMode;
}

export const ATOM_VIDEO_URL =
  '/assets/aistudio/gemini_generated_video_898a3e56_b38a02dd.mp4';

export const AtomLogo: React.FC<AtomLogoProps> = ({
  size = 'md',
  isSpinning = false,
  className = '',
  glow = true,
  animMode = 'video-match',
}) => {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '_');

  // Exact icon sizes in pixels
  const pixelSizes = {
    xs: 24,
    sm: 36, // 36px in chat response avatar
    md: 44,
    lg: 64,
    xl: 96, // 96px in hero emblem
  };

  const px = pixelSizes[size] || 36;

  // Closed loop mathematical ellipse centered at (60, 60), rx=18, ry=44
  const orbitPathD = 'M 60,16 A 18,44 0 1,1 59.99,16 Z';

  return (
    <div
      className={`atom-seamless-wrap ${
        isSpinning ? 'is-cooking' : 'is-idle'
      } mode-${animMode} size-${size} ${className}`}
      style={{
        width: px,
        height: px,
      }}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 120 120"
        width="100%"
        height="100%"
        className="atom-vector-svg"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          {/* Intense thermal fire glow filter for cooking animation */}
          <filter id={`${uid}-fire-glow`} x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur in="SourceGraphic" stdDeviation="2.2" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>

          {/* Molten plasma cooking gradient flowing along the rings */}
          <linearGradient id={`${uid}-cooking-fire`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="var(--atom-fire-1, #FFFFFF)" />
            <stop offset="30%" stopColor="var(--atom-fire-2, #FFF176)" />
            <stop offset="70%" stopColor="var(--atom-fire-3, #FF9800)" />
            <stop offset="100%" stopColor="var(--atom-fire-4, #FF5722)" />
          </linearGradient>

          {/* Spherical glossy gradient for the central nucleus body */}
          <radialGradient id={`${uid}-sphere-grad`} cx="38%" cy="32%" r="65%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.85" />
            <stop offset="25%" stopColor="var(--atom-base, #FF8A65)" />
            <stop offset="80%" stopColor="var(--atom-node, #7A3A28)" />
            <stop offset="100%" stopColor="var(--atom-base-dark, #4A1E14)" />
          </radialGradient>

          {/* Radiant thermal halo around the nucleus */}
          <radialGradient id={`${uid}-halo-grad`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="var(--atom-fire-2, #FFF176)" stopOpacity="0.85" />
            <stop offset="50%" stopColor="var(--atom-halo, rgba(255,138,101,0.5))" stopOpacity="0.6" />
            <stop offset="100%" stopColor="var(--atom-halo, rgba(255,138,101,0))" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* ================= Periphery 4-Point Sparkle Stars (from Video) ================= */}
        <g className="atom-periphery-stars">
          {/* Star 1: Top-Left */}
          <g transform="translate(24, 26)" className="atom-star star-1">
            <polygon
              points="0,-5 1.2,-1.2 5,0 1.2,1.2 0,5 -1.2,1.2 -5,0 -1.2,-1.2"
              fill="var(--atom-star, #FFD54F)"
            />
          </g>

          {/* Star 2: Top-Right */}
          <g transform="translate(96, 22)" className="atom-star star-2">
            <polygon
              points="0,-6 1.4,-1.4 6,0 1.4,1.4 0,6 -1.4,1.4 -6,0 -1.4,-1.4"
              fill="var(--atom-star, #FFD54F)"
            />
          </g>

          {/* Star 3: Far-Left */}
          <g transform="translate(10, 62)" className="atom-star star-3">
            <polygon
              points="0,-7 1.6,-1.6 7,0 1.6,1.6 0,7 -1.6,1.6 -7,0 -1.6,-1.6"
              fill="var(--atom-star, #FFD54F)"
            />
          </g>

          {/* Star 4: Bottom-Right */}
          <g transform="translate(104, 88)" className="atom-star star-4">
            <polygon
              points="0,-6.5 1.5,-1.5 6.5,0 1.5,1.5 0,6.5 -1.5,1.5 -6.5,0 -1.5,-1.5"
              fill="var(--atom-star, #FFD54F)"
            />
          </g>

          {/* Star 5: Bottom */}
          <g transform="translate(54, 110)" className="atom-star star-5">
            <polygon
              points="0,-4.5 1.1,-1.1 4.5,0 1.1,1.1 0,4.5 -1.1,1.1 -4.5,0 -1.1,-1.1"
              fill="var(--atom-star, #FFD54F)"
            />
          </g>

          {/* Star 6: Subtle Silver Accent at bottom-right corner */}
          <g transform="translate(112, 104)" className="atom-star star-accent">
            <polygon
              points="0,-4 1,-1 4,0 1,1 0,4 -1,1 -4,0 -1,-1"
              fill="#E0E0E0"
              opacity="0.8"
            />
          </g>
        </g>

        {/* ================= Ring 1: Vertical (0deg) ================= */}
        <g transform="rotate(0 60 60)">
          {/* Base structural anatomical ring */}
          <path
            d={orbitPathD}
            stroke="var(--atom-base, #FF8A65)"
            strokeWidth="3.2"
            strokeLinecap="round"
            className="atom-base-ring ring-1"
          />

          {/* Molten cooking plasma energy stream (rapid flow when cooking) */}
          <path
            d={orbitPathD}
            stroke={`url(#${uid}-cooking-fire)`}
            strokeWidth="3.8"
            strokeLinecap="round"
            className="atom-cooking-plasma plasma-1"
            filter={glow ? `url(#${uid}-fire-glow)` : undefined}
          />

          {/* Solid spherical electron beads on vertical ring */}
          <g>
            <circle cx="48" cy="28" r="4.5" fill="var(--atom-node, #7A3A28)" className="atom-electron-node" />
            <circle cx="46.5" cy="26.5" r="1.3" fill="#FFFFFF" opacity="0.75" />
          </g>
          <g>
            <circle cx="72" cy="92" r="4.5" fill="var(--atom-node, #7A3A28)" className="atom-electron-node" />
            <circle cx="70.5" cy="90.5" r="1.3" fill="#FFFFFF" opacity="0.75" />
          </g>

          {/* Incandescent travelling cooking ember */}
          <g className="atom-cooking-bead bead-1">
            <animateMotion dur={isSpinning ? '1.4s' : '0s'} repeatCount="indefinite" path={orbitPathD} />
            <circle r="4.2" fill="var(--atom-fire-2, #FFF176)" opacity="0.85" filter={`url(#${uid}-fire-glow)`} />
            <circle r="2.2" fill="#FFFFFF" />
          </g>
        </g>

        {/* ================= Ring 2: Tilted (60deg) ================= */}
        <g transform="rotate(60 60 60)">
          {/* Base structural ring */}
          <path
            d={orbitPathD}
            stroke="var(--atom-base, #FF8A65)"
            strokeWidth="3.2"
            strokeLinecap="round"
            className="atom-base-ring ring-2"
          />

          {/* Molten cooking plasma stream */}
          <path
            d={orbitPathD}
            stroke={`url(#${uid}-cooking-fire)`}
            strokeWidth="3.8"
            strokeLinecap="round"
            className="atom-cooking-plasma plasma-2"
            filter={glow ? `url(#${uid}-fire-glow)` : undefined}
          />

          {/* Solid electron beads on tilted 60deg ring */}
          <g>
            <circle cx="90" cy="52" r="4.5" fill="var(--atom-node, #7A3A28)" className="atom-electron-node" />
            <circle cx="88.5" cy="50.5" r="1.3" fill="#FFFFFF" opacity="0.75" />
          </g>
          <g>
            <circle cx="30" cy="68" r="4.5" fill="var(--atom-node, #7A3A28)" className="atom-electron-node" />
            <circle cx="28.5" cy="66.5" r="1.3" fill="#FFFFFF" opacity="0.75" />
          </g>

          {/* Incandescent travelling cooking ember */}
          <g className="atom-cooking-bead bead-2">
            <animateMotion dur={isSpinning ? '1.8s' : '0s'} repeatCount="indefinite" path={orbitPathD} />
            <circle r="4.2" fill="var(--atom-fire-2, #FFF176)" opacity="0.85" filter={`url(#${uid}-fire-glow)`} />
            <circle r="2.2" fill="#FFFFFF" />
          </g>
        </g>

        {/* ================= Ring 3: Tilted (120deg) ================= */}
        <g transform="rotate(120 60 60)">
          {/* Base structural ring */}
          <path
            d={orbitPathD}
            stroke="var(--atom-base, #FF8A65)"
            strokeWidth="3.2"
            strokeLinecap="round"
            className="atom-base-ring ring-3"
          />

          {/* Molten cooking plasma stream */}
          <path
            d={orbitPathD}
            stroke={`url(#${uid}-cooking-fire)`}
            strokeWidth="3.8"
            strokeLinecap="round"
            className="atom-cooking-plasma plasma-3"
            filter={glow ? `url(#${uid}-fire-glow)` : undefined}
          />

          {/* Solid electron beads on tilted 120deg ring */}
          <g>
            <circle cx="42" cy="88" r="4.5" fill="var(--atom-node, #7A3A28)" className="atom-electron-node" />
            <circle cx="40.5" cy="86.5" r="1.3" fill="#FFFFFF" opacity="0.75" />
          </g>
          <g>
            <circle cx="78" cy="32" r="4.5" fill="var(--atom-node, #7A3A28)" className="atom-electron-node" />
            <circle cx="76.5" cy="30.5" r="1.3" fill="#FFFFFF" opacity="0.75" />
          </g>

          {/* Incandescent travelling cooking ember */}
          <g className="atom-cooking-bead bead-3">
            <animateMotion dur={isSpinning ? '1.6s' : '0s'} repeatCount="indefinite" path={orbitPathD} />
            <circle r="4.2" fill="var(--atom-fire-2, #FFF176)" opacity="0.85" filter={`url(#${uid}-fire-glow)`} />
            <circle r="2.2" fill="#FFFFFF" />
          </g>
        </g>

        {/* ================= Central Nucleus Orb (with Cooking Radiance) ================= */}
        <g className="atom-nucleus-group">
          {/* Radiant thermal halo aura */}
          <circle
            cx="60"
            cy="60"
            r="16"
            fill={`url(#${uid}-halo-grad)`}
            className="atom-nucleus-halo"
          />

          {/* Solid spherical glossy nucleus body */}
          <circle
            cx="60"
            cy="60"
            r="10.5"
            fill={`url(#${uid}-sphere-grad)`}
            className="atom-nucleus-body"
          />

          {/* Specular curved crescent reflection */}
          <path
            d="M 54.5,54.5 A 6.5,6.5 0 0,1 65.5,54.5"
            stroke="#FFFFFF"
            strokeWidth="1.3"
            strokeLinecap="round"
            fill="none"
            opacity="0.8"
          />

          {/* Inner hot starburst / spark (ignites while cooking!) */}
          <g className="atom-cooking-spark-group">
            <circle
              cx="60"
              cy="60"
              r="3.2"
              fill="#FFFFFF"
              className="atom-nucleus-spark"
              filter={glow ? `url(#${uid}-fire-glow)` : undefined}
            />
            <polygon
              points="60,51 61.8,58.2 69,60 61.8,61.8 60,69 58.2,61.8 51,60 58.2,58.2"
              fill="var(--atom-fire-1, #FFFFFF)"
              className="atom-nucleus-spark-flare"
            />
          </g>
        </g>
      </svg>
    </div>
  );
};
