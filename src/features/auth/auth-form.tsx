"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { ArrowRight, Check, Info, TriangleAlert } from "lucide-react";
import { GoogleIcon, TelegramIcon, YandexIcon } from "@/components/icons";
import { CONSENT_COOKIE, CONSENT_COOKIE_MAX_AGE, CONSENT_VERSION } from "@/config/legal";
import { routes } from "@/config/routes";
import { AuthCard } from "@/features/auth/auth-card";
import { authClient } from "@/lib/auth-client";
import { cn } from "@/lib/utils";
import { useViewer } from "@/lib/viewer";

type Provider = "telegram" | "google" | "yandex";

const providers: { id: Provider; label: string; name: string; icon: ReactNode }[] = [
  {
    id: "telegram",
    label: "Продолжить с Telegram",
    name: "Telegram",
    icon: (
      <span className="inline-flex size-7 items-center justify-center rounded-full bg-[linear-gradient(180deg,#3fb6ec,#1d93d2)] shadow-[0_4px_14px_-4px_rgb(42_171_238/0.8)]">
        <TelegramIcon size={15} className="-ml-0.5 text-white" />
      </span>
    ),
  },
  { id: "google", label: "Продолжить с Google", name: "Google", icon: <GoogleIcon size={24} /> },
  { id: "yandex", label: "Продолжить с Яндекс\u00A0ID", name: "Яндекс", icon: <YandexIcon size={26} /> },
];

/**
 * Where to go once signed in: `?next=` (config/routes → loginHref, e.g. back to a lesson) when
 * it's a path on this very site, otherwise "/". Anything else — another host, `//host`, a
 * backslash trick — is ignored, so the link can't send anyone away from the site.
 */
function returnPath(): string {
  const raw = new URLSearchParams(window.location.search).get("next");
  if (!raw || !raw.startsWith("/") || raw.startsWith("//") || raw.includes("\\")) return routes.home;
  try {
    const url = new URL(raw, window.location.origin);
    return url.origin === window.location.origin ? url.pathname + url.search : routes.home;
  } catch {
    return routes.home;
  }
}

/** This page again, without a previous `?error=`: a failed sign-in comes back here. */
function backHere(): string {
  const params = new URLSearchParams(window.location.search);
  params.delete("error");
  const query = params.toString();
  return `${routes.login}${query ? `?${query}` : ""}`;
}

const noSubscribe = () => () => {};
const readReturnedError = () => new URLSearchParams(window.location.search).get("error");

/**
 * The consent was ticked: a short cookie the provider's callback brings back, so the server records
 * the consent for the account that signs in (lib/server/consent.ts). Lax: sent on the provider's
 * redirect back to the site.
 */
