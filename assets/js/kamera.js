// assets/js/kamera.js
import {
  renderWatermark,
  watermarkState,
  WATERMARK_TEMPLATES,
  DEFAULT_LOGO_SRC,
  initLogos,
  setCustomMainLogo,
  setCustomSmallLogo,
  resetLogosToDefault,
  loadWatermarkState,
  saveWatermarkState,
  enforceTemplateLocks,
  renderTemplateThumbnail,
  renderLivePreviewToCanvas,
  getCompassDirection
} from './camera-watermark.js';

const LPF_ALPHA = 0.15;

export class CameraOrientationController {
  constructor(options = {}) {
    this.orientationMode = options.orientationMode || 'auto'; // 'auto' | 'portrait' | 'landscape'
    this.physicalOrientation = 'portrait';
    this.onOrientationChange = typeof options.onOrientationChange === 'function' ? options.onOrientationChange : null;
    this.onTiltUpdate = typeof options.onTiltUpdate === 'function' ? options.onTiltUpdate : null;
    this.isWaterpasActive = () => Boolean(options.isWaterpasActive?.());

    this.sensorState = {
      rawGx: 0,
      rawGy: 9.8,
      filteredGx: 0,
      filteredGy: 9.8,
      rawGamma: 0,
      rawBeta: 90,
      filteredGamma: 0,
      filteredBeta: 90,
      rafId: null,
      running: false
    };

    this._onMotion = this._handleDeviceMotion.bind(this);
    this._onOrientation = this._handleDeviceOrientation.bind(this);
    this._onResize = this._debounce(() => this.syncWithViewport(), 150);
    this._loop = this._loop.bind(this);
  }

  _debounce(fn, delay) {
    let timer = null;
    return (...args) => {
      clearTimeout(timer);
      timer = setTimeout(() => fn(...args), delay);
    };
  }

  getScreenAngle() {
    if (screen.orientation && typeof screen.orientation.angle === 'number') {
      return screen.orientation.angle;
    }
    if (typeof window.orientation === 'number') {
      return window.orientation;
    }
    return window.innerWidth > window.innerHeight ? 90 : 0;
  }

  _handleDeviceMotion(e) {
    const g = e.accelerationIncludingGravity;
    if (!g || typeof g.x !== 'number' || typeof g.y !== 'number') return;
    this.sensorState.rawGx = g.x;
    this.sensorState.rawGy = g.y;
  }

  _handleDeviceOrientation(e) {
    if (typeof e.gamma === 'number') this.sensorState.rawGamma = e.gamma;
    if (typeof e.beta === 'number') this.sensorState.rawBeta = e.beta;
  }

  applyPhysicalOrientation(orient) {
    this.physicalOrientation = orient;
    watermarkState.orientation = orient;

    const viewportIsPortrait = window.innerHeight >= window.innerWidth;
    const cssOrient = viewportIsPortrait ? orient : 'portrait';
    document.body.setAttribute('data-phys-orient', cssOrient);
    document.body.setAttribute('data-orient', cssOrient);

    if (this.onOrientationChange) {
      this.onOrientationChange(this.physicalOrientation, cssOrient);
    }
  }

  setMode(mode) {
    this.orientationMode = mode;
    if (mode === 'portrait') {
      this.applyPhysicalOrientation('portrait');
    } else if (mode === 'landscape') {
      this.applyPhysicalOrientation('landscape-ccw');
    } else {
      this.syncWithViewport();
    }
  }

  syncWithViewport() {
    if (this.orientationMode !== 'auto') {
      this.applyPhysicalOrientation(this.orientationMode === 'landscape' ? 'landscape-ccw' : 'portrait');
      return;
    }

    const isViewportLandscape = window.innerWidth > window.innerHeight;
    if (isViewportLandscape) {
      const angle = this.getScreenAngle();
      this.applyPhysicalOrientation((angle === 270 || angle === -90) ? 'landscape-cw' : 'landscape-ccw');
    } else {
      this.applyPhysicalOrientation(this.physicalOrientation);
    }
  }

