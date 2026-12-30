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

  // Les photos se remplacent dans des cadres fixes, sans défilement latéral résiduel.
  const tools = produit.querySelector('#outils');
  const timeline = tools.querySelector('.life');
  const ages = [...timeline.querySelectorAll('button')];
  const sets = ages.map(button => document.getElementById(button.getAttribute('aria-controls')));
  const toolsPath = tools.querySelector('.tools-path');
  const toolsStage = tools.querySelector('.tools-stage');
  const rows = tools.querySelector('.tool-sets');
  let ageIndex = 0, rail = sets[0], toolsTravel = 0, toolsOffset = 0;
  let columns = 0, pageIndex = -1, currentCards = [], pendingPage, fade;
  const pageCount = i => Math.ceil(sets[i].children.length / columns);

  const preparePhotos = new IntersectionObserver(([entry], observer) => {
    if (!entry.isIntersecting) return;
    observer.disconnect();
    for (const photo of rows.querySelectorAll('img')) {
      photo.loading = 'eager';
      photo.decode().catch(() => {});
    }
  }, {rootMargin:'1100px 0px'});
  preparePhotos.observe(tools);

  function selectAge(index) {
    ageIndex = index;
    rail = sets[index];
    ages.forEach((age, i) => {
      age.setAttribute('aria-pressed', i === index);
      if (i === index) age.setAttribute('aria-current', 'step');
      else age.removeAttribute('aria-current');
      age.classList.toggle('passed', i < index);
      sets[i].hidden = sets[i].inert = i !== index;
    });
  }

  function displayPage(index, page) {
    // Si le geste s’accélère, finir le fondu en cours puis rejoindre la dernière demande.
    if (fade) {
      pendingPage = [index, page];
      return;
    }
    if (ageIndex === index && pageIndex === page) return;
    closeTools();
    const previous = currentCards;
    if (ageIndex !== index) selectAge(index);
    pageIndex = page;
    currentCards = [...rail.children].slice(page * columns, (page + 1) * columns);
    currentCards.forEach(card => card.classList.add('shown'));
    if (!previous.length) return;
    const duration = 360;
    const timing = {duration, easing:'ease-in-out', fill:'forwards'};
    for (const card of previous) {
      card.inert = true;
      card.classList.add('leaving');
      fade = card.animate({opacity:[1, 0]}, timing);
    }
    fade.onfinish = () => {
      for (const card of previous) {
        card.classList.remove('shown','leaving');
        card.inert = false;
        card.getAnimations().forEach(animation => animation.cancel());
      }
      fade = null;
      if (pendingPage) {
        const next = pendingPage;
        pendingPage = null;
        displayPage(...next);
      }
    };
  }

  function syncTools() {
    if (!toolsTravel) return;
    const raw = (toolsOffset - toolsPath.getBoundingClientRect().top) / toolsTravel;
    const position = Math.max(0, Math.min(1, raw)) * ages.length;
    const index = Math.min(ages.length - 1, Math.floor(position));
    const fraction = position - index;
    const count = pageCount(index);
    const page = Math.min(count - 1, Math.floor(fraction * count));
    const progress = Math.min(1, position / (ages.length - 1));
    timeline.style.setProperty('--journey', progress);
    displayPage(index, page);
  }

  function setupTools() {
    const room = innerHeight - toolsStage.offsetHeight;
    const pin = room >= 16 && !reduced.matches;
    const nextColumns = pin ? (mobile.matches ? 1 : 3) : 0;
    if (columns !== nextColumns) {
      pendingPage = fade = null;
      rows.querySelectorAll('.shown').forEach(card => {
        card.getAnimations().forEach(animation => animation.cancel());
        card.classList.remove('shown','leaving');
        card.inert = false;
      });
      currentCards = [];
      pageIndex = -1;
      columns = nextColumns;
    }
    toolsOffset = Math.max(8, Math.floor(room/2));
    toolsPath.classList.toggle('is-pinned', pin);
    toolsPath.style.setProperty('--tools-top', toolsOffset+'px');
    toolsTravel = pin ? toolsPath.offsetHeight - toolsStage.offsetHeight : 0;
    if (pin) syncTools();
    else timeline.style.setProperty('--journey', ageIndex / (ages.length - 1));
  }

  function goToPage(index, page = 0) {
    if (!toolsTravel) {
      closeTools();
      selectAge(index);
      rail.scrollLeft = 0;
      timeline.style.setProperty('--journey', index / (ages.length - 1));
      return;
    }
    const position = index + (page ? (page + .5) / pageCount(index) : .04);
    const top = toolsPath.getBoundingClientRect().top + scrollY - toolsOffset + position * toolsTravel / ages.length;
    window.scrollTo({top,behavior:'instant'});
    syncTools();
  }

  function stepPage(direction) {
    let index = ageIndex, page = pageIndex + direction;
    if (page < 0 && index > 0) page = pageCount(--index) - 1;
    if (page >= pageCount(index) && index < sets.length - 1) { index++; page = 0; }
    if (page >= 0 && page < pageCount(index)) goToPage(index, page);
  }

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
  rows.addEventListener('keydown', e => {
    if (e.key === 'Escape') closeTools();
    if (!e.target.matches('.tool-card') || !['ArrowRight','ArrowLeft'].includes(e.key)) return;
    e.preventDefault();
    const forward = e.key === 'ArrowRight';
    const next = forward ? e.target.nextElementSibling : e.target.previousElementSibling;
    if (!toolsTravel || currentCards.includes(next)) return next?.focus();
    if (fade) return;
    stepPage(forward ? 1 : -1);
    currentCards[forward ? 0 : currentCards.length - 1].focus({preventScroll:true});
  });
  rows.addEventListener('click', e => {
    const card = e.target.closest('.tool-card');
    if (!card || card.inert) return;
    const expand = card.getAttribute('aria-expanded') === 'false';
    closeTools();
    if (expand) {
      if (!toolsTravel) card.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
      expandTool(card, true);
    }
  });
  let toolsTouch;
  rows.addEventListener('touchstart', e => {
    toolsTouch = toolsTravel && e.touches.length === 1 ? e.touches[0] : null;
  }, {passive:true});
  rows.addEventListener('touchcancel', () => { toolsTouch = null; });
  rows.addEventListener('touchend', e => {
    if (!toolsTouch || !toolsTravel) return;
    const dx = e.changedTouches[0].clientX - toolsTouch.clientX;
    const dy = e.changedTouches[0].clientY - toolsTouch.clientY;
    toolsTouch = null;
    if (Math.abs(dx) > Math.max(36, Math.abs(dy) * 1.5)) stepPage(dx < 0 ? 1 : -1);
  }, {passive:true});
  ages.forEach((button,i) => button.addEventListener('click', () => goToPage(i)));
  const toolsSize = new ResizeObserver(setupTools);
  toolsSize.observe(toolsStage);
  window.addEventListener('resize', setupTools, {passive:true});
  window.addEventListener('scroll', syncTools, {passive:true});
  reduced.addEventListener('change', setupTools);
  setupTools();

  // La page accompagne les vidéos uniquement si elles dépassent du cadre.
  const reviews = document.querySelector('#avis');
  const reviewStage = reviews.querySelector('.wrap');
  const stories = reviews.querySelector('.story-list');
  let storyRun = 0, storyStops = [], storyTop = 0, storyFrame = 0;
  let storyX = 0, storyTarget = 0, storyTime = 0, lastFraction = 0;

  function stopStories() {
    cancelAnimationFrame(storyFrame);
    storyFrame = storyTime = 0;
  }

  function slideStories(time) {
    const dt = storyTime ? Math.min(time - storyTime, 60) : 16;
    storyTime = time;
    storyX += (storyTarget - storyX) * (1 - Math.exp(-dt / 72));
    if (Math.abs(storyTarget - storyX) < .5) {
      storyX = storyTarget;
      stopStories();
    } else storyFrame = requestAnimationFrame(slideStories);
    stories.scrollLeft = storyX;
  }

  function syncStories() {
    if (!storyRun) return;
    const distance = storyTop - reviews.getBoundingClientRect().top;
    const fraction = Math.max(0, Math.min(1, distance / storyRun));
    if (fraction === lastFraction) return;
    lastFraction = fraction;
    // Un léger ralentissement au centre de chaque témoignage, sans arrêt forcé.
    const phase = fraction * (storyStops.length - 1);
    const step = Math.min(Math.floor(phase), storyStops.length - 2);
    const t = phase - step;
    const eased = t - .65 * Math.sin(2 * Math.PI * t) / (2 * Math.PI);
    storyTarget = storyStops[step] + eased * (storyStops[step + 1] - storyStops[step]);
    if (!storyFrame) {
      storyX = stories.scrollLeft;
      storyFrame = requestAnimationFrame(slideStories);
    }
  }

  function setupStories() {
    stopStories();
    const storyWidth = stories.scrollWidth - stories.clientWidth;
    const first = stories.firstElementChild.offsetLeft;
    storyStops = [...stories.children].map(card => {
      const left = card.offsetLeft - first - (stories.clientWidth - card.offsetWidth) / 2;
      return Math.max(0, Math.min(storyWidth, left));
    });
    const room = innerHeight - reviewStage.offsetHeight;
    const pin = !reduced.matches && storyWidth > 1 && innerHeight >= stories.offsetHeight + 12;
    storyRun = pin ? Math.round(storyWidth * 1.4) : 0;
    const top = Math.min(Math.floor(room / 2), room - 8);
    storyTop = top - parseFloat(getComputedStyle(reviews).paddingTop);
    reviews.classList.toggle('has-run', pin);
    reviews.style.setProperty('--video-top', top + 'px');
    reviews.style.setProperty('--video-run', storyRun + 'px');
    lastFraction = -1;
    syncStories();
  }
  stories.addEventListener('play', event => {
    const index = players.indexOf(event.target);
    if (!storyRun || index < 0) return;
    const bounds = stories.getBoundingClientRect();
    const card = event.target.getBoundingClientRect();
    if (card.left >= bounds.left - 1 && card.right <= bounds.right + 1) return;
    stopStories();
    storyTarget = storyStops[index];
    storyX = stories.scrollLeft;
    storyFrame = requestAnimationFrame(slideStories);
  }, true);
  stories.addEventListener('pointerdown', stopStories, {passive:true});
  stories.addEventListener('focusin', stopStories);
  stories.addEventListener('wheel', e => {
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) stopStories();
  }, {passive:true});
  new ResizeObserver(setupStories).observe(reviewStage);
  window.addEventListener('resize', setupStories, {passive:true});
  window.addEventListener('scroll', syncStories, {passive:true});
  reduced.addEventListener('change', setupStories);
  setupStories();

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

