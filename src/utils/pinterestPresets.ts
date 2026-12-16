export type PinterestCategory =
  | 'all'
  | 'streetwear'
  | 'y2k'
  | 'minimal'
  | 'coquette'
  | 'gaming';

export interface PinterestMediaPreset {
  id: string;
  title: string;
  board: string;
  category: Exclude<PinterestCategory, 'all'>;
  kind: 'banner' | 'avatar';
  url: string;
  featured?: boolean;
}

export const PINTEREST_CATEGORIES: Array<{ id: PinterestCategory; label: string }> = [
  { id: 'all', label: 'All Picks' },
  { id: 'streetwear', label: 'Streetwear' },
  { id: 'y2k', label: 'Y2K & Chrome' },
  { id: 'minimal', label: 'Minimalist' },
  { id: 'coquette', label: 'Coquette & Soft' },
  { id: 'gaming', label: 'Cyber & Gaming' },
];

function svgUrl(svg: string): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg.replace(/\s+/g, ' ').trim())}`;
}

export const PINTEREST_BANNERS: PinterestMediaPreset[] = [
  {
    id: 'pin-b-streetwear-denim',
    title: 'Shibuya Washed Denim',
    board: 'Japanese Streetwear Archive',
    category: 'streetwear',
    kind: 'banner',
    url: '/src/assets/images/pinterest_banner_streetwear_1797408771757.jpg',
    featured: true,
  },
  {
    id: 'pin-b-y2k-chrome',
    title: 'Liquid Chrome Waves',
    board: 'Y2K Metallic Graphics',
    category: 'y2k',
    kind: 'banner',
    url: '/src/assets/images/pinterest_banner_y2k_chrome_1797408774661.jpg',
    featured: true,
  },
  {
    id: 'pin-b-atelier-desk',
    title: 'Walnut Atelier Flatlay',
    board: 'Fashion Designer Desk',
    category: 'minimal',
    kind: 'banner',
    url: '/src/assets/images/pinterest_banner_matcha_atelier_1797408774963.jpg',
    featured: true,
  },
  {
    id: 'pin-b-obsidian-silk',
    title: 'Obsidian Bronze Silk',
    board: 'Luxury Textile Study',
    category: 'minimal',
    kind: 'banner',
    url: '/src/assets/images/banner_obsidian_silk_1797350549265.jpg',
    featured: true,
  },
  {
    id: 'pin-b-carbon-ripstop',
    title: 'Carbon Ripstop Weave',
    board: 'Techwear Materials',
    category: 'gaming',
    kind: 'banner',
    url: '/src/assets/images/fabric_carbon_weave_1797350549763.jpg',
  },
  {
    id: 'pin-b-studio-jacket',
    title: 'Atelier Jacket Silhouette',
    board: 'Dark Streetwear Lookbook',
    category: 'streetwear',
    kind: 'banner',
    url: '/src/assets/images/auth_hero_studio_1797350547658.jpg',
  },
  {
    id: 'pin-b-tokyo-grid',
    title: 'Tokyo Midnight Grid',
    board: 'Vapor & Retro Horizon',
    category: 'streetwear',
    kind: 'banner',
    url: svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#0B0D17"/>
          <stop offset="55%" stop-color="#28162E"/>
          <stop offset="100%" stop-color="#E58E26"/>
        </linearGradient>
      </defs>
      <rect width="640" height="360" fill="url(#sky)"/>
      <circle cx="320" cy="185" r="78" fill="#F59E0B" opacity="0.88"/>
      <rect x="0" y="198" width="640" height="162" fill="#0C0D12"/>
      <path d="M0 198 H640 M0 220 H640 M0 248 H640 M0 284 H640 M0 330 H640" stroke="#E58E26" stroke-width="1.5" opacity="0.45"/>
      <path d="M320 198 L30 360 M320 198 L140 360 M320 198 L250 360 M320 198 L390 360 M320 198 L500 360 M320 198 L610 360" stroke="#E58E26" stroke-width="1.4" opacity="0.4"/>
    </svg>`),
  },
  {
    id: 'pin-b-y2k-starburst',
    title: 'Y2K Tribal Starburst',
    board: '2000s Cyber Sigilism',
    category: 'y2k',
    kind: 'banner',
    url: svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360">
      <defs>
        <radialGradient id="aura" cx="50%" cy="50%" r="60%">
          <stop offset="0%" stop-color="#38BDF8" stop-opacity="0.35"/>
          <stop offset="60%" stop-color="#1E293B" stop-opacity="0.6"/>
          <stop offset="100%" stop-color="#090B10"/>
        </radialGradient>
      </defs>
      <rect width="640" height="360" fill="#090B10"/>
      <rect width="640" height="360" fill="url(#aura)"/>
      <ellipse cx="320" cy="180" rx="220" ry="62" transform="rotate(-14 320 180)" fill="none" stroke="#CBD5E1" stroke-width="3" opacity="0.7"/>
      <ellipse cx="320" cy="180" rx="170" ry="44" transform="rotate(12 320 180)" fill="none" stroke="#93C5FD" stroke-width="2" opacity="0.5"/>
      <path d="M320 55 Q332 168 445 180 Q332 192 320 305 Q308 192 195 180 Q308 168 320 55 Z" fill="#F8FAFC" opacity="0.9"/>
      <path d="M125 80 Q130 105 155 110 Q130 115 125 140 Q120 115 95 110 Q120 105 125 80 Z" fill="#E2E8F0" opacity="0.7"/>
      <path d="M515 215 Q520 240 545 245 Q520 250 515 275 Q510 250 485 245 Q510 240 515 215 Z" fill="#E2E8F0" opacity="0.7"/>
    </svg>`),
  },
  {
    id: 'pin-b-coquette-lace',
    title: 'Noir Velvet & Satin Bow',
    board: 'Dark Coquette Aesthetics',
    category: 'coquette',
    kind: 'banner',
    url: svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360">
      <defs>
        <linearGradient id="velvet" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#19131A"/>
          <stop offset="50%" stop-color="#2E1D28"/>
          <stop offset="100%" stop-color="#120E14"/>
        </linearGradient>
      </defs>
      <rect width="640" height="360" fill="url(#velvet)"/>
      <path d="M0 70 Q40 95 80 70 T160 70 T240 70 T320 70 T400 70 T480 70 T560 70 T640 70" fill="none" stroke="#F4C7D8" stroke-width="2" opacity="0.45"/>
      <path d="M0 290 Q40 265 80 290 T160 290 T240 290 T320 290 T400 290 T480 290 T560 290 T640 290" fill="none" stroke="#F4C7D8" stroke-width="2" opacity="0.45"/>
      <path d="M320 180 C255 115 200 140 235 192 C255 218 295 200 320 180 Z" fill="#F9A8D4" opacity="0.82"/>
      <path d="M320 180 C385 115 440 140 405 192 C385 218 345 200 320 180 Z" fill="#F9A8D4" opacity="0.82"/>
      <path d="M320 180 L265 268 L292 260 L320 194 L348 260 L375 268 Z" fill="#F472B6" opacity="0.72"/>
      <circle cx="320" cy="180" r="14" fill="#FCE7F3"/>
    </svg>`),
  },
  {
    id: 'pin-b-matcha-aura',
    title: 'Matcha Cream Aura Waves',
    board: 'Clean Girl & Soft Matcha',
    category: 'coquette',
    kind: 'banner',
    url: svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360">
      <defs>
        <radialGradient id="m1" cx="25%" cy="35%" r="55%">
          <stop offset="0%" stop-color="#A3B18A" stop-opacity="0.78"/>
          <stop offset="100%" stop-color="#1E241E" stop-opacity="0"/>
        </radialGradient>
        <radialGradient id="m2" cx="78%" cy="68%" r="55%">
          <stop offset="0%" stop-color="#DAD7CD" stop-opacity="0.5"/>
          <stop offset="100%" stop-color="#1E241E" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <rect width="640" height="360" fill="#171C17"/>
      <rect width="640" height="360" fill="url(#m1)"/>
      <rect width="640" height="360" fill="url(#m2)"/>
      <path d="M-20 245 Q160 175 340 230 T660 205" fill="none" stroke="#DAD7CD" stroke-width="2" opacity="0.45"/>
      <path d="M-20 275 Q180 205 360 260 T660 235" fill="none" stroke="#A3B18A" stroke-width="2" opacity="0.55"/>
    </svg>`),
  },
  {
    id: 'pin-b-cyber-hud',
    title: 'Cyber HUD Telemetry',
    board: 'Futuristic UI & Visor',
    category: 'gaming',
    kind: 'banner',
    url: svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360">
      <rect width="640" height="360" fill="#0B0E14"/>
      <path d="M40 40 H110 M40 40 V110 M600 40 H530 M600 40 V110 M40 320 H110 M40 320 V250 M600 320 H530 M600 320 V250" stroke="#E58E26" stroke-width="3" fill="none"/>
      <circle cx="320" cy="180" r="95" fill="none" stroke="#3B82F6" stroke-width="2" stroke-dasharray="14 8" opacity="0.75"/>
      <circle cx="320" cy="180" r="60" fill="none" stroke="#E58E26" stroke-width="2" opacity="0.85"/>
      <line x1="170" y1="180" x2="245" y2="180" stroke="#94A3B8" stroke-width="2"/>
      <line x1="395" y1="180" x2="470" y2="180" stroke="#94A3B8" stroke-width="2"/>
      <rect x="295" y="155" width="50" height="50" transform="rotate(45 320 180)" fill="none" stroke="#F8FAFC" stroke-width="2"/>
    </svg>`),
  },
  {
    id: 'pin-b-swiss-bauhaus',
    title: 'Espresso Bauhaus Arches',
    board: 'Minimal Editorial Posters',
    category: 'minimal',
    kind: 'banner',
    url: svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360">
      <rect width="640" height="360" fill="#181512"/>
      <path d="M90 360 V180 A100 100 0 0 1 290 180 V360 Z" fill="#C68B59" opacity="0.88"/>
      <path d="M230 360 V220 A90 90 0 0 1 410 220 V360 Z" fill="#E6D5B8" opacity="0.9"/>
      <circle cx="485" cy="135" r="70" fill="#8C4A27"/>
      <circle cx="485" cy="135" r="32" fill="#181512"/>
    </svg>`),
  },
  {
    id: 'pin-b-strawberry-clouds',
    title: 'Blush Twilight Clouds',
    board: 'Soft Aesthetic Dreamscape',
    category: 'coquette',
    kind: 'banner',
    url: svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360">
      <defs>
        <linearGradient id="dusk" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#2D1E2F"/>
          <stop offset="50%" stop-color="#5E3A58"/>
          <stop offset="100%" stop-color="#C97B97"/>
        </linearGradient>
      </defs>
      <rect width="640" height="360" fill="url(#dusk)"/>
      <circle cx="495" cy="95" r="38" fill="#FDE68A" opacity="0.85"/>
      <circle cx="512" cy="85" r="34" fill="#462C47"/>
      <path d="M0 300 Q90 230 190 265 Q280 215 390 260 Q510 220 640 275 V360 H0 Z" fill="#F9A8D4" opacity="0.28"/>
      <path d="M0 325 Q140 265 260 295 Q380 250 510 295 Q590 275 640 300 V360 H0 Z" fill="#FCE7F3" opacity="0.35"/>
    </svg>`),
  },
  {
    id: 'pin-b-op-checker',
    title: 'Monochrome Archive Grid',
    board: 'Graphic Op-Art Wallpapers',
    category: 'minimal',
    kind: 'banner',
    url: svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360">
      <defs>
        <pattern id="chk" width="48" height="48" patternUnits="userSpaceOnUse">
          <rect width="24" height="24" fill="#F1F5F9"/>
          <rect x="24" y="24" width="24" height="24" fill="#F1F5F9"/>
          <rect x="24" width="24" height="24" fill="#111318"/>
          <rect y="24" width="24" height="24" fill="#111318"/>
        </pattern>
      </defs>
      <rect width="640" height="360" fill="url(#chk)" opacity="0.22"/>
      <circle cx="320" cy="180" r="115" fill="#111318" stroke="#E58E26" stroke-width="5"/>
      <circle cx="320" cy="180" r="70" fill="none" stroke="#F8FAFC" stroke-width="3" stroke-dasharray="10 8"/>
    </svg>`),
  },
  {
    id: 'pin-b-holo-prism',
    title: 'Holographic Prism Foil',
    board: 'Iridescent Aura Inspiration',
    category: 'y2k',
    kind: 'banner',
    url: svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360">
      <defs>
        <linearGradient id="holo" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#1E1B4B"/>
          <stop offset="35%" stop-color="#0EA5E9"/>
          <stop offset="68%" stop-color="#EC4899"/>
          <stop offset="100%" stop-color="#F59E0B"/>
        </linearGradient>
      </defs>
      <rect width="640" height="360" fill="url(#holo)" opacity="0.82"/>
      <polygon points="120,360 320,30 520,360" fill="#0B0D14" opacity="0.45"/>
      <polygon points="210,360 320,100 430,360" fill="none" stroke="#FFFFFF" stroke-width="2" opacity="0.7"/>
    </svg>`),
  },
  {
    id: 'pin-b-acid-skate',
    title: 'Acid Lime Skate Zine',
    board: 'Graphic Streetwear Zines',
    category: 'streetwear',
    kind: 'banner',
    url: svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360">
      <rect width="640" height="360" fill="#11140E"/>
      <polygon points="80,290 220,60 350,290" fill="#BEF264" opacity="0.9"/>
      <polygon points="290,300 430,70 570,300" fill="none" stroke="#BEF264" stroke-width="5"/>
      <circle cx="480" cy="110" r="42" fill="#F43F5E" opacity="0.9"/>
      <line x1="0" y1="180" x2="640" y2="180" stroke="#F8FAFC" stroke-width="2" stroke-dasharray="16 10" opacity="0.5"/>
    </svg>`),
  },
  {
    id: 'pin-b-emerald-circuit',
    title: 'Emerald Matrix Core',
    board: 'Esports & Gaming Headers',
    category: 'gaming',
    kind: 'banner',
    url: svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360">
      <rect width="640" height="360" fill="#07130F"/>
      <path d="M0 90 H180 L230 140 H410 L460 90 H640" fill="none" stroke="#10B981" stroke-width="3" opacity="0.8"/>
      <path d="M0 270 H150 L210 210 H430 L490 270 H640" fill="none" stroke="#34D399" stroke-width="2" opacity="0.55"/>
      <polygon points="320,105 385,175 320,245 255,175" fill="#10B981" fill-opacity="0.2" stroke="#34D399" stroke-width="3"/>
    </svg>`),
  },
  {
    id: 'pin-b-lavender-stardust',
    title: 'Midnight Lavender Nebula',
    board: 'Starry Dreamy Headers',
    category: 'coquette',
    kind: 'banner',
    url: svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360">
      <defs>
        <radialGradient id="neb" cx="62%" cy="42%" r="65%">
          <stop offset="0%" stop-color="#A78BFA" stop-opacity="0.62"/>
          <stop offset="55%" stop-color="#312E81" stop-opacity="0.5"/>
          <stop offset="100%" stop-color="#0B0B1A"/>
        </radialGradient>
      </defs>
      <rect width="640" height="360" fill="#0B0B1A"/>
      <rect width="640" height="360" fill="url(#neb)"/>
      <circle cx="140" cy="95" r="3" fill="#FDE68A"/>
      <circle cx="265" cy="145" r="2" fill="#FFFFFF"/>
      <circle cx="520" cy="85" r="3.5" fill="#FDE68A"/>
      <circle cx="440" cy="260" r="2.5" fill="#E9D5FF"/>
      <circle cx="195" cy="240" r="2" fill="#FFFFFF"/>
      <path d="M350 90 Q358 130 398 138 Q358 146 350 186 Q342 146 302 138 Q342 130 350 90 Z" fill="#F5F3FF" opacity="0.88"/>
    </svg>`),
  },
  {
    id: 'pin-b-racing-stripe',
    title: 'Apex Racing Chevrons',
    board: 'Motorsport Streetwear',
    category: 'gaming',
    kind: 'banner',
    url: svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360">
      <rect width="640" height="360" fill="#101218"/>
      <polygon points="80,360 220,0 285,0 145,360" fill="#E58E26"/>
      <polygon points="180,360 320,0 350,0 210,360" fill="#F8FAFC" opacity="0.85"/>
      <polygon points="245,360 385,0 415,0 275,360" fill="#3B82F6" opacity="0.8"/>
    </svg>`),
  },
  {
    id: 'pin-b-chrome-butterfly',
    title: 'Liquid Silver Butterfly',
    board: 'Y2K Chrome Wings',
    category: 'y2k',
    kind: 'banner',
    url: svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360">
      <defs>
        <linearGradient id="slv" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#F8FAFC"/>
          <stop offset="50%" stop-color="#94A3B8"/>
          <stop offset="100%" stop-color="#E2E8F0"/>
        </linearGradient>
      </defs>
      <rect width="640" height="360" fill="#0B0D12"/>
      <path d="M320 180 C245 75 130 95 155 180 C170 225 265 215 320 180 Z" fill="url(#slv)" opacity="0.9"/>
      <path d="M320 180 C395 75 510 95 485 180 C470 225 375 215 320 180 Z" fill="url(#slv)" opacity="0.9"/>
      <path d="M320 185 C255 210 195 275 240 295 C275 310 310 245 320 185 Z" fill="url(#slv)" opacity="0.72"/>
      <path d="M320 185 C385 210 445 275 400 295 C365 310 330 245 320 185 Z" fill="url(#slv)" opacity="0.72"/>
      <rect x="316" y="130" width="8" height="115" rx="4" fill="#38BDF8"/>
    </svg>`),
  },
  {
    id: 'pin-b-marble-gold',
    title: 'Obsidian Gold Strata',
    board: 'Luxury Minimal Textures',
    category: 'minimal',
    kind: 'banner',
    url: svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360">
      <rect width="640" height="360" fill="#121215"/>
      <path d="M0 120 Q180 85 330 165 T640 130" fill="none" stroke="#D97706" stroke-width="2.5" opacity="0.65"/>
      <path d="M0 220 Q200 265 380 195 T640 245" fill="none" stroke="#F59E0B" stroke-width="1.8" opacity="0.5"/>
      <path d="M90 360 Q250 220 420 150 T600 0" fill="none" stroke="#FDE68A" stroke-width="1.2" opacity="0.38"/>
    </svg>`),
  },
  {
    id: 'pin-b-sakura-night',
    title: 'Twilight Blossom Dusk',
    board: 'Japanese Ink & Sakura',
    category: 'coquette',
    kind: 'banner',
    url: svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360">
      <rect width="640" height="360" fill="#16121D"/>
      <circle cx="480" cy="145" r="78" fill="#FBCFE8" opacity="0.88"/>
      <path d="M0 60 Q210 110 360 195" fill="none" stroke="#312238" stroke-width="10" stroke-linecap="round"/>
      <circle cx="155" cy="95" r="14" fill="#F472B6" opacity="0.75"/>
      <circle cx="245" cy="145" r="11" fill="#FBCFE8" opacity="0.85"/>
      <circle cx="310" cy="175" r="16" fill="#F472B6" opacity="0.7"/>
      <circle cx="115" cy="215" r="7" fill="#FBCFE8" opacity="0.65"/>
    </svg>`),
  },
  {
    id: 'pin-b-street-graffiti',
    title: 'Subway Stencil Tag',
    board: 'Urban Streetwear Posters',
    category: 'streetwear',
    kind: 'banner',
    url: svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360">
      <rect width="640" height="360" fill="#17191E"/>
      <rect x="36" y="42" width="568" height="276" rx="14" fill="none" stroke="#F8FAFC" stroke-width="2" stroke-dasharray="12 8" opacity="0.35"/>
      <circle cx="185" cy="180" r="82" fill="#EF4444" opacity="0.85"/>
      <rect x="275" y="102" width="195" height="156" fill="#F8FAFC" opacity="0.9"/>
      <circle cx="470" cy="180" r="46" fill="#E58E26" opacity="0.9"/>
    </svg>`),
  },
  {
    id: 'pin-b-neon-synth-arch',
    title: 'Cobalt Synth Horizon',
    board: 'Outrun & Arcade Visuals',
    category: 'gaming',
    kind: 'banner',
    url: svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360">
      <defs>
        <linearGradient id="cb" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#0F172A"/>
          <stop offset="60%" stop-color="#1D4ED8"/>
          <stop offset="100%" stop-color="#06B6D4"/>
        </linearGradient>
      </defs>
      <rect width="640" height="360" fill="url(#cb)"/>
      <circle cx="320" cy="180" r="110" fill="none" stroke="#E0F2FE" stroke-width="4" opacity="0.8"/>
      <polygon points="320,95 405,235 235,235" fill="none" stroke="#F59E0B" stroke-width="4"/>
    </svg>`),
  },
];

export const PINTEREST_AVATARS: PinterestMediaPreset[] = [
  {
    id: 'pin-a-streetwear-portrait',
    title: 'Technical Streetwear',
    board: 'Roblox Creator Portraits',
    category: 'streetwear',
    kind: 'avatar',
    url: '/src/assets/images/pinterest_pfp_streetwear_hoodie_1797408776035.jpg',
    featured: true,
  },
  {
    id: 'pin-a-coquette-bow',
    title: 'Obsidian Satin Bow',
    board: 'Dark Coquette Icons',
    category: 'coquette',
    kind: 'avatar',
    url: '/src/assets/images/pinterest_pfp_coquette_noir_1797408775576.jpg',
    featured: true,
  },
  {
    id: 'pin-a-cyber-visor',
    title: 'Obsidian Cyber Visor',
    board: 'UGC Futuristic Icons',
    category: 'gaming',
    kind: 'avatar',
    url: '/src/assets/images/pinterest_pfp_cyber_visor_1797408772863.jpg',
    featured: true,
  },
  {
    id: 'pin-a-avionics-crest',
    title: 'Avionics Supply Crest',
    board: 'Streetwear Brand Emblems',
    category: 'streetwear',
    kind: 'avatar',
    url: '/src/assets/images/decal_streetwear_crest_1797350549687.jpg',
    featured: true,
  },
  {
    id: 'pin-a-carbon-weave',
    title: 'Carbon Tactical Swatch',
    board: 'Techwear Materials',
    category: 'gaming',
    kind: 'avatar',
    url: '/src/assets/images/fabric_carbon_weave_1797350549763.jpg',
  },
  {
    id: 'pin-a-silk-swatch',
    title: 'Obsidian Bronze Silk',
    board: 'Minimal Atelier',
    category: 'minimal',
    kind: 'avatar',
    url: '/src/assets/images/banner_obsidian_silk_1797350549265.jpg',
  },
  {
    id: 'pin-a-y2k-star',
    title: 'Chrome Y2K Nova',
    board: 'Y2K Chrome PFP',
    category: 'y2k',
    kind: 'avatar',
    url: svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
      <defs>
        <linearGradient id="chr" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#F8FAFC"/>
          <stop offset="50%" stop-color="#94A3B8"/>
          <stop offset="100%" stop-color="#E2E8F0"/>
        </linearGradient>
      </defs>
      <rect width="256" height="256" fill="#0B0E14"/>
      <ellipse cx="128" cy="128" rx="92" ry="30" transform="rotate(-24 128 128)" fill="none" stroke="#38BDF8" stroke-width="5"/>
      <path d="M128 24 Q138 118 232 128 Q138 138 128 232 Q118 138 24 128 Q118 118 128 24 Z" fill="url(#chr)"/>
    </svg>`),
  },
  {
    id: 'pin-a-coquette-pearl',
    title: 'Pearl Ribbon Halo',
    board: 'Soft Coquette PFP',
    category: 'coquette',
    kind: 'avatar',
    url: svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
      <rect width="256" height="256" fill="#1E1620"/>
      <circle cx="128" cy="128" r="76" fill="none" stroke="#FBCFE8" stroke-width="4" stroke-dasharray="10 10"/>
      <path d="M128 112 C86 68 48 86 74 124 C90 144 112 130 128 112 Z" fill="#F472B6"/>
      <path d="M128 112 C170 68 208 86 182 124 C166 144 144 130 128 112 Z" fill="#F472B6"/>
      <path d="M128 115 L88 185 L108 178 L128 126 L148 178 L168 185 Z" fill="#F9A8D4"/>
      <circle cx="128" cy="112" r="12" fill="#FDF2F8"/>
    </svg>`),
  },
  {
    id: 'pin-a-cyber-fox',
    title: 'Neon Kitsune Mask',
    board: 'Gaming Mascot PFP',
    category: 'gaming',
    kind: 'avatar',
    url: svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
      <rect width="256" height="256" fill="#0D1117"/>
      <polygon points="56,52 102,92 154,92 200,52 192,152 128,216 64,152" fill="#1B2230" stroke="#E58E26" stroke-width="5"/>
      <polygon points="84,124 114,136 92,146" fill="#38BDF8"/>
      <polygon points="172,124 142,136 164,146" fill="#38BDF8"/>
      <path d="M128 158 L118 176 L128 184 L138 176 Z" fill="#E58E26"/>
    </svg>`),
  },
  {
    id: 'pin-a-minimal-sun-moon',
    title: 'Solar & Crescent Ink',
    board: 'Minimal Line Art PFP',
    category: 'minimal',
    kind: 'avatar',
    url: svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
      <rect width="256" height="256" fill="#141416"/>
      <circle cx="128" cy="128" r="72" fill="none" stroke="#E6D5B8" stroke-width="4"/>
      <path d="M138 72 A52 52 0 1 0 184 148 A42 42 0 1 1 138 72 Z" fill="#E6D5B8"/>
      <circle cx="164" cy="96" r="12" fill="#E58E26"/>
    </svg>`),
  },
  {
    id: 'pin-a-harajuku-oni',
    title: 'Harajuku Crimson Tag',
    board: 'Streetwear Patch Icons',
    category: 'streetwear',
    kind: 'avatar',
    url: svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
      <rect width="256" height="256" fill="#131317"/>
      <circle cx="128" cy="128" r="86" fill="#EF4444" opacity="0.9"/>
      <rect x="64" y="102" width="128" height="52" rx="8" fill="#111318"/>
      <circle cx="96" cy="128" r="12" fill="#F8FAFC"/>
      <circle cx="160" cy="128" r="12" fill="#F8FAFC"/>
    </svg>`),
  },
  {
    id: 'pin-a-aura-sphere',
    title: 'Peach Aura Orb',
    board: 'Aura Gradient PFP',
    category: 'coquette',
    kind: 'avatar',
    url: svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
      <defs>
        <radialGradient id="orb" cx="38%" cy="35%" r="65%">
          <stop offset="0%" stop-color="#FDE68A"/>
          <stop offset="48%" stop-color="#FB7185"/>
          <stop offset="100%" stop-color="#4C1D95"/>
        </radialGradient>
      </defs>
      <rect width="256" height="256" fill="#140F1F"/>
      <circle cx="128" cy="128" r="82" fill="url(#orb)"/>
      <circle cx="128" cy="128" r="82" fill="none" stroke="#FFFFFF" stroke-opacity="0.28" stroke-width="2"/>
    </svg>`),
  },
  {
    id: 'pin-a-y2k-halo',
    title: 'Liquid Angel Halo',
    board: 'Cyber Sigil PFP',
    category: 'y2k',
    kind: 'avatar',
    url: svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
      <rect width="256" height="256" fill="#0B0D12"/>
      <ellipse cx="128" cy="84" rx="68" ry="20" fill="none" stroke="#F8FAFC" stroke-width="6"/>
      <path d="M56 168 Q92 108 128 158 Q164 108 200 168 Q154 198 128 180 Q102 198 56 168 Z" fill="#94A3B8"/>
    </svg>`),
  },
  {
    id: 'pin-a-bauhaus-face',
    title: 'Bauhaus Silhouette',
    board: 'Modernist Avatars',
    category: 'minimal',
    kind: 'avatar',
    url: svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
      <rect width="256" height="256" fill="#1C1917"/>
      <path d="M128 36 A92 92 0 0 1 128 220 Z" fill="#F59E0B"/>
      <path d="M128 36 A92 92 0 0 0 128 220 Z" fill="#E7E5E4"/>
      <circle cx="102" cy="108" r="10" fill="#1C1917"/>
      <circle cx="154" cy="108" r="10" fill="#1C1917"/>
      <rect x="108" y="156" width="40" height="8" rx="4" fill="#1C1917"/>
    </svg>`),
  },
  {
    id: 'pin-a-tactical-reticle',
    title: 'Amber Scope Emblem',
    board: 'Tactical Squad Icons',
    category: 'gaming',
    kind: 'avatar',
    url: svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
      <rect width="256" height="256" fill="#0F131A"/>
      <circle cx="128" cy="128" r="76" fill="none" stroke="#E58E26" stroke-width="5"/>
      <circle cx="128" cy="128" r="42" fill="none" stroke="#3B82F6" stroke-width="3" stroke-dasharray="10 6"/>
      <line x1="28" y1="128" x2="86" y2="128" stroke="#F8FAFC" stroke-width="4"/>
      <line x1="170" y1="128" x2="228" y2="128" stroke="#F8FAFC" stroke-width="4"/>
      <line x1="128" y1="28" x2="128" y2="86" stroke="#F8FAFC" stroke-width="4"/>
      <line x1="128" y1="170" x2="128" y2="228" stroke="#F8FAFC" stroke-width="4"/>
    </svg>`),
  },
  {
    id: 'pin-a-matcha-cat',
    title: 'Matcha Studio Kitty',
    board: 'Cute Minimalist Icons',
    category: 'coquette',
    kind: 'avatar',
    url: svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
      <rect width="256" height="256" fill="#1C231B"/>
      <polygon points="62,118 76,56 112,92" fill="#DAD7CD"/>
      <polygon points="194,118 180,56 144,92" fill="#DAD7CD"/>
      <ellipse cx="128" cy="142" rx="68" ry="56" fill="#DAD7CD"/>
      <circle cx="102" cy="136" r="7" fill="#1C231B"/>
      <circle cx="154" cy="136" r="7" fill="#1C231B"/>
      <ellipse cx="86" cy="150" rx="10" ry="5" fill="#F472B6" opacity="0.6"/>
      <ellipse cx="170" cy="150" rx="10" ry="5" fill="#F472B6" opacity="0.6"/>
      <path d="M120 150 Q128 158 136 150" fill="none" stroke="#1C231B" stroke-width="4" stroke-linecap="round"/>
    </svg>`),
  },
  {
    id: 'pin-a-acid-smiley',
    title: 'Acid Lime Studio Pin',
    board: 'Skate & Street Badges',
    category: 'streetwear',
    kind: 'avatar',
    url: svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
      <rect width="256" height="256" fill="#111310"/>
      <circle cx="128" cy="128" r="84" fill="#BEF264"/>
      <ellipse cx="102" cy="108" rx="9" ry="18" fill="#111310"/>
      <ellipse cx="154" cy="108" rx="9" ry="18" fill="#111310"/>
      <path d="M84 148 Q128 192 172 148" fill="none" stroke="#111310" stroke-width="9" stroke-linecap="round"/>
    </svg>`),
  },
  {
    id: 'pin-a-synth-headphones',
    title: 'Arcade Soundwave',
    board: 'Gaming Creator Icons',
    category: 'gaming',
    kind: 'avatar',
    url: svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
      <rect width="256" height="256" fill="#111625"/>
      <path d="M58 148 V122 A70 70 0 0 1 198 122 V148" fill="none" stroke="#60A5FA" stroke-width="10" stroke-linecap="round"/>
      <rect x="44" y="132" width="28" height="58" rx="12" fill="#E58E26"/>
      <rect x="184" y="132" width="28" height="58" rx="12" fill="#E58E26"/>
      <path d="M98 152 V136 M118 164 V124 M138 156 V132 M158 160 V128" stroke="#F8FAFC" stroke-width="6" stroke-linecap="round"/>
    </svg>`),
  },
  {
    id: 'pin-a-editorial-monogram',
    title: 'Noir Atelier Crest',
    board: 'Luxury Fashion Logos',
    category: 'minimal',
    kind: 'avatar',
    url: svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
      <rect width="256" height="256" fill="#0F1014"/>
      <rect x="30" y="30" width="196" height="196" fill="none" stroke="#D97706" stroke-width="3"/>
      <polygon points="128,60 184,180 72,180" fill="none" stroke="#F8FAFC" stroke-width="6"/>
      <line x1="94" y1="142" x2="162" y2="142" stroke="#D97706" stroke-width="5"/>
    </svg>`),
  },
  {
    id: 'pin-a-vinyl-sleeve',
    title: 'Lo-Fi Gold Vinyl',
    board: 'Album Cover Aesthetic',
    category: 'streetwear',
    kind: 'avatar',
    url: svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
      <rect width="256" height="256" fill="#181615"/>
      <circle cx="128" cy="128" r="88" fill="#0B0B0D" stroke="#334155" stroke-width="4"/>
      <circle cx="128" cy="128" r="64" fill="none" stroke="#27272A" stroke-width="2"/>
      <circle cx="128" cy="128" r="34" fill="#E58E26"/>
      <circle cx="128" cy="128" r="10" fill="#181615"/>
    </svg>`),
  },
  {
    id: 'pin-a-y2k-planet',
    title: 'Cyber Saturn Orbit',
    board: '2000s Space Chrome',
    category: 'y2k',
    kind: 'avatar',
    url: svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
      <rect width="256" height="256" fill="#0B0E17"/>
      <circle cx="128" cy="128" r="46" fill="#60A5FA"/>
      <ellipse cx="128" cy="128" rx="94" ry="26" transform="rotate(-22 128 128)" fill="none" stroke="#F8FAFC" stroke-width="6"/>
      <circle cx="196" cy="72" r="8" fill="#F59E0B"/>
    </svg>`),
  },
  {
    id: 'pin-a-moon-moth',
    title: 'Moonlit Velvet Moth',
    board: 'Dark Fairycore PFP',
    category: 'coquette',
    kind: 'avatar',
    url: svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
      <rect width="256" height="256" fill="#14111B"/>
      <path d="M128 124 C78 68 38 82 54 134 C66 168 108 158 128 124 Z" fill="#C4B5FD" opacity="0.9"/>
      <path d="M128 124 C178 68 218 82 202 134 C190 168 148 158 128 124 Z" fill="#C4B5FD" opacity="0.9"/>
      <path d="M128 134 C94 148 66 190 92 200 C112 208 124 166 128 134 Z" fill="#A78BFA"/>
      <path d="M128 134 C162 148 190 190 164 200 C144 208 132 166 128 134 Z" fill="#A78BFA"/>
      <rect x="124" y="96" width="8" height="72" rx="4" fill="#FDE68A"/>
    </svg>`),
  },
  {
    id: 'pin-a-carbon-hex',
    title: 'Emerald Hex Reactor',
    board: 'Sci-Fi Badge Icons',
    category: 'gaming',
    kind: 'avatar',
    url: svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
      <rect width="256" height="256" fill="#0B1312"/>
      <polygon points="128,36 208,82 208,174 128,220 48,174 48,82" fill="#11221E" stroke="#10B981" stroke-width="5"/>
      <polygon points="128,72 176,100 176,156 128,184 80,156 80,100" fill="#10B981" fill-opacity="0.35"/>
      <circle cx="128" cy="128" r="18" fill="#6EE7B7"/>
    </svg>`),
  },
  {
    id: 'pin-a-vaporwave-sunset',
    title: 'Chrome Sunset Palm',
    board: 'Retro Vaporwave Icons',
    category: 'y2k',
    kind: 'avatar',
    url: svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
      <defs>
        <linearGradient id="vw" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#F59E0B"/>
          <stop offset="55%" stop-color="#EC4899"/>
          <stop offset="100%" stop-color="#4F46E5"/>
        </linearGradient>
      </defs>
      <rect width="256" height="256" fill="#0E0B1A"/>
      <circle cx="128" cy="128" r="80" fill="url(#vw)"/>
      <rect x="44" y="148" width="168" height="8" fill="#0E0B1A"/>
      <rect x="52" y="168" width="152" height="10" fill="#0E0B1A"/>
      <rect x="68" y="190" width="120" height="12" fill="#0E0B1A"/>
    </svg>`),
  },
];
