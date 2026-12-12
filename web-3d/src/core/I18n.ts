import { type RouteSegment } from './BangladeshRoute';
import { type DailyRouteDef } from './DailyChallenge';
import { type BusSkinDef, type UpgradeDef } from './GarageCatalog';
import { type SprintRouteConfig } from './MultiplayerTypes';
import { type MiniMission } from './RoadSimulation';
import { type KeymapConfig, type Language } from './SaveStore';

export const STATIC_I18N: Record<string, { en: string; bn: string }> = {
  docTitle: {
    en: "Murir Tin 3D — Thakurgaon -> Cox's Bazar!",
    bn: 'মুড়ির টিন 3D — ঠাকুরগাঁও ➔ কক্সবাজার!',
  },
  minimapLabel: { en: '🗺️ Map (M)', bn: '🗺️ ম্যাপ (M)' },
  btnLeft: { en: '<span aria-hidden="true">◀</span> Left', bn: '<span aria-hidden="true">◀</span> বামে' },
  btnRight: { en: 'Right <span aria-hidden="true">▶</span>', bn: 'ডানে <span aria-hidden="true">▶</span>' },
  btnHorn: { en: '<span aria-hidden="true">📢</span> Horn', bn: '<span aria-hidden="true">📢</span> হর্ন' },
  btnBrake: { en: '<span aria-hidden="true">🛑</span> Brake', bn: '<span aria-hidden="true">🛑</span> ব্রেক' },
  btnNitro: { en: '<span aria-hidden="true">🔥</span> Nitro', bn: '<span aria-hidden="true">🔥</span> নাইট্রো' },
  rickshawBadge: {
    en: "Thakurgaon ➔ Cox's Bazar (840 km) • 5 Mega Bridges 🌉",
    bn: 'ঠাকুরগাঁও ➔ কক্সবাজার (৮৪০ কিমি) • ৫ মহা-সেতু 🌉',
  },
  titleHeading: { en: 'Murir Tin 3D', bn: 'মুড়ির টিন 3D' },
  titleSub: {
    en: "Drive from northern paddy fields across Jamuna, Dhaka Metro, Padma, Meghna & Karnaphuli bridges to Cox's Bazar Marine Drive!",
    bn: 'উত্তরের ধানক্ষেত থেকে যমুনা, ঢাকা মেট্রো, পদ্মা, মেঘনা ও কর্ণফুলী সেতু হয়ে কক্সবাজার মেরিন ড্রাইভ!',
  },
  bestScoreLabel: { en: 'Best Score:', bn: 'সেরা স্কোর:' },
  totalTakaLabel: { en: 'Banked Fare:', bn: 'জমা ভাড়া:' },
  modeSoloTitle: { en: 'Singleplayer', bn: 'সিঙ্গেলপ্লেয়ার' },
  modeSoloSub: { en: 'Free Drive • 840 km', bn: 'Singleplayer • ৮৪০ কিমি' },
  modeMpPill: { en: 'LIVE 2–6P', bn: 'LIVE ২–৬ জন' },
  modeMpTitle: { en: 'Multiplayer', bn: 'মাল্টিপ্লেয়ার' },
  modeMpSub: { en: 'Play with Friends', bn: 'Play with Friends' },
  btnStartDrive: {
    en: '<span aria-hidden="true">🚌</span> Start Free Drive (SOLO PLAY)',
    bn: '<span aria-hidden="true">🚌</span> টান দেন ওস্তাদ! (SOLO PLAY)',
  },
  btnTitleGarage: { en: '<span aria-hidden="true">🔧</span> Garage', bn: '<span aria-hidden="true">🔧</span> গ্যারেজ' },
  btnTitleLb: { en: '<span aria-hidden="true">🏅</span> Leaderboard', bn: '<span aria-hidden="true">🏅</span> পয়েন্ট টেবিল' },
  btnTitlePause: { en: '<span aria-hidden="true">🗺️</span> Map & Settings', bn: '<span aria-hidden="true">🗺️</span> ম্যাপ ও সেটিংস' },
  btnTitleGuide: { en: '<span aria-hidden="true">❓</span> How to Play', bn: '<span aria-hidden="true">❓</span> নিয়মাবলি' },
  controlsTip: {
    en: '<strong>WASD / Arrows</strong> Drive • <strong>Space</strong> Brake/Horn • <strong>Shift</strong> Nitro • <strong>C</strong> Camera • <strong>M / ESC</strong> Map & Pause',
    bn: '<strong>WASD / Arrows</strong> চালানো • <strong>Space</strong> ব্রেক/হর্ন • <strong>Shift</strong> নাইট্রো • <strong>C</strong> ক্যামেরা • <strong>M / ESC</strong> ম্যাপ ও পজ',
  },
  pauseTitle: { en: '<span aria-hidden="true">🎮</span> Murir Tin Pause Menu', bn: '<span aria-hidden="true">🎮</span> মুড়ির টিন পজ মেনু' },
  tabMap: { en: '🗺️ Map', bn: '🗺️ ম্যাপ' },
  tabSettings: { en: '⚙️ Settings', bn: '⚙️ সেটিংস' },
  tabKeymap: { en: '⌨️ Controls', bn: '⌨️ কন্ট্রোল' },
  tabGraphics: { en: '🖥️ Graphics', bn: '🖥️ গ্রাফিক্স' },
  lblLang: { en: '🌐 Language / ভাষা', bn: '🌐 ভাষা / Language' },
  lblSfxToggle: { en: '<span aria-hidden="true">🔊</span> Sound & Horn Enabled', bn: '<span aria-hidden="true">🔊</span> সাউন্ড ও হর্ন চালু' },
  lblSfxVol: { en: 'Horn & Spark Volume', bn: 'হর্ন ও স্পার্ক ভলিউম' },
  lblEngineVol: { en: 'Engine Sound Volume', bn: 'ইঞ্জিন সাউন্ড ভলিউম' },
  lblSteerSens: { en: 'Steering Sensitivity', bn: 'স্টিয়ারিং সেন্সিটিভিটি' },
  lblCameraMode: { en: '📷 Camera Angle', bn: '📷 ক্যামেরা অ্যাঙ্গেল' },
  camChase: { en: 'Classic Chase', bn: 'ক্লাসিক চেজ (Chase)' },
  camClose: { en: 'Close Action', bn: 'ক্লোজ অ্যাকশন (Close)' },
  camWide: { en: 'Wide Highway', bn: 'ওয়াইড হাইওয়ে (Wide)' },
  btnResetSave: { en: '<span aria-hidden="true">🔄</span> Reset All Local Data', bn: '<span aria-hidden="true">🔄</span> সব লোকাল ডাটা রিসেট করুন' },
  keymapHint: {
    en: 'Click any button and press a new key to rebind (on-screen buttons & drag steering work on mobile):',
    bn: 'যেকোনো বাটনে ক্লিক করে নতুন কীবোর্ড কী চাপুন (মোবাইলে অন-স্ক্রিন বাটন ও ড্র্যাগ কাজ করবে):',
  },
  btnResetKeymap: { en: '↩️ Default Controls', bn: '↩️ ডিফল্ট কন্ট্রোল' },
  gpTitle: { en: '🎮 Gamepad / Controller (Xbox / PS / Bluetooth)', bn: '🎮 গেমপ্যাড / কন্ট্রোলার (Xbox / PS / Bluetooth)' },
  gpVibLabel: { en: '📳 Controller Vibration (Rumble)', bn: '📳 কন্ট্রোলার ভাইব্রেশন (Rumble)' },
  gpSteer: { en: 'Steer Left / Right', bn: 'বামে / ডানে চাপানো' },
  gpAccel: { en: 'Accelerate', bn: 'গতি বাড়ানো' },
  gpBrake: { en: 'Brake', bn: 'ব্রেক ধরা' },
  gpNitro: { en: '🔥 Nitro Boost', bn: '🔥 নাইট্রো টান' },
  gpHorn: { en: '📢 Hydraulic Horn', bn: '📢 হাইড্রোলিক হর্ন' },
  gpCam: { en: '📷 Camera Angle', bn: '📷 ক্যামেরা অ্যাঙ্গেল' },
  gpMap: { en: '🗺️ Bangladesh Map', bn: '🗺️ বাংলাদেশ ম্যাপ' },
  gpPause: { en: '⏸️ Pause / Start', bn: '⏸️ পজ / শুরু' },
  lblGraphicsQuality: { en: '🖥️ Graphics Quality', bn: '🖥️ গ্রাফিক্স কোয়ালিটি' },
  gfxLow: { en: 'Low (Budget / 60 FPS)', bn: 'Low (বাজেট ফোন / 60 FPS)' },
  gfxMed: { en: 'Medium (Balanced)', bn: 'Medium (ব্যালেন্সড)' },
  gfxHigh: { en: 'High (High Quality)', bn: 'High (হাই কোয়ালিটি)' },
  gfxUltra: { en: 'Ultra (Max Resolution)', bn: 'Ultra (ম্যাক্স রেজোলিউশন)' },
  lblShowFps: { en: '📊 Show Live FPS Counter', bn: '📊 স্ক্রিনে লাইভ FPS কাউন্টার দেখান' },
  btnPauseResume: { en: '▶️ Resume', bn: '▶️ খেলা চালিয়ে যান' },
  btnPauseRestart: { en: '🔄 Restart Run', bn: '🔄 নতুন ট্রিপ' },
  btnPauseHome: { en: '🏠 Home', bn: '🏠 হোম' },
  garageTitle: { en: '<span aria-hidden="true">🚌</span> Dholaikhal 3D Bus Showroom', bn: '<span aria-hidden="true">🚌</span> ধোলাইখাল ৩ডি বাস শোরুম' },
  garageCash: { en: 'Cash:', bn: 'ক্যাশ:' },
  gtabShowroom: { en: '🚌 3D Bus Showroom', bn: '🚌 ৩ডি বাস শোরুম' },
  gtabUpgrades: { en: '⚙️ Engine & Parts', bn: '⚙️ ইঞ্জিন ও পার্টস' },
  showroomDragHint: { en: '↻ Drag to rotate 360°', bn: '↻ ৩৬০° ঘুরিয়ে দেখুন' },
  gameoverTitle: { en: '<span aria-hidden="true">💥</span> Bus Crashed, Driver!', bn: '<span aria-hidden="true">💥</span> ওস্তাদ, মুড়ির টিন উল্টায়ে গেছে!' },
  lbSubmitLabel: { en: '🏅 Save Score to Live Leaderboard', bn: '🏅 লাইভ পয়েন্ট টেবিলে স্কোর সেভ করুন' },
  btnSubmitScore: { en: '💾 Save', bn: '💾 সেভ' },
  btnRetryNow: { en: '<span aria-hidden="true">⚡</span> Instant Retry', bn: '<span aria-hidden="true">⚡</span> আবার টান দেন! (Instant Retry)' },
  btnDownloadCard: { en: '<span aria-hidden="true">📥</span> Meme Card', bn: '<span aria-hidden="true">📥</span> মিম কার্ড' },
  btnCopyFlex: { en: '<span aria-hidden="true">⚔️</span> Copy Challenge Link', bn: '<span aria-hidden="true">⚔️</span> চ্যালেঞ্জ লিংক কপি' },
  btnOpenLbGameover: { en: '<span aria-hidden="true">🏅</span> Leaderboard', bn: '<span aria-hidden="true">🏅</span> পয়েন্ট টেবিল' },
  lbTitle: { en: '<span aria-hidden="true">🏅</span> Live Leaderboard', bn: '🏅 লাইভ পয়েন্ট টেবিল' },
  btnRefreshLb: { en: '🔄 Refresh', bn: '🔄 রিফ্রেশ' },
  lbColRank: { en: 'Rank', bn: 'র‍্যাংক' },
  lbColName: { en: 'Driver Name', bn: 'ওস্তাদের নাম' },
  lbColScore: { en: 'Score', bn: 'পয়েন্ট' },
  lbColStop: { en: 'Location & Distance', bn: 'লোকেশন ও দূরত্ব' },
  lbColBridge: { en: 'Bridges', bn: 'সেতু পার' },
  mpTitle: { en: '<span aria-hidden="true">🏁</span> Play with Friends', bn: '<span aria-hidden="true">🏁</span> বন্ধুদের সাথে রেস (Play with Friends)' },
  mptabCreate: { en: '➕ Create Room', bn: '➕ রুম তৈরি করুন' },
  mptabJoin: { en: '🔗 Join Room', bn: '🔗 রুমে যোগ দিন' },
  mpDriverName: { en: 'Driver Name', bn: 'ওস্তাদের নাম' },
  mpRouteLabel: { en: 'Select Race Route', bn: 'রেসের রুট বেছে নিন' },
  mpStartStop: { en: 'Start', bn: 'শুরু' },
  mpEndStop: { en: 'Finish', bn: 'শেষ' },
  btnMpCreate: { en: '🏁 Create Private Room', bn: '🏁 প্রাইভেট রুম তৈরি করুন' },
  mpFriendCode: { en: "Friend's Room Code", bn: 'বন্ধুর রুম কোড' },
  btnMpJoin: { en: '🚌 Join Room', bn: '🚌 রুমে ঢুকুন' },
  mpCodeLabel: { en: 'Room Code', bn: 'রুম কোড' },
  btnMpCopyLink: { en: '📋 Copy Link', bn: '📋 লিংক কপি' },
  mpHostRouteChange: { en: '🗺️ Change Route (Host)', bn: '🗺️ রুট পরিবর্তন (হোস্ট)' },
  btnMpStart: { en: '🏁 Start Race!', bn: '🏁 রেস শুরু করুন!' },
  btnMpGarage: { en: '🔧 Change Bus', bn: '🔧 বাস পাল্টান' },
  btnMpLeave: { en: '🚪 Leave Room', bn: '🚪 রুম ছাড়ুন' },
  raceResTitle: { en: '<span aria-hidden="true">🏆</span> Race Results (Podium)', bn: '<span aria-hidden="true">🏆</span> রেস ফলাফল (Podium)' },
  btnRaceDownload: { en: '📥 Podium Card', bn: '📥 পোডিয়াম কার্ড' },
  btnRaceCopy: { en: '📋 Copy Result', bn: '📋 রেজাল্ট কপি' },
  btnRaceHome: { en: '🏠 Home', bn: '🏠 হোম' },
  obTitle: { en: '🚌 How to Play & Controls', bn: '🚌 খেলার নিয়ম ও কন্ট্রোল' },
  obCtrlDrive: { en: 'Steer, Accelerate & Brake', bn: 'স্টিয়ারিং, গতি ও ব্রেক' },
  obCtrlSpace: { en: 'Brake + Hydraulic Horn', bn: 'ব্রেক + হাইড্রোলিক হর্ন' },
  obCtrlShift: { en: '🔥 Nitro Boost (Smash Barriers)', bn: '🔥 নাইট্রো বুস্ট (ব্যারিকেড ভাঙা)' },
  obCtrlCam: { en: 'Camera Toggle • Map • Pause', bn: 'ক্যামেরা • ম্যাপ • পজ' },
  obBullet1: {
    en: '<strong>Same Daily Seed Worldwide:</strong> Every day at 00:00 UTC unlocks a shared Bangladeshi route, bus livery, and traffic pattern.',
    bn: '<strong>সবার জন্য একই ডেইলি রুট:</strong> প্রতিদিন 00:00 UTC-তে সারা বিশ্বে একই বাস, রুট ও ট্রাফিক আনলক হয়।',
  },
  obBullet2: {
    en: '<strong>Beat the Clock Cleanly:</strong> Reach the checkered finish arch before the Target Time with fewer than <strong>3 collisions</strong>.',
    bn: '<strong>সময় ও ধাক্কার লিমিট:</strong> টার্গেট সময়ের আগে এবং <strong>৩ বারের কম</strong> ধাক্কা খেয়ে ফিনিশ আর্চ পার হতে হবে।',
  },
  obBullet3: {
    en: '<strong>Build Your Streak:</strong> Clear today’s run to extend your 🔥 Daily Streak, score up to <strong>1000 pts</strong>, and share your card!',
    bn: '<strong>স্ট্রিক গড়ুন:</strong> প্রতিদিন ক্লিয়ার করে 🔥 ডেইলি স্ট্রিক বাড়ান, <strong>১০০০ পয়েন্ট</strong> পর্যন্ত স্কোর করে কার্ড শেয়ার করুন!',
  },
  obSkipLabel: { en: "Don't show again", bn: 'আর দেখাবেন না' },
  obBtnDaily: { en: '⚡ Play Daily Challenge', bn: '⚡ ডেইলি চ্যালেঞ্জ খেলুন' },
  obBtnClose: { en: 'Got it', bn: 'বুঝেছি' },
  btnDailyReplay: { en: '🔁 Replay Daily Challenge', bn: '🔁 আবার ডেইলি চ্যালেঞ্জ খেলুন' },
  btnDailyCopy: { en: '📋 Copy Result', bn: '📋 রেজাল্ট কপি' },
  btnDailyHome: { en: '🏠 Main Menu', bn: '🏠 মেইন মেনু' },
};

