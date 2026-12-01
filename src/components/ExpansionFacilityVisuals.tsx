import React, { useId } from 'react';

interface FacilityVisualProps {
  className?: string;
  isNight?: boolean;
  variant?: 'card' | 'stage';
}

const INK = '#382312';

const SplitRailFenceBack: React.FC<{ isNight: boolean }> = ({ isNight }) => {
  const railFill = isNight ? '#755031' : '#BA7E48';
  const railShade = isNight ? '#5C3D23' : '#9E6434';
  const postFill = isNight ? '#684529' : '#A96E3B';
  return (
    <g>
      {/* Left curving wooden pasture fence */}
      <g stroke={INK} strokeWidth="1.4" strokeLinejoin="round">
        <path d="M12 126 L98 112 L98 118 L12 132 Z" fill={railFill} />
        <path d="M12 140 L98 126 L98 132 L12 146 Z" fill={railShade} />
        {[14, 42, 70, 96].map((x, idx) => {
          const y = 119 - idx * 4.5;
          return (
            <g key={`fl-${idx}`}>
              <rect x={x} y={y} width="7" height="32" rx="1.2" fill={postFill} />
              <line x1={x + 2.5} y1={y + 4} x2={x + 2.5} y2={y + 28} stroke={INK} strokeWidth="0.7" opacity="0.45" />
            </g>
          );
        })}
      </g>
      {/* Right curving wooden pasture fence */}
      <g stroke={INK} strokeWidth="1.4" strokeLinejoin="round">
        <path d="M304 114 L390 128 L390 134 L304 120 Z" fill={railFill} />
        <path d="M304 128 L390 142 L390 148 L304 134 Z" fill={railShade} />
        {[304, 332, 360, 384].map((x, idx) => {
          const y = 107 + idx * 4.5;
          return (
            <g key={`fr-${idx}`}>
              <rect x={x} y={y} width="7" height="32" rx="1.2" fill={postFill} />
              <line x1={x + 2.5} y1={y + 4} x2={x + 2.5} y2={y + 28} stroke={INK} strokeWidth="0.7" opacity="0.45" />
            </g>
          );
        })}
      </g>
    </g>
  );
};

const PastoralCardBackdrop: React.FC<{
  uid: string;
  isNight: boolean;
  pathD: string;
}> = ({ uid, isNight, pathD }) => (
  <g>
    {/* Warm storybook sky */}
    <rect x="0" y="0" width="400" height="145" fill={`url(#${uid}-sky)`} />

    {isNight ? (
      <g aria-hidden="true">
        <circle cx="332" cy="34" r="11" fill="#FEF3C7" opacity="0.92" />
        <circle cx="337" cy="31" r="9.5" fill="#172347" />
        {[
          [44, 24, 1.3],
          [88, 38, 1],
          [142, 18, 1.4],
          [206, 30, 1.1],
          [258, 22, 1.3],
          [294, 44, 1],
          [366, 20, 1.2],
        ].map(([cx, cy, r], idx) => (
          <circle key={idx} cx={cx} cy={cy} r={r} fill="#EEF2FF" opacity="0.82" />
        ))}
      </g>
    ) : (
      <g aria-hidden="true">
        {/* Soft sunlit glow & fluffy warm clouds */}
        <circle cx="62" cy="48" r="46" fill="#FFF7D6" opacity="0.55" />
        <g opacity="0.92">
          <path
            d="M36 56 Q24 56 24 46 Q24 37 34 36 Q41 24 57 25 Q72 25 78 36 Q89 36 93 45 Q96 56 84 56 Z"
            fill="#FFFDF6"
            stroke="#DFCBB0"
            strokeWidth="1"
          />
          <path d="M29 53 Q58 55 88 53" stroke="#EFE0C6" strokeWidth="2.5" strokeLinecap="round" fill="none" />
        </g>
        <g opacity="0.88">
          <path
            d="M276 46 Q266 46 266 38 Q266 30 276 29 Q283 18 298 19 Q313 19 320 29 Q332 29 336 37 Q338 46 328 46 Z"
            fill="#FFFDF6"
            stroke="#DFCBB0"
            strokeWidth="1"
          />
        </g>
      </g>
    )}

    {/* Distant rolling Anatolian hills */}
    <path
      d="M0 105 Q78 78 164 96 Q256 72 340 94 Q374 86 400 94 L400 155 L0 155 Z"
      fill={isNight ? '#223544' : '#C8DA90'}
      stroke={INK}
      strokeOpacity="0.35"
      strokeWidth="1.2"
    />
    <path
      d="M0 116 Q105 94 210 110 Q315 92 400 114 L400 175 L0 175 Z"
      fill={isNight ? '#253D2C' : '#9CC15E'}
      stroke={INK}
      strokeOpacity="0.4"
      strokeWidth="1.2"
    />

    {/* Background village trees on hill ridge */}
    <g stroke={INK} strokeWidth="1.3">
      {/* Left olive/oak grove */}
      <rect x="27" y="96" width="5" height="17" fill="#6F4726" />
      <path d="M14 96 Q14 78 30 78 Q46 78 46 96 Q38 102 22 102 Z" fill={isNight ? '#284B2B' : '#659641'} />
      <rect x="53" y="99" width="4.5" height="14" fill="#6F4726" />
      <circle cx="55" cy="91" r="11" fill={isNight ? '#213E24' : '#78AA4B'} />
      {/* Right cypress & oak silhouette */}
      <path d="M342 106 Q347 72 353 106 Z" fill={isNight ? '#1E3924' : '#4E7A33'} />
      <path d="M357 108 Q361 78 366 108 Z" fill={isNight ? '#224129' : '#588839'} />
      <rect x="373" y="96" width="5" height="18" fill="#6F4726" />
      <circle cx="376" cy="87" r="14" fill={isNight ? '#27492A' : '#669741'} />
    </g>

    {/* Sunlit courtyard meadow */}
    <path
      d="M0 124 Q130 112 245 120 Q335 113 400 123 L400 250 L0 250 Z"
      fill={`url(#${uid}-meadow)`}
      stroke={INK}
      strokeOpacity="0.45"
      strokeWidth="1.3"
    />

    {/* Winding dirt farm lane */}
    <path
      d={pathD}
      fill={isNight ? '#5C503C' : '#E0C592'}
      stroke={INK}
      strokeOpacity="0.48"
      strokeWidth="1.3"
      strokeLinejoin="round"
    />

    <SplitRailFenceBack isNight={isNight} />
  </g>
);

