// Phone controls: tilt to steer, touch pedals and a "rotate your phone" pause.
// keys is the game's keyboard state, so the touch buttons act like keys.
window.createMobileControls = function (keys) {
  const TILT_DEAD = 3;    // degrees of tilt that are ignored
  const TILT_FULL = 30;   // degrees of tilt for full steering

  const isTouch = matchMedia('(pointer: coarse)').matches;
  const portrait = matchMedia('(orientation: portrait)');
  let started = !isTouch;
  let tilt = null;        // -1 (right) .. 1 (left), null without a sensor

  if (isTouch) {
    document.body.classList.add('touch');

    for (const button of document.querySelectorAll('[data-key]')) {
      const press = down => e => {
        e.preventDefault();
        keys[button.dataset.key] = down;
        button.classList.toggle('pressed', down);
      };
      button.addEventListener('pointerdown', press(true));
      for (const type of ['pointerup', 'pointercancel', 'pointerleave']) {
        button.addEventListener(type, press(false));
      }
    }
    // No scrolling, zooming or long-press menus while driving.
    for (const type of ['touchmove', 'gesturestart', 'contextmenu', 'dblclick']) {
      document.addEventListener(type, e => e.preventDefault(), { passive: false });
    }

    const standalone = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
    document.getElementById('install').hidden = standalone;
    document.getElementById('start').hidden = false;
    document.getElementById('startButton').addEventListener('click', start);
  }

  async function start() {
    const message = document.getElementById('message');
    // Not available on iPhone itself (only through the home screen), but it is on iPad and Android.
    document.documentElement.requestFullscreen?.().catch(() => {});

    if (!window.isSecureContext) {
      message.textContent = 'Tilt steering needs an https:// address. See serve_iphone.py.';
      return;
    }
    // iOS asks for permission, and only directly after a tap.
    if (window.DeviceOrientationEvent?.requestPermission) {
      const answer = await DeviceOrientationEvent.requestPermission().catch(() => 'denied');
      if (answer !== 'granted') {
        message.textContent = 'No access to the tilt sensor. Close the game, open it again and tap Allow.';
        return;
      }
    }
    addEventListener('deviceorientation', onTilt);
    document.getElementById('start').hidden = true;
    started = true;
  }

  function onTilt(e) {
    if (e.beta === null) return;
    // In landscape, turning the phone like a steering wheel changes beta.
    // The sign depends on which side the top of the phone points to.
    const screenAngle = window.orientation ?? screen.orientation?.angle ?? 90;
    const side = screenAngle === 90 ? 1 : -1;
    const right = side * Math.asin(Math.sin(e.beta * Math.PI / 180)) * 180 / Math.PI;
    const amount = Math.min(1, Math.max(0, Math.abs(right) - TILT_DEAD) / (TILT_FULL - TILT_DEAD));
    tilt = -Math.sign(right) * amount;
  }

  return {
    get tilt() { return tilt; },
    get paused() { return !started || (isTouch && portrait.matches); },
    isTouch
  };
};