export const KEY_LABELS_I18N: Record<keyof KeymapConfig, { en: string; bn: string }> = {
  left: { en: 'Steer Left', bn: 'বামে চাপানো' },
  right: { en: 'Steer Right', bn: 'ডানে চাপানো' },
  accelerate: { en: 'Accelerate', bn: 'গতি বাড়ানো' },
  brake: { en: 'Brake', bn: 'ব্রেক ধরা' },
  horn: { en: 'Hydraulic Horn', bn: 'হাইড্রোলিক হর্ন' },
  nitro: { en: 'Nitro Boost', bn: 'নাইট্রো টান' },
  map: { en: 'Bangladesh Map', bn: 'বাংলাদেশ ম্যাপ' },
  pause: { en: 'Pause Menu', bn: 'পজ মেনু' },
};

const SEGMENT_TAGLINES_EN: Record<string, string> = {
  thakurgaon: 'Start from misty northern paddy fields!',
  dinajpur_flyover: 'Climb the Dinajpur flyover and build speed!',
  rangpur: 'Tajhat & Rangpur highway alongside mustard fields!',
  bogura: 'Bogura highway — fast northern expressway!',
  bogura_flyover: 'Bogura bypass flyover — zero traffic jam!',
  sirajganj: 'Reaching the banks of the Jamuna River!',
  jamuna_bridge: '4.8 km Jamuna Bridge — intercity train racing alongside!',
  tangail: 'Tangail highway & Elenga-Chandra express!',
  gazipur_flyover: 'Elevated gateway entering Dhaka!',
  dhaka: 'Tight near-miss overtakes beneath the Dhaka Metro Rail!',
  hanif_flyover: 'Mayor Hanif Flyover onto the Mawa Expressway!',
  padma_bridge: 'Iconic Padma Bridge — steel trusses over the roaring river!',
  meghna_bridge: 'Meghna Bridge on the Chattogram highway!',
  daudkandi: 'Sudden monsoon storm — slippery highway bonus!',
  gumti_bridge: 'Red-and-gold Gumti Bridge through the rain!',
  comilla: 'Rain-soaked Comilla highway!',
  feni_flyover: 'Feni Mohipal Flyover — golden mountain sunset begins!',
  chittagong_hills: 'Lush green hills & Chattogram sunset!',
  karnaphuli_bridge: 'Cable-stayed Shah Amanat Bridge — headlights on!',
  coxs_bazar: "Hills on the left, Bay of Bengal on the right — Cox's Bazar!",
};