const DaisyCluster: React.FC<{ x: number; y: number; scale?: number; withPoppy?: boolean }> = ({
  x,
  y,
  scale = 1,
  withPoppy = false,
}) => (
  <g transform={`translate(${x}, ${y}) scale(${scale})`}>
    {/* Grass blades */}
    <path
      d="M-7 4 Q-10 -4 -13 -8 M-2 5 Q-2 -5 0 -10 M4 5 Q8 -3 11 -7"
      fill="none"
      stroke="#3F7028"
      strokeWidth="1.6"
      strokeLinecap="round"
    />
    {/* Chamomile daisy */}
    <g transform="translate(-4, -8)">
      {[0, 60, 120, 180, 240, 300].map((deg) => (
        <ellipse
          key={deg}
          cx="0"
          cy="-3.2"
          rx="1.5"
          ry="2.6"
          fill="#FFFDF7"
          stroke={INK}
          strokeWidth="0.6"
          transform={`rotate(${deg})`}
        />
      ))}
      <circle cx="0" cy="0" r="1.9" fill="#F59E0B" stroke={INK} strokeWidth="0.6" />
    </g>
    {withPoppy ? (
      <g transform="translate(8, -7)">
        <circle cx="0" cy="0" r="3.6" fill="#E04F33" stroke={INK} strokeWidth="0.9" />
        <circle cx="0" cy="0" r="1.2" fill="#2A190D" />
      </g>
    ) : (
      <g transform="translate(7, -5) scale(0.78)">
        {[0, 72, 144, 216, 288].map((deg) => (
          <ellipse
            key={deg}
            cx="0"
            cy="-2.8"
            rx="1.4"
            ry="2.3"
            fill="#FFFDF7"
            stroke={INK}
            strokeWidth="0.6"
            transform={`rotate(${deg})`}
          />
        ))}
        <circle cx="0" cy="0" r="1.7" fill="#F59E0B" stroke={INK} strokeWidth="0.6" />
      </g>
    )}
  </g>
);

