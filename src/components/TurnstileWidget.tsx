import { useEffect, useRef, useState } from 'react';
import { ShieldCheck } from 'lucide-react';

declare global {
  interface Window {
    turnstile?: {
      render: (
        el: HTMLElement,
        opts: {
          sitekey: string;
          callback: (token: string) => void;
          'expired-callback'?: () => void;
          theme?: 'light' | 'dark' | 'auto';
        },
      ) => string;
      reset: (widgetId?: string) => void;
    };
  }
}

export interface HumanProof {
  turnstileToken: string;
  challengeToken: string;
}

interface TurnstileWidgetProps {
  onVerify: (proof: HumanProof) => void;
  resetSignal?: number;
}

export function TurnstileWidget({ onVerify, resetSignal = 0 }: TurnstileWidgetProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const widgetIdRef = useRef<string | undefined>(undefined);
  const [siteKey, setSiteKey] = useState('');
  const [turnstileEnabled, setTurnstileEnabled] = useState(false);
  const [verifiedLabel, setVerifiedLabel] = useState('Security check active');

  useEffect(() => {
    let active = true;
    async function init() {
      try {
        const [cfgResp, chalResp] = await Promise.all([
          fetch('/api/config/public'),
          fetch('/api/security/challenge'),
        ]);
        const cfg = (await cfgResp.json()) as {
          turnstileSiteKey?: string;
          turnstileEnabled?: boolean;
        };
        const chal = (await chalResp.json()) as { challengeToken?: string };

        if (!active) return;

        if (cfg.turnstileEnabled && cfg.turnstileSiteKey) {
          setSiteKey(cfg.turnstileSiteKey);
          setTurnstileEnabled(true);
          onVerify({
            turnstileToken: '',
            challengeToken: chal.challengeToken || '',
          });
        } else {
          setTurnstileEnabled(false);
          setVerifiedLabel('Protected by server anti-spam verification');
          onVerify({
            turnstileToken: '',
            challengeToken: chal.challengeToken || '',
          });
        }
      } catch {
        // Silent fallback; form submission will show explicit message if server rejects
      }
    }
    void init();
    return () => {
      active = false;
    };
  }, [resetSignal, onVerify]);

  useEffect(() => {
    if (!turnstileEnabled || !siteKey || !containerRef.current) return;

    const renderWidget = () => {
      if (!window.turnstile || !containerRef.current) return;
      containerRef.current.innerHTML = '';
      widgetIdRef.current = window.turnstile.render(containerRef.current, {
        sitekey: siteKey,
        theme: 'light',
        callback: (token: string) => {
          setVerifiedLabel('Cloudflare Turnstile verified');
          onVerify({ turnstileToken: token, challengeToken: '' });
        },
        'expired-callback': () => {
          onVerify({ turnstileToken: '', challengeToken: '' });
        },
      });
    };

    if (window.turnstile) {
      renderWidget();
      return;
    }

    const existingScript = document.querySelector<HTMLScriptElement>(
      'script[data-cf-turnstile="true"]',
    );
    if (existingScript) {
      existingScript.addEventListener('load', renderWidget, { once: true });
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js';
    script.async = true;
    script.defer = true;
    script.dataset.cfTurnstile = 'true';
    script.addEventListener('load', renderWidget, { once: true });
    document.head.appendChild(script);
  }, [turnstileEnabled, siteKey, onVerify]);

  return (
    <div className="pt-1">
      {turnstileEnabled ? (
        <div ref={containerRef} className="min-h-[65px]" />
      ) : (
        <div className="flex items-center gap-2 text-xs text-[#5B4A51] py-2">
          <ShieldCheck className="w-4 h-4 text-[#4A1F33] shrink-0" aria-hidden="true" />
          <span>{verifiedLabel}</span>
        </div>
      )}
    </div>
  );
}