const BUS_TEXT_EN: Record<string, { name: string; routeBadge: string; tagline: string }> = {
  classic_mirpur: {
    name: 'Murir Tin Classic',
    routeBadge: "Thakurgaon ➔ Dhaka ➔ Cox's Bazar",
    tagline: 'Flat-nose roof-rack legend of Bangladeshi highways!',
  },
  rajdhani_express: {
    name: 'Rajdhani Super Service',
    routeBadge: "Mirpur 14 ➔ Savar ➔ Cox's Bazar",
    tagline: 'Hino fascia, twin mirrors, VIP livery & +1 Extra Life!',
  },
  balaka_rocket: {
    name: 'Balaka Storm Express',
    routeBadge: 'Gazipur ➔ Sayedabad ➔ Chattogram',
    tagline: 'High-rev diesel turbo with fiery orange livery!',
  },
  chiriakhana_vip: {
    name: 'Disco Zoo VIP',
    routeBadge: 'Mirpur 1 ➔ Motijheel ➔ Padma Bridge',
    tagline: 'Neon purple body with high-speed nitro bonus!',
  },
  dholaikhal_boss: {
    name: 'Dholaikhal Emperor',
    routeBadge: 'All-Bangladesh Rocket 👑',
    tagline: 'Maximum speed & +2 Bumper Health — King of the Highway!',
  },
  hanif_enterprise: {
    name: 'Hanif Enterprise',
    routeBadge: "Dhaka ➔ Bogura ➔ Cox's Bazar",
    tagline: 'Non-stop highway king — classic white & orange livery!',
  },
  brtc_pink: {
    name: 'BRTC Pink City Bus',
    routeBadge: 'Mirpur ➔ Farmgate ➔ Motijheel',
    tagline: 'Iconic BRTC pink city bus — pride of Dhaka streets!',
  },
};

