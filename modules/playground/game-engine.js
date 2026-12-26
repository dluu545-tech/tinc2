export class GameEngine {
  constructor({ gameId, gameTitle, totalQuestions, onFinish, onStateChange } = {}) {
    this.gameId = gameId;
    this.gameTitle = gameTitle;
    this.totalQuestions = totalQuestions;
    this.onFinish = onFinish;
    this.onStateChange = onStateChange;
    this.reset();
  }

  reset() {
    this.score = 0;
    this.correct = 0;
    this.wrong = 0;
    this.answered = 0;
    this.startTime = null;
    this.endTime = null;
    this.wrongQuestionIds = [];
  }

  start() {
    this.reset();
    this.startTime = Date.now();
    this._emit();
  }

  recordAnswer({ questionId, isCorrect, points = 10 }) {
    this.answered += 1;
    if (isCorrect) {
      this.correct += 1;
      this.score += points;
    } else {
      this.wrong += 1;
      if (questionId !== undefined) this.wrongQuestionIds.push(questionId);
    }
    this._emit();

    if (this.answered >= this.totalQuestions) {
      return this.finish();
    }
    return null;
  }

  getAccuracy() {
    if (this.answered === 0) return 0;
    return Math.round((this.correct / this.answered) * 100);
  }

  getBadge(accuracy) {
    if (accuracy >= 90) return "Xuất sắc";
    if (accuracy >= 75) return "Giỏi";
    if (accuracy >= 50) return "Đạt";
    return "Cần luyện thêm";
  }

  finish() {
    this.endTime = Date.now();
    const durationSec = Math.max(1, Math.round((this.endTime - this.startTime) / 1000));
    const accuracy = this.getAccuracy();
    const summary = {
      gameId: this.gameId,
      gameTitle: this.gameTitle,
      score: this.score,
      correct: this.correct,
      wrong: this.wrong,
      total: this.totalQuestions,
      accuracy,
      durationSec,
      badge: this.getBadge(accuracy),
      wrongQuestionIds: this.wrongQuestionIds,
      submittedAt: new Date().toISOString()
    };

    if (typeof this.onFinish === "function") {
      this.onFinish(summary);
    }
    return summary;
  }

  _emit() {
    if (typeof this.onStateChange === "function") {
      this.onStateChange({
        score: this.score,
        correct: this.correct,
        wrong: this.wrong,
        answered: this.answered,
        total: this.totalQuestions,
        progress: this.totalQuestions ? Math.round((this.answered / this.totalQuestions) * 100) : 0,
        accuracy: this.getAccuracy()
      });
    }
  }
}