// Deux rangées en boucle, sans dupliquer les avis ni leurs boutons.
(() => {
  const section = document.querySelector('#avis-google');
  const wall = section.querySelector('.review-wall');
  const dialog = document.querySelector('#review-detail');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const rows = [...wall.children].map((track, i) => ({
    track, cards: [...track.children], direction: i ? 1 : -1,
    offset: 0, target: null, step: 0, drag: null, hover: false
  }));
  let inView = false, frame, lastTime;
  const wrap = (value, size) => ((value % size) + size) % size;

  function draw(row) {
    const length = row.step * row.cards.length;
    row.cards.forEach((card, i) => {
      const x = wrap(row.offset + (i + 1) * row.step, length) - row.step;
      card.style.transform = 'translate3d(' + (x - i * row.step) + 'px,0,0)';
    });
  }

  function measure() {
    rows.forEach(row => {
      const width = row.cards[0].getBoundingClientRect().width;
      const view = row.track.clientWidth;
      const oldStep = row.step;
      row.step = width + parseFloat(getComputedStyle(row.track).columnGap);
      row.center = (view - width) / 2;
      if (row.step !== oldStep || row.width !== view) {
        row.width = view;
        row.offset = row.center - (view < 740 ? 0 : row.step * (row.direction < 0 ? 1.48 : 1));
        row.target = null;
      }
      row.cards.forEach(card => {
        const text = card.querySelector('blockquote');
        const long = text.scrollHeight > 5 * parseFloat(getComputedStyle(text).lineHeight) + 1;
        card.classList.toggle('is-long', long);
        card.querySelector('.review-more').hidden = !long;
      });
      draw(row);
    });
  }

  function autoplay(row) {
    return !reduce.matches && !row.hover && !row.drag &&
      !dialog.open && !row.track.matches(':focus-visible, :has(:focus-visible)');
  }
  function schedule() {
    if (!frame && inView && !document.hidden && rows.some(row => row.target !== null || autoplay(row))) {
      frame = requestAnimationFrame(animate);
    }
  }
  function animate(now) {
    const elapsed = Math.min(50, now - (lastTime || now));
    lastTime = now;
    frame = null;
    for (const row of rows) {
      if (row.target !== null) {
        const delta = row.target - row.offset;
        if (reduce.matches || Math.abs(delta) < .5) {
          row.offset = row.target;
          row.target = null;
        } else row.offset += delta * (1 - Math.exp(-elapsed / 85));
      } else if (autoplay(row)) {
        row.offset += row.direction * elapsed * (row.width < 740 ? .013 : .024);
      } else continue;
      draw(row);
    }
    schedule();
  }

  // Les commandes manuelles amènent une carte entière au centre.
  function move(row, direction, start = row.target ?? row.offset) {
    const position = (row.center - start) / row.step;
    row.target = row.center - (Math.round(position) + direction) * row.step;
    schedule();
  }
  for (const row of rows) {
    const { track } = row;
    track.addEventListener('keydown', e => {
      if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
      e.preventDefault();
      track.focus({preventScroll:true});
      move(row, e.key === 'ArrowLeft' ? -1 : 1);
    });
    track.addEventListener('focusin', e => {
      const card = e.target.closest('article');
      if (!card || !e.target.matches(':focus-visible')) return;
      const left = card.getBoundingClientRect().left - track.getBoundingClientRect().left;
      if (left < row.width * .07 || left + card.offsetWidth > row.width * .93) {
        row.target = null;
        row.offset += row.center - left;
        draw(row);
      }
    });
    track.addEventListener('focusout', () => requestAnimationFrame(schedule));
    track.addEventListener('pointerleave', () => { row.hover = false; schedule(); });
    track.addEventListener('pointerdown', e => {
      if (!e.isPrimary || e.button !== 0 || e.target.closest('button')) return;
      row.target = null;
      row.drag = {x:e.clientX, start:row.offset};
      track.setPointerCapture(e.pointerId);
    });
    track.addEventListener('pointermove', e => {
      if (e.pointerType === 'mouse') row.hover = true;
      if (!row.drag || !e.isPrimary) return;
      row.offset = row.drag.start + e.clientX - row.drag.x;
      draw(row);
    });
    track.addEventListener('lostpointercapture', e => {
      if (!row.drag || !e.isPrimary) return;
      const {start} = row.drag;
      const dx = row.offset - start;
      row.drag = null;
      if (Math.abs(dx) > 24) {
        const step = Math.round(dx / row.step) || Math.sign(dx);
        move(row, -step, start);
      } else move(row, 0);
    });
  }

  wall.addEventListener('click', e => {
    const card = e.target.closest('.review-more')?.closest('article');
    if (!card) return;
    dialog.querySelector('h3').textContent = card.querySelector('strong').textContent + ' · Avis Google';
    dialog.querySelector('blockquote').textContent = card.querySelector('blockquote').textContent;
    dialog.showModal();
    dialog.scrollTop = 0;
  });
  dialog.querySelector('button').onclick = () => dialog.close();
  dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
  dialog.addEventListener('close', schedule);

  wall.classList.add('ready');
  reduce.addEventListener('change', schedule);
  document.addEventListener('visibilitychange', schedule);
  new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; schedule(); }).observe(wall);
  new ResizeObserver(measure).observe(wall);
  document.fonts.ready.then(measure);
  measure();
})();