const UPGRADE_TEXT_EN: Record<string, { name: string; description: string }> = {
  engine: { name: 'Engine Tuning', description: 'Boosts top speed and acceleration!' },
  armor: { name: 'Dholaikhal Bumper', description: 'Adds +1 Bus Gear Life!' },
  nitro: { name: 'Nitro Cylinder', description: 'Boosts nitro speed and near-miss points!' },
};

const SPRINT_EN: Record<string, { label: string; subtitle: string }> = {
  bogura_sirajganj: {
    label: 'Bogura ➔ Sirajganj',
    subtitle: 'Bogura Bypass Flyover sprint (~50 km)',
  },
  jamuna_dash: {
    label: 'Sirajganj ➔ Jamuna Bridge',
    subtitle: '4.8 km Jamuna Bridge + parallel train (~42 km)',
  },
  dhaka_padma: {
    label: 'Dhaka ➔ Padma Bridge Sprint',
    subtitle: 'Hanif Flyover & Padma Setu (~57 km)',
  },
  daudkandi_gumti: {
    label: 'Daudkandi ➔ Gumti Rain Race',
    subtitle: 'Monsoon rain & Gumti Bridge (~47 km)',
  },
  ctg_karnaphuli: {
    label: 'Chattogram ➔ Karnaphuli Night Race',
    subtitle: 'Hill sunset & cable-stayed bridge (~46 km)',
  },
  coxs_marine: {
    label: "Cox's Bazar Marine Drive Derby",
    subtitle: 'Hills & Bay of Bengal final derby (~50 km)',
  },
};

