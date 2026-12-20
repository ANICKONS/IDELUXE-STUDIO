/**
 * IDX PACK: what's inside. The pack is the materials only (footage, effects and presets, sounds,
 * textures, templates); the platform itself — tutorials, resources, AI — comes with IDX BASE
 * (content/plans.ts). Shared by the landing, /pricing, the pack's page (/pack) and the AI assistant's prompt.
 */

// Rounded down from the built pack (5 898 footage, 5 399 presets, 3 884 textures and PNG, 12 762 sounds):
// a margin for the hand cleanup, so the «+» stays true. `short`: the hero editor's project bin, where
// a long label doesn't fit beside «12 000+»
export const packStats = [
  { value: 5500, suffix: "+", label: "футажей", short: "футажи" },
  { value: 5000, suffix: "+", label: "пресетов", short: "пресеты" },
  { value: 3500, suffix: "+", label: "текстур", short: "текстуры" },
  { value: 12000, suffix: "+", label: "звуковых эффектов", short: "звуки" },
];

/** Everything in the pack, for lists and the assistant. */
export const packContents = ["футажи", "эффекты и пресеты", "звуки", "текстуры", "шаблоны и материалы для проектов"];

/** The next pack: not on sale yet (/pricing shows a locked card, the FAQ and the assistant mention it). */
export const pack3d = {
  title: "IDX PACK 3D",
  tagline: "3D-графика и моушн нового уровня. Готовим к запуску.",
  available: false,
};

/* ── Modules: how the pack is downloaded (/pack) ──
   The pack comes as zip archives, one per module (IDX PACK — сборка/tools/modules.mjs). Each holds
   «00 Начни здесь» and its own folders under «IDX PACK/», so any set of modules unpacked in one
   place makes up the one pack folder. The whole pack = all the modules. */

export type PackSectionId = "footage" | "sounds" | "textures" | "presets" | "fonts" | "3d";

/** A module's tag: in its card and in its archive's name («IDX PACK [Футажи] Взрывы.zip»). */
export const packSections: Record<PackSectionId, string> = {
  footage: "Футажи",
  sounds: "Звуки",
  textures: "Текстуры",
  presets: "Пресеты",
  fonts: "Шрифты",
  "3d": "3D",
};

export type PackModule = {
  id: string;
  section: PackSectionId;
  title: string;
  /** One line about what's in it. */
  line: string;
  /** Its folders in the pack. */
  folders: string[];
  /** The archive's size, bytes (tools/modules.json → zipBytes); rebuild the modules → copy them here. */
  bytes: number;
};

