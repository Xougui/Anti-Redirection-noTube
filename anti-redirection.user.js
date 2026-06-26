// ==UserScript==
// @name         Anti-Redirection noTube
// @namespace    https://github.com/Xougui/Anti-Redirection-noTube
// @version      1.0.0
// @description  Bloque les popups, les redirections agressives et les fenêtres publicitaires tierces sur noTube et ses convertisseurs associés.
// @author       Xougui
// @include      *://*.notube.*/*
// @include      *://notube.*/*
// @run-at       document-start
// @grant        none
// @license      MIT
// @downloadURL  https://github.com/Xougui/Anti-Redirection-noTube/raw/refs/heads/master/anti-redirection-notube.user.js
// @updateURL    https://github.com/Xougui/Anti-Redirection-noTube/raw/refs/heads/master/anti-redirection-notube.user.js
// ==/UserScript==


(function () {
    'use strict';

    const TRUSTED_EXTERNAL = [
        'youtube.com',
        'youtu.be',
        'github.com',
        't.me',
        'discord.gg',
        'x.com',
        'notube.betteruptime.com'
    ];

    const NOTUBE_REGEX = /^([^\/]+\.)?notube\.[a-z0-9\-]+$/;

    const LOG_PREFIX = '%c[Anti-Redirection noTube Extension]';
    const STYLE_ALLOWED = 'color: #2ecc71; font-weight: bold;';
    const STYLE_BLOCKED = 'color: #e74c3c; font-weight: bold;';
    const STYLE_INFO = 'color: #3498db; font-weight: bold;';

    console.log(`${LOG_PREFIX}%c Script initialisé et actif sur ${window.location.hostname}`, STYLE_INFO, 'color: inherit;');

    const styleElement = document.createElement('style');
    styleElement.textContent = `
        /* Règles de suppression visuelle renforcées (insensibles aux surcharges d'affichage en ligne) */
        iframe[data-aa],
        #downloadModal,
        .modal,
        .creative[data-area="area3"],
        .creative[data-area="area3"] *,
        [data-area="area3"],
        [data-area="area3"] *,
        [data-onopen="0"],
        [data-onopen="0"] *,
        [data-onclose="0"],
        [data-onclose="0"] *,
        .D1BnW,
        .D1BnW *,
        [data-shb="1"],
        [data-shb="1"] * {
            display: none !important;
            visibility: hidden !important;
            opacity: 0 !important;
            pointer-events: none !important;
            position: absolute !important;
            left: -99999px !important;
            top: -99999px !important;
            width: 0px !important;
            height: 0px !important;
            transform: scale(0) !important;
            z-index: -99999 !important;
        }
    `;
    (document.head || document.documentElement).appendChild(styleElement);

    function isAllowed(url) {
        if (!url) return true;

        try {
            const parsedUrl = new URL(url, window.location.origin);
            const hostname = parsedUrl.hostname;
            const pathname = parsedUrl.pathname;

            const isAdPath = /^\/(p|p2|pop|click)(\/|$)/i.test(pathname);
            if (isAdPath) {
                return false;
            }

            const isMediaDownload = /\.(mp3|mp4|webm|m4a|wav|ogg)(\?.*)?$/i.test(pathname);
            if (isMediaDownload) {
                return true;
            }

            if (NOTUBE_REGEX.test(hostname)) return true;
            
            return TRUSTED_EXTERNAL.some(domain => hostname === domain || hostname.endsWith('.' + domain));
        } catch (e) {
            console.error(`${LOG_PREFIX} Erreur d'analyse pour l'URL : ${url}`, STYLE_BLOCKED, e);
            return false;
        }
    }

    const originalWindowOpen = window.open;
    window.open = function (url, target, features) {
        if (isAllowed(url)) {
            console.log(`${LOG_PREFIX} window.open() AUTORISÉ pour : ${url}`, STYLE_ALLOWED);
            return originalWindowOpen.apply(this, arguments);
        }

        console.warn(`${LOG_PREFIX} window.open() BLOQUÉ pour : ${url}`, STYLE_BLOCKED);
        
        return new Proxy({}, {
            get: (_, prop) => {
                if (prop === 'closed') return false;
                return function () { };
            }
        });
    };

    function destroyTopContainer(element) {
        const container = element.closest('[data-shb="1"]') || element.closest('.D1BnW') || element.closest('.creative') || element.closest('.wrapper') || element;
        if (container && container.parentNode && container !== document.body && container !== document.documentElement) {
            container.remove();
            return true;
        }
        return false;
    }

    function cleanAdElements() {
        try {
            let adsRemoved = false;

            document.querySelectorAll('iframe[data-aa], #downloadModal, .modal, .D1BnW, [data-shb="1"]').forEach(el => {
                el.remove();
                adsRemoved = true;
            });

            document.querySelectorAll('iframe').forEach(iframe => {
                try {
                    const srcdoc = iframe.getAttribute('srcdoc') || '';
                    const src = iframe.src || '';
                    if (
                        srcdoc.includes('cyou') || 
                        srcdoc.includes('creative') || 
                        srcdoc.includes('area3') || 
                        srcdoc.includes('data-onopen') ||
                        src.includes('cyou')
                    ) {
                        if (destroyTopContainer(iframe)) {
                            adsRemoved = true;
                            console.log(`${LOG_PREFIX} Iframe d'arnaque détectée (via srcdoc/src) et éradiquée.`, STYLE_BLOCKED);
                        }
                    }
                } catch (err) {
                }
            });

            document.querySelectorAll('img').forEach(img => {
                const src = img.src || '';
                if (src.includes('cyou') || src.includes('lp/i/df')) {
                    if (destroyTopContainer(img)) {
                        adsRemoved = true;
                        console.log(`${LOG_PREFIX} Arnaque détectée par l'URL d'image (.cyou) et complètement éradiquée.`, STYLE_BLOCKED);
                    }
                }
            });

            document.querySelectorAll('[data-onopen="0"], [data-onclose="0"], [data-area="area3"]').forEach(el => {
                if (destroyTopContainer(el)) {
                    adsRemoved = true;
                    console.log(`${LOG_PREFIX} Arnaque détectée par attributs comportementaux et détruite.`, STYLE_BLOCKED);
                }
            });

            document.querySelectorAll('div, p, h1, span').forEach(el => {
                if (el.textContent && 
                    (el.textContent.includes('Cliquez sur « Plus » pour continuer') || 
                     el.textContent.includes('Cliquez sur « Plus » pour continuer'))
                ) {
                    if (destroyTopContainer(el)) {
                        adsRemoved = true;
                        console.log(`${LOG_PREFIX} Arnaque détectée par analyse de contenu textuel et détruite.`, STYLE_BLOCKED);
                    }
                }
            });

            if (adsRemoved) {
                document.body.style.overflow = '';
                document.documentElement.style.overflow = '';
            }
        } catch (e) {
        }
    }

    const observer = new MutationObserver(() => {
        observer.disconnect();
        cleanAdElements();
        observer.observe(document.documentElement, { childList: true, subtree: true });
    });
    observer.observe(document.documentElement, { childList: true, subtree: true });

    setInterval(cleanAdElements, 500);

    cleanAdElements();

    document.addEventListener('click', function (e) {
        let target = e.target.closest('a');
        if (target && target.tagName === 'A') {
            const url = target.href;

            if (!isAllowed(url)) {
                console.warn(`${LOG_PREFIX} Clic sur lien BLOQUÉ vers : ${url}`, STYLE_BLOCKED);
                e.preventDefault();
                e.stopPropagation();
            } else {
                console.log(`${LOG_PREFIX} Clic sur lien AUTORISÉ vers : ${url}`, STYLE_ALLOWED);
            }
        }
    }, true);
})();