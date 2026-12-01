import React from 'react';
import { AnimalId } from '../../types/game';

interface ExpansionRigProps {
  animalId: AnimalId;
  className?: string;
  animateParts?: boolean;
  isNight?: boolean;
}

const INK = '#3A2514';

export function isExpansionAnimal(animalId: AnimalId): boolean {
  switch (animalId) {
    case AnimalId.PEKIN_DUCK:
    case AnimalId.BRONZE_TURKEY:
    case AnimalId.ANGORA_RABBIT:
    case AnimalId.HUACAYA_ALPACA:
    case AnimalId.TRUFFLE_PIG:
    case AnimalId.WATER_BUFFALO:
    case AnimalId.OSTRICH:
    case AnimalId.RAINBOW_TROUT:
    case AnimalId.FRESHWATER_CRAYFISH:
    case AnimalId.SILKWORM:
      return true;
    default:
      return false;
  }
}

export const ExpansionAnimalRig: React.FC<ExpansionRigProps> = ({
  animalId,
  className = 'w-full h-full',
  animateParts = true,
  isNight = false,
}) => {
  const breathe = animateParts ? 'rig-breathe' : '';
  const headBob = animateParts ? 'rig-head-bob' : '';
  const peck = animateParts ? 'rig-peck' : '';
  const blink = animateParts ? 'rig-blink' : '';
  const wingFlutter = animateParts ? 'rig-wing-flutter' : '';
  const tailWag = animateParts ? 'rig-tail-wag' : '';
  const earTwitch = animateParts ? 'rig-ear-twitch' : '';
  const shadowFill = isNight ? 'rgba(7, 11, 28, 0.45)' : 'rgba(29, 54, 24, 0.24)';

  switch (animalId) {
    /* 1. PEKİN ÖRDEĞİ */
    case AnimalId.PEKIN_DUCK:
      return (
        <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
          <defs>
            <radialGradient id="rig-pekin-body" cx="45%" cy="35%" r="68%">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="68%" stopColor="#FEF3C7" />
              <stop offset="100%" stopColor="#FDE68A" />
            </radialGradient>
          </defs>
          <ellipse cx="60" cy="102" rx="31" ry="7" fill={shadowFill} />
          {/* Webbed orange feet */}
          <path d="M50 86 L48 97 L38 100 L52 101 Z" fill="#F97316" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
          <path d="M68 86 L68 97 L59 100 L75 100 Z" fill="#F97316" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
          <g className={breathe}>
            {/* Upturned tail tip */}
            <g className={tailWag}>
              <path d="M27 65 Q16 55 21 47 Q28 53 34 61 Z" fill="#FEF3C7" stroke={INK} strokeWidth="2.4" strokeLinejoin="round" />
            </g>
            {/* Boat-shaped creamy duck torso */}
            <path
              d="M27 67 C27 50 45 48 64 52 C80 55 88 67 84 79 C78 90 48 92 33 85 C26 81 26 74 27 67 Z"
              fill="url(#rig-pekin-body)"
              stroke={INK}
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
            <g className={wingFlutter}>
              <path
                d="M39 59 C52 54 67 60 66 71 C64 79 47 80 37 74 C33 70 34 62 39 59 Z"
                fill="#FFFBEB"
                stroke={INK}
                strokeWidth="2.3"
              />
            </g>
          </g>
          {/* Duck neck, head & wide orange bill */}
          <g className={headBob}>
            <path d="M68 57 C67 44 68 35 74 29 C82 25 90 31 89 42 C88 51 82 60 76 62 Z" fill="url(#rig-pekin-body)" stroke={INK} strokeWidth="2.5" />
            <path
              d="M87 37 C95 36 105 38 105 42 C105 46 95 47 86 45 Z"
              fill="#FB923C"
              stroke={INK}
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <circle cx="98" cy="40.5" r="1" fill={INK} />
            <ellipse cx="78" cy="42" rx="3.8" ry="2.2" fill="#FDA4AF" opacity="0.5" />
            <g className={blink}>
              <circle cx="81" cy="35" r="3.2" fill="#1F160E" />
              <circle cx="82" cy="33.8" r="1.1" fill="#FFFFFF" />
            </g>
          </g>
        </svg>
      );

    /* 2. BRONZ HİNDİ */
    case AnimalId.BRONZE_TURKEY:
      return (
        <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
          <defs>
            <radialGradient id="rig-turkey-fan" cx="50%" cy="65%" r="65%">
              <stop offset="0%" stopColor="#92400E" />
              <stop offset="65%" stopColor="#57311B" />
              <stop offset="100%" stopColor="#D97706" />
            </radialGradient>
            <radialGradient id="rig-turkey-body" cx="45%" cy="35%" r="65%">
              <stop offset="0%" stopColor="#9A6136" />
              <stop offset="60%" stopColor="#653B20" />
              <stop offset="100%" stopColor="#3B2111" />
            </radialGradient>
          </defs>
          <ellipse cx="60" cy="103" rx="33" ry="7" fill={shadowFill} />
          {/* Tall turkey legs */}
          <path d="M52 86 L50 99 M50 99 L44 101 M50 99 L56 101" stroke="#B45309" strokeWidth="3.2" strokeLinecap="round" fill="none" />
          <path d="M68 86 L69 99 M69 99 L63 101 M69 99 L75 101" stroke="#B45309" strokeWidth="3.2" strokeLinecap="round" fill="none" />
          {/* Fanned tail feathers */}
          <g className={tailWag}>
            <path
              d="M22 72 C14 45 24 22 44 21 C59 20 69 36 67 66 Z"
              fill="url(#rig-turkey-fan)"
              stroke={INK}
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
            <path d="M23 44 Q42 35 61 42" fill="none" stroke="#F59E0B" strokeWidth="2.2" strokeLinecap="round" opacity="0.85" />
            <path d="M20 56 Q40 48 63 54" fill="none" stroke="#FDE68A" strokeWidth="1.8" strokeLinecap="round" opacity="0.65" />
          </g>
          {/* Heavy bronze body */}
          <g className={breathe}>
            <ellipse cx="58" cy="68" rx="25" ry="21" fill="url(#rig-turkey-body)" stroke={INK} strokeWidth="2.6" />
            <g className={wingFlutter}>
              <path d="M44 58 C57 54 70 61 69 73 C67 81 51 82 41 75 Z" fill="#7C4A28" stroke={INK} strokeWidth="2.2" />
            </g>
            {/* Iridescent chest sheen */}
            <path d="M72 60 Q79 70 73 80" fill="none" stroke="#10B981" strokeWidth="2.4" strokeLinecap="round" opacity="0.55" />
          </g>
          {/* Blue-red turkey neck, snood & wattle */}
          <g className={peck}>
            <path d="M73 60 C73 46 75 34 83 32 C90 31 94 38 92 48 C90 55 83 61 77 63 Z" fill="#60A5FA" stroke={INK} strokeWidth="2.4" />
            {/* Snood */}
            <path d="M90 34 C96 32 98 38 94 42" fill="#EF4444" stroke={INK} strokeWidth="1.8" strokeLinecap="round" />
            {/* Wattle */}
            <path d="M84 48 C89 53 86 62 80 59 C77 56 80 50 84 48 Z" fill="#DC2626" stroke={INK} strokeWidth="2" />
            {/* Beak */}
            <path d="M92 38 L104 41 L92 45 Z" fill="#F59E0B" stroke={INK} strokeWidth="2.1" strokeLinejoin="round" />
            <g className={blink}>
              <circle cx="85" cy="38" r="3" fill="#1F160E" />
              <circle cx="86" cy="37" r="1" fill="#FFFFFF" />
            </g>
          </g>
        </svg>
      );

    /* 3. ANGORA TAVŞANI */
    case AnimalId.ANGORA_RABBIT:
      return (
        <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
          <defs>
            <radialGradient id="rig-angora-fluff" cx="45%" cy="40%" r="65%">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="70%" stopColor="#F8FAFC" />
              <stop offset="100%" stopColor="#E2E8F0" />
            </radialGradient>
          </defs>
          <ellipse cx="60" cy="101" rx="30" ry="7" fill={shadowFill} />
          {/* Fluffy pom-pom tail */}
          <g className={tailWag}>
            <circle cx="28" cy="76" r="9.5" fill="#FFFFFF" stroke={INK} strokeWidth="2.4" />
          </g>
          {/* Cloud-like Angora wool body */}
          <g className={breathe}>
            <path
              d="M32 76 C28 57 42 46 60 48 C79 49 88 61 86 78 C84 91 68 94 52 93 C39 92 34 86 32 76 Z"
              fill="url(#rig-angora-fluff)"
              stroke={INK}
              strokeWidth="2.5"
            />
            {/* Soft wool puffs */}
            <path d="M40 62 Q48 56 56 62 M58 58 Q66 53 74 60" fill="none" stroke="#CBD5E1" strokeWidth="2" strokeLinecap="round" />
            {/* Front paws */}
            <ellipse cx="68" cy="91" rx="7" ry="4.5" fill="#FFFFFF" stroke={INK} strokeWidth="2.2" />
            <ellipse cx="52" cy="91" rx="7" ry="4.5" fill="#FFFFFF" stroke={INK} strokeWidth="2.2" />
          </g>
          {/* Fluffy head & tufted ears */}
          <g className={headBob}>
            <g className={earTwitch}>
              <path d="M65 36 C60 19 67 12 72 20 C75 26 75 34 73 40 Z" fill="#FFFFFF" stroke={INK} strokeWidth="2.3" />
              <path d="M67 34 C65 23 68 18 71 23" fill="none" stroke="#FDA4AF" strokeWidth="2.2" strokeLinecap="round" />
              <path d="M77 35 C78 18 86 13 88 22 C89 29 85 36 81 40 Z" fill="#FFFFFF" stroke={INK} strokeWidth="2.3" />
              <path d="M80 34 C81 24 85 19 85 24" fill="none" stroke="#FDA4AF" strokeWidth="2.2" strokeLinecap="round" />
            </g>
            <circle cx="77" cy="49" r="15.5" fill="url(#rig-angora-fluff)" stroke={INK} strokeWidth="2.5" />
            {/* Wool tuft on forehead */}
            <path d="M69 37 Q77 31 85 38" fill="#FFFFFF" stroke={INK} strokeWidth="2" strokeLinecap="round" />
            {/* Pink bunny nose & whiskers */}
            <ellipse cx="90" cy="51" rx="3" ry="2.2" fill="#FB7185" stroke={INK} strokeWidth="1.5" />
            <path d="M88 51 L97 49 M88 53 L97 54" stroke="#94A3B8" strokeWidth="1.4" strokeLinecap="round" />
            <g className={blink}>
              <circle cx="81" cy="46" r="3" fill="#1F160E" />
              <circle cx="82" cy="44.8" r="1" fill="#FFFFFF" />
            </g>
          </g>
        </svg>
      );

    /* 4. HUACAYA ALPAKA */
    case AnimalId.HUACAYA_ALPACA:
      return (
        <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
          <defs>
            <radialGradient id="rig-alpaca-fleece" cx="45%" cy="40%" r="65%">
              <stop offset="0%" stopColor="#FFF7ED" />
              <stop offset="65%" stopColor="#F5E1C8" />
              <stop offset="100%" stopColor="#D6B28D" />
            </radialGradient>
          </defs>
          <ellipse cx="58" cy="104" rx="28" ry="6.5" fill={shadowFill} />
          {/* Legs */}
          <rect x="37" y="79" width="7" height="21" rx="3.5" fill="#E7C9A9" stroke={INK} strokeWidth="2.2" />
          <rect x="61" y="79" width="7" height="21" rx="3.5" fill="#E7C9A9" stroke={INK} strokeWidth="2.2" />
          {/* Fluffy body */}
          <g className={breathe}>
            <g className={tailWag}>
              <circle cx="26" cy="64" r="6.5" fill="#F5E1C8" stroke={INK} strokeWidth="2.2" />
            </g>
            <path
              d="M28 67 C28 52 40 47 54 48 C68 49 76 57 75 71 C74 83 62 86 48 85 C34 84 28 77 28 67 Z"
              fill="url(#rig-alpaca-fleece)"
              stroke={INK}
              strokeWidth="2.5"
            />
            <path d="M36 62 Q43 56 50 62 M51 60 Q58 55 65 61" fill="none" stroke="#C49A71" strokeWidth="2" strokeLinecap="round" />
          </g>
          {/* Long fleece neck + cute round alpaca head */}
          <g className={headBob}>
            <path d="M62 61 C61 45 64 31 71 27 C79 24 85 33 83 47 C81 58 76 67 71 69 Z" fill="url(#rig-alpaca-fleece)" stroke={INK} strokeWidth="2.5" />
            <g className={earTwitch}>
              <path d="M68 23 L65 11 L73 19 Z" fill="#E7C9A9" stroke={INK} strokeWidth="2.1" strokeLinejoin="round" />
              <path d="M79 23 L83 11 L85 20 Z" fill="#E7C9A9" stroke={INK} strokeWidth="2.1" strokeLinejoin="round" />
            </g>
            {/* Fluffy crown */}
            <circle cx="77" cy="29" r="13.5" fill="#FFF7ED" stroke={INK} strokeWidth="2.4" />
            {/* Muzzle */}
            <ellipse cx="87" cy="33" rx="6.5" ry="5" fill="#EBD3B9" stroke={INK} strokeWidth="2" />
            <path d="M85 33 Q88 35 91 33" fill="none" stroke={INK} strokeWidth="1.6" strokeLinecap="round" />
            <g className={blink}>
              <circle cx="79" cy="29" r="3" fill="#1F160E" />
              <circle cx="80" cy="28" r="1" fill="#FFFFFF" />
            </g>
          </g>
        </svg>
      );

    /* 5. TRÜF DOMUZU */
    case AnimalId.TRUFFLE_PIG:
      return (
        <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
          <defs>
            <radialGradient id="rig-pig-body" cx="42%" cy="35%" r="65%">
              <stop offset="0%" stopColor="#FBCFE8" />
              <stop offset="65%" stopColor="#F472B6" />
              <stop offset="100%" stopColor="#BE185D" />
            </radialGradient>
          </defs>
          <ellipse cx="60" cy="102" rx="33" ry="7" fill={shadowFill} />
          {/* Sturdy trotter legs */}
          <path d="M39 81 L37 97 M69 81 L70 97 M49 83 L49 98 M78 82 L79 97" stroke="#9D174D" strokeWidth="6" strokeLinecap="round" />
          {/* Curly pig tail */}
          <g className={tailWag}>
            <path d="M23 64 C16 61 16 53 22 53 C26 53 26 59 22 60" fill="none" stroke={INK} strokeWidth="2.5" strokeLinecap="round" />
          </g>
          <g className={breathe}>
            {/* Plump body with dark saddle patch */}
            <ellipse cx="56" cy="67" rx="32" ry="22" fill="url(#rig-pig-body)" stroke={INK} strokeWidth="2.6" />
            <path d="M39 48 C48 45 58 46 64 53 C60 66 47 68 38 61 Z" fill="#4A3728" opacity="0.5" />
          </g>
          {/* Head & truffle-sniffing snout */}
          <g className={peck}>
            <g className={earTwitch}>
              <path d="M68 41 L64 25 L78 34 Z" fill="#F472B6" stroke={INK} strokeWidth="2.3" strokeLinejoin="round" />
              <path d="M82 40 L87 24 L92 38 Z" fill="#F472B6" stroke={INK} strokeWidth="2.3" strokeLinejoin="round" />
            </g>
            <circle cx="81" cy="57" r="17" fill="url(#rig-pig-body)" stroke={INK} strokeWidth="2.5" />
            {/* Snout */}
            <ellipse cx="97" cy="60" rx="7.5" ry="6" fill="#F9A8D4" stroke={INK} strokeWidth="2.3" />
            <circle cx="95" cy="59" r="1.5" fill={INK} />
            <circle cx="100" cy="59" r="1.5" fill={INK} />
            <g className={blink}>
              <circle cx="82" cy="52" r="3" fill="#1F160E" />
              <circle cx="83" cy="51" r="1" fill="#FFFFFF" />
            </g>
          </g>
        </svg>
      );

    /* 6. AKDENİZ SU MANDASI */
    case AnimalId.WATER_BUFFALO:
      return (
        <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
          <defs>
            <radialGradient id="rig-buffalo-hide" cx="40%" cy="35%" r="70%">
              <stop offset="0%" stopColor="#64748B" />
              <stop offset="55%" stopColor="#334155" />
              <stop offset="100%" stopColor="#0F172A" />
            </radialGradient>
          </defs>
          <ellipse cx="60" cy="103" rx="35" ry="7" fill={shadowFill} />
          {/* Heavy legs */}
          <rect x="33" y="79" width="9" height="21" rx="3.5" fill="#1E293B" stroke={INK} strokeWidth="2.3" />
          <rect x="47" y="80" width="8" height="20" rx="3.5" fill="#1E293B" stroke={INK} strokeWidth="2.3" />
          <rect x="68" y="80" width="8" height="20" rx="3.5" fill="#1E293B" stroke={INK} strokeWidth="2.3" />
          <rect x="80" y="79" width="9" height="21" rx="3.5" fill="#1E293B" stroke={INK} strokeWidth="2.3" />
          <g className={breathe}>
            <g className={tailWag}>
              <path d="M25 58 Q18 70 22 80" fill="none" stroke="#1E293B" strokeWidth="3.5" strokeLinecap="round" />
              <ellipse cx="22" cy="82" rx="3" ry="4.5" fill="#0F172A" />
            </g>
            {/* Broad dark buffalo torso */}
            <path
              d="M25 60 C25 43 44 39 66 42 C84 44 92 56 89 72 C86 85 52 87 33 82 C25 79 25 69 25 60 Z"
              fill="url(#rig-buffalo-hide)"
              stroke={INK}
              strokeWidth="2.6"
            />
            <path d="M36 53 Q57 48 76 54" fill="none" stroke="#94A3B8" strokeWidth="2.5" strokeLinecap="round" opacity="0.35" />
          </g>
          {/* Massive head + swept-back crescent horns */}
          <g className={headBob}>
            <path
              d="M78 36 C68 27 60 22 64 17 C67 14 75 21 83 31 Z"
              fill="#CBD5E1"
              stroke={INK}
              strokeWidth="2.3"
              strokeLinejoin="round"
            />
            <path
              d="M93 36 C103 27 110 22 106 17 C103 14 95 21 88 31 Z"
              fill="#CBD5E1"
              stroke={INK}
              strokeWidth="2.3"
              strokeLinejoin="round"
            />
            <ellipse cx="86" cy="52" rx="16" ry="15" fill="url(#rig-buffalo-hide)" stroke={INK} strokeWidth="2.5" />
            <ellipse cx="90" cy="60" rx="10" ry="6.5" fill="#475569" stroke={INK} strokeWidth="2.1" />
            <circle cx="86" cy="60" r="1.6" fill="#0F172A" />
            <circle cx="94" cy="60" r="1.6" fill="#0F172A" />
            <g className={blink}>
              <circle cx="82" cy="48" r="2.8" fill="#0F172A" />
              <circle cx="83" cy="47" r="1" fill="#FFFFFF" />
            </g>
          </g>
        </svg>
      );

    /* 7. AFRİKA DEVEKUŞU */
    case AnimalId.OSTRICH:
      return (
        <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
          <defs>
            <radialGradient id="rig-ostrich-plume" cx="45%" cy="35%" r="65%">
              <stop offset="0%" stopColor="#475569" />
              <stop offset="70%" stopColor="#1E293B" />
              <stop offset="100%" stopColor="#090D16" />
            </radialGradient>
          </defs>
          <ellipse cx="58" cy="105" rx="28" ry="6.5" fill={shadowFill} />
          {/* Long powerful running legs */}
          <path d="M51 79 L48 101 L41 103" fill="none" stroke="#F4A28C" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M64 79 L66 101 L73 103" fill="none" stroke="#F4A28C" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          {/* White plume tail */}
          <g className={tailWag}>
            <path d="M27 62 Q12 52 17 43 Q25 46 31 56 Z" fill="#F8FAFC" stroke={INK} strokeWidth="2.2" />
            <path d="M25 68 Q11 66 16 57 Q24 58 29 64 Z" fill="#E2E8F0" stroke={INK} strokeWidth="2.2" />
          </g>
          {/* Plumed ostrich body */}
          <g className={breathe}>
            <ellipse cx="52" cy="67" rx="24" ry="18" fill="url(#rig-ostrich-plume)" stroke={INK} strokeWidth="2.5" />
            <g className={wingFlutter}>
              <path d="M40 58 C53 54 66 60 66 71 C59 77 45 77 37 70 Z" fill="#F8FAFC" stroke={INK} strokeWidth="2.2" />
            </g>
          </g>
          {/* Long pink-tan neck & small wide-eyed head */}
          <g className={headBob}>
            <path d="M67 60 C68 42 69 27 72 20" fill="none" stroke="#F4A28C" strokeWidth="8.5" strokeLinecap="round" />
            <path d="M67 60 C68 42 69 27 72 20" fill="none" stroke={INK} strokeWidth="2.2" strokeLinecap="round" opacity="0.2" />
            <circle cx="74" cy="20" r="8.5" fill="#F4A28C" stroke={INK} strokeWidth="2.3" />
            <path d="M81 18 L94 21 L81 24 Z" fill="#FBBF24" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
            <g className={blink}>
              <circle cx="76" cy="18.5" r="2.7" fill="#1F160E" />
              <circle cx="76.8" cy="17.7" r="0.9" fill="#FFFFFF" />
            </g>
          </g>
        </svg>
      );

    /* 8. GÖKKUŞAĞI ALABALIĞI */
    case AnimalId.RAINBOW_TROUT:
      return (
        <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
          <defs>
            <linearGradient id="rig-trout-body" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#0F766E" />
              <stop offset="45%" stopColor="#94A3B8" />
              <stop offset="60%" stopColor="#F472B6" />
              <stop offset="100%" stopColor="#F8FAFC" />
            </linearGradient>
          </defs>
          {/* Water ripples beneath */}
          <ellipse cx="60" cy="96" rx="36" ry="7" fill="rgba(56, 189, 248, 0.25)" />
          <path d="M26 92 Q45 87 64 92 T96 91" fill="none" stroke="#38BDF8" strokeWidth="2.2" strokeLinecap="round" opacity="0.7" />
          <g className={breathe}>
            {/* Tail fin */}
            <g className={tailWag}>
              <path d="M27 60 L12 45 L17 60 L12 75 Z" fill="#64748B" stroke={INK} strokeWidth="2.3" strokeLinejoin="round" />
            </g>
            {/* Dorsal & ventral fins */}
            <path d="M47 45 L58 31 L67 45 Z" fill="#475569" stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
            <path d="M50 75 L57 86 L64 75 Z" fill="#FB923C" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
            {/* Streamlined fish body */}
            <path
              d="M25 60 C38 41 72 39 97 56 C103 60 103 63 97 67 C73 82 39 80 25 60 Z"
              fill="url(#rig-trout-body)"
              stroke={INK}
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
            {/* Iridescent rainbow lateral stripe */}
            <path d="M34 61 Q64 59 86 60" fill="none" stroke="#FB7185" strokeWidth="4.5" strokeLinecap="round" opacity="0.75" />
            {/* Trout spots */}
            <circle cx="46" cy="51" r="1.7" fill="#0F172A" />
            <circle cx="56" cy="49" r="1.5" fill="#0F172A" />
            <circle cx="67" cy="51" r="1.7" fill="#0F172A" />
            <circle cx="41" cy="56" r="1.4" fill="#0F172A" />
            {/* Gill & eye */}
            <path d="M81 51 Q77 60 81 69" fill="none" stroke={INK} strokeWidth="2.2" strokeLinecap="round" />
            <g className={blink}>
              <circle cx="90" cy="56" r="3.4" fill="#0F172A" />
              <circle cx="91.2" cy="54.8" r="1.2" fill="#FFFFFF" />
            </g>
          </g>
        </svg>
      );

    /* 9. TATLI SU KEREVİTİ */
    case AnimalId.FRESHWATER_CRAYFISH:
      return (
        <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
          <defs>
            <linearGradient id="rig-crayfish-shell" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#EA580C" />
              <stop offset="65%" stopColor="#B91C1C" />
              <stop offset="100%" stopColor="#7F1D1D" />
            </linearGradient>
          </defs>
          <ellipse cx="58" cy="98" rx="34" ry="7" fill="rgba(56, 189, 248, 0.22)" />
          <g className={breathe}>
            {/* Tail fan */}
            <g className={tailWag}>
              <path d="M28 73 L14 67 L17 77 L14 86 L29 80 Z" fill="#991B1B" stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
            </g>
            {/* Walking legs */}
            <path d="M44 79 L40 91 M52 80 L50 92 M60 80 L59 92 M68 79 L69 91" stroke="#DC2626" strokeWidth="3" strokeLinecap="round" />
            {/* Segmented abdomen + carapace */}
            <path
              d="M27 75 C32 61 52 54 75 56 C86 57 90 67 84 76 C73 83 43 83 27 75 Z"
              fill="url(#rig-crayfish-shell)"
              stroke={INK}
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
            <path d="M42 64 Q44 72 41 78 M52 61 Q54 71 51 79 M62 59 Q64 70 61 79" fill="none" stroke={INK} strokeWidth="2" opacity="0.7" />
            {/* Prominent front claws */}
            <g className={wingFlutter}>
              <path
                d="M78 58 C87 43 97 34 106 38 C100 44 102 47 109 47 C103 55 92 57 83 63 Z"
                fill="#EF4444"
                stroke={INK}
                strokeWidth="2.3"
                strokeLinejoin="round"
              />
              <path
                d="M75 73 C86 76 98 76 105 84 C98 85 97 89 102 92 C92 93 84 87 74 79 Z"
                fill="#DC2626"
                stroke={INK}
                strokeWidth="2.3"
                strokeLinejoin="round"
              />
            </g>
            {/* Whisker antennae & eye */}
            <path d="M84 58 Q96 47 103 33 M85 60 Q98 56 106 54" fill="none" stroke="#FDBA74" strokeWidth="1.8" strokeLinecap="round" />
            <g className={blink}>
              <circle cx="82" cy="60" r="3" fill="#0F172A" />
              <circle cx="83" cy="59" r="1" fill="#FFFFFF" />
            </g>
          </g>
        </svg>
      );

    /* 10. DUT İPEKBÖCEĞİ */
    case AnimalId.SILKWORM:
      return (
        <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
          <defs>
            <radialGradient id="rig-silk-cocoon" cx="40%" cy="35%" r="65%">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="70%" stopColor="#FEF9C3" />
              <stop offset="100%" stopColor="#EAB308" />
            </radialGradient>
          </defs>
          <ellipse cx="60" cy="100" rx="34" ry="7" fill={shadowFill} />
          {/* Fresh mulberry leaf bed */}
          <path
            d="M20 79 C28 57 62 52 96 63 C102 74 92 91 66 93 C39 95 22 88 20 79 Z"
            fill="#4ADE80"
            stroke={INK}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <path d="M27 79 Q60 73 91 67" fill="none" stroke="#15803D" strokeWidth="2.2" strokeLinecap="round" />
          {/* Golden silk cocoon on the leaf */}
          <g className={breathe}>
            <ellipse cx="78" cy="68" rx="14" ry="10.5" transform="rotate(-12 78 68)" fill="url(#rig-silk-cocoon)" stroke={INK} strokeWidth="2.3" />
            <path d="M70 67 Q78 61 86 67" fill="none" stroke="#CA8A04" strokeWidth="1.6" opacity="0.6" />
          </g>
          {/* Cute plump cream silkworm caterpillar */}
          <g className={headBob}>
            <circle cx="33" cy="70" r="9.5" fill="#FFFBEB" stroke={INK} strokeWidth="2.3" />
            <circle cx="44" cy="67" r="10.5" fill="#FEF3C7" stroke={INK} strokeWidth="2.3" />
            <circle cx="55" cy="65" r="11" fill="#FFFBEB" stroke={INK} strokeWidth="2.3" />
            <circle cx="65" cy="63" r="11.5" fill="#FEF3C7" stroke={INK} strokeWidth="2.3" />
            <ellipse cx="69" cy="62" rx="4.5" ry="2.6" fill="#FDA4AF" opacity="0.45" />
            <g className={blink}>
              <circle cx="69" cy="59" r="2.7" fill="#1F160E" />
              <circle cx="69.8" cy="58.1" r="0.9" fill="#FFFFFF" />
            </g>
          </g>
        </svg>
      );

    default:
      return null;
  }
};
