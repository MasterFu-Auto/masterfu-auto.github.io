(() => {
  const root = document.documentElement;

  // Touch vs pointer hover guard (adapted from futseyi.com)
  const syncPointerType = (event) => {
    root.classList.toggle('touch-input', event.pointerType === 'touch');
  };
  document.addEventListener('pointerdown', syncPointerType, { passive: true });
  document.addEventListener('pointermove', syncPointerType, { passive: true });

  const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const hashTargetId = () => {
    try {
      return decodeURIComponent(location.hash.slice(1));
    } catch {
      return '';
    }
  };

  const currentYear = String(new Date().getFullYear());
  document.querySelectorAll('[data-current-year]').forEach((el) => {
    el.dateTime = currentYear;
    el.textContent = currentYear;
  });

  const header = document.getElementById('site-header');
  if (!header) return;

  // Reading position memory & return positioning (adapted from futseyi.com)
  history.scrollRestoration = 'manual';
  const readingPositions = new Map();
  let readingEntry = history.state?.index ?? 1;

  const rememberReadingPosition = (persist = true) => {
    const position = { left: window.scrollX, top: window.scrollY };
    readingPositions.set(readingEntry, position);
    if (persist) {
      try {
        history.replaceState({ ...history.state, readingPosition: position }, '');
      } catch {}
    }
  };

  document.addEventListener('scrollend', () => {
    if (root.classList.contains('is-ready') && !root.classList.contains('is-navigating')) {
      rememberReadingPosition();
    }
  });

  header.classList.toggle('is-scrolled', window.scrollY > 6);

  const navigationProgress = document.createElement('div');
  navigationProgress.className = 'navigation-progress';
  navigationProgress.setAttribute('aria-hidden', 'true');
  document.body.prepend(navigationProgress);

  // Mobile drawer state & accessibility (adapted from futseyi.com)
  const toggle = header.querySelector('.nav-toggle');
  const nav = document.getElementById('primary-navigation');
  const compactNav = window.matchMedia('(max-width: 860px)');

  const setOpen = (open) => {
    header.classList.toggle('menu-open', open);
    toggle?.setAttribute('aria-expanded', String(open));
    toggle?.setAttribute('aria-label', open ? '关闭导航菜单' : '打开导航菜单');
    if (nav) nav.inert = compactNav.matches && !open;
  };
  setOpen(false);

  toggle?.addEventListener('click', () => setOpen(!header.classList.contains('menu-open')));
  compactNav.addEventListener('change', () => setOpen(false));

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && header.classList.contains('menu-open')) {
      setOpen(false);
      toggle?.focus();
    }
  });

  document.addEventListener('click', (event) => {
    if (header.classList.contains('menu-open') && !header.contains(event.target)) {
      setOpen(false);
    }
  });

  // Back-to-top click handler
  document.addEventListener('click', (event) => {
    const backTop = event.target.closest('[data-back-top]');
    if (!backTop) return;
    event.preventDefault();
    window.scrollTo({ top: 0, behavior: reducedMotion() ? 'instant' : 'smooth' });
  });

  // Brand click on homepage scrolls to top smoothly
  header.querySelector('.brand')?.addEventListener('click', (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (document.body.dataset.page === 'home') {
      event.preventDefault();
      header.classList.add('nav-reset');
      setOpen(false);
      if (location.hash) history.replaceState(history.state, '', location.pathname + location.search);
      window.scrollTo({ top: 0, behavior: reducedMotion() ? 'instant' : 'smooth' });
      requestAnimationFrame(() => header.classList.remove('nav-reset'));
    }
  });

  // Same-page nav link handling
  nav?.addEventListener('click', (event) => {
    const link = event.target.closest('a[href]');
    if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (link.origin !== location.origin || link.pathname !== location.pathname || link.search !== location.search) return;
    setOpen(false);
    if (link.hash) return;
    if (window.scrollY < 1) return;
    event.preventDefault();
    window.scrollTo({ top: 0, behavior: reducedMotion() ? 'instant' : 'smooth' });
  });

  // Navigation progress indicator
  document.addEventListener('click', (event) => {
    const link = event.target.closest('a[href]');
    if (
      !link ||
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      link.hasAttribute('download') ||
      (link.target && link.target !== '_self')
    ) {
      return;
    }
    if (link.origin === location.origin && (link.pathname !== location.pathname || link.search !== location.search)) {
      navigationProgress.classList.add('is-loading');
      if (!window.Swup && header.classList.contains('menu-open')) {
        header.classList.add('nav-reset');
        setOpen(false);
      }
    }
  }, true);

  window.addEventListener('pageshow', (event) => {
    navigationProgress.classList.remove('is-loading');
    const navEntry = performance.getEntriesByType('navigation')[0];
    const returning = navEntry && navEntry.type !== 'navigate';
    const position = !event.persisted && returning && history.state?.readingPosition;
    const apply = () => {
      requestAnimationFrame(() => {
        if (position) {
          window.scrollTo({ ...position, behavior: 'instant' });
        } else if (!event.persisted && location.hash) {
          const target = document.getElementById(hashTargetId());
          target?.scrollIntoView({ behavior: 'instant' });
        }
        header.classList.toggle('is-scrolled', window.scrollY > 6);
        header.classList.remove('nav-reset');
        requestAnimationFrame(() => root.classList.add('is-ready'));
      });
    };
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(apply);
    } else {
      apply();
    }
  });

  window.addEventListener('pagehide', () => {
    rememberReadingPosition();
    header.classList.add('nav-reset');
    setOpen(false);
  });

  // Sync active nav highlight across pages & homepage anchors
  const syncNavigation = () => {
    const page = document.body.dataset.page || '';
    const isHome = page === 'home';
    header.querySelector('.brand')?.toggleAttribute('data-no-swup', isHome);
    header.querySelectorAll('.nav-links a').forEach((link) => {
      const key = link.dataset.navKey;
      const active = key === 'products' && (page === 'products' || page === 'detail');
      link.classList.toggle('is-active', active);
      if (active) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
  };

  // Sync relative hrefs in persistent header & footer after Swup navigation
  const syncPersistentHrefs = (incomingDoc) => {
    if (!incomingDoc) return;
    document.querySelectorAll('#site-header [data-nav-key], #site-footer [data-nav-key]').forEach((el) => {
      const key = el.dataset.navKey;
      const match = incomingDoc.querySelector(`[data-nav-key="${key}"]`);
      if (match && match.hasAttribute('href')) {
        el.setAttribute('href', match.getAttribute('href'));
      }
    });
  };

  // Per-page interactive controllers (cleaned up cleanly on Swup swap)
  const initPage = () => {
    const controller = new AbortController();
    const listen = (target, type, callback, options = {}) =>
      target.addEventListener(type, callback, { ...options, signal: controller.signal });

    // Scroll spy for header scrolled state + homepage section highlight
    const page = document.body.dataset.page || '';
    const sectionKeys = page === 'home' ? ['technology', 'about', 'contact'] : [];
    const sectionTargets = sectionKeys
      .map((id) => ({
        id,
        el: document.getElementById(id),
        link: header.querySelector(`.nav-links a[data-nav-key="${id}"]`),
      }))
      .filter((item) => item.el && item.link);

    let scrollScheduled = false;
    const onScroll = () => {
      scrollScheduled = false;
      if (controller.signal.aborted) return;
      header.classList.toggle('is-scrolled', window.scrollY > 6);
      if (!sectionTargets.length) return;
      const navH = header.getBoundingClientRect().height;
      const probe = window.scrollY + navH + 100;
      let activeId = '';
      for (const item of sectionTargets) {
        const top = item.el.getBoundingClientRect().top + window.scrollY;
        if (top <= probe) activeId = item.id;
      }
      if (window.innerHeight + window.scrollY >= root.scrollHeight - 8) {
        activeId = sectionTargets[sectionTargets.length - 1].id;
      }
      sectionTargets.forEach((item) => {
        const isCurrent = item.id === activeId;
        item.link.classList.toggle('is-active', isCurrent);
        if (isCurrent) item.link.setAttribute('aria-current', 'location');
        else item.link.removeAttribute('aria-current');
      });
    };

    const scheduleScroll = () => {
      if (!scrollScheduled && !controller.signal.aborted) {
        scrollScheduled = true;
        window.requestAnimationFrame(onScroll);
      }
    };
    listen(window, 'scroll', scheduleScroll, { passive: true });
    scheduleScroll();

    // 1. Homepage #technology tabs (胶条 / 接口 / 骨架) with keyboard navigation
    const techTabs = [...document.querySelectorAll('[data-tech-tab]')];
    const techPanels = [...document.querySelectorAll('[data-tech-panel]')];
    if (techTabs.length && techPanels.length) {
      const activateTech = (id, moveFocus = false) => {
        techTabs.forEach((tab) => {
          const active = tab.dataset.techTab === id;
          tab.classList.toggle('is-active', active);
          tab.setAttribute('aria-selected', String(active));
          tab.tabIndex = active ? 0 : -1;
          if (active && moveFocus) tab.focus();
        });
        techPanels.forEach((panel) => {
          panel.classList.toggle('is-active', panel.dataset.techPanel === id);
        });
      };

      techTabs.forEach((tab, idx) => {
        listen(tab, 'click', () => activateTech(tab.dataset.techTab, false));
        listen(tab, 'keydown', (event) => {
          if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
            event.preventDefault();
            activateTech(techTabs[(idx + 1) % techTabs.length].dataset.techTab, true);
          } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
            event.preventDefault();
            activateTech(techTabs[(idx - 1 + techTabs.length) % techTabs.length].dataset.techTab, true);
          } else if (event.key === 'Home') {
            event.preventDefault();
            activateTech(techTabs[0].dataset.techTab, true);
          } else if (event.key === 'End') {
            event.preventDefault();
            activateTech(techTabs[techTabs.length - 1].dataset.techTab, true);
          }
        });
      });
    }

    // 2. Products Center category filter (全部 / 前窗雨刷 / 后窗雨刷)
    const filterContainer = document.querySelector('[data-product-filters]');
    const grid = document.querySelector('[data-products-grid]');
    const countEl = document.querySelector('[data-filter-count]');
    if (filterContainer && grid) {
      const buttons = [...filterContainer.querySelectorAll('[data-filter]')];
      const cards = [...grid.querySelectorAll('.product-card')];

      const applyFilter = (category) => {
        let visible = 0;
        cards.forEach((card) => {
          const show = category === 'all' || card.dataset.category === category;
          card.hidden = !show;
          if (show) visible += 1;
        });
        buttons.forEach((btn) => {
          const active = btn.dataset.filter === category;
          btn.classList.toggle('is-active', active);
          btn.setAttribute('aria-pressed', String(active));
        });
        if (countEl) {
          countEl.textContent = `共 ${visible} 款示例产品`;
        }
      };

      // Support initial ?category=front or ?category=rear
      const params = new URLSearchParams(location.search);
      const initial = params.get('category');
      if (initial && buttons.some((b) => b.dataset.filter === initial)) {
        applyFilter(initial);
      }

      buttons.forEach((btn) => {
        listen(btn, 'click', () => {
          const cat = btn.dataset.filter;
          applyFilter(cat);
          const url = new URL(location.href);
          if (cat === 'all') url.searchParams.delete('category');
          else url.searchParams.set('category', cat);
          try {
            history.replaceState(history.state, '', url.pathname + url.search + url.hash);
          } catch {}
        });
      });
    }

    // 3. Product Detail gallery switcher
    const gallery = document.querySelector('[data-detail-gallery]');
    if (gallery) {
      const mainImg = gallery.querySelector('[data-gallery-main]');
      const captionEl = gallery.querySelector('[data-gallery-caption]');
      const thumbs = [...gallery.querySelectorAll('[data-gallery-thumb]')];

      const selectThumb = (thumb) => {
        const src = thumb.dataset.src;
        const alt = thumb.dataset.alt || '';
        const caption = thumb.dataset.caption || '';
        if (mainImg && src) {
          mainImg.src = src;
          mainImg.alt = alt;
        }
        if (captionEl) captionEl.textContent = caption;
        thumbs.forEach((t) => {
          const active = t === thumb;
          t.classList.toggle('is-active', active);
          t.setAttribute('aria-pressed', String(active));
        });
      };

      thumbs.forEach((thumb, idx) => {
        listen(thumb, 'click', () => selectThumb(thumb));
        listen(thumb, 'keydown', (event) => {
          if (event.key === 'ArrowRight') {
            event.preventDefault();
            const next = thumbs[(idx + 1) % thumbs.length];
            selectThumb(next);
            next.focus();
          } else if (event.key === 'ArrowLeft') {
            event.preventDefault();
            const prev = thumbs[(idx - 1 + thumbs.length) % thumbs.length];
            selectThumb(prev);
            prev.focus();
          }
        });
      });
    }

    return () => {
      controller.abort();
    };
  };

  let cleanupPage = initPage();
  let pendingPage = false;
  syncNavigation();

  // Swup progressive page transitions (adapted from futseyi.com)
  if (window.Swup) {
    const swup = new window.Swup({ containers: ['#main'] });

    swup.hooks.replace('scroll:top', () => {
      window.scrollTo({ top: 0, behavior: 'instant' });
      return true;
    });

    swup.hooks.on('visit:start', async (visit) => {
      rememberReadingPosition(!visit.history.popstate);
      root.classList.add('is-navigating');
      visit.animation.animate = false;
      visit.scroll.animate = false;
      header.classList.remove('nav-reset');

      if (!header.classList.contains('menu-open')) return;
      const bar = header.querySelector('.header-inner');
      setOpen(false);
      if (reducedMotion()) return;
      await new Promise((resolve) => {
        const done = (event) => {
          if (event && (event.target !== bar || event.propertyName !== 'grid-template-rows')) return;
          bar.removeEventListener('transitionend', done);
          clearTimeout(timeout);
          resolve();
        };
        const timeout = setTimeout(() => done(), 280);
        bar.addEventListener('transitionend', done);
      });
    });

    const finishVisit = () => {
      root.classList.remove('is-navigating');
      navigationProgress.classList.remove('is-loading');
      header.classList.toggle('is-scrolled', window.scrollY > 6);
    };

    swup.hooks.on('visit:abort', finishVisit);

    swup.hooks.on('content:scroll', () => {
      requestAnimationFrame(() => requestAnimationFrame(finishVisit));
    }, { after: true });

    swup.hooks.on('content:replace', (visit) => {
      cleanupPage();
      pendingPage = true;
      const incoming = visit.to.document;
      if (incoming) {
        document.body.className = incoming.body.className;
        document.body.dataset.page = incoming.body.dataset.page || '';
        document.documentElement.lang = incoming.documentElement.lang;
        syncPersistentHrefs(incoming);
        for (const selector of ['link[rel="canonical"]', 'meta[name="description"]']) {
          const current = document.head.querySelector(selector);
          const next = incoming.head.querySelector(selector);
          if (current && next) current.replaceWith(next.cloneNode(true));
        }
        const socialMeta = 'meta[property^="og:"], meta[name^="twitter:"], script[type="application/ld+json"]';
        document.head.querySelectorAll(socialMeta).forEach((el) => el.remove());
        incoming.head.querySelectorAll(socialMeta).forEach((el) => document.head.append(el.cloneNode(true)));
      }
    }, { before: true });

    swup.hooks.on('page:view', (visit) => {
      if (!pendingPage) return;
      pendingPage = false;
      cleanupPage = initPage();
      syncNavigation();
      readingEntry = history.state?.index ?? 1;
      const position = visit.history.popstate && (readingPositions.get(readingEntry) ?? history.state?.readingPosition);
      if (position) {
        window.scrollTo({ ...position, behavior: 'instant' });
      } else if (location.hash) {
        const target = document.getElementById(hashTargetId());
        if (target) target.scrollIntoView({ behavior: 'instant' });
      }
      rememberReadingPosition();
      header.classList.toggle('is-scrolled', window.scrollY > 6);
    });
  }
})();
