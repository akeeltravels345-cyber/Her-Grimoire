import { ScrollViewStyleReset } from 'expo-router/html';

// Grimoire is the app; The Circle lives inside it as the Community tab.
const GRIMOIRE = true;
import React from 'react';

// Root HTML shell for web static export. Ensures the app fills the viewport
// and scrolls like an app, not a document.
export default function Root({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no, viewport-fit=cover" />
        <title>{GRIMOIRE ? 'Grimoire · Your witchcraft practice, illuminated' : 'The Circle'}</title>
        <meta name="description" content={GRIMOIRE ? 'Track rituals, set intentions, cast your spells, and watch your work unfold. All in one sacred space.' : 'A free space for women to share, ask, and chill together.'} />
        <meta property="og:type" content="website" />
        <meta property="og:site_name" content={GRIMOIRE ? 'Grimoire' : 'The Circle'} />
        <meta property="og:title" content={GRIMOIRE ? 'Grimoire · Your witchcraft practice, illuminated' : 'The Circle'} />
        <meta property="og:description" content={GRIMOIRE ? 'Track rituals, set intentions, cast your spells, and watch your work unfold. All in one sacred space.' : 'A free space for women to share, ask, and chill together.'} />
        <meta property="og:image" content="/og-image.png" />
        <meta property="og:image:width" content="1200" />
        <meta property="og:image:height" content="630" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={GRIMOIRE ? 'Grimoire · Your witchcraft practice, illuminated' : 'The Circle'} />
        <meta name="twitter:description" content={GRIMOIRE ? 'Track rituals, set intentions, cast your spells, and watch your work unfold. All in one sacred space.' : 'A free space for women to share, ask, and chill together.'} />
        <meta name="twitter:image" content="/og-image.png" />
        <link rel="manifest" href={GRIMOIRE ? '/manifest-grimoire.json' : '/manifest.json'} />
        <meta name="theme-color" content="#1C0E3A" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <meta name="apple-mobile-web-app-title" content={GRIMOIRE ? 'Grimoire' : 'The Circle'} />
        <link rel="apple-touch-icon" href={GRIMOIRE ? '/grimoire-touch-icon.png' : '/apple-touch-icon.png'} />
        <link rel="icon" type="image/png" sizes="192x192" href={GRIMOIRE ? '/grimoire-icon-192.png' : '/icon-192.png'} />
        {/* Password reset emails can land on any page (the site root when the
            link's own address is not allow-listed). Send them to the reset page,
            keeping the one-time tokens in the hash. */}
        <script dangerouslySetInnerHTML={{ __html: `
          (function(){try{var h=location.hash||'';if(h.indexOf('type=recovery')>-1&&location.pathname.indexOf('/reset-password')!==0){location.replace('/reset-password'+h);}}catch(e){}})();
        ` }} />
        <script dangerouslySetInnerHTML={{ __html: `
          (function(){
            if (!Object.hasOwn) { Object.hasOwn = function(o, k){ return Object.prototype.hasOwnProperty.call(o, k); }; }
            if (!Array.prototype.findLast) { Array.prototype.findLast = function(fn, t){ for (var i = this.length - 1; i >= 0; i--) { if (fn.call(t, this[i], i, this)) return this[i]; } return undefined; }; }
            if (!Array.prototype.findLastIndex) { Array.prototype.findLastIndex = function(fn, t){ for (var i = this.length - 1; i >= 0; i--) { if (fn.call(t, this[i], i, this)) return i; } return -1; }; }
            if (!Array.prototype.at) { Array.prototype.at = function(n){ n = Math.trunc(n) || 0; if (n < 0) n += this.length; return (n < 0 || n >= this.length) ? undefined : this[n]; }; }
            if (!String.prototype.at) { String.prototype.at = function(n){ n = Math.trunc(n) || 0; if (n < 0) n += this.length; return (n < 0 || n >= this.length) ? undefined : this[n]; }; }
            if (!window.structuredClone) { window.structuredClone = function(v){ return JSON.parse(JSON.stringify(v)); }; }
          })();
        ` }} />
        <script dangerouslySetInnerHTML={{ __html: `
          (function(){
            // Only iPhone/iPad home-screen apps misreport their height (short by the
            // status bar). Android and every in-browser view size correctly with
            // 100dvh, so they are left alone.
            var ua = navigator.userAgent || '';
            var iOS = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
            var standalone = window.navigator.standalone === true ||
              (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
            if (!iOS || !standalone) return;
            var root = document.documentElement;
            root.classList.add('standalone');
            function fit(){
              var portrait = window.innerHeight >= window.innerWidth;
              var full = portrait ? Math.max(screen.height, screen.width) : Math.min(screen.height, screen.width);
              root.style.setProperty('--app-h', Math.max(window.innerHeight, full) + 'px');
            }
            fit();
            window.addEventListener('resize', fit);
            window.addEventListener('orientationchange', function(){ setTimeout(fit, 250); });
          })();
        ` }} />
        <ScrollViewStyleReset />
        <style dangerouslySetInnerHTML={{ __html: `
          html, body, #root {
            height: 100%;
            width: 100%;
            margin: 0;
            padding: 0;
            background-color: #1C0E3A;
            /* Off-screen content (swipe rows, sheets) must never let the page
               itself pan sideways, e.g. when a focused input auto-scrolls. */
            overflow-x: hidden;
            /* clip (not just hidden) also blocks focus and scroll-into-view
               from panning the page sideways on phones. */
            overflow-x: clip;
          }
          #root {
            display: flex;
            flex-direction: column;
            /* Decorative layers (the slow-turning constellation) extend past
               the screen; clip them so focusing a field can never scroll the
               whole page and push a pinned header out of view. */
            overflow-y: clip;
          }
          /* Desktop: the app renders as one centered column; the dark
             background stays full-bleed. Width consumers in the app (month
             grid) cap themselves to the same 600px. */
          @media (min-width: 700px) {
            #root {
              max-width: 600px;
              overflow-x: clip;
              margin-left: auto;
              margin-right: auto;
            }
            body {
              background:
                radial-gradient(1200px 700px at 50% -10%, rgba(155,109,181,0.14), rgba(28,14,58,0) 60%),
                #140A2E;
            }
            #root {
              position: relative;
              z-index: 1;
              box-shadow:
                0 0 0 1px rgba(227,201,138,0.16),
                0 0 80px rgba(0,0,0,0.45),
                0 0 160px rgba(155,109,181,0.10);
            }
            /* Atmospheric framing: the column sits in a night sky instead of
               an empty plum void. A low moon glow on one side, a faint
               horizon glow on the other, and a fixed scatter of stars. */
            body::before, body::after {
              content: "";
              position: fixed;
              inset: 0;
              pointer-events: none;
              z-index: 0;
            }
            body::before {
              background:
                radial-gradient(circle at calc(50% + 560px) 22%, rgba(246,231,192,0.20) 0, rgba(246,231,192,0.09) 90px, rgba(201,160,220,0.05) 190px, rgba(201,160,220,0) 330px),
                radial-gradient(520px 380px at calc(50% - 600px) 88%, rgba(123,51,126,0.20), rgba(123,51,126,0) 70%);
            }
            body::after {
              background-image:
                radial-gradient(1.8px 1.8px at 9% 14%, rgba(247,238,249,0.75), transparent 60%),
                radial-gradient(1.8px 1.8px at 17% 61%, rgba(247,238,249,0.55), transparent 60%),
                radial-gradient(1.8px 1.8px at 24% 33%, rgba(244,228,190,0.70), transparent 60%),
                radial-gradient(1.8px 1.8px at 6% 82%, rgba(247,238,249,0.50), transparent 60%),
                radial-gradient(1.8px 1.8px at 13% 42%, rgba(217,194,232,0.60), transparent 60%),
                radial-gradient(1.8px 1.8px at 21% 90%, rgba(247,238,249,0.55), transparent 60%),
                radial-gradient(1.8px 1.8px at 3% 49%, rgba(244,228,190,0.50), transparent 60%),
                radial-gradient(1.8px 1.8px at 78% 12%, rgba(247,238,249,0.70), transparent 60%),
                radial-gradient(1.8px 1.8px at 86% 47%, rgba(217,194,232,0.60), transparent 60%),
                radial-gradient(1.8px 1.8px at 93% 71%, rgba(244,228,190,0.70), transparent 60%),
                radial-gradient(1.8px 1.8px at 81% 84%, rgba(247,238,249,0.50), transparent 60%),
                radial-gradient(1.8px 1.8px at 96% 26%, rgba(247,238,249,0.55), transparent 60%),
                radial-gradient(1.8px 1.8px at 74% 58%, rgba(247,238,249,0.50), transparent 60%),
                radial-gradient(1.8px 1.8px at 89% 93%, rgba(217,194,232,0.55), transparent 60%);
            }
          }
          /* Follow the phone browser's toolbar as it shows and hides, so the
             tab bar always sits on the real bottom edge with no empty band. */
          @supports (height: 100dvh) {
            html, body, #root { height: 100dvh; }
          }
          /* Opened from the home screen, iPhone reports a screen that is short by
             the status-bar strip, which left an empty band under the tab bar.
             The script below measures the real screen and fills it. */
          html.standalone, html.standalone body, html.standalone #root {
            height: var(--app-h, 100dvh);
            overflow: hidden;
          }
          #boot {
            position: fixed; inset: 0; display: flex; flex-direction: column;
            align-items: center; justify-content: center; padding-bottom: 40px;
            background: linear-gradient(167deg,#4A2875 0%,#3A1F65 20%,#2D1855 45%,#231245 70%,#1C0E3A 100%);
            z-index: 9999; overflow: hidden;
          }
          #boot .stage { position: relative; width: 190px; height: 190px; }
          #boot .aura { position: absolute; left: 50%; top: 50%; width: 330px; height: 330px; margin: -165px 0 0 -165px; border-radius: 50%;
            background: radial-gradient(circle, rgba(246,231,192,0.22) 0%, rgba(201,160,220,0.10) 45%, rgba(201,160,220,0) 70%);
            animation: bootaura 4s ease-in-out infinite; }
          #boot .ph { position: absolute; left: 50%; top: 50%; width: 356px; height: 356px; margin: -178px 0 0 -178px; opacity: 0;
            animation: bootphase 4s linear infinite; }
          #boot .orbit { position: absolute; left: 50%; top: 50%; width: 234px; height: 234px; margin: -117px 0 0 -117px; animation: bootorbit 4s linear infinite; }
          #boot .orbit svg { position: absolute; top: -6px; left: 110px; }
          #boot .title { margin-top: 34px; font-family: 'Cormorant Garamond', Georgia, serif; font-size: 40px; color: #F7EEF9; letter-spacing: .5px; }
          #boot .cap { margin-top: 10px; font-family: Inter, -apple-system, system-ui, sans-serif; font-size: 11px; letter-spacing: 3px; color: #CBB27A; }
          @keyframes bootphase { 0% { opacity: 0 } 3% { opacity: 1 } 12.5% { opacity: 1 } 16% { opacity: 0 } 100% { opacity: 0 } }
          @keyframes bootorbit { to { transform: rotate(360deg); } }
          @keyframes bootaura { 0%,100% { transform: scale(.92); opacity: .65 } 50% { transform: scale(1.06); opacity: 1 } }
          @media (prefers-reduced-motion: reduce) {
            #boot .ph, #boot .orbit, #boot .aura { animation: none; }
            #boot .ph.full { opacity: 1; }
            #boot .orbit { display: none; }
          }
          #root:not(:empty) ~ #boot { display: none; }
        ` }} />
      </head>
      <body>
        {children}
        <div id="boot" role="progressbar" aria-label="Loading Grimoire">
          <div className="stage">
            <div className="aura" />
            <img className="ph" src="/boot/moon-new.png" alt="" style={{ animationDelay: '0.0s' }} />
            <img className="ph" src="/boot/moon-waxcres.png" alt="" style={{ animationDelay: '0.5s' }} />
            <img className="ph" src="/boot/moon-firstq.png" alt="" style={{ animationDelay: '1.0s' }} />
            <img className="ph" src="/boot/moon-waxgib2.png" alt="" style={{ animationDelay: '1.5s' }} />
            <img className="ph full" src="/boot/moon-full.png" alt="" style={{ animationDelay: '2.0s' }} />
            <img className="ph" src="/boot/moon-wangib.png" alt="" style={{ animationDelay: '2.5s' }} />
            <img className="ph" src="/boot/moon-lastq.png" alt="" style={{ animationDelay: '3.0s' }} />
            <img className="ph" src="/boot/moon-wancres.png" alt="" style={{ animationDelay: '3.5s' }} />
            <div className="orbit"><svg width="14" height="14" viewBox="-5 -5 10 10"><path d="M0 -5C0 -1 1 0 5 0C1 0 0 1 0 5C0 1 -1 0 -5 0C-1 0 0 -1 0 -5z" fill="#E3C98A" /></svg></div>
          </div>
          <div className="title">{GRIMOIRE ? 'Grimoire' : 'The Circle'}</div>
          <div className="cap">OPENING THE SPIRITUAL REALMS…</div>
        </div>
      </body>
    </html>
  );
}
