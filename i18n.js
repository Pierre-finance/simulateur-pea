'use strict';
/* ─────────────────────────────────────────────────────────────
   i18n.js — Le simulateur en plusieurs langues

   Le français est la langue du code : chaque texte français est sa propre
   clé. En français, rien n'est chargé ni remplacé — la page reste
   exactement ce qu'elle était. Dans une autre langue, langues/<code>.js est
   chargé avant le premier rendu (PEA_I18N.pret) et fournit le dictionnaire
   « texte français → traduction ».

   • Texte figé de la page : traduit au démarrage par appliquer() — chaque
     morceau de texte entre deux balises, et les attributs title,
     placeholder, aria-label et alt. Un élément marqué data-i18n-bloc est
     traduit d'un seul tenant, ses <strong>/<em>/<br> compris (une phrase
     coupée par une mise en gras ne se traduit pas morceau par morceau).
   • Textes produits par le code : tr('texte {param}', { param }) ; pluriels
     par trn(n, 'un an', '{n} ans') — chaque langue a ses propres formes
     (Intl.PluralRules : one, few, many, other…).
   • Nombres, montants, pourcentages et dates : PEA_I18N.locale, que
     simulation.js utilise pour ses fonctions de formatage.

   Langue retenue : ?lang=xx, sinon le dernier choix (localStorage
   pea_langue), sinon celle du navigateur si elle est proposée, sinon le
   français. Changer de langue enregistre le choix et recharge la page.
   L'arabe s'écrit de droite à gauche (dir="rtl"), avec des chiffres
   latins ; les graphiques gardent l'axe du temps de gauche à droite.

   Un texte absent du dictionnaire reste en français : jamais de clé brute à
   l'écran. Le test tests/i18n.test.js vérifie que chaque langue proposée a
   toutes les clés (tests/i18n-cles.js les extrait), avec les mêmes
   {paramètres}. Ce fichier n'a aucune dépendance : le simulateur reste
   autonome sur GitHub Pages.
───────────────────────────────────────────────────────────── */
const PEA_I18N = (() => {

  /* Langues proposées, dans l'ordre du menu. Une langue n'entre dans cette
     liste qu'une fois son fichier complet (le test le vérifie). */
  const LANGUES = [
    { code: 'fr', nom: 'Français', locale: 'fr-FR' },
    { code: 'en', nom: 'English',    locale: 'en-GB' },
    { code: 'es', nom: 'Español',    locale: 'es-ES' },
    { code: 'de', nom: 'Deutsch',    locale: 'de-DE' },
    { code: 'it', nom: 'Italiano',   locale: 'it-IT' },
    { code: 'pt', nom: 'Português',  locale: 'pt-PT' },
    { code: 'nl', nom: 'Nederlands', locale: 'nl-NL' },
    { code: 'pl', nom: 'Polski',     locale: 'pl-PL' },
    { code: 'tr', nom: 'Türkçe',     locale: 'tr-TR' },
    { code: 'ru', nom: 'Русский',    locale: 'ru-RU' },
    { code: 'zh', nom: '中文',        locale: 'zh-CN' },
    { code: 'ja', nom: '日本語',      locale: 'ja-JP' },
    /* Droite à gauche ; chiffres latins (« -u-nu-latn ») plutôt qu'arabes
       orientaux, ceux des montants et des graphiques */
    { code: 'ar', nom: 'العربية',     locale: 'ar-u-nu-latn', dir: 'rtl' },
    /* Persan : calendrier grégorien imposé (« -u-ca-gregory ») — sinon les
       dates et les mois suivraient le calendrier iranien, et janvier
       deviendrait « dey » dans la grille des mois */
    { code: 'fa', nom: 'فارسی',       locale: 'fa-u-ca-gregory-nu-latn', dir: 'rtl' },
  ];

  const CLE_STOCKAGE = 'pea_langue';
  const parCode = new Map(LANGUES.map(l => [l.code, l]));

  function choisir() {
    try {
      const demandee = new URLSearchParams(location.search).get('lang');
      if (demandee && parCode.has(demandee)) {
        try { localStorage.setItem(CLE_STOCKAGE, demandee); } catch (_) { /* navigation privée */ }
        return demandee;
      }
      const retenue = localStorage.getItem(CLE_STOCKAGE);
      if (retenue && parCode.has(retenue)) return retenue;
    } catch (_) { /* stockage indisponible : on suit le navigateur */ }
    const preferees = (typeof navigator !== 'undefined' && (navigator.languages || [navigator.language])) || [];
    for (const l of preferees) {
      const code = String(l || '').slice(0, 2).toLowerCase();
      if (parCode.has(code)) return code;
    }
    return 'fr';
  }

  const langue = choisir();
  const info = parCode.get(langue);
  const locale = info.locale;
  const dir = info.dir || 'ltr';
  let dico = null;

  /* La page prend tout de suite sa langue et son sens d'écriture : pas de
     bascule visible une fois le contenu affiché. */
  if (typeof document !== 'undefined') {
    document.documentElement.lang = langue;
    document.documentElement.dir = dir;
  }

  /* Dictionnaire de la langue, chargé à côté de ce fichier. En cas d'échec
     (hors ligne, fichier absent), la page s'affiche en français. */
  const ici = typeof document !== 'undefined' && document.currentScript ? document.currentScript.src : null;
  const pret = new Promise(resolve => {
    if (langue === 'fr' || !ici) { resolve(); return; }
    const s = document.createElement('script');
    s.src = new URL(`langues/${langue}.js`, ici).href;
    s.onload = s.onerror = () => resolve();
    document.head.appendChild(s);
  });

  /** Appelé par un fichier de langue : PEA_I18N.enregistrer('en', { … }). */
  function enregistrer(code, dictionnaire) {
    if (code === langue) dico = dictionnaire;
  }

  /* Remplit les {paramètres} d'un texte */
  function remplir(texte, params) {
    if (!params) return texte;
    return texte.replace(/\{(\w+)\}/g, (m, k) => (Object.prototype.hasOwnProperty.call(params, k) ? params[k] : m));
  }

  /** Texte traduit (ou le français, faute de traduction), paramètres remplis. */
  function tr(fr, params) {
    const v = dico && typeof dico[fr] === 'string' ? dico[fr] : fr;
    return remplir(v, params);
  }

  /** Pluriel : en français, 0 et 1 prennent le singulier ; ailleurs, la
      forme que la langue demande pour n. {n} vaut n s'il n'est pas fourni. */
  function trn(n, un, plusieurs, params) {
    const p = Object.assign({ n }, params);
    const e = dico ? dico[plusieurs] : null;
    if (e == null) return remplir(Math.abs(n) >= 2 ? plusieurs : un, p);
    if (typeof e === 'string') return remplir(e, p);
    let forme = 'other';
    try { forme = new Intl.PluralRules(locale).select(n); } catch (_) { /* moteur ancien */ }
    return remplir(e[forme] || e.other, p);
  }

  /* ── Texte figé de la page ── */

  /* Même normalisation que tests/i18n-cles.js : espaces (pas les espaces
     insécables) regroupés, bords retirés. */
  const normaliser = s => String(s).replace(/[ \t\n\r]+/g, ' ').replace(/^ | $/g, '');
  const ATTRIBUTS = ['title', 'placeholder', 'aria-label', 'alt'];

  function cleBloc(el) {
    let s = '';
    for (const n of el.childNodes) {
      if (n.nodeType === 3) s += n.nodeValue;
      else if (n.nodeType === 1) {
        const balise = n.tagName.toLowerCase();
        s += balise === 'br' ? '<br>' : `<${balise}>${cleBloc(n)}</${balise}>`;
      }
    }
    return normaliser(s);
  }

  function traduireNoeud(el) {
    for (const n of Array.from(el.childNodes)) {
      if (n.nodeType === 3) {
        const brut = n.nodeValue, cle = normaliser(brut);
        if (cle && typeof dico[cle] === 'string') {
          n.nodeValue = brut.match(/^[ \t\n\r]*/)[0] + dico[cle] + brut.match(/[ \t\n\r]*$/)[0];
        }
      } else if (n.nodeType === 1 && n.tagName !== 'SCRIPT' && n.tagName !== 'STYLE') {
        for (const a of ATTRIBUTS) {
          if (!n.hasAttribute(a)) continue;
          const cle = normaliser(n.getAttribute(a));
          if (typeof dico[cle] === 'string') n.setAttribute(a, dico[cle]);
        }
        if (n.hasAttribute('data-i18n-bloc')) {
          const cle = cleBloc(n);
          if (typeof dico[cle] === 'string') n.innerHTML = dico[cle];
        } else {
          traduireNoeud(n);
        }
      }
    }
  }

  /** Traduit le texte figé de la page (une fois, avant le premier rendu). */
  function appliquer() {
    if (!dico || typeof document === 'undefined') return;
    traduireNoeud(document.documentElement);
    const meta = document.querySelector('meta[name="description"]');
    if (meta) meta.setAttribute('content', tr(normaliser(meta.getAttribute('content') || '')));
  }

  /** Menu des langues : un <select> rempli avec les noms dans leur langue. */
  function menu(select) {
    if (!select) return;
    if (LANGUES.length < 2) { select.hidden = true; return; }
    select.innerHTML = LANGUES.map(l =>
      `<option value="${l.code}" lang="${l.code}"${l.code === langue ? ' selected' : ''}>${l.nom}</option>`).join('');
    select.addEventListener('change', () => changer(select.value));
  }

  /** Enregistre la langue choisie et recharge la page dans cette langue. */
  function changer(code) {
    if (!parCode.has(code) || code === langue) return;
    try { localStorage.setItem(CLE_STOCKAGE, code); } catch (_) { /* navigation privée : l'adresse suffit */ }
    /* La langue va aussi dans l'adresse : le choix tient sans stockage, et
       un lien partagé s'ouvre dans la même langue. */
    const adresse = new URL(location.href);
    adresse.searchParams.set('lang', code);
    location.replace(adresse.href);
  }

  return { LANGUES, langue, locale, dir, pret, enregistrer, tr, trn, appliquer, menu, changer, normaliser };
})();

/* Raccourcis pour le code de la page */
const tr  = PEA_I18N.tr;
const trn = PEA_I18N.trn;
