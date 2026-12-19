import { env } from "@/config/env";
import { routes } from "@/config/routes";
import { site } from "@/config/site";
import { operatorAddress, operatorEmail, operatorTitle, processor, processors } from "@/config/legal";
import type { LegalDoc } from "@/content/legal/types";

/**
 * Согласие на обработку персональных данных. A document of its own (152-ФЗ, ст. 9: since
 * 01.09.2025 the consent may not be part of other documents), given with its own checkbox on the
 * sign-in page (features/auth/auth-form.tsx) and recorded per account and version
 * (lib/server/consent.ts, config/legal.ts → CONSENT_VERSION). Changing it in substance means a new
 * version. A draft for a lawyer's review; the gaps (⟦…⟧) come from config/legal.ts.
 */
export function consentDoc(): LegalDoc {
  const url = env.siteUrl;
  return {
    title: "Согласие на обработку персональных данных",
    subtitle: "Согласие пользователя сайта по статье 9 Федерального закона № 152-ФЗ «О персональных данных»",
    preamble: [
      `Отмечая согласие на странице входа и входя на сайт ${url} (далее — Сайт), я свободно, своей волей и в своём интересе даю ${operatorTitle()}, адрес: ${operatorAddress()} (далее — Оператор), согласие на обработку моих персональных данных на условиях ниже.`,
    ],
    sections: [
      {
        id: "purposes",
        title: "Цели обработки",
        clauses: [
          {
            text: "Оператор обрабатывает мои данные, чтобы:",
            list: [
              "создать и вести мой аккаунт на Сайте и впускать меня в него;",
              "открывать мне бесплатные материалы и оплаченные тарифы, учитывать покупки, промокоды, скидки, прогресс просмотра разборов и скачивания;",
              "отвечать на мои обращения и сообщать о том, что касается моего аккаунта и покупок;",
              "защищать Сайт и аккаунты от взлома и злоупотреблений.",
            ],
          },
        ],
      },
      {
        id: "data",
        title: "Какие данные",
        clauses: [
          "Имя и ссылка на фото профиля; адрес электронной почты, если его передаёт сервис входа; идентификатор аккаунта в Telegram, Google или Яндекс ID и служебные ключи доступа этого сервиса; IP-адрес, сведения о браузере и устройстве, время входа; сведения о покупках, промокодах, прогрессе просмотра разборов и скачиваниях.",
        ],
      },
      {
        id: "actions",
        title: "Что Оператор может делать с данными",
        clauses: [
          "Сбор, запись, систематизация, накопление, хранение, уточнение (обновление, изменение), извлечение, использование, передача (предоставление, доступ) лицам из раздела 4, блокирование, удаление и уничтожение — с использованием средств автоматизации и без них.",
        ],
      },
      {
        id: "processors",
        title: "Кому данные могут передаваться",
        clauses: [
          {
            text: "Для целей раздела 1 Оператор может поручить обработку или передать данные:",
            list: [
              `хостинг-провайдеру Сайта: ${processor("hosting", "название")};`,
              "видеохостингу Kinescope — при просмотре разборов;",
              `платёжному сервису ${processor("payments", "название")} — при оплате${processors.storage ? ";" : "."}`,
              // The storage only once one is chosen (config/legal.ts)
              ...(processors.storage ? [`хранилищу файлов ${processors.storage} — при скачивании файлов.`] : []),
            ],
          },
          `Подробно — в Политике конфиденциальности: ${url}${routes.legal.privacy}.`,
        ],
      },
      {
        id: "term",
        title: "Срок и отзыв согласия",
        clauses: [
          "Согласие действует, пока существует мой аккаунт, или до его отзыва.",
          `Я могу отозвать согласие, написав Оператору на ${operatorEmail()} или в Telegram ${site.telegram.personal.handle}. Оператор прекращает обработку и уничтожает данные в течение 30 дней, кроме случаев, когда закон разрешает или обязывает продолжить обработку без согласия.`,
        ],
      },
    ],
  };
}
