(() => {
  'use strict';

  const toggle = document.querySelector('#toggle');
  const nav = document.querySelector('#nav');

  if (toggle && nav) {
    const setMenu = (open) => {
      toggle.setAttribute('aria-expanded', String(open));
      nav.classList.toggle('open', open);
    };

    setMenu(false);
    toggle.addEventListener('click', () => {
      setMenu(toggle.getAttribute('aria-expanded') !== 'true');
    });
    nav.addEventListener('click', (event) => {
      if (event.target.closest('a')) setMenu(false);
    });
    document.addEventListener('click', (event) => {
      if (!nav.contains(event.target) && !toggle.contains(event.target)) setMenu(false);
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
        setMenu(false);
        toggle.focus();
      }
    });
  }

  const cinema = document.querySelector('#cinema');
  const video = cinema?.querySelector('video');
  const fermer = document.querySelector('#fermer');
  const players = [...document.querySelectorAll('.story video')];
  function pauseStories(except) {
    for (const player of players) if (player !== except && !player.paused) player.pause();
  }

  // Les témoignages se lisent sur place. Un seul peut être entendu à la fois.
  const visibility = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting && entry.target !== document.fullscreenElement) entry.target.pause();
    }
  });
  for (const player of players) {
    const start = player.parentElement.querySelector('.story-start');
    function restore() {
      const focused = document.activeElement === player;
      player.hidden = true;
      start.hidden = false;
      if (focused) start.focus({ preventScroll: true });
    }
    start.addEventListener('click', () => {
      pauseStories(player);
      player.hidden = false;
      start.hidden = true;
      if (player.ended) player.currentTime = 0;
      player.play().catch(() => {
        if (player.error) restore();
      });
      player.focus({ preventScroll: true });
    });
    player.addEventListener('play', () => pauseStories(player));
    player.addEventListener('ended', restore);
    visibility.observe(player);
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pauseStories();
  });

  if (cinema && video) {
    const stopFilm = () => {
      video.pause();
      video.removeAttribute('src');
      video.load();
    };
    const closeCinema = () => {
      stopFilm();
      if (cinema.open) cinema.close();
    };

    document.querySelector('.watch').addEventListener('click', () => {
      pauseStories();
      video.src = 'assets/haut-de-page.mp4';
      if (!cinema.open) cinema.showModal();
      video.play().catch(() => {});
    });
    fermer?.addEventListener('click', closeCinema);
    cinema.addEventListener('cancel', (event) => {
      event.preventDefault();
      closeCinema();
    });
    cinema.addEventListener('close', () => {
      if (!cinema.open) stopFilm();
    });
    cinema.addEventListener('click', (event) => {
      if (event.target !== cinema) return;
      const bounds = cinema.getBoundingClientRect();
      if (event.clientX < bounds.left || event.clientX > bounds.right ||
          event.clientY < bounds.top || event.clientY > bounds.bottom) {
        closeCinema();
      }
    });
  }

  // La molette, le tactile et les boutons parcourent les mêmes écrans.
  const produit = document.querySelector('#produit');
  const path = produit.querySelector('.product-path');
  const stage = path.querySelector('.product');
  const demo = stage.querySelector('#demo');
  const tabs = [...stage.querySelectorAll('[data-view]')];
  const slides = [...stage.querySelectorAll('[data-image]')];
  const notes = [...stage.querySelectorAll('.tour-note strong,.tour-note span span,.tour-check strong')];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const mobile = matchMedia('(max-width:760px)');
  const landscape = matchMedia('(min-width:540px) and (max-width:960px) and (max-height:520px) and (orientation:landscape)');
  const descriptions = stage.querySelector('.tour-slides');
  const footer = stage.querySelector('.tour-bottom');
  const controls = stage.querySelector('.tour-copy');
  let selected = -1, offset = 0, travel = 0, frame;
  slides.forEach(slide => { new Image().src = slide.dataset.image; });

  function select(index) {
    if (selected === index) return;
    const slide = slides[index];
    const direction = index > selected ? 1 : -1;
    selected = index;
    produit.dataset.current = tabs[index].dataset.view;
    tabs.forEach((tab, i) => {
      tab.setAttribute('aria-pressed', i === index);
      tab.classList.toggle('past', i < index);
      slides[i].setAttribute('aria-hidden', i !== index);
    });
    demo.src = slide.dataset.image;
    demo.alt = slide.dataset.caption;
    slide.dataset.note.split('|').forEach((value,i) => { notes[i].textContent = value; });
    if (reduced.matches) return;
    if (mobile.matches) {
      // Même emplacement pour le téléphone, même direction pour la légende.
      for (const el of [demo, slide]) {
        el.getAnimations().forEach(a => a.cancel());
        el.animate([{opacity:.55,transform:'translateX(' + direction*12 + 'px)'},{opacity:1,transform:'none'}],
          {duration:255,easing:'cubic-bezier(.2,.8,.2,1)'});
      }
      return;
    }
    [demo, slide, ...stage.querySelectorAll('.tour-note,.tour-check')].forEach((el,i) => {
      el.getAnimations().forEach(a => a.cancel());
      el.animate([{opacity:0.3,transform:'translateY(' + 18*direction + 'px)'},{opacity:1,transform:'none'}],
        {duration:420,delay:i*40,easing:'cubic-bezier(.16,.8,.25,1)',fill:'backwards'});
    });
  }

  function sync() {
    frame = null;
    if (!travel) return;
    const raw = (offset - path.getBoundingClientRect().top) / travel;
    const position = Math.min(1, Math.max(0, raw)) * tabs.length;
    const index = Math.min(tabs.length-1, Math.floor(position));
    select(index);
    if (mobile.matches) stage.style.setProperty('--read', (100*(position-index)).toFixed(1)+'%');
  }
  function setup() {
    // Réserver la place du texte le plus long et des commandes, même si les polices changent.
    if (mobile.matches && !landscape.matches) {
      if (descriptions.parentElement !== stage) stage.prepend(descriptions);
      const gap = parseFloat(getComputedStyle(stage).rowGap);
      const reserved = descriptions.offsetHeight + controls.offsetHeight + 2*gap;
      stage.style.setProperty('--art-top', descriptions.offsetHeight + gap + 'px');
      stage.style.setProperty('--art-height', 'clamp(254px, 100svh - ' + (reserved + 42) + 'px, min(580px, 144vw))');
    } else if (descriptions.parentElement !== controls) {
      controls.insertBefore(descriptions, footer);
    }
    const room = window.innerHeight - stage.offsetHeight;
    // Sur mobile, la barre du navigateur peut se replier au milieu du geste.
    offset = Math.max(0, Math.min(mobile.matches ? 38 : Infinity, Math.floor(room/2)));
    const pin = room >= 0 && !reduced.matches;
    path.classList.toggle('is-pinned', pin);
    path.style.setProperty('--pin-top', offset + 'px');
    travel = pin ? path.offsetHeight - stage.offsetHeight : 0;
    if (!travel) stage.style.removeProperty('--read');
    sync();
  }
  function jump(index) {
    const next = (index + tabs.length) % tabs.length;
    select(next);
    if (!travel) return;
    const delta = path.getBoundingClientRect().top - offset + (next+.5)*travel/tabs.length;
    window.scrollBy({top:delta,behavior:'instant'});
  }
  tabs.forEach((button,i) => button.addEventListener('click', () => jump(i)));
  stage.querySelectorAll('.tour-arrows button').forEach((button,i) => {
    button.addEventListener('click', () => jump(selected + (i ? 1 : -1)));
  });
  stage.addEventListener('keydown', e => {
    if (!['ArrowLeft','ArrowRight'].includes(e.key)) return;
    e.preventDefault();
    jump(selected + (e.key === 'ArrowLeft' ? -1 : 1));
    tabs[selected].focus({preventScroll:true});
  });
  let touchStart;
  stage.addEventListener('touchcancel', () => { touchStart = null; }, {passive:true});
  stage.addEventListener('touchstart', e => { touchStart = e.touches.length === 1 ? e.touches[0] : null; }, {passive:true});
  stage.addEventListener('touchend', e => {
    if (!touchStart) return;
    const dx = e.changedTouches[0].clientX - touchStart.clientX;
    const dy = e.changedTouches[0].clientY - touchStart.clientY;
    if (Math.abs(dx) > Math.max(45, Math.abs(dy)*1.5)) {
      if (e.cancelable) e.preventDefault();
      jump(selected + (dx < 0 ? 1 : -1));
    }
    touchStart = null;
  }, {passive:false});
  select(0);
  setup();
  const tourSize = new ResizeObserver(setup);
  [stage, descriptions, controls].forEach(el => tourSize.observe(el));
  window.addEventListener('resize', setup, {passive:true});
  window.addEventListener('pageshow', setup);
  reduced.addEventListener('change', setup);
  window.addEventListener('scroll', () => {
    if (!frame && travel) frame = requestAnimationFrame(sync);
  }, {passive:true});

  // Chaque étape conserve ses propres cartes. Le défilement tactile reste natif.
  const tools = produit.querySelector('#outils');
  const ages = [...tools.querySelectorAll('.life button')];
  const sets = ages.map(button => document.getElementById(button.getAttribute('aria-controls')));
  const navigation = tools.querySelector('.tools-nav');
  const [back, forward] = navigation.querySelectorAll('button');
  const progress = navigation.querySelector('.tools-progress span');
  let rail = sets.find(set => !set.hidden);

  function measureRail() {
    const max = rail.scrollWidth - rail.clientWidth;
    navigation.hidden = max <= 1;
    back.disabled = rail.scrollLeft <= 1;
    forward.disabled = rail.scrollLeft >= max - 1;
    const visible = (rail.clientWidth + Math.max(0, rail.scrollLeft)) / rail.scrollWidth;
    progress.style.transform = 'scaleX(' + Math.min(1, visible) + ')';
  }
  function moveCard(direction) {
    // La dernière carte peut être alignée à droite, avec un décalage fractionnaire.
    const left = rail.getBoundingClientRect().left;
    const offsets = Array.from(rail.children, card => card.getBoundingClientRect().left - left);
    if (direction < 0) offsets.reverse();
    const distance = offsets.find(offset => direction * offset > 2);
    if (distance !== undefined) {
      rail.scrollBy({left:distance, behavior:reduced.matches ? 'instant' : 'smooth'});
    }
  }
  back.addEventListener('click', () => moveCard(-1));
  forward.addEventListener('click', () => moveCard(1));
  function expandTool(card, expanded) {
    const text = card.querySelector('.tool-text');
    const before = text.offsetHeight;
    card.setAttribute('aria-expanded', expanded);
    card.querySelector('.tool-detail').hidden = !expanded;
    if (!reduced.matches) {
      text.animate([{transform:'translateY('+ (text.offsetHeight - before) +'px)'},{transform:'none'}],
        {duration:280,easing:'cubic-bezier(.2,.8,.25,1)'});
    }
  }
  function closeTools() {
    rail.querySelectorAll('[aria-expanded=true]').forEach(card => expandTool(card, false));
  }
  tools.addEventListener('keydown', e => {
    if (e.key === 'Escape') closeTools();
    if (!e.target.matches('.tool-card') || !['ArrowRight','ArrowLeft'].includes(e.key)) return;
    e.preventDefault();
    const next = e.key === 'ArrowRight' ? e.target.nextElementSibling : e.target.previousElementSibling;
    if (next) next.focus();
  });
  sets.forEach(set => {
    set.addEventListener('scroll', measureRail, {passive:true});
    set.addEventListener('click', e => {
      const card = e.target.closest('.tool-card');
      if (!card) return;
      const expand = card.getAttribute('aria-expanded') === 'false';
      closeTools();
      if (expand) {
        const bounds = rail.getBoundingClientRect();
        const rect = card.getBoundingClientRect();
        if (rect.left < bounds.left - 1 || rect.right > bounds.right + 1) {
          rail.scrollBy({left:rect.left - bounds.left,behavior:reduced.matches ? 'instant' : 'smooth'});
        }
        expandTool(card, true);
      }
    });
  });
  ages.forEach((button,i) => button.addEventListener('click', () => {
    if (rail === sets[i]) return;
    closeTools();
    rail = sets[i];
    ages.forEach((age,j) => {
      age.setAttribute('aria-pressed', i === j);
      sets[j].hidden = i !== j;
    });
    rail.scrollLeft = 0;
    measureRail();
    if (!reduced.matches) rail.animate([{opacity:.5,transform:'translateY(8px)'},{opacity:1,transform:'none'}],{duration:280});
  }));
  const railSize = new ResizeObserver(measureRail);
  railSize.observe(tools.querySelector('.tool-sets'));
  measureRail();

  const tarifs = document.querySelector('#tarifs');
  const choix = document.querySelector('#choix');
  const apres = document.querySelector('#apres');
  // These IDs and amounts are also used by the public Poomli checkout.
  const plans = {
    annuel: '59,99 € par an',
    semestriel: '44,99 € tous les 6 mois',
    mensuel: '9,99 € par mois',
  };

  if (tarifs) {
    const radios = [...tarifs.querySelectorAll('input[type="radio"][name="plan"]')];
    const updatePlan = (radio) => {
      if (!radio || !Object.hasOwn(plans, radio.value)) return;
      if (choix) choix.href = `https://poomli.fr/checkout/calendrier?plan=${radio.value}`;
      if (apres) apres.textContent = `Après les 7 jours gratuits, ${plans[radio.value]}.`;
    };
    radios.forEach((radio) => {
      radio.addEventListener('change', () => {
        if (radio.checked) updatePlan(radio);
      });
    });
    updatePlan(radios.find((radio) => radio.checked));
  }
})();