function rememberConsent() {
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${CONSENT_COOKIE}=${CONSENT_VERSION}; Path=/; Max-Age=${CONSENT_COOKIE_MAX_AGE}; SameSite=Lax${secure}`;
}

/** What Better Auth sends back in `?error=` after a provider, in words. */
function errorText(code: string): string {
  switch (code) {
    case "account_not_linked":
      return "Аккаунт с этим email уже есть. Войди тем способом, которым входил раньше.";
    case "access_denied":
      return "Вход отменён. Выбери способ и попробуй ещё раз.";
    default:
      return "Не получилось войти. Попробуй ещё раз или выбери другой способ.";
  }
}

/**
 * Sign-in and sign-up in one: Telegram, Google or Yandex (Better Auth, lib/auth-client.ts). No
 * e-mail and password: the first sign-in creates the account. A button leaves for the provider and
 * comes back to "/" (the account's home then) or where `?next=` points (a lesson the visitor came
 * from). If a provider has no keys on the server, the card says that way isn't connected yet; if
 * the provider sends the visitor back with an error, the card says what happened.
 * Above the buttons: the personal data consent, its own unticked checkbox (content/legal/consent.ts);
 * a button pressed without it points at the checkbox instead of leaving.
 */
export function AuthForm() {
  const [pending, setPending] = useState<Provider | null>(null);
  const [notice, setNotice] = useState<Provider | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Already signed in (e.g. an old tab): this page has nothing to do, go on
  const router = useRouter();
  const { viewer } = useViewer();
  useEffect(() => {
    if (viewer) router.replace(returnPath());
  }, [viewer, router]);

  // Came back from a provider with an error: read from the address in the browser (the page is
  // static), shown until the next try
  const returned = useSyncExternalStore(noSubscribe, readReturnedError, () => null);
  const [retried, setRetried] = useState(false);
  const shownError = error ?? (returned && !retried ? errorText(returned) : null);

  // The personal data consent: its own checkbox, unticked, required to sign in (152-ФЗ, ст. 9)
  const [agreed, setAgreed] = useState(false);
  const [askConsent, setAskConsent] = useState(false);
  const consentRef = useRef<HTMLInputElement>(null);

  const signIn = async (provider: Provider) => {
    if (pending) return;
    if (!agreed) {
      setAskConsent(true);
      consentRef.current?.focus();
      return;
    }
    rememberConsent();
    setPending(provider);
    setRetried(true);
    setNotice(null);
    setError(null);
    const { error: failed } = await authClient.signIn.social({ provider, callbackURL: returnPath(), errorCallbackURL: backHere() });
    // Success leaves the page; an error here means the server has no keys for this way in
    if (failed) {
      setPending(null);
      if (failed.status === 429) setError("Слишком много попыток. Подожди минуту и попробуй снова.");
      else setNotice(provider);
    }
  };

  return (
    <AuthCard title="Вход в IDELUXE" lead="Через Telegram, Google или Яндекс. Нет аккаунта — он создастся при первом входе, бесплатно.">
      <label
        className={cn(
          "mt-7 flex cursor-pointer items-start gap-3 rounded-2xl border px-3.5 py-3 text-left text-[13px] leading-relaxed transition-colors duration-300",
          askConsent && !agreed ? "border-amber/45 bg-amber/10" : "border-white/8 bg-white/[0.02] hover:border-white/14",
        )}
      >
        <input
          ref={consentRef}
          type="checkbox"
          checked={agreed}
          onChange={(e) => {
            setAgreed(e.target.checked);
            if (e.target.checked) setAskConsent(false);
          }}
          aria-describedby={askConsent && !agreed ? "consent-needed" : undefined}
          className="peer sr-only"
        />
        <span
          aria-hidden
          className="mt-0.5 inline-flex size-[18px] shrink-0 items-center justify-center rounded-[6px] border border-white/25 bg-white/[0.04] text-ink-950 transition peer-checked:border-accent peer-checked:bg-accent peer-focus-visible:ring-2 peer-focus-visible:ring-accent/60 peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-ink-950"
        >
          <Check size={13} strokeWidth={3} className={cn("transition-opacity", agreed ? "opacity-100" : "opacity-0")} />
        </span>
        <span className="text-muted">
          Даю{" "}
          <Link href={routes.legal.consent} className="text-accent-soft underline-offset-2 hover:underline">
            согласие на обработку персональных данных
          </Link>
        </span>
      </label>
      <div aria-live="polite">
        {askConsent && !agreed && (
          <p id="consent-needed" className="mt-2 animate-fade-in px-1 text-left text-[12.5px] text-amber">
            Чтобы войти, отметь согласие на обработку данных.
          </p>
        )}
      </div>

      <div className="mt-4 space-y-3">
        {providers.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => signIn(p.id)}
            disabled={pending !== null}
            aria-busy={pending === p.id}
            className="group/provider flex h-14 w-full items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.04] px-3.5 text-left sm:gap-4 sm:px-4 shadow-[inset_0_1px_0_rgb(255_255_255/0.08)] transition duration-300 enabled:hover:-translate-y-0.5 enabled:hover:border-white/20 enabled:hover:bg-white/[0.08] enabled:hover:shadow-[inset_0_1px_0_rgb(255_255_255/0.12),0_12px_28px_-14px_rgb(0_0_0/0.9)] enabled:active:translate-y-0 enabled:active:scale-[0.99] disabled:opacity-60"
          >
            <span aria-hidden className="inline-flex size-8 shrink-0 items-center justify-center transition-transform duration-300 group-enabled/provider:group-hover/provider:scale-110">
              {p.icon}
            </span>
            <span className="min-w-0 flex-1 text-[14.5px] font-semibold text-fg sm:text-[15px]">{pending === p.id ? "Переходим…" : p.label}</span>
            <ArrowRight size={17} aria-hidden className="shrink-0 text-dim transition duration-300 group-enabled/provider:group-hover/provider:translate-x-0.5 group-enabled/provider:group-hover/provider:text-fg" />
          </button>
        ))}
      </div>

      {/* aria-live, so screen readers hear what happened */}
      <div aria-live="assertive">
        {shownError && (
          <p className="mt-5 flex animate-fade-up items-start gap-2 rounded-2xl border border-rose/35 bg-rose/10 px-4 py-3 text-[13px] leading-relaxed text-fg/90">
            <TriangleAlert size={16} className="mt-0.5 shrink-0 text-rose" aria-hidden />
            {shownError}
          </p>
        )}
      </div>
      <div aria-live="polite">
        {notice && (
          <p className="mt-5 flex animate-fade-up gap-3 rounded-2xl border border-accent/25 bg-accent/10 p-4 text-left text-[13px] leading-relaxed text-muted">
            <Info size={18} className="mt-0.5 shrink-0 text-accent-soft" aria-hidden />
            <span>Вход через {providers.find((p) => p.id === notice)?.name} пока не подключён. Выбери другой способ.</span>
          </p>
        )}
      </div>

      <p className="mt-7 text-center text-[12.5px] leading-relaxed text-dim">
        Входя, ты принимаешь{" "}
        <Link href={routes.legal.offer} className="text-accent-soft underline-offset-2 hover:underline">
          оферту
        </Link>
        . Как сайт обращается с данными — в{" "}
        <Link href={routes.legal.privacy} className="text-accent-soft underline-offset-2 hover:underline">
          политике конфиденциальности
        </Link>
        .
      </p>
    </AuthCard>
  );
}
