/*
 * adsConfig.js - সব অ্যাড সেটিং এক জায়গায়।
 * ডিফল্টে সব বন্ধ। চালু করার আগে README-এর "বাচ্চাদের অ্যাপে অ্যাড" অংশটি পড়ুন।
 */
(function () {
  'use strict';

  var ADS_CONFIG = {
    enabled: true,                  // মাস্টার সুইচ (সব অ্যাড বন্ধ করতে false)
    loadTimeoutMs: 10000,

    banner: {                       // মেনুর নিচে (গেমপ্লের সময় লুকানো)
      enabled: true, width: 728, height: 90,
      code: `<script>
  atOptions = {
    'key' : '269b21ae3c5e90f58ec7c54ae9fe0fce',
    'format' : 'iframe',
    'height' : 90,
    'width' : 728,
    'params' : {}
  };
<\/script>
<script data-cfasync="false" src="https://bicea.org/22/269b21ae3c5e90f58ec7c54ae9fe0fce"><\/script>`
    },
    native: {                       // লেভেল সিলেক্ট ও গেম ওভার কার্ডের ভেতরে
      enabled: true, height: 160, maxHeight: 300,
      code: `<script async fetchpriority="high" data-cfasync="false" src="https://bicea.org/21/007bf1487e7582f6ababba83061ffa33"><\/script>
<div id="container-007bf1487e7582f6ababba83061ffa33"></div>`
    },
    socialBar: {
      enabled: true,
      allowInNativeApp: true,       // APK-তে বন্ধ রাখতে false
      scriptSrc: 'https://bicea.org/14/cf83d313e8f3cdea59dac255e86a95ec'
    },
    popunder: {                     // ডিফল্টে বন্ধ
      enabled: false, cooldownMs: 5 * 60 * 1000, maxPerSession: 2,
      /* >>> ADSTERRA DIRECT LINK (Smartlink) URL <<<
         Popunder স্ক্রিপ্ট পেজের সব ক্লিক ধরে ফেলে, তখন কুলডাউন নিয়ন্ত্রণ করা যায় না।
         তাই এখানে Direct Link ব্যবহার করা হয়েছে। */
      directLink: ''
    }
  };

  var sessionPops = 0, lastPop = 0, socialLoaded = false;

  function isNative() {
    var c = window.Capacitor;
    return !!(c && c.isNativePlatform && c.isNativePlatform());
  }
  function slotOn(name) { return ADS_CONFIG.enabled && ADS_CONFIG[name].enabled; }

  function fallback(el) {
    el.innerHTML = '<div class="ad-fallback">⭐ Pixel Joy ⭐</div>';
  }

  /* চওড়া ব্যানার ছোট স্ক্রিনে আনুপাতিকভাবে ছোট করে দেখানো হয়। */
  function sizeBanner(el) {
    var c = ADS_CONFIG.banner, frame = el.querySelector('iframe');
    var k = Math.min(1, el.parentNode.clientWidth / c.width);
    el.style.width = Math.floor(c.width * k) + 'px';
    el.style.height = Math.floor(c.height * k) + 'px';
    if (!frame) return;
    frame.style.width = c.width + 'px';
    frame.style.height = c.height + 'px';
    frame.style.transformOrigin = '0 0';
    frame.style.transform = 'scale(' + k + ')';
  }
  window.addEventListener('resize', function () {
    var el = document.getElementById('banner');
    if (el && !el.hidden) sizeBanner(el);
  });

  /* ব্যানার/নেটিভ কোড আলাদা iframe-এ চলে, যাতে document.write গেম না ভাঙে
     এবং লোড না হলে ফলব্যাকই থাকে। অ্যাড স্ক্রিপ্টের cookie/storage লাগতে পারে,
     তাই allow-same-origin আছে; অর্থাৎ এটি নিরাপত্তা-দেয়াল নয়। */
  function mountFrame(name, el) {
    if (!el) return;
    var cfg = ADS_CONFIG[name];
    if (!slotOn(name)) { el.hidden = true; el.innerHTML = ''; return; }
    el.hidden = false;
    el.style.height = cfg.height + 'px';
    if (el.querySelector('iframe')) { if (name === 'banner') sizeBanner(el); return; }
    fallback(el);
    if (name === 'banner') sizeBanner(el);
    if (!cfg.code.trim() || !navigator.onLine) return;

    var frame = document.createElement('iframe');
    frame.title = 'বিজ্ঞাপন';
    frame.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox');
    frame.setAttribute('scrolling', 'no');
    frame.style.cssText = 'border:0;width:100%;height:100%;position:absolute;inset:0;visibility:hidden';
    frame.srcdoc = '<!doctype html><base target="_blank"><body style="margin:0;text-align:center">' +
      cfg.code +
      '<script>var n=0,t=setInterval(function(){' +
      'if(document.querySelector("iframe,img,a[href]")){parent.postMessage("pj-ad-ok","*");clearInterval(t)}' +
      'if(++n>20)clearInterval(t)},300)<\/script>';

    function onMsg(e) {
      if (e.source === frame.contentWindow && e.data === 'pj-ad-ok') {
        frame.style.visibility = 'visible';
        if (name === 'native') setTimeout(function () {
          try {
            var h = frame.contentDocument.body.scrollHeight;
            el.style.height = Math.min(cfg.maxHeight, Math.max(50, h)) + 'px';
          } catch (err) {}
        }, 800);
        done();
      }
    }
    function done() { window.removeEventListener('message', onMsg); clearTimeout(timer); }
    var timer = setTimeout(function () { done(); frame.remove(); }, ADS_CONFIG.loadTimeoutMs);
    window.addEventListener('message', onMsg);
    el.appendChild(frame);
    if (name === 'banner') sizeBanner(el);
  }

  function initSocialBar() {
    var c = ADS_CONFIG.socialBar;
    if (socialLoaded || !slotOn('socialBar') || !c.scriptSrc || !navigator.onLine) return;
    if (isNative() && !c.allowInNativeApp) return;
    var s = document.createElement('script');
    s.setAttribute('data-cfasync', 'false');
    s.src = c.scriptSrc; s.async = true;
    s.onerror = function () { s.remove(); socialLoaded = false; };
    document.body.appendChild(s);
    socialLoaded = true;
  }

  /* শুধু সরাসরি ইউজার ক্লিক থেকে ডাকতে হবে। */
  function maybePopunder() {
    var c = ADS_CONFIG.popunder, now = Date.now();
    if (!slotOn('popunder') || !c.directLink || !navigator.onLine) return false;
    if (sessionPops >= c.maxPerSession) return false;
    try { lastPop = Math.max(lastPop, +localStorage.getItem('pj_lastPop') || 0); } catch (e) {}
    if (now - lastPop < c.cooldownMs) return false;
    lastPop = now; sessionPops++;
    try { localStorage.setItem('pj_lastPop', String(now)); } catch (e) {}
    window.open(c.directLink, '_blank', 'noopener');
    return true;
  }

  window.Ads = {
    config: ADS_CONFIG,
    showBanner: function (el) { mountFrame('banner', el); },
    showNative: function (el) { mountFrame('native', el); },
    initSocialBar: initSocialBar,
    maybePopunder: maybePopunder
  };
})();