// The decorative loop stays silent, including after the full demo is closed.
(() => {
  const film = document.querySelector('#ambiance');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let visible = true;
  const refresh = () => {
    if (visible && !document.hidden && !reduce.matches && !navigator.connection?.saveData && !document.querySelector('dialog[open]')) {
      film.muted = true;
      film.play().catch(() => {});
    } else film.pause();
  };
  const portrait = matchMedia('(max-width:760px) and (orientation:portrait)');
  function frameFilm() {
    const base = portrait.matches ? 'assets/poomli-portrait' : 'assets/poomli-hero';
    film.poster = base + '.jpg';
    film.src = base + '.mp4';
    refresh();
  }
  portrait.addEventListener('change', frameFilm);
  frameFilm();
  reduce.addEventListener('change', refresh);
  document.addEventListener('visibilitychange', refresh);
  document.querySelectorAll('dialog').forEach(el => new MutationObserver(refresh).observe(el, { attributes: true, attributeFilter: ['open'] }));
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; refresh(); }).observe(film);
  refresh();
})();

(() => {
  const lightbox = document.querySelector('#zoom-app');
  function enlarge(img) {
    const preview = lightbox.querySelector('img');
    preview.src = img.src;
    preview.alt = img.alt;
    lightbox.showModal();
  }
  document.querySelector('.tour-art').onclick = () => enlarge(document.querySelector('#demo'));
  document.querySelector('.letter-open').onclick = () => enlarge(document.querySelector('.letter-phone'));
  lightbox.querySelector('button').onclick = () => lightbox.close();
  lightbox.onclick = e => {if (e.target === lightbox) lightbox.close();};
})();

