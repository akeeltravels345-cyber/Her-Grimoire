/* Grimoire sky math. Plain script: works in the browser (window.GAstro) and in
   the Node build (module.exports). Moon phases follow Meeus, Astronomical
   Algorithms ch. 49 (main periodic terms, good to a few minutes). Sun times
   follow the NOAA solar calculator. */
(function (root) {
  var RAD = Math.PI / 180;
  var SYNODIC = 29.530588861;

  function jdeToDate(jde) { return new Date((jde - 2440587.5) * 86400000); }

  // k: integer = new moon, integer + 0.5 = full moon (k = 0 is the new moon of 2000-01-06)
  function phaseTime(k) {
    var T = k / 1236.85;
    var jde = 2451550.09766 + SYNODIC * k + 0.00015437 * T * T - 0.00000015 * T * T * T + 0.00000000073 * T * T * T * T;
    var E = 1 - 0.002516 * T - 0.0000074 * T * T;
    var M = (2.5534 + 29.1053567 * k - 0.0000014 * T * T) * RAD;
    var Mp = (201.5643 + 385.81693528 * k + 0.0107582 * T * T) * RAD;
    var F = (160.7108 + 390.67050284 * k - 0.0016118 * T * T) * RAD;
    var Om = (124.7746 - 1.56375588 * k + 0.0020672 * T * T) * RAD;
    var full = Math.abs(k - Math.floor(k) - 0.5) < 0.01;
    var c = full
      ? [-0.40614, 0.17302, 0.01614, 0.01043, 0.00734, -0.00515, 0.00209]
      : [-0.4072, 0.17241, 0.01608, 0.01039, 0.00739, -0.00514, 0.00208];
    var corr = c[0] * Math.sin(Mp) + c[1] * E * Math.sin(M) + c[2] * Math.sin(2 * Mp) + c[3] * Math.sin(2 * F)
      + c[4] * E * Math.sin(Mp - M) + c[5] * E * Math.sin(Mp + M) + c[6] * E * E * Math.sin(2 * M)
      - 0.00111 * Math.sin(Mp - 2 * F) - 0.00057 * Math.sin(Mp + 2 * F) + 0.00056 * E * Math.sin(2 * Mp + M)
      - 0.00042 * Math.sin(3 * Mp) + 0.00042 * E * Math.sin(M + 2 * F) + 0.00038 * E * Math.sin(M - 2 * F)
      - 0.00024 * E * Math.sin(2 * Mp - M) - 0.00017 * Math.sin(Om);
    return jdeToDate(jde + corr);
  }

  function kFor(date) { return (date.getTime() - Date.UTC(2000, 0, 6, 18, 14)) / 86400000 / SYNODIC; }

  function nextPhase(date, full) {
    var k = Math.floor(kFor(date)) - 1 + (full ? 0.5 : 0);
    for (var i = 0; i < 5; i++) { var t = phaseTime(k + i); if (t > date) return t; }
    return null;
  }
  function prevNewMoon(date) {
    var k = Math.floor(kFor(date)) + 1;
    for (var i = 0; i < 5; i++) { var t = phaseTime(k - i); if (t <= date) return t; }
    return null;
  }

  var PHASES = [
    { name: 'New Moon', glyph: '🌑', work: 'Plant. Write the one thing you are calling in this cycle and speak it once.' },
    { name: 'Waxing Crescent', glyph: '🌒', work: 'Begin. Take the first small, real step toward what you asked for.' },
    { name: 'First Quarter', glyph: '🌓', work: 'Push. Meet the first resistance with action, and work for courage and momentum.' },
    { name: 'Waxing Gibbous', glyph: '🌔', work: 'Refine. Adjust the working, feed it, and watch for early signs.' },
    { name: 'Full Moon', glyph: '🌕', work: 'Witness. Read back what has moved, give thanks, and charge what needs power.' },
    { name: 'Waning Gibbous', glyph: '🌖', work: 'Share and give thanks. Pass on what you learned this cycle.' },
    { name: 'Last Quarter', glyph: '🌗', work: 'Release. Cut, cleanse and banish what the cycle showed you does not belong.' },
    { name: 'Waning Crescent', glyph: '🌘', work: 'Rest. Clear the altar, go quiet, and get ready to ask again.' }
  ];

  function moonNow(date) {
    date = date || new Date();
    var prev = prevNewMoon(date), next = nextPhase(date, false);
    var frac = (date - prev) / (next - prev);            // 0..1 through the lunation
    var age = frac * SYNODIC;
    var illum = (1 - Math.cos(2 * Math.PI * frac)) / 2;
    var idx;
    // New, quarters and full are the day of the event; the rest fill the gaps.
    if (frac < 0.034 || frac > 0.966) idx = 0;
    else if (frac < 0.216) idx = 1;
    else if (frac < 0.284) idx = 2;
    else if (frac < 0.466) idx = 3;
    else if (frac < 0.534) idx = 4;
    else if (frac < 0.716) idx = 5;
    else if (frac < 0.784) idx = 6;
    else idx = 7;
    return { phase: PHASES[idx], index: idx, age: age, illumination: illum, fraction: frac,
      nextNew: next, nextFull: nextPhase(date, true) };
  }

  function phasesInYear(year) {
    var out = [], start = new Date(Date.UTC(year, 0, 1)), end = Date.UTC(year + 1, 0, 1);
    var k0 = Math.floor(kFor(start)) - 1;
    for (var i = 0; i < 30; i++) {
      [0, 0.5].forEach(function (off) {
        var t = phaseTime(k0 + i + off);
        if (t >= start && t.getTime() < end) out.push({ at: t, full: off === 0.5 });
      });
    }
    return out.sort(function (a, b) { return a.at - b.at; });
  }

  // Sunrise and sunset (UTC Dates) for a local calendar day at lat/lon. Null in polar day or night.
  function sunTimes(year, month, day, lat, lon) {
    var noonUTC = Date.UTC(year, month, day, 12) - (lon / 15) * 3600000;
    var JD = noonUTC / 86400000 + 2440587.5;
    var T = (JD - 2451545) / 36525;
    var L0 = (280.46646 + T * (36000.76983 + 0.0003032 * T)) % 360;
    var M = 357.52911 + T * (35999.05029 - 0.0001537 * T);
    var e = 0.016708634 - T * (0.000042037 + 0.0000001267 * T);
    var C = Math.sin(M * RAD) * (1.914602 - T * (0.004817 + 0.000014 * T))
      + Math.sin(2 * M * RAD) * (0.019993 - 0.000101 * T) + Math.sin(3 * M * RAD) * 0.000289;
    var lambda = L0 + C - 0.00569 - 0.00478 * Math.sin((125.04 - 1934.136 * T) * RAD);
    var eps = 23 + (26 + (21.448 - T * (46.815 + T * (0.00059 - T * 0.001813))) / 60) / 60
      + 0.00256 * Math.cos((125.04 - 1934.136 * T) * RAD);
    var decl = Math.asin(Math.sin(eps * RAD) * Math.sin(lambda * RAD));
    var y = Math.tan(eps * RAD / 2); y *= y;
    var eqTime = 4 / RAD * (y * Math.sin(2 * L0 * RAD) - 2 * e * Math.sin(M * RAD)
      + 4 * e * y * Math.sin(M * RAD) * Math.cos(2 * L0 * RAD) - 0.5 * y * y * Math.sin(4 * L0 * RAD)
      - 1.25 * e * e * Math.sin(2 * M * RAD));
    var cosH = (Math.cos(90.833 * RAD) - Math.sin(lat * RAD) * Math.sin(decl)) / (Math.cos(lat * RAD) * Math.cos(decl));
    if (cosH > 1 || cosH < -1) return null;
    var H = Math.acos(cosH) / RAD;
    var noonMin = 720 - 4 * lon - eqTime;                 // minutes after 00:00 UTC
    var base = Date.UTC(year, month, day);
    return { sunrise: new Date(base + (noonMin - 4 * H) * 60000), sunset: new Date(base + (noonMin + 4 * H) * 60000) };
  }

  // Ecliptic longitudes (degrees, tropical). Sun: NOAA apparent longitude.
  // Moon: principal periodic terms, good to about a quarter of a degree.
  function jd(date) { return date.getTime() / 86400000 + 2440587.5; }
  function norm(x) { x = x % 360; return x < 0 ? x + 360 : x; }
  function sunLongitude(date) {
    var T = (jd(date) - 2451545) / 36525;
    var L0 = 280.46646 + T * (36000.76983 + 0.0003032 * T);
    var M = (357.52911 + T * (35999.05029 - 0.0001537 * T)) * RAD;
    var C = Math.sin(M) * (1.914602 - T * (0.004817 + 0.000014 * T)) + Math.sin(2 * M) * (0.019993 - 0.000101 * T) + Math.sin(3 * M) * 0.000289;
    return norm(L0 + C - 0.00569 - 0.00478 * Math.sin((125.04 - 1934.136 * T) * RAD));
  }
  function moonLongitude(date) {
    var T = (jd(date) - 2451545) / 36525;
    var Lp = 218.3164477 + 481267.88123421 * T;
    var D = (297.8501921 + 445267.1114034 * T) * RAD;
    var M = (357.5291092 + 35999.0502909 * T) * RAD;
    var Mp = (134.9633964 + 477198.8675055 * T) * RAD;
    var F = (93.272095 + 483202.0175233 * T) * RAD;
    var l = 6.288774 * Math.sin(Mp) + 1.274027 * Math.sin(2 * D - Mp) + 0.658314 * Math.sin(2 * D) + 0.213618 * Math.sin(2 * Mp)
      - 0.185116 * Math.sin(M) - 0.114332 * Math.sin(2 * F) + 0.058793 * Math.sin(2 * D - 2 * Mp) + 0.057066 * Math.sin(2 * D - M - Mp)
      + 0.053322 * Math.sin(2 * D + Mp) + 0.045758 * Math.sin(2 * D - M) - 0.040923 * Math.sin(M - Mp) - 0.03472 * Math.sin(D)
      - 0.030383 * Math.sin(M + Mp) + 0.015327 * Math.sin(2 * D - 2 * F) - 0.012528 * Math.sin(Mp + 2 * F) + 0.01098 * Math.sin(Mp - 2 * F)
      + 0.010675 * Math.sin(4 * D - Mp) + 0.010034 * Math.sin(3 * Mp) + 0.008548 * Math.sin(4 * D - 2 * Mp) - 0.007888 * Math.sin(2 * D + M - Mp)
      - 0.006766 * Math.sin(2 * D + M) - 0.005163 * Math.sin(D - Mp) + 0.004987 * Math.sin(D + M) + 0.004036 * Math.sin(2 * D - M + Mp);
    return norm(Lp + l);
  }
  var SIGNS = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'];
  function signOf(lon) { return SIGNS[Math.floor(norm(lon) / 30)]; }
  // The moon's sign now, and when she next changes sign (searched to the minute).
  function moonSign(date) {
    date = date || new Date();
    var lon = moonLongitude(date), idx = Math.floor(lon / 30);
    var lo = date.getTime(), hi = lo + 3 * 86400000;
    function idxAt(t) { return Math.floor(moonLongitude(new Date(t)) / 30); }
    for (var i = 0; i < 40; i++) { var mid = (lo + hi) / 2; if (idxAt(mid) === idx) lo = mid; else hi = mid; }
    return { sign: SIGNS[idx], degree: lon - idx * 30, next: SIGNS[(idx + 1) % 12], changesAt: new Date(hi) };
  }

  var CHALDEAN = ['Saturn', 'Jupiter', 'Mars', 'Sun', 'Venus', 'Mercury', 'Moon'];
  var DAY_RULERS = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn']; // Sunday first

  // 24 planetary hours for the planetary day that contains `now`.
  function planetaryHours(now, lat, lon) {
    var hasLoc = typeof lat === 'number' && typeof lon === 'number';
    function day(d) {
      if (hasLoc) { var s = sunTimes(d.getFullYear(), d.getMonth(), d.getDate(), lat, lon); if (s) return s; }
      var r = new Date(d); r.setHours(6, 0, 0, 0); var t = new Date(d); t.setHours(18, 0, 0, 0);
      return { sunrise: r, sunset: t, approx: true };
    }
    var d0 = new Date(now), today = day(d0);
    if (now < today.sunrise) { d0.setDate(d0.getDate() - 1); today = day(d0); } // before dawn belongs to yesterday
    var d1 = new Date(d0); d1.setDate(d1.getDate() + 1);
    var tomorrow = day(d1);
    var start = CHALDEAN.indexOf(DAY_RULERS[d0.getDay()]);
    var dayLen = (today.sunset - today.sunrise) / 12, nightLen = (tomorrow.sunrise - today.sunset) / 12;
    var hours = [];
    for (var i = 0; i < 24; i++) {
      var isDay = i < 12;
      var s = isDay ? today.sunrise.getTime() + i * dayLen : today.sunset.getTime() + (i - 12) * nightLen;
      var e = s + (isDay ? dayLen : nightLen);
      hours.push({ n: (i % 12) + 1, planet: CHALDEAN[(start + i) % 7], start: new Date(s), end: new Date(e),
        type: isDay ? 'day' : 'night', current: now.getTime() >= s && now.getTime() < e });
    }
    return { hours: hours, ruler: DAY_RULERS[d0.getDay()], sunrise: today.sunrise, sunset: today.sunset, approx: !!today.approx };
  }

  var api = { phaseTime: phaseTime, nextPhase: nextPhase, moonNow: moonNow, phasesInYear: phasesInYear,
    sunTimes: sunTimes, planetaryHours: planetaryHours, sunLongitude: sunLongitude, moonLongitude: moonLongitude, signOf: signOf, moonSign: moonSign, SIGNS: SIGNS, PHASES: PHASES, CHALDEAN: CHALDEAN, DAY_RULERS: DAY_RULERS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.GAstro = api;
})(typeof window !== 'undefined' ? window : globalThis);