export function tr(lang: Language, key: keyof typeof STATIC_I18N): string {
  const entry = STATIC_I18N[key];
  return entry ? entry[lang] : key;
}

export function getSegmentName(seg: RouteSegment, lang: Language): string {
  if (lang === 'bn') return seg.name;
  const badge = seg.name.includes('🌉') ? ' 🌉' : seg.name.includes('🏖️') ? ' 🏖️' : '';
  return `${seg.enName}${badge}`;
}

export function getSegmentTagline(seg: RouteSegment, lang: Language): string {
  if (lang === 'bn') return seg.tagline;
  return SEGMENT_TAGLINES_EN[seg.id] ?? seg.tagline;
}

export function getBusText(
  skin: BusSkinDef,
  lang: Language
): { name: string; routeBadge: string; tagline: string } {
  if (lang === 'bn') {
    return { name: skin.name, routeBadge: skin.routeBadge, tagline: skin.tagline };
  }
  return BUS_TEXT_EN[skin.id] ?? { name: skin.name, routeBadge: skin.routeBadge, tagline: skin.tagline };
}

export function getUpgradeText(
  up: UpgradeDef,
  lang: Language
): { name: string; description: string } {
  if (lang === 'bn') {
    return { name: up.name, description: up.description };
  }
  return UPGRADE_TEXT_EN[up.id] ?? { name: up.name, description: up.description };
}