(() => {
  'use strict';
  const widget = document.getElementById('poom-widget');
  if (!widget || widget.dataset.poomReady) return;
  widget.dataset.poomReady = 'true';
  const launcher = document.getElementById('poom-open');
  const panel = document.getElementById('poom-panel');
  const content = document.getElementById('poom-content');
  const closeButton = document.getElementById('poom-close');
  const home = content.innerHTML;
  const paths = {
    pregnant: { title: 'Une étape à la fois, on s’organise.', text: 'Choisis ce qui te serait le plus utile aujourd’hui.', choices: [['Préparer mes démarches', 'paperwork'], ['Préparer ma valise', 'suitcase'], ['Découvrir Poomli', '#produit'], ['Comparer les formules', '#tarifs']] },
    project: { title: 'Ton projet, à ton rythme.', text: 'Tu peux déjà rassembler tes questions et découvrir les outils qui t’aideront à organiser la suite.', choices: [['Faire une première liste', 'projectlist'], ['Explorer les ressources', '#ressources'], ['Comprendre Poomli', '#produit'], ['Mes questions sur les offres', '#faq']] },
    birth: { title: 'Bienvenue dans ce nouveau chapitre !', text: 'Pour alléger le quotidien, commençons par une petite chose concrète.', choices: [['Organiser les premiers jours', 'firstdays'], ['Garder les souvenirs de bébé', 'memories'], ['Retrouver les ressources', '#ressources'], ['Lire les retours des parents', '#avis']] },
    gift: { title: 'Une attention utile pour les futurs parents.', text: 'Tu peux offrir Poomli ou découvrir ses outils. Les détails et conditions sont indiqués sur chaque page.', choices: [['Découvrir le cadeau Poomli', 'https://poomli.fr/offrir'], ['Voir les formules', '#tarifs'], ['Les cartes étape bébé', 'https://poomli.fr/carte-etape'], ['Lire les avis des parents', '#avis']] },
    paperwork: { title: 'Un point de départ pour tes démarches', text: 'Regroupe tes documents au même endroit, note les échéances communiquées par les organismes et garde une liste de questions pour tes rendez-vous. Le classeur maternité peut t’aider à tout retrouver.', choices: [['Découvrir le classeur maternité', 'https://poomli.fr/classeur-maternite'], ['Explorer les ressources', '#ressources']] },
    suitcase: { title: 'Ta valise, sans tout préparer d’un coup', text: 'Commence par la liste fournie par ta maternité, puis répartis tes affaires et celles de bébé dans des pochettes. Vérifie avec l’établissement ce qui est déjà fourni.', choices: [['Voir la liste valise maternité', 'https://poomli.fr/valise-maternite'], ['Découvrir les outils Poomli', '#produit']] },
    projectlist: { title: 'Une première liste toute simple', text: 'Note tes questions, les sujets pratiques que tu souhaites anticiper et les personnes avec qui tu aimerais en parler. Pour toute question de santé ou de fertilité, adresse-toi à un professionnel de santé.', choices: [['Découvrir les ressources', '#ressources'], ['Voir comment Poomli t’accompagne', '#produit']] },
    firstdays: { title: 'Alléger ton organisation', text: 'Commence par ranger les documents de naissance, noter les démarches à vérifier auprès des organismes ou préparer une liste d’aide concrète à partager avec tes proches. Pour ta santé ou celle de bébé, contacte un professionnel de santé.', choices: [['Découvrir le classeur maternité', 'https://poomli.fr/classeur-maternite'], ['Explorer les ressources', '#ressources']] },
    memories: { title: 'Garder une trace, à ton rythme', text: 'Une photo, quelques mots ou une date. Choisis ce qui te fait plaisir. Les cartes étape bébé peuvent t’aider à conserver ces petits souvenirs.', choices: [['Découvrir les cartes étape', 'https://poomli.fr/carte-etape'], ['Découvrir Poomli', '#produit']] }
  };
  const history = [];
  function show(key, remember = true) {
    if (!paths[key]) return;
    if (remember) history.push(key);
    const item = paths[key];
    content.replaceChildren();
    const title = document.createElement('h3');
    title.className = 'poom-answer-title';
    title.tabIndex = -1;
    title.textContent = item.title;
    const text = document.createElement('p');
    text.className = 'poom-bubble';
    text.textContent = item.text;
    const choices = document.createElement('div');
    choices.className = 'poom-choices';
    choices.setAttribute('aria-label', 'Pour continuer');
    item.choices.forEach(([label, target]) => {
      const local = Object.hasOwn(paths, target);
      const choice = document.createElement(local ? 'button' : 'a');
      choice.textContent = label;
      if (local) { choice.type = 'button'; choice.dataset.poomPath = target; }
      else { choice.href = target; if (target.startsWith('#')) choice.dataset.poomAnchor = 'true'; }
      choices.append(choice);
    });
    const back = document.createElement('button');
    back.type = 'button';
    back.className = 'poom-back';
    back.dataset.poomBack = 'true';
    back.textContent = history.length > 1 ? '← Retour' : '← Changer de parcours';
    content.append(title, text, choices, back);
    content.scrollTop = 0;
    title.focus({ preventScroll: true });
  }
  function reset() { history.length = 0; content.innerHTML = home; content.scrollTop = 0; }
  function close(restoreFocus = true) {
    panel.hidden = true;
    launcher.hidden = false;
    launcher.setAttribute('aria-expanded', 'false');
    if (restoreFocus) launcher.focus({ preventScroll: true });
  }
  launcher.addEventListener('click', () => {
    panel.hidden = false;
    launcher.hidden = true;
    launcher.setAttribute('aria-expanded', 'true');
    closeButton.focus({ preventScroll: true });
  });
  closeButton.addEventListener('click', () => close());
  content.addEventListener('click', event => {
    const action = event.target.closest('button, a');
    if (!action) return;
    if (action.dataset.poomPath) show(action.dataset.poomPath);
    else if (action.dataset.poomBack) {
      history.pop();
      if (history.length) show(history[history.length - 1], false);
      else { reset(); content.querySelector('button').focus({ preventScroll: true }); }
    } else if (action.dataset.poomAnchor) {
      const target = document.getElementById(action.hash.slice(1));
      close(false);
      if (target) { target.setAttribute('tabindex', '-1'); target.focus({ preventScroll: true }); }
    }
  });
  document.addEventListener('pointerdown', event => {
    if (!panel.hidden && !widget.contains(event.target)) close(false);
  });
  document.addEventListener('keydown', event => {
    if (panel.hidden) return;
    if (event.key === 'Escape') { event.preventDefault(); close(); }
    // This non-modal dialog lets Tab continue to the page naturally.
  });
})();