export const packModules: PackModule[] = [
  {
    id: "explosions",
    section: "footage",
    title: "Взрывы",
    line: "Взрывы в высоком качестве, больше половины — с прозрачностью.",
    folders: ["Взрывы"],
    bytes: 42_239_527_483,
  },
  {
    id: "magic",
    section: "footage",
    title: "Магия и молнии",
    line: "Магия, молнии и электрические разряды, много — с прозрачностью.",
    folders: ["Магия", "Молнии и электричество"],
    bytes: 39_756_275_404,
  },
  {
    id: "shockwaves",
    section: "footage",
    title: "Ударные волны, дым и огонь",
    line: "Ударные волны для импактов, дым, огонь и искры.",
    folders: ["Ударные волны", "Дым", "Огонь и искры"],
    bytes: 35_270_779_483,
  },
  {
    id: "glitch",
    section: "footage",
    title: "Глитч, VHS и плёнка",
    line: "Глитч, VHS, плёнка и анимированные текстуры для наложения.",
    folders: ["Глитчи", "Плёнка и текстуры", "Анимированные текстуры"],
    bytes: 27_783_850_957,
  },
  {
    id: "light",
    section: "footage",
    title: "Свет и частицы",
    line: "Засветы, частицы, вспышки в бит, погода и природа.",
    folders: ["Засветы", "Частицы", "Вспышки", "Погода и природа"],
    bytes: 19_585_149_921,
  },
  {
    id: "graphics",
    section: "footage",
    title: "Графика и переходы",
    line: "Каракули, краска, фоны, буквы, переходы, моушн и HUD.",
    folders: ["Каракули и маркер", "Краска и чернила", "Фоны", "Буквы и текст", "Абстракции", "Переходы", "Моушн-элементы", "HUD и интерфейс", "Секвенции", "Интро и аутро"],
    bytes: 25_925_019_155,
  },
  {
    id: "edits",
    section: "footage",
    title: "Для эдитов",
    line: "Хромакей, деньги, оружие, кровь, аниме-эффекты, мемы и эмодзи.",
    folders: ["Хромакей", "Деньги", "Оружие", "Кровь и брызги", "Аниме-эффекты", "Стекло", "Мемы", "Эмодзи", "Разные оверлеи"],
    bytes: 6_460_211_202,
  },
  {
    id: "sounds",
    section: "sounds",
    title: "Все звуки",
    line: "Whoosh, удары, райзеры, басы, глитч, хоррор, мемы и музыка.",
    folders: ["Whoosh и свайпы", "Удары и импакты", "Райзеры и нарастания", "Басы и сабдропы", "Глитч и цифра", "Кинематографичные", "Хоррор", "Мемы и приколы", "Музыка", "Атмосферы", "Оружие", "Игры"],
    bytes: 10_469_139_097,
  },
  {
    id: "textures",
    section: "textures",
    title: "Текстуры, PNG и мемы",
    line: "Текстуры для наложения, PNG-элементы без фона и мемы.",
    folders: ["Текстуры", "PNG-элементы", "Мемы"],
    bytes: 7_906_373_764,
  },
  {
    id: "presets",
    section: "presets",
    title: "Пресеты AE и LUT",
    line: "Пресеты After Effects от цветокоррекции до тряски и LUT .cube.",
    folders: ["Цветокоррекция", "Тряски", "Переходы", "Глитч, CRT и сигнал", "Свечение и флейры", "Текст", "Ванфреймы", "Шаблоны MOGRT", "LUT"],
    bytes: 704_349_612,
  },
  {
    id: "fonts",
    section: "fonts",
    title: "Все шрифты",
    line: "Шрифты по стилям, с превью и пометкой кириллицы.",
    folders: ["Гротески", "Заголовочные", "Рукописные", "Хоррор и метал", "Гранж и граффити", "Готика", "Цифровые и пиксельные", "Японский стиль"],
    bytes: 166_672_659,
  },
  {
    id: "3d",
    section: "3d",
    title: "3D-модели и проекты AE",
    line: "3D-модели (OBJ, FBX, GLB, BLEND) и проекты After Effects.",
    folders: ["Оружие", "Предметы", "Реквизит", "Проекты AE"],
    bytes: 1_338_302_367,
  },
];

/** The archive's file name, as it downloads. */
export const packModuleFile = (m: PackModule) => `IDX PACK [${packSections[m.section]}] ${m.title}.zip`;

/** The whole pack unpacked, bytes (the built «IDX PACK» folder): the room it needs on the disk beside its archives. */
export const packUnpackedBytes = 258_985_978_411;

export type PackUpdate = {
  /** The pack's version after this update, e.g. "2.0" (shown as «IDX PACK 2.0»). */
  version: string;
  /** When it came out, "YYYY-MM" (lib/format → formatMonth). */
  date: string;
  title: string;
  points: string[];
};

/** What changed in the pack, newest first (/pack → «Обновления»). A new update goes on top: it becomes the current version. */
export const packUpdates: PackUpdate[] = [
  {
    version: "2.0",
    date: "2026-12",
    title: "Новая сборка",
    points: [
      "Пак разбит на 12 модулей: качай целиком или только нужное.",
      "Имена файлов на английском, без мусора, превью в каждой папке.",
      "Убраны повторы и видео ниже 720p, звуки приведены к WAV.",
    ],
  },
];

/** The current version: the newest update. */
export const packRelease = packUpdates[0];

/**
 * Downloads on the site. Off until the archives are on the storage and the links are wired: the
 * buttons say the links are coming and IDELUXE hands the files out in Telegram meanwhile.
 */
export const packDownloads = { open: false };