  async requestSensorPermission() {
    try {
      if (typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function') {
        const res = await DeviceMotionEvent.requestPermission();
        if (res !== 'granted') return false;
      }
      if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
        await DeviceOrientationEvent.requestPermission();
      }
      return true;
    } catch (_) {
      return true;
    }
  }

  start() {
    this.stop();
    window.addEventListener('devicemotion', this._onMotion, { passive: true });
    window.addEventListener('deviceorientation', this._onOrientation, { passive: true });
    window.addEventListener('resize', this._onResize);
    window.addEventListener('orientationchange', this._onResize);
    if (screen.orientation && screen.orientation.addEventListener) {
      screen.orientation.addEventListener('change', this._onResize);
    }

    this.syncWithViewport();
    this.sensorState.running = true;
    this.sensorState.rafId = requestAnimationFrame(this._loop);
  }

  stop() {
    this.sensorState.running = false;
    if (this.sensorState.rafId) {
      cancelAnimationFrame(this.sensorState.rafId);
      this.sensorState.rafId = null;
    }
    window.removeEventListener('devicemotion', this._onMotion);
    window.removeEventListener('deviceorientation', this._onOrientation);
    window.removeEventListener('resize', this._onResize);
    window.removeEventListener('orientationchange', this._onResize);
    if (screen.orientation && screen.orientation.removeEventListener) {
      screen.orientation.removeEventListener('change', this._onResize);
    }
  }

  _loop() {
    if (!this.sensorState.running) return;

    const s = this.sensorState;
    s.filteredGx = LPF_ALPHA * s.rawGx + (1 - LPF_ALPHA) * s.filteredGx;
    s.filteredGy = LPF_ALPHA * s.rawGy + (1 - LPF_ALPHA) * s.filteredGy;
    s.filteredGamma = LPF_ALPHA * s.rawGamma + (1 - LPF_ALPHA) * s.filteredGamma;
    s.filteredBeta = LPF_ALPHA * s.rawBeta + (1 - LPF_ALPHA) * s.filteredBeta;

    const gx = s.filteredGx;
    const gy = s.filteredGy;
    const isViewportLandscape = window.innerWidth > window.innerHeight;

    if (this.orientationMode === 'auto') {
      if (isViewportLandscape) {
        const angle = this.getScreenAngle();
        const targetOrient = (angle === 270 || angle === -90) ? 'landscape-cw' : 'landscape-ccw';
        if (this.physicalOrientation !== targetOrient) this.applyPhysicalOrientation(targetOrient);
      } else if (Math.abs(gx) > Math.abs(gy) * 1.35 && Math.abs(gx) > 4.5) {
        const targetOrient = gx > 0 ? 'landscape-ccw' : 'landscape-cw';
        if (this.physicalOrientation !== targetOrient) this.applyPhysicalOrientation(targetOrient);
      } else if (gy < -7.5 && Math.abs(gy) > Math.abs(gx) * 1.4) {
        if (this.physicalOrientation !== 'upside-down') this.applyPhysicalOrientation('upside-down');
      } else if (gy > 4.5 && Math.abs(gy) > Math.abs(gx) * 1.35) {
        if (this.physicalOrientation !== 'portrait') this.applyPhysicalOrientation('portrait');
      }
    }

    if (this.isWaterpasActive() && this.onTiltUpdate) {
      let deg = (Math.atan2(gx, gy) * 180) / Math.PI;
      if (isViewportLandscape) {
        const scrAngle = this.getScreenAngle();
        deg = (scrAngle === 270 || scrAngle === -90) ? deg + 90 : deg - 90;
      } else if (Math.abs(gx) > Math.abs(gy)) {
        deg = gx > 0 ? deg - 90 : deg + 90;
      }
      if (deg > 180) deg -= 360;
      if (deg < -180) deg += 360;

      const clampedDeg = Math.max(-45, Math.min(45, deg));
      this.onTiltUpdate(clampedDeg, Math.abs(clampedDeg) <= 1.5);
    }

    s.rafId = requestAnimationFrame(this._loop);
  }
}

export class FieldCameraEngine {
  constructor(options = {}) {
    this.videoEl = options.videoEl || document.getElementById('cameraStream');
    this.canvasEl = options.canvasEl || document.getElementById('photoCanvas');
    this.facingMode = options.facingMode || 'environment';
    this.flashMode = 'off'; // 'off' | 'on' | 'auto'
    this.zoomLevel = 1.0;
    this.timerSeconds = 0;
    this.videoStream = null;
    this.isCapturingBusy = false;
    this.countdownTimer = null;

    this.onError = typeof options.onError === 'function' ? options.onError : null;
    this.onReady = typeof options.onReady === 'function' ? options.onReady : null;
    this.onFlashChange = typeof options.onFlashChange === 'function' ? options.onFlashChange : null;

    this.orientationCtrl = new CameraOrientationController({
      orientationMode: options.orientationMode || 'auto',
      isWaterpasActive: options.isWaterpasActive,
      onOrientationChange: options.onOrientationChange,
      onTiltUpdate: options.onTiltUpdate
    });
  }

  async start() {
    loadWatermarkState();
    initLogos();
    this.orientationCtrl.start();
    await this.initStream();
  }

  destroy() {
    this.cancelCountdown();
    this.orientationCtrl.stop();
    if (this.videoStream) {
      this.videoStream.getTracks().forEach((t) => t.stop());
      this.videoStream = null;
    }
  }