export function getDailyRouteLabel(route: DailyRouteDef, lang: Language): string {
  return lang === 'bn' ? route.label : route.enLabel;
}

export function getSprintRouteText(
  route: SprintRouteConfig,
  lang: Language
): { label: string; subtitle: string } {
  if (lang === 'bn') return { label: route.label, subtitle: route.subtitle };
  const preset = SPRINT_EN[route.id];
  if (preset) return preset;
  const km = Math.round((route.finishM - route.startM) / 100);
  return { label: route.label, subtitle: `Custom Route (~${km} km)` };
}

export function getMissionTitleLocalized(mission: MiniMission, lang: Language): string {
  if (lang === 'bn') return mission.title;
  switch (mission.kind) {
    case 'chapani':
      return `Near-miss ${mission.target} cars`;
    case 'horn':
      return `Clear ${mission.target} cars with Horn`;
    case 'passenger':
      return `Pick up ${mission.target} passengers`;
    case 'tesla':
      return `Dodge ${mission.target} auto-rickshaws`;
    case 'bridge':
      return `Cross ${mission.target} mega bridge`;
    default:
      return mission.title;
  }
}

export function getViralTitleLocalized(score: number, lang: Language): string {
  if (lang === 'bn') {
    if (score >= 12000) return 'অল বাংলাদেশ মুড়ির টিন সম্রাট 👑';
    if (score >= 6000) return 'পদ্মা-যমুনা এক্সপ্রেস কিংবদন্তি 🌉🔥';
    if (score >= 3000) return 'হাইওয়ে ওস্তাদ ড্রাইভার 💪';
    if (score >= 1200) return 'আগারগাঁওয়ের চাল্লু হেল্পার 📣';
    return 'গুলিস্তানের নুব হেল্পার 😅';
  }
  if (score >= 12000) return 'All-Bangladesh Bus Emperor 👑';
  if (score >= 6000) return 'Padma-Jamuna Express Legend 🌉🔥';
  if (score >= 3000) return 'Highway Master Driver 💪';
  if (score >= 1200) return 'Agargaon Smart Helper 📣';
  return 'Gulistan Rookie Helper 😅';
}

