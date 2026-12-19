/*
 * Ролики окна-редактора на первом экране. У окна три вкладки:
 *  - «Шоурил VFX»   — шоурил в мониторе программы (config/media.ts → reelTeaser, его не трогаем здесь);
 *  - «Шоурил Edits» — горизонтальные эдиты 16:9: массив `edits`, файлы в public/videos/edits/;
 *  - «Шоурил Reels» — вертикальные ролики 9:16, лентой как в TikTok: массив `reels`, файлы в public/videos/reels/.
 *
 * В обеих вкладках ролики стоят на таймлайне подряд, как клипы в секвенции: перемотка по таймлайну
 * переключает их, доигравший ролик сменяется следующим, клик открывает плеер со звуком.
 *
 * Как добавить ролик:
 *  1. Положи в нужную папку два файла с одним именем:
 *     - `имя.mp4` — H.264 + AAC, до ~15 с и ~3 МБ: Edits — 960×540 (16:9), Reels — 540×960 (9:16);
 *     - `имя.jpg` — обложка того же размера (самый узнаваемый кадр).
 *     Команды ffmpeg для сжатия и обложки — README → «Видео» → «Edits и Reels».
 *  2. Допиши объект в массив `edits` или `reels` (порядок в массиве = порядок на сайте):
 *   {
 *     id: "neon-drift",               // латиницей, без пробелов, не повторяется в своём массиве
 *     title: "Неоновый дрифт",        // название
 *     author: "@de_1uxe",             // кто смонтировал
 *     software: "Ae",                 // в чём: Ae | Pr | Vg
 *     video: "neon-drift",            // имя файлов без расширения
 *     duration: 8.4,                  // длительность в секундах: по ней строится таймлайн
 *     tags: ["#glitch", "#флеш"],     // необязательно: подпись
 *     used: ["Twixtor", "Deep Glow"], // необязательно: эффекты и плагины, панель «О ролике»
 *     link: "https://t.me/…/123",     // необязательно: где ролик опубликован (пост, TikTok, YouTube)
 *   },
 *
 * Сейчас здесь ДЕМО: нарезки из шоурила IDELUXE (горизонтальные и вертикальные кадрированные).
 * Заменяй их своими роликами, а файлы демо удали из public/videos/edits и public/videos/reels.
 */

/** Programs a video can be made in (their tiles: components/ui/app-tile.tsx). */
export type EditSoftware = "Ae" | "Pr" | "Vg";

export type Edit = {
  id: string;
  title: string;
  author: string;
  software: EditSoftware;
  /** File name without extension: `<video>.mp4` + `<video>.jpg` in its folder. */
  video: string;
  /** Seconds. The timeline is laid out by it (the real file may differ by a frame or two). */
  duration: number;
  tags?: string[];
  used?: string[];
  link?: string;
};

export const softwareName: Record<EditSoftware, string> = {
  Ae: "After Effects",
  Pr: "Premiere Pro",
  Vg: "Vegas Pro",
};

/** «Шоурил Edits»: horizontal 16:9, public/videos/edits/. */
export const edits: Edit[] = [
  {
    id: "bridge-open",
    title: "Интро с моста",
    author: "@de_1uxe",
    software: "Ae",
    video: "bridge-open",
    duration: 8.26,
    tags: ["#интро", "#титры"],
    used: ["Displacement Map", "Deep Glow"],
  },
  {
    id: "speed-ramp",
    title: "All this money",
    author: "@de_1uxe",
    software: "Pr",
    video: "speed-ramp",
    duration: 6.8,
    tags: ["#ритм", "#speedramp"],
    used: ["Time Remapping", "Flash"],
  },
  {
    id: "cod-skate",
    title: "Call of Duty",
    author: "@de_1uxe",
    software: "Ae",
    video: "cod-skate",
    duration: 5.63,
    tags: ["#posterize", "#fisheye"],
    used: ["Posterize", "Optics Compensation"],
  },
  {
    id: "partners-type",
    title: "Тайпинг в бит",
    author: "@de_1uxe",
    software: "Ae",
    video: "partners-type",
    duration: 6.51,
    tags: ["#типографика", "#скейт"],
    used: ["Трекинг текста", "Shake"],
  },
  {
    id: "glitch-finale",
    title: "Глитч-финал",
    author: "@de_1uxe",
    software: "Ae",
    video: "glitch-finale",
    duration: 9.09,
    tags: ["#datamosh", "#глитч"],
    used: ["Datamosh", "Chromatic"],
  },
];

/** «Шоурил Reels»: vertical 9:16, public/videos/reels/. */
export const reels: Edit[] = [
  {
    id: "glitch-intro",
    title: "Глитч-титры",
    author: "@de_1uxe",
    software: "Ae",
    video: "glitch-intro",
    duration: 6.88,
    tags: ["#glitch", "#титры"],
    used: ["Displacement Map", "RGB Split"],
  },
  {
    id: "rhythm-cut",
    title: "Ритм-нарезка",
    author: "@de_1uxe",
    software: "Pr",
    video: "rhythm-cut",
    duration: 6.38,
    tags: ["#ритм", "#склейки"],
    used: ["Flash", "Shake"],
  },
  {
    id: "type-beat",
    title: "Текст в бит",
    author: "@de_1uxe",
    software: "Ae",
    video: "type-beat",
    duration: 5.17,
    tags: ["#типографика"],
    used: ["Трекинг текста", "Deep Glow"],
  },
  {
    id: "fisheye-skate",
    title: "Fisheye-скейт",
    author: "@de_1uxe",
    software: "Ae",
    video: "fisheye-skate",
    duration: 7.3,
    tags: ["#fisheye", "#скейт"],
    used: ["Optics Compensation", "Twixtor"],
  },
  {
    id: "flash-poster",
    title: "Флеши и постер",
    author: "@de_1uxe",
    software: "Pr",
    video: "flash-poster",
    duration: 4.88,
    tags: ["#flash", "#постеризация"],
    used: ["Posterize", "Lumetri Color"],
  },
  {
    id: "datamosh-final",
    title: "Datamosh",
    author: "@de_1uxe",
    software: "Ae",
    video: "datamosh-final",
    duration: 9.09,
    tags: ["#datamosh", "#глитч"],
    used: ["Datamosh", "Chromatic"],
  },
];
