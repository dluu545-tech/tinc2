export class ProctorFullscreen {
  constructor({ maxExits = 3, onViolation, onAutoSubmit } = {}) {
    this.maxExits = maxExits;
    this.onViolation = onViolation;
    this.onAutoSubmit = onAutoSubmit;
    this.exitCount = 0;
    this.active = false;

    this._handleFullscreenChange = () => {
      if (!this.active) return;
      if (!document.fullscreenElement) {
        this._registerViolation("Thoát chế độ toàn màn hình");
      }
    };

    this._handleVisibilityChange = () => {
      if (!this.active) return;
      if (document.hidden) {
        this._registerViolation("Rời khỏi tab làm bài");
      }
    };
  }

  async start() {
    this.exitCount = 0;
    this.active = true;
    document.addEventListener("fullscreenchange", this._handleFullscreenChange);
    document.addEventListener("visibilitychange", this._handleVisibilityChange);

    try {
      const el = document.documentElement;
      if (el.requestFullscreen && !document.fullscreenElement) {
        await el.requestFullscreen();
      }
    } catch (err) {
      console.warn("Không thể bật toàn màn hình tự động:", err);
    }
  }

  stop() {
    this.active = false;
    document.removeEventListener("fullscreenchange", this._handleFullscreenChange);
    document.removeEventListener("visibilitychange", this._handleVisibilityChange);

    if (document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }
  }

  async reEnterFullscreen() {
    try {
      if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
      }
    } catch (err) {
      console.warn("Không thể quay lại toàn màn hình:", err);
    }
  }

  _registerViolation(reason) {
    this.exitCount += 1;
    if (typeof this.onViolation === "function") {
      this.onViolation({
        reason,
        exitCount: this.exitCount,
        maxExits: this.maxExits
      });
    }
    if (this.exitCount >= this.maxExits && typeof this.onAutoSubmit === "function") {
      this.stop();
      this.onAutoSubmit(this.exitCount);
    }
  }
}