  async initStream() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      if (this.onError) this.onError(new Error('Browser tidak mendukung akses kamera langsung.'));
      return false;
    }

    try {
      if (this.videoStream) {
        this.videoStream.getTracks().forEach((t) => t.stop());
      }

      this.videoStream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: this.facingMode,
          width: { ideal: 1920 },
          height: { ideal: 1080 }
        },
        audio: false
      });

      if (this.videoEl) {
        this.videoEl.srcObject = this.videoStream;
        this.videoEl.classList.toggle('mirror', this.facingMode === 'user');
        this._applyVideoTransform();
      }

      await this.applyTorch(this.flashMode === 'on');
      if (this.onReady) this.onReady(this.videoStream);
      return true;
    } catch (err) {
      if (this.onError) this.onError(err);
      return false;
    }
  }

  _applyVideoTransform() {
    if (!this.videoEl) return;
    const mirrorPrefix = this.facingMode === 'user' ? 'scaleX(-1) ' : '';
    this.videoEl.style.transform = `translate3d(0, 0, 0) ${mirrorPrefix}scale(${this.zoomLevel})`;
  }

  async switchCamera() {
    this.facingMode = this.facingMode === 'environment' ? 'user' : 'environment';
    this.flashMode = 'off';
    if (this.onFlashChange) this.onFlashChange(this.flashMode, false);
    return this.initStream();
  }

  cycleZoom(steps = [1.0, 1.5, 2.0]) {
    const idx = steps.indexOf(this.zoomLevel);
    this.zoomLevel = steps[(idx + 1) % steps.length];
    this._applyVideoTransform();
    return this.zoomLevel;
  }

  cycleTimer(steps = [0, 3, 5]) {
    const idx = steps.indexOf(this.timerSeconds);
    this.timerSeconds = steps[(idx + 1) % steps.length];
    return this.timerSeconds;
  }

  async applyTorch(enableTorch) {
    if (!this.videoStream) return false;
    const track = this.videoStream.getVideoTracks()[0];
    if (!track || typeof track.getCapabilities !== 'function') return false;

    const caps = track.getCapabilities();
    if (!caps || !caps.torch) return false;

    try {
      await track.applyConstraints({ advanced: [{ torch: Boolean(enableTorch) }] });
      return true;
    } catch (_) {
      return false;
    }
  }

  async cycleFlashMode() {
    this.flashMode = this.flashMode === 'off' ? 'on' : (this.flashMode === 'on' ? 'auto' : 'off');
    const torchOk = await this.applyTorch(this.flashMode === 'on');
    if (this.onFlashChange) this.onFlashChange(this.flashMode, torchOk);
    return { flashMode: this.flashMode, torchSupported: torchOk };
  }

  cancelCountdown() {
    if (this.countdownTimer) {
      clearInterval(this.countdownTimer);
      this.countdownTimer = null;
    }
  }

  async captureWithWatermark(userData = {}, meta = {}, hooks = {}) {
    if (this.isCapturingBusy || this.countdownTimer) return null;

    const runCapture = async () => {
      this.isCapturingBusy = true;
      try {
        if (!this.videoEl || !this.videoEl.videoWidth || !this.videoEl.videoHeight) {
          throw new Error('Kamera belum siap.');
        }

        if (this.flashMode === 'auto') {
          await this.applyTorch(true);
        }
        if (typeof hooks.onShutterFlash === 'function') {
          hooks.onShutterFlash();
        }

        const rawW = this.videoEl.videoWidth;
        const rawH = this.videoEl.videoHeight;

        let sourceToRender = this.videoEl;
        if (this.zoomLevel > 1.0) {
          const zoomCanvas = document.createElement('canvas');
          zoomCanvas.width = rawW;
          zoomCanvas.height = rawH;
          const zctx = zoomCanvas.getContext('2d');
          const zw = rawW / this.zoomLevel;
          const zh = rawH / this.zoomLevel;
          zctx.drawImage(this.videoEl, (rawW - zw) / 2, (rawH - zh) / 2, zw, zh, 0, 0, rawW, rawH);
          sourceToRender = zoomCanvas;
        }

        const base64 = renderWatermark(
          this.canvasEl,
          sourceToRender,
          rawW,
          rawH,
          userData,
          meta,
          this.facingMode === 'user'
        );

        if (this.flashMode === 'auto') {
          setTimeout(() => this.applyTorch(false), 350);
        }

        if (typeof hooks.onCaptured === 'function') {
          hooks.onCaptured(base64);
        }
        return base64;
      } finally {
        this.isCapturingBusy = false;
      }
    };

    if (this.timerSeconds <= 0) {
      return runCapture();
    }

    return new Promise((resolve) => {
      let remaining = this.timerSeconds;
      if (typeof hooks.onCountdownTick === 'function') hooks.onCountdownTick(remaining);

      this.countdownTimer = setInterval(async () => {
        remaining -= 1;
        if (remaining > 0) {
          if (typeof hooks.onCountdownTick === 'function') hooks.onCountdownTick(remaining);
        } else {
          this.cancelCountdown();
          if (typeof hooks.onCountdownEnd === 'function') hooks.onCountdownEnd();
          const res = await runCapture();
          resolve(res);
        }
      }, 1000);
    });
  }
}

export {
  watermarkState,
  WATERMARK_TEMPLATES,
  DEFAULT_LOGO_SRC,
  initLogos,
  setCustomMainLogo,
  setCustomSmallLogo,
  resetLogosToDefault,
  loadWatermarkState,
  saveWatermarkState,
  enforceTemplateLocks,
  renderTemplateThumbnail,
  renderLivePreviewToCanvas,
  getCompassDirection
};
