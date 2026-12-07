(() => {
  const header = document.querySelector('.site-head');
  const setHeaderSurface = () => header.toggleAttribute('data-scrolled', window.scrollY > 12);
  window.addEventListener('scroll', setHeaderSurface, { passive: true });
  setHeaderSurface();

  const posMedia = document.documentElement.dataset.posMedia;
  const formatPrice = new Intl.NumberFormat(document.documentElement.lang);
  const preview = document.querySelector('[data-preview]');
  const query = new URLSearchParams(location.search);
  const devices = [...preview.querySelectorAll('[data-device]')];
  const scenes = [...preview.querySelectorAll('[data-scene]')];
  const screens = [...preview.querySelectorAll('[data-screen]')];
  const appButtons = [...preview.querySelectorAll('[data-app]')];
  const billingButtons = [...document.querySelectorAll('[data-billing]')];
  const note = preview.querySelector('[data-preview-note]');
  const mediaNotes = [...note.querySelectorAll('[data-note-app]')];
  const mediaError = note.querySelector('[data-note-error]');
  const pair = preview.querySelector('.hardware-pair');
  let currentScene = scenes[0];
  let sceneRequest = 0;
  let billing = 'month';
  let app = 'pos';
  let device = 'ipad';

  function updateLanguageLinks() {
    for (const link of document.querySelectorAll('[data-lang-link]')) {
      const url = new URL(link.href);
      url.search = '';
      if (app === 'bookingyou') url.searchParams.set('app', app);
      if (device !== 'ipad') url.searchParams.set('device', device);
      if (currentScene.dataset.scene !== 'checkout') url.searchParams.set('screen', currentScene.dataset.scene);
      if (billing !== 'month') url.searchParams.set('billing', billing);
      url.hash = location.hash;
      link.href = url.pathname + url.search + url.hash;
    }
  }

  function showMediaNote(failed = false) {
    for (const message of mediaNotes) message.hidden = failed || message.dataset.noteApp !== app;
    mediaError.hidden = !failed;
  }

  function setApp(value) {
    app = value === 'bookingyou' ? 'bookingyou' : 'pos';
    for (const button of appButtons) button.setAttribute('aria-pressed', String(button.dataset.app === app));
    for (const panel of preview.querySelectorAll('[data-app-view]')) panel.hidden = panel.dataset.appView !== app;
    preview.querySelector('[data-device-options]').hidden = app !== 'pos';
    showMediaNote();
    updateLanguageLinks();
  }

  function setDevice(value) {
    device = value === 'iphone' ? value : 'ipad';
    pair.dataset.selectedDevice = device;
    for (const button of devices) button.setAttribute('aria-pressed', String(button.dataset.device === device));
    updateLanguageLinks();
  }

  async function setScene(button) {
    if (!button) return;
    const request = ++sceneRequest;
    if (button === currentScene) {
      pair.removeAttribute('aria-busy');
      showMediaNote();
      return;
    }
    pair.setAttribute('aria-busy', 'true');
    try {
      const updates = screens.map((element) => {
        const name = element.dataset.screen === 'ipad' ? 'ipad-13' : 'iphone-69';
        const image = new Image();
        image.src = `/apps/assets/${name}-${posMedia}/${button.dataset.file}`;
        return image.decode().then(() => ({ element, image }));
      });
      const decoded = await Promise.all(updates);
      if (request !== sceneRequest) return;
      for (const { element, image } of decoded) {
        const deviceName = element.dataset.screen === 'ipad' ? 'iPad' : 'iPhone';
        element.src = image.src;
        element.alt = `${deviceName} · ${button.dataset.alt}`;
      }
      currentScene = button;
      for (const scene of scenes) scene.setAttribute('aria-pressed', String(scene === button));
      showMediaNote();
      updateLanguageLinks();
    } catch {
      if (request === sceneRequest) showMediaNote(app === 'pos');
    } finally {
      if (request === sceneRequest) pair.removeAttribute('aria-busy');
    }
  }

  function setBilling(value) {
    billing = value === 'year' ? value : 'month';
    for (const button of billingButtons) button.setAttribute('aria-pressed', String(button.dataset.billing === billing));
    for (const number of document.querySelectorAll('data[data-month]')) {
      number.value = number.dataset[billing];
      number.textContent = formatPrice.format(Number(number.value));
    }
    for (const period of document.querySelectorAll('[data-period]')) period.textContent = period.dataset[`${billing}Label`];
    updateLanguageLinks();
  }

  for (const button of appButtons) button.addEventListener('click', () => setApp(button.dataset.app));
  for (const button of devices) button.addEventListener('click', () => setDevice(button.dataset.device));
  for (const button of scenes) button.addEventListener('click', () => setScene(button));
  for (const button of billingButtons) button.addEventListener('click', () => setBilling(button.dataset.billing));
  for (const link of document.querySelectorAll('[data-jump-scene]')) {
    link.addEventListener('click', () => {
      setApp('pos');
      setScene(scenes.find(button => button.dataset.scene === link.dataset.jumpScene));
    });
  }
  window.addEventListener('hashchange', updateLanguageLinks);

  const industryButtons = [...document.querySelectorAll('[data-industry]')];
  const industryPanels = [...document.querySelectorAll('[data-industry-panel]')];
  for (const button of industryButtons) {
    button.addEventListener('click', () => {
      for (const option of industryButtons) option.setAttribute('aria-pressed', String(option === button));
      for (const panel of industryPanels) panel.hidden = panel.id !== button.getAttribute('aria-controls');
    });
  }

  const videoDialog = document.querySelector('#video-dialog');
  const video = videoDialog.querySelector('video');
  const imageDialog = document.querySelector('#image-dialog');
  const largeImage = imageDialog.querySelector('[data-large-image]');
  document.querySelector('[data-video-open]').addEventListener('click', () => {
    videoDialog.showModal();
    video.play().catch(() => {
      // Native controls remain ready if the browser blocks autoplay.
    });
  });
  videoDialog.addEventListener('close', () => video.pause());
  for (const button of document.querySelectorAll('[data-zoom]')) {
    button.addEventListener('click', () => {
      const image = button.querySelector('img');
      largeImage.src = image.currentSrc || image.src;
      largeImage.alt = image.alt;
      largeImage.hidden = false;
      imageDialog.showModal();
    });
  }
  for (const dialog of [videoDialog, imageDialog]) {
    dialog.querySelector('[data-dialog-close]').addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', (event) => {
      if (event.target !== dialog) return;
      const bounds = dialog.getBoundingClientRect();
      if (event.clientX < bounds.left || event.clientX > bounds.right ||
          event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
    });
  }
  const menus = [...document.querySelectorAll('.mobile-menu, .locale-menu')];
  for (const menu of menus) {
    for (const link of menu.querySelectorAll('a')) link.addEventListener('click', () => { menu.open = false; });
    menu.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && menu.open) {
        menu.open = false;
        menu.querySelector('summary').focus();
      }
    });
  }
  document.addEventListener('click', (event) => {
    for (const menu of menus) {
      if (!menu.contains(event.target)) menu.open = false;
    }
  });

  setApp(query.get('app'));
  setDevice(query.get('device'));
  setBilling(query.get('billing'));
  setScene(scenes.find(button => button.dataset.scene === query.get('screen')));
})();
