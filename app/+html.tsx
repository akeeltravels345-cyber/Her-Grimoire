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
        <title>{GRIMOIRE ? 'Grimoire' : 'The Circle'}</title>
        <meta name="description" content={GRIMOIRE ? 'Track your practice. See your magic.' : 'A free space for women to share, ask, and chill together.'} />
        <link rel="manifest" href={GRIMOIRE ? '/manifest-grimoire.json' : '/manifest.json'} />
        <meta name="theme-color" content="#1C0E3A" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <meta name="apple-mobile-web-app-title" content={GRIMOIRE ? 'Grimoire' : 'The Circle'} />
        <link rel="apple-touch-icon" href={GRIMOIRE ? '/grimoire-touch-icon.png' : '/apple-touch-icon.png'} />
        <link rel="icon" type="image/png" sizes="192x192" href={GRIMOIRE ? '/grimoire-icon-192.png' : '/icon-192.png'} />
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
          }
          #root {
            display: flex;
            flex-direction: column;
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
            align-items: center; justify-content: center; gap: 14px;
            background: linear-gradient(160deg,#4A2875 0%,#3A1F65 22%,#2D1855 48%,#231245 72%,#1C0E3A 100%);
            color: #C4B0D8; font-family: Georgia, serif; font-size: 15px; letter-spacing: .3px;
            z-index: 9999;
          }
          #boot .ring {
            width: 46px; height: 46px; border-radius: 50%;
            border: 3px solid rgba(232,200,138,.25); border-top-color: #E8C88A;
            animation: bootspin 1s linear infinite;
          }
          @keyframes bootspin { to { transform: rotate(360deg); } }
          #root:not(:empty) ~ #boot { display: none; }
        ` }} />
      </head>
      <body>
        {children}
        <div id="boot">
          <div className="ring" />
          <div>Gathering the circle…</div>
        </div>
      </body>
    </html>
  );
}