export function translateSimCallout(callout: string, lang: Language): string {
  if (lang === 'bn') return callout;
  if (callout.includes('বাম প্লাস্টিক')) return callout.replace('বাম প্লাস্টিক ক্লিয়ার', 'Left Near-Miss Clear!');
  if (callout.includes('ডান চাপানি')) return callout.replace('ডান চাপানি ক্লিয়ার', 'Right Near-Miss Clear!');
  if (callout.includes('দেশি টেসলা ডজ')) return callout.replace('দেশি টেসলা ডজ', 'Auto-Rickshaw Dodge');
  if (callout.includes('ফিভার মোড অন')) return '🔥 FEVER MODE ON! 1.5x Points Multiplier!';
  if (callout.includes('হর্ন শুনে সাইড দিছে')) return callout.replace('হর্ন শুনে সাইড দিছে!', 'Traffic yielded to Horn!');
  if (callout.includes('রানিংয়ে') && callout.includes('বাদুড়ঝোলা')) {
    const m = /(\d+)/.exec(callout);
    return `Picked up ${m?.[1] ?? '2'} passengers on the run!`;
  }
  if (callout.includes('মিশন কমপ্লিট')) return '🎯 Mission Complete! Bonus Fare & Nitro!';
  if (callout.includes('টোল প্লাজা')) return '🌉 Toll Plaza ahead! Pay toll or 🔥 Nitro Smash!';
  if (callout.includes('টোল ব্যারিকেড ভেঙে')) return '🔥 Smashed Toll Barrier with Nitro! (+550 pts)';
  if (callout.includes('টোল') && callout.includes('পরিশোধ')) return '🌉 Bridge Toll Paid! +Bonus Points & Nitro!';
  if (callout.includes('ভাড়া কম')) return '🚧 Not enough fare for toll! Crashed barrier (-1 Life)';
  if (callout.includes('সেতু') && callout.includes('পার!')) return '🌉 Bridge Crossed! +৳300 & +600 pts!';
  if (callout.includes('ওয়ান্টেড লেভেল')) return '⭐ Wanted Level Up! Bonus Point Multiplier!';
  if (callout.includes('পুলিশকে ফাঁকি')) return '🚓 Escaped Highway Police! Wanted Cleared +500 pts!';
  if (callout.includes('রেলওয়ে')) return '🚆 Bangladesh Railway Express passing alongside!';
  if (callout.includes('রেষারেষি জিতছেন')) return '🏆 Beat Rival Bus! +৳500!';
  if (callout.includes('নাইট্রো দিয়ে ব্যারিকেড')) return '🔥 Nitro smashed construction barrier! +৳220!';
  if (callout.includes('নাইট্রো ধাক্কায়')) return '🔥 Nitro ram cleared the lane! +150';
  if (callout.includes('সিলিন্ডার ফুল গ্যাস')) return '🔥 Full Nitro Cylinder!';
  if (callout.includes('ধোলাইখাল গিয়ার-রিপেয়ার')) return '⚙️ Dholaikhal Gear Repair! +1 Life!';
  if (callout.includes('ফুল হেলথ সার্ভিস')) return '⚙️ Full Health Service Bonus! +200 pts';
  if (callout.includes('সার্জেন্টের সামনে')) return '🚓 Nitro-boosted past Traffic Police! +৳200';
  if (callout.includes('মামলা খাইছি')) return '🚓 Traffic Ticket! Paid fine!';
  if (callout.includes('কলিশন')) {
    const m = /\((\d+\/\d+)\)/.exec(callout);
    return `💥 Collision (${m?.[1] ?? '1/3'})! Watch out!`;
  }
  if (callout.includes('ম্যাক্স কলিশন')) return '💥 Max Collisions reached! Daily Challenge Failed!';
  if (callout.includes('সময় শেষ')) return '⏱️ Time Up! Target Time expired!';
  if (callout.includes('DAILY CHALLENGE CLEARED')) return '🏆 DAILY CHALLENGE CLEARED! Awesome drive!';
  if (callout.includes('রাস্তা কি তোর বাপের')) return '💥 Crash! (-1 Life)';
  if (callout.includes('উল্টায়ে গেছে')) return '💥 Bus Crashed! Game Over!';
  if (callout.includes('ফুল ট্রিপ কমপ্লিট')) return "🏖️ Full Thakurgaon -> Cox's Bazar Trip Complete! +৳1,000!";
  if (callout.includes('পৌঁছালেন')) return '📍 New Highway Checkpoint Unlocked!';
  if (callout.includes('ফিনিশ লাইন পার')) return '🏁 Crossed the Finish Line! Great drive!';
  return callout;
}