export const PondFacilitySvg: React.FC<FacilityVisualProps> = ({
  className = 'w-full h-full',
  isNight = false,
  variant = 'card',
}) => {
  const rawId = useId();
  const uid = `pond-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const isStage = variant === 'stage';

  return (
    <svg
      viewBox="0 0 400 250"
      preserveAspectRatio={isStage ? 'xMidYMid meet' : 'xMidYMid slice'}
      className={`${className} ${isStage ? 'overflow-visible' : ''}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`${uid}-sky`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={isNight ? '#131D3B' : '#9CCDE0'} />
          <stop offset="55%" stopColor={isNight ? '#1D2C54' : '#DCEEE9'} />
          <stop offset="100%" stopColor={isNight ? '#2B3B66' : '#FFF3C9'} />
        </linearGradient>
        <linearGradient id={`${uid}-meadow`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={isNight ? '#2F4E2B' : '#9AC756'} />
          <stop offset="50%" stopColor={isNight ? '#264123' : '#78AA41'} />
          <stop offset="100%" stopColor={isNight ? '#1B3019' : '#57852D'} />
        </linearGradient>
        <radialGradient id={`${uid}-water`} cx="45%" cy="42%" r="62%">
          <stop offset="0%" stopColor={isNight ? '#265E7E' : '#73CEE2'} />
          <stop offset="55%" stopColor={isNight ? '#184461' : '#3595B3'} />
          <stop offset="100%" stopColor={isNight ? '#0E293E' : '#1E6480'} />
        </radialGradient>
        <linearGradient id={`${uid}-terracotta`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={isNight ? '#96492B' : '#DF7842'} />
          <stop offset="100%" stopColor={isNight ? '#6E321B' : '#B34D23'} />
        </linearGradient>
        <radialGradient id={`${uid}-lantern-glow`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FDE68A" stopOpacity="0.85" />
          <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
        </radialGradient>
      </defs>

      {!isStage && (
        <PastoralCardBackdrop
          uid={uid}
          isNight={isNight}
          pathD="M286 164 Q326 184 374 228 L400 228 L400 250 L318 250 Q282 204 252 178 Z"
        />
      )}

      {/* Soft ground shadow & meadow apron blending for stage or card */}
      <ellipse
        cx="196"
        cy="192"
        rx="162"
        ry="46"
        fill={isNight ? 'rgba(8, 16, 12, 0.36)' : 'rgba(42, 68, 22, 0.22)'}
      />
      {isStage && (
        <path
          d="M36 188 Q82 146 196 144 Q306 144 358 186 Q348 228 196 234 Q46 228 36 188 Z"
          fill={isNight ? '#274425' : '#6A9B3B'}
          stroke={INK}
          strokeOpacity="0.35"
          strokeWidth="1.2"
        />
      )}

      {/* Main 3/4 Stone-Banked Pond Basin */}
      <g>
        {/* Outer mossy stone rim */}
        <path
          d="M52 174 C52 144 114 128 192 128 C270 128 332 146 332 176 C332 212 272 228 192 228 C112 228 52 208 52 174 Z"
          fill={isNight ? '#5C6158' : '#A99C85'}
          stroke={INK}
          strokeWidth="2"
        />
        {/* Water surface */}
        <path
          d="M66 175 C66 150 120 136 192 136 C264 136 318 151 318 176 C318 205 264 218 192 218 C120 218 66 202 66 175 Z"
          fill={`url(#${uid}-water)`}
          stroke={isNight ? '#0B2234' : '#19546B'}
          strokeWidth="2"
        />
        {/* Shallow sunlit turquoise rim */}
        <path
          d="M78 176 C84 155 130 143 192 143 C252 143 296 155 304 174"
          fill="none"
          stroke={isNight ? '#387D9C' : '#9BE3F0'}
          strokeWidth="3"
          strokeLinecap="round"
          opacity="0.55"
        />

        {/* Underwater rainbow trout silhouettes & surface ripples */}
        <g opacity={isNight ? 0.65 : 0.82}>
          <path
            d="M148 181 Q164 172 182 179 Q164 187 148 181 Z"
            fill="#2B7A94"
            stroke="#164E63"
            strokeWidth="1"
          />
          <path d="M180 179 L188 174 L186 179 L188 184 Z" fill="#2B7A94" />
          <path d="M156 179 Q166 177 176 180" stroke="#F472B6" strokeWidth="1.4" fill="none" opacity="0.7" />

          <path
            d="M214 195 Q227 188 241 194 Q227 200 214 195 Z"
            fill="#266D86"
            stroke="#164E63"
            strokeWidth="0.9"
          />
          <path d="M215 195 L208 191 L210 195 L208 199 Z" fill="#266D86" />
        </g>

        {/* Concentric water ripples */}
        <ellipse cx="164" cy="176" rx="28" ry="8" fill="none" stroke="#E0F7FA" strokeWidth="1.2" opacity="0.55" />
        <ellipse cx="222" cy="190" rx="18" ry="5.5" fill="none" stroke="#E0F7FA" strokeWidth="1.1" opacity="0.48" />

        {/* Lily pads & water lily blossom */}
        <g>
          <path d="M100 184 A14 7.5 0 1 1 114 188 L106 184 Z" fill={isNight ? '#2B6E3A' : '#4BA348'} stroke={INK} strokeWidth="1.3" />
          <path d="M123 196 A10 5.5 0 1 1 132 199 L126 196 Z" fill={isNight ? '#256033' : '#5BB653'} stroke={INK} strokeWidth="1.2" />
          {/* Lotus bloom */}
          <path d="M104 182 L101 176 L106 178 L109 174 L112 178 L116 176 L113 182 Z" fill="#FFF7F9" stroke={INK} strokeWidth="1" />
          <circle cx="108.5" cy="180" r="1.4" fill="#FBBF24" />
        </g>

        {/* Hand-inked fieldstones around the basin perimeter */}
        {[
          { cx: 74, cy: 152, rx: 14, ry: 8, c: '#CFC3AC' },
          { cx: 98, cy: 141, rx: 16, ry: 7.5, c: '#BFB299' },
          { cx: 129, cy: 134, rx: 18, ry: 7, c: '#D6CAB4' },
          { cx: 164, cy: 131, rx: 15, ry: 6.5, c: '#B4A78D' },
          { cx: 204, cy: 131, rx: 17, ry: 7, c: '#CFC3AC' },
          { cx: 242, cy: 135, rx: 15, ry: 7, c: '#BFB299' },
          { cx: 58, cy: 172, rx: 13, ry: 9, c: '#C6B9A0' },
          { cx: 64, cy: 193, rx: 15, ry: 8.5, c: '#D6CAB4' },
          { cx: 88, cy: 209, rx: 17, ry: 8, c: '#B4A78D' },
          { cx: 122, cy: 219, rx: 19, ry: 8, c: '#CFC3AC' },
          { cx: 160, cy: 223, rx: 18, ry: 7.5, c: '#BFB299' },
          { cx: 200, cy: 223, rx: 19, ry: 7.5, c: '#D6CAB4' },
          { cx: 240, cy: 219, rx: 17, ry: 8, c: '#B4A78D' },
          { cx: 277, cy: 210, rx: 16, ry: 8.5, c: '#CFC3AC' },
          { cx: 310, cy: 197, rx: 15, ry: 8.5, c: '#BFB299' },
          { cx: 326, cy: 178, rx: 13, ry: 9, c: '#D6CAB4' },
        ].map((st, i) => (
          <g key={`stone-${i}`}>
            <ellipse
              cx={st.cx}
              cy={st.cy}
              rx={st.rx}
              ry={st.ry}
              fill={isNight ? '#6E6D66' : st.c}
              stroke={INK}
              strokeWidth="1.6"
            />
            <path
              d={`M${st.cx - st.rx * 0.55} ${st.cy - st.ry * 0.25} Q${st.cx} ${st.cy - st.ry * 0.55} ${st.cx + st.rx * 0.45} ${st.cy - st.ry * 0.2}`}
              fill="none"
              stroke="#FFF8EA"
              strokeWidth="1"
              opacity={isNight ? 0.18 : 0.45}
            />
          </g>
        ))}

        {/* Freshwater crayfish resting on shallow stone edge */}
        <g transform="translate(88, 198) rotate(-14)">
          <ellipse cx="0" cy="0" rx="6.5" ry="3.2" fill="#D94B2B" stroke={INK} strokeWidth="1" />
          <path d="M5 -1 C9 -4 11 -3 10 -1 M5 1 C9 4 11 3 10 1" fill="none" stroke="#D94B2B" strokeWidth="1.3" strokeLinecap="round" />
          <path d="M-6 0 L-10 -2 L-9 0 L-10 2 Z" fill="#B8351B" stroke={INK} strokeWidth="0.7" />
        </g>
      </g>

      {/* Stone Spring Water Spout (upper-left bank feeding fresh water for trout) */}
      <g>
        <path
          d="M72 146 L76 116 L108 116 L112 146 Z"
          fill={isNight ? '#6C6A61' : '#CFC2AA'}
          stroke={INK}
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <rect x="70" y="110" width="44" height="9" rx="2.5" fill={isNight ? '#5C5A52' : '#B9AB91'} stroke={INK} strokeWidth="1.6" />
        {/* Stone block seams */}
        <path d="M75 129 H109 M92 119 V129 M84 129 V143 M101 129 V143" stroke={INK} strokeWidth="1.1" opacity="0.6" />
        {/* Wooden trough spout & flowing spring water arc */}
        <path d="M104 125 L121 128 L121 133 L104 131 Z" fill="#9E6232" stroke={INK} strokeWidth="1.4" />
        <path
          d="M121 130 Q135 133 139 156"
          fill="none"
          stroke="#BDF0FA"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        <path
          d="M121 131 Q133 134 137 156"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="1.2"
          strokeLinecap="round"
          opacity="0.85"
        />
        <ellipse cx="139" cy="157" rx="11" ry="4" fill="none" stroke="#E0F7FA" strokeWidth="1.5" />
        <ellipse cx="139" cy="157" rx="5.5" ry="2" fill="#E0F7FA" opacity="0.65" />
      </g>

      {/* Left Pond Reeds & Cattails */}
      <g>
        <path
          d="M44 176 Q37 136 46 112 M51 178 Q53 142 60 120 M38 178 Q28 148 25 130 M58 176 Q66 150 71 136"
          fill="none"
          stroke={isNight ? '#2F5C2C' : '#4C7F2E'}
          strokeWidth="2.8"
          strokeLinecap="round"
        />
        <ellipse cx="45" cy="116" rx="3.2" ry="7.5" fill="#6F3E1C" stroke={INK} strokeWidth="1.1" />
        <ellipse cx="59" cy="124" rx="3" ry="6.8" fill="#6F3E1C" stroke={INK} strokeWidth="1.1" />
      </g>

      {/* 3/4 Perspective Terracotta-Roofed Pump & Bait Shelter + Wooden Pier on Right */}
      <g>
        {/* Cozy 3/4 Timber & Stone Pump Shelter matching Kümes/Ahır style */}
        <g>
          {/* Stone plinth base */}
          <rect x="276" y="128" width="84" height="22" rx="2" fill={isNight ? '#6E6B60' : '#D2C5AD'} stroke={INK} strokeWidth="1.7" />
          {/* Timber side & front walls */}
          <polygon points="278,86 318,74 318,128 278,132" fill={isNight ? '#875D38' : '#EEDEC0'} stroke={INK} strokeWidth="1.7" strokeLinejoin="round" />
          <polygon points="318,74 358,86 358,132 318,128" fill={isNight ? '#6F4B2B' : '#DEC8A4'} stroke={INK} strokeWidth="1.7" strokeLinejoin="round" />
          {/* Timber vertical posts & cross beam */}
          <path d="M278 86 L278 132 M318 74 L318 128 M358 86 L358 132 M278 106 L318 100 L358 106" stroke="#7A4924" strokeWidth="3.2" fill="none" />
          {/* Dark arched timber storage door */}
          <path d="M289 131 V102 Q298 94 307 102 V129 Z" fill="#6E4120" stroke={INK} strokeWidth="1.5" />
          {/* Small warm window */}
          <rect x="331" y="96" width="16" height="16" rx="2" fill={isNight ? '#FDE68A' : '#8CC5DF'} stroke={INK} strokeWidth="1.4" />
          <path d="M339 96 V112 M331 104 H347" stroke={INK} strokeWidth="1" />
          {/* Terracotta pitched roof */}
          <path
            d="M268 89 L318 58 L368 89 L356 93 L318 68 L280 93 Z"
            fill={`url(#${uid}-terracotta)`}
            stroke={INK}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <polygon points="280,90 318,66 356,90 318,75" fill={isNight ? '#7E391D' : '#C85E2F'} stroke={INK} strokeWidth="1.4" />
          {/* Roof tile ribbing */}
          <path d="M294 79 L302 74 M306 72 L314 67 M324 67 L334 73 M338 76 L348 83" stroke={INK} strokeWidth="1" opacity="0.45" />
        </g>

        {/* Wooden pier pilings in water */}
        {[246, 286, 268, 306].map((px, idx) => (
          <g key={`pile-${idx}`}>
            <ellipse cx={px} cy={idx < 2 ? 186 : 196} rx="7.5" ry="2.6" fill="none" stroke="#E0F7FA" strokeWidth="1.1" opacity="0.65" />
            <rect
              x={px - 3.5}
              y={idx < 2 ? 160 : 168}
              width="7"
              height="26"
              rx="1.5"
              fill="#7A4A24"
              stroke={INK}
              strokeWidth="1.4"
            />
          </g>
        ))}

        {/* 3/4 Isometric Oak Pier Deck extending over right side of pond */}
        <polygon
          points="234,158 294,142 332,158 272,175"
          fill={isNight ? '#7B5330' : '#BF824B'}
          stroke={INK}
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        {/* Pier side thickness */}
        <polygon
          points="234,158 272,175 272,181 234,164"
          fill="#8E5629"
          stroke={INK}
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <polygon
          points="272,175 332,158 332,164 272,181"
          fill="#754520"
          stroke={INK}
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        {/* Individual deck plank lines & nails */}
        {[0.2, 0.4, 0.6, 0.8].map((t, idx) => {
          const x1 = 234 + (294 - 234) * t;
          const y1 = 158 + (142 - 158) * t;
          const x2 = 272 + (332 - 272) * t;
          const y2 = 175 + (158 - 175) * t;
          return <line key={idx} x1={x1} y1={y1} x2={x2} y2={y2} stroke={INK} strokeWidth="1.1" opacity="0.65" />;
        })}

        {/* Pier Mooring Post + Coiled Hemp Rope + Lantern Arm */}
        <rect x="236" y="128" width="7" height="33" rx="1.5" fill="#9A6032" stroke={INK} strokeWidth="1.5" />
        {/* Lantern arm */}
        <path d="M240 130 L256 124 L256 130" fill="none" stroke={INK} strokeWidth="2" strokeLinecap="round" />
        {isNight && <circle cx="256" cy="136" r="18" fill={`url(#${uid}-lantern-glow)`} />}
        <rect
          x="252.5"
          y="130"
          width="7"
          height="9"
          rx="2"
          fill={isNight ? '#FDE68A' : '#FEF3C7'}
          stroke={INK}
          strokeWidth="1.3"
        />
        <path d="M251 130 L256 127 L261 130 Z" fill="#475569" stroke={INK} strokeWidth="1" />
        {/* Coiled rope around mooring post */}
        <ellipse cx="239.5" cy="153" rx="6" ry="2.5" fill="#DFBE82" stroke={INK} strokeWidth="1.1" />

        {/* Woven Crayfish Creel Trap floating beside the pier */}
        <g transform="translate(220, 173)">
          <path d="M-8 0 Q-12 0 -13 6 Q-12 12 -8 12 L10 11 Q14 10 14 6 Q14 2 10 1 Z" fill="#C49052" stroke={INK} strokeWidth="1.4" />
          <path d="M-4 1 V11 M2 1 V11 M8 1 V10 M-11 6 H13" stroke={INK} strokeWidth="0.9" opacity="0.65" />
          <path d="M14 4 Q19 -5 22 -14" fill="none" stroke="#C9A36A" strokeWidth="1.2" />
        </g>

        {/* Wooden bucket & barrel on right bank */}
        <g transform="translate(338, 152)">
          <rect x="-8" y="-12" width="16" height="20" rx="4" fill="#9E6232" stroke={INK} strokeWidth="1.5" />
          <path d="M-8 -6 H8 M-8 2 H8" stroke="#475569" strokeWidth="1.6" />
        </g>
        <g transform="translate(314, 154)">
          <path d="M-6 -7 L6 -7 L5 5 L-5 5 Z" fill="#BD8048" stroke={INK} strokeWidth="1.3" />
          <path d="M-6 -7 Q0 -13 6 -7" fill="none" stroke={INK} strokeWidth="1.1" />
        </g>
      </g>

      {/* Foreground reeds, grass tufts & wildflowers matching farmTheme */}
      <g>
        <path
          d="M322 198 Q328 164 334 146 M330 202 Q338 172 344 156"
          fill="none"
          stroke={isNight ? '#2C5629' : '#4C7F2E'}
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <ellipse cx="334" cy="150" rx="2.8" ry="6" fill="#6F3E1C" stroke={INK} strokeWidth="1" />
        <DaisyCluster x={58} y={208} scale={1.1} withPoppy />
        <DaisyCluster x={294} y={222} scale={1.05} />
        <DaisyCluster x={156} y={230} scale={0.9} withPoppy />
      </g>
    </svg>
  );
};

export const SericultureFacilitySvg: React.FC<FacilityVisualProps> = ({
  className = 'w-full h-full',
  isNight = false,
  variant = 'card',
}) => {
  const rawId = useId();
  const uid = `seri-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const isStage = variant === 'stage';

  return (
    <svg
      viewBox="0 0 400 250"
      preserveAspectRatio={isStage ? 'xMidYMid meet' : 'xMidYMid slice'}
      className={`${className} ${isStage ? 'overflow-visible' : ''}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`${uid}-sky`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={isNight ? '#131D3B' : '#9CCDE0'} />
          <stop offset="55%" stopColor={isNight ? '#1D2C54' : '#DCEEE9'} />
          <stop offset="100%" stopColor={isNight ? '#2B3B66' : '#FFF3C9'} />
        </linearGradient>
        <linearGradient id={`${uid}-meadow`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={isNight ? '#2F4E2B' : '#9AC756'} />
          <stop offset="50%" stopColor={isNight ? '#264123' : '#78AA41'} />
          <stop offset="100%" stopColor={isNight ? '#1B3019' : '#57852D'} />
        </linearGradient>
        <linearGradient id={`${uid}-terracotta`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={isNight ? '#9D4D2D' : '#E27B43'} />
          <stop offset="55%" stopColor={isNight ? '#823C21' : '#C95E2C'} />
          <stop offset="100%" stopColor={isNight ? '#632B16' : '#9C3F1C'} />
        </linearGradient>
        <radialGradient id={`${uid}-lantern-glow`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FDE68A" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
        </radialGradient>
      </defs>

      {!isStage && (
        <PastoralCardBackdrop
          uid={uid}
          isNight={isNight}
          pathD="M126 196 Q152 216 178 250 L256 250 Q218 214 188 192 Z"
        />
      )}

      {/* Ground contact shadow & subtle meadow apron on stage */}
      <ellipse
        cx="212"
        cy="196"
        rx="156"
        ry="38"
        fill={isNight ? 'rgba(8, 16, 12, 0.36)' : 'rgba(42, 68, 22, 0.22)'}
      />
      {isStage && (
        <path
          d="M44 196 Q90 162 210 162 Q330 162 368 196 Q356 226 210 228 Q56 226 44 196 Z"
          fill={isNight ? '#264324' : '#6A9B3B'}
          stroke={INK}
          strokeOpacity="0.35"
          strokeWidth="1.2"
        />
      )}

      {/* Lush Gnarled Mulberry Tree (Dut Ağacı) + Harvest Ladder on Left */}
      <g>
        {/* Tree shadow */}
        <ellipse cx="78" cy="186" rx="34" ry="9" fill={isNight ? 'rgba(10,18,10,0.35)' : 'rgba(40,66,22,0.24)'} />
        {/* Trunk & roots */}
        <path
          d="M66 184 Q72 152 70 122 L84 122 Q82 152 90 184 Q78 188 66 184 Z"
          fill="#7A4C28"
          stroke={INK}
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path d="M74 134 Q60 122 50 116 M80 130 Q95 118 106 112" stroke="#7A4C28" strokeWidth="5" strokeLinecap="round" fill="none" />
        {/* Layered scalloped mulberry canopy */}
        <circle cx="52" cy="108" r="24" fill={isNight ? '#254C26' : '#528530'} stroke={INK} strokeWidth="1.8" />
        <circle cx="102" cy="106" r="25" fill={isNight ? '#254C26' : '#4E7F2D'} stroke={INK} strokeWidth="1.8" />
        <circle cx="77" cy="84" r="30" fill={isNight ? '#2E5E30' : '#6AA342'} stroke={INK} strokeWidth="1.8" />
        <circle cx="62" cy="96" r="20" fill={isNight ? '#356B37' : '#78B44B'} />
        <circle cx="94" cy="94" r="19" fill={isNight ? '#2E5E30' : '#6AA342'} />
        {/* Tiny ripe white & dark purple mulberries on leaves */}
        {[
          [56, 86, '#FFFDF5'],
          [72, 74, '#581C87'],
          [88, 92, '#FFFDF5'],
          [44, 108, '#581C87'],
          [98, 108, '#FFFDF5'],
          [77, 102, '#FFFDF5'],
        ].map(([mx, my, mc], idx) => (
          <ellipse key={idx} cx={mx as number} cy={my as number} rx="2.4" ry="3.2" fill={mc as string} stroke={INK} strokeWidth="0.7" />
        ))}
        {/* Wooden harvest ladder leaning against mulberry tree */}
        <g stroke={INK} strokeWidth="1.2">
          <line x1="92" y1="184" x2="108" y2="114" stroke="#9B6334" strokeWidth="3.2" strokeLinecap="round" />
          <line x1="104" y1="186" x2="119" y2="116" stroke="#855127" strokeWidth="3.2" strokeLinecap="round" />
          {[0.18, 0.36, 0.54, 0.72, 0.88].map((t, idx) => {
            const x1 = 92 + 16 * t;
            const y1 = 184 - 70 * t;
            const x2 = 104 + 15 * t;
            const y2 = 186 - 70 * t;
            return <line key={idx} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#B57B45" strokeWidth="2.2" />;
          })}
        </g>
      </g>

      {/* Main 3/4 Isometric Anatolian Timber & Stone İpekhane Pavilion */}
      <g>
        {/* Fieldstone foundation plinth (left front & right side in 3/4) */}
        <polygon
          points="116,174 206,192 206,204 116,184"
          fill={isNight ? '#6E695E' : '#CFC3AC'}
          stroke={INK}
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <polygon
          points="206,192 332,168 332,179 206,204"
          fill={isNight ? '#5C584E' : '#B9AC94'}
          stroke={INK}
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        {/* Individual stone block markings along plinth */}
        <path
          d="M138 179 V189 M164 184 V194 M186 188 V199 M232 187 V198 M262 181 V192 M292 175 V186 M314 171 V182"
          stroke={INK}
          strokeWidth="1.1"
          opacity="0.55"
        />

        {/* Left Gable Wall (cream limewash + stone corner quoins + wooden gable) */}
        <polygon
          points="118,104 162,64 206,114 206,192 118,174"
          fill={isNight ? '#82735B' : '#F6ECD5'}
          stroke={INK}
          strokeWidth="1.9"
          strokeLinejoin="round"
        />
        {/* Upper gable vertical timber planks */}
        <polygon
          points="122,102 162,66 202,110 122,106"
          fill={isNight ? '#6E4C2D' : '#C68A52'}
          stroke={INK}
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        {[134, 146, 158, 170, 182, 192].map((gx) => (
          <line key={gx} x1={gx} y1="74" x2={gx} y2="107" stroke={INK} strokeWidth="0.9" opacity="0.4" />
        ))}
        {/* Small gable attic vent window */}
        <rect x="155" y="79" width="14" height="14" rx="2" fill={isNight ? '#FDE68A' : '#58371E'} stroke={INK} strokeWidth="1.4" />

        {/* Half-timber frame beams on left gable */}
        <path
          d="M118 104 L206 114 M118 104 L118 174 M206 114 L206 192"
          stroke="#875228"
          strokeWidth="4.2"
          fill="none"
          strokeLinecap="round"
        />
        {/* Wooden arched workshop door on left gable */}
        <path
          d="M148 180 V135 Q162 124 176 135 V186 Z"
          fill="#8E5629"
          stroke={INK}
          strokeWidth="1.8"
        />
        <line x1="162" y1="129" x2="162" y2="183" stroke={INK} strokeWidth="1.2" />
        <path d="M150 148 H160 M150 166 H160 M164 148 H174 M164 166 H174" stroke="#475569" strokeWidth="1.5" />
        <circle cx="158" cy="158" r="1.4" fill="#FDE68A" />
        {/* Stone doorstep */}
        <polygon points="142,181 180,188 172,196 134,188" fill={isNight ? '#6E695E' : '#D5C9B2'} stroke={INK} strokeWidth="1.4" />

        {/* Right Long Workshop Facade (3/4 perspective) */}
        <polygon
          points="206,114 330,92 330,168 206,192"
          fill={isNight ? '#756650' : '#E7D7B7'}
          stroke={INK}
          strokeWidth="1.9"
          strokeLinejoin="round"
        />
        {/* Exposed timber posts & horizontal beam */}
        <path
          d="M206 114 L330 92 M248 107 L248 184 M290 99 L290 176 M330 92 L330 168"
          stroke="#875228"
          strokeWidth="4"
          fill="none"
        />

        {/* Wide Open Silkworm Tray Window Gallery (displaying Bamboo Breeding Racks!) */}
        <g>
          {/* Interior workshop recess */}
          <polygon
            points="214,122 322,102 322,158 214,179"
            fill={isNight ? '#4F391D' : '#4C331E'}
            stroke={INK}
            strokeWidth="1.7"
          />
          {isNight && (
            <polygon
              points="214,122 322,102 322,158 214,179"
              fill="#F59E0B"
              opacity="0.22"
            />
          )}
          {/* 3-Tier Bamboo Silkworm Breeding Trays (Kerevet) inside */}
          {[0, 1, 2].map((tier) => {
            const dy = tier * 16;
            const yL = 136 + dy;
            const yR = 116 + dy;
            return (
              <g key={`tray-${tier}`}>
                {/* Woven bamboo tray base */}
                <polygon
                  points={`218,${yL} 318,${yR} 318,${yR + 6} 218,${yL + 6}`}
                  fill="#C49354"
                  stroke={INK}
                  strokeWidth="1.1"
                />
                {/* Fresh green mulberry leaves on tray */}
                <path
                  d={`M222 ${yL - 1} Q244 ${yL - 9} 268 ${yL - 10} Q294 ${yL - 16} 314 ${yR - 2} L314 ${yR + 1} L222 ${yL + 1} Z`}
                  fill={isNight ? '#3B6F2D' : '#65A83F'}
                  stroke={INK}
                  strokeWidth="0.9"
                />
                {/* Cream & golden silk cocoons nestled on the mulberry leaves */}
                {[0.14, 0.3, 0.46, 0.62, 0.78, 0.9].map((t, ci) => {
                  const cx = 222 + 92 * t;
                  const cy = yL - 3 + (yR - yL) * t;
                  return (
                    <ellipse
                      key={ci}
                      cx={cx}
                      cy={cy}
                      rx="4.2"
                      ry="2.8"
                      fill={ci % 2 === 0 ? '#FFFDF5' : '#FDE047'}
                      stroke={INK}
                      strokeWidth="0.85"
                    />
                  );
                })}
              </g>
            );
          })}
          {/* Wooden window sill & open side shutters */}
          <polygon points="210,178 326,156 328,162 212,184" fill="#A96E3B" stroke={INK} strokeWidth="1.5" />
        </g>

        {/* Pitched Terracotta Barrel-Tile Roof (3/4 volume matching Kümes & Ahır) */}
        <g>
          {/* Main right roof slope */}
          <polygon
            points="162,56 292,38 342,92 206,115"
            fill={`url(#${uid}-terracotta)`}
            stroke={INK}
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          {/* Scalloped barrel tile lines across roof */}
          {[0.18, 0.36, 0.54, 0.72, 0.88].map((t, idx) => {
            const xTop = 162 + (292 - 162) * t;
            const yTop = 56 + (38 - 56) * t;
            const xBot = 206 + (342 - 206) * t;
            const yBot = 115 + (92 - 115) * t;
            return <line key={`rt-${idx}`} x1={xTop} y1={yTop} x2={xBot} y2={yBot} stroke={INK} strokeWidth="1.1" opacity="0.48" />;
          })}
          {[0.32, 0.62].map((r, idx) => {
            const x1 = 162 + (206 - 162) * r;
            const y1 = 56 + (115 - 56) * r;
            const x2 = 292 + (342 - 292) * r;
            const y2 = 38 + (92 - 38) * r;
            return <line key={`rr-${idx}`} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#FFE2C2" strokeWidth="1" opacity="0.42" />;
          })}
          {/* Left roof overhang edge */}
          <path
            d="M110 107 L162 56 L212 115 L204 118 L162 66 L118 110 Z"
            fill={isNight ? '#823D22' : '#DF7943'}
            stroke={INK}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          {/* Rounded ridge cap */}
          <path
            d="M160 56 L293 38"
            stroke="#EA8C57"
            strokeWidth="5"
            strokeLinecap="round"
          />
          <path
            d="M160 56 L293 38"
            stroke={INK}
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          {/* Small Ventilated Roof Louver / Lantern Cupola (authentic silkworm house feature) */}
          <g transform="translate(230, 46)">
            <polygon points="-14,6 10,2 10,14 -14,18" fill={isNight ? '#755031' : '#DFCAA4'} stroke={INK} strokeWidth="1.4" />
            <path d="M-18 8 L-2 -4 L16 4 Z" fill={isNight ? '#823D22' : '#C95E2C'} stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
            <line x1="-8" y1="9" x2="4" y2="7" stroke={INK} strokeWidth="1.2" />
            <line x1="-8" y1="13" x2="4" y2="11" stroke={INK} strokeWidth="1.2" />
          </g>
        </g>

        {/* Hanging Warm Iron Lantern on Front Corner Beam */}
        <g>
          <path d="M206 121 L195 123 L195 128" fill="none" stroke={INK} strokeWidth="1.8" strokeLinecap="round" />
          {isNight && <circle cx="195" cy="134" r="20" fill={`url(#${uid}-lantern-glow)`} />}
          <rect
            x="191.5"
            y="128"
            width="7"
            height="9"
            rx="2"
            fill={isNight ? '#FDE68A' : '#FEF3C7'}
            stroke={INK}
            strokeWidth="1.3"
          />
          <path d="M190 128 L195 125 L200 128 Z" fill="#475569" stroke={INK} strokeWidth="1" />
        </g>
      </g>

      {/* Right Courtyard Silk-Reeling Spool Rack (İpek Çıkrığı) */}
      <g transform="translate(346, 154)">
        <line x1="-10" y1="22" x2="-2" y2="-10" stroke="#8C5328" strokeWidth="3.2" strokeLinecap="round" />
        <line x1="12" y1="22" x2="4" y2="-10" stroke="#8C5328" strokeWidth="3.2" strokeLinecap="round" />
        <line x1="-10" y1="22" x2="-2" y2="-10" stroke={INK} strokeWidth="1.1" />
        <line x1="12" y1="22" x2="4" y2="-10" stroke={INK} strokeWidth="1.1" />
        <line x1="-9" y1="0" x2="11" y2="0" stroke="#A96E3B" strokeWidth="2.8" />
        {/* Wound raw silk skeins (ivory & gold) */}
        <ellipse cx="-2" cy="7" rx="4.5" ry="9" fill="#FFFDF4" stroke={INK} strokeWidth="1.2" />
        <ellipse cx="6" cy="7" rx="4.5" ry="9" fill="#FDE047" stroke={INK} strokeWidth="1.2" />
      </g>

      {/* Courtyard Wicker Baskets Filled with Mulberry Leaves & Silk Cocoons */}
      <g>
        {/* Left basket: freshly picked mulberry leaves */}
        <g transform="translate(122, 184)">
          <path d="M-11 0 L11 0 L9 12 Q0 15 -9 12 Z" fill="#C28D50" stroke={INK} strokeWidth="1.5" />
          <path d="M-9 5 H9 M-4 0 V12 M4 0 V12" stroke={INK} strokeWidth="0.85" opacity="0.55" />
          <path d="M-9 0 Q-4 -8 2 -6 Q8 -9 10 0 Z" fill="#63A63D" stroke={INK} strokeWidth="1.2" />
        </g>
        {/* Right basket: glowing ivory & golden silk cocoons */}
        <g transform="translate(282, 188)">
          <path d="M-12 0 L12 0 L10 12 Q0 15 -10 12 Z" fill="#C99659" stroke={INK} strokeWidth="1.5" />
          <path d="M-10 5 H10 M-5 0 V12 M4 0 V12" stroke={INK} strokeWidth="0.85" opacity="0.55" />
          <ellipse cx="-5" cy="-1" rx="4.2" ry="3" fill="#FFFDF5" stroke={INK} strokeWidth="1" />
          <ellipse cx="3" cy="-2" rx="4.4" ry="3" fill="#FDE047" stroke={INK} strokeWidth="1" />
          <ellipse cx="0" cy="-5" rx="4" ry="2.8" fill="#FFFDF5" stroke={INK} strokeWidth="1" />
          <ellipse cx="7" cy="0" rx="3.8" ry="2.6" fill="#FDE68A" stroke={INK} strokeWidth="1" />
        </g>
      </g>

      {/* Foreground grass tufts & wildflowers */}
      <DaisyCluster x={58} y={208} scale={1.05} withPoppy />
      <DaisyCluster x={232} y={214} scale={0.95} />
      <DaisyCluster x={338} y={204} scale={1.08} withPoppy />
    </svg>
  );
};