// Les avis restent lisibles en entier sans JavaScript.
(() => {
  const section = document.querySelector('#avis-google');
  const track = section.querySelector('.review-track');
  const prev = section.querySelector('.review-prev');
  const next = section.querySelector('.review-next');
  const thumb = section.querySelector('.review-progress > div');
  const dialog = document.querySelector('#review-detail');
  const cards = [...track.children];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  track.classList.add('ready');

  function update() {
    const max = track.scrollWidth - track.clientWidth;
    const x = Math.max(0, Math.min(max, track.scrollLeft));
    prev.disabled = x < 1;
    next.disabled = x >= max - 1;
    thumb.style.width = (100 * track.clientWidth / track.scrollWidth) + '%';
    thumb.style.transform = 'translateX(' + (100 * x / track.clientWidth) + '%)';
  }
  function measure() {
    for (const card of cards) {
      const quote = card.querySelector('blockquote');
      card.querySelector('button').hidden = quote.scrollHeight <= quote.clientHeight + 1;
    }
    update();
  }
  function move(direction) {
    const points = cards.map(c => c.offsetLeft);
    const x = track.scrollLeft;
    const target = direction > 0 ? points.find(p => p > x + 2) : points.reverse().find(p => p < x - 2);
    track.scrollTo({ left: target ?? (direction > 0 ? track.scrollWidth : 0), behavior: reduce.matches ? 'instant' : 'smooth' });
  }
  prev.addEventListener('click', () => move(-1));
  next.addEventListener('click', () => move(1));
  track.addEventListener('scroll', update, { passive: true });
  track.addEventListener('keydown', e => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    move(e.key === 'ArrowLeft' ? -1 : 1);
  });
  track.addEventListener('click', e => {
    const card = e.target.closest('.review-more')?.closest('article');
    if (!card) return;
    dialog.querySelector('h3').textContent = card.querySelector('.review-author').textContent;
    dialog.querySelector('blockquote').textContent = card.querySelector('blockquote').textContent;
    dialog.showModal();
    dialog.scrollTop = 0;
  });
  dialog.querySelector('button').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
  new ResizeObserver(measure).observe(track);
  document.fonts.ready.then(measure);
  measure();
})();
