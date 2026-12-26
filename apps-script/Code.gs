const SPREADSHEET_ID = "18vNRyLdUpVe_izxvZLr8E4CylpIY3L2zLxP8dC97tCA";
const API_TOKEN = "THCS_LC_2026";

function doPost(e) {
  try {
    const data = JSON.parse(e.postData.contents || "{}");
    if (data.token !== API_TOKEN) {
      return jsonOut({ ok: false, error: "Invalid token" });
    }

    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const isGame = data.mode === "game";
    const sheetName = isGame ? "GameResults" : "ExamResults";
    let sheet = ss.getSheetByName(sheetName);

    if (!sheet) {
      sheet = ss.insertSheet(sheetName);
      if (isGame) {
        sheet.appendRow([
          "Timestamp", "Grade", "Class", "StudentName",
          "GameId", "GameTitle", "Score", "Correct", "Wrong",
          "Accuracy%", "DurationSec", "Badge", "WrongIds"
        ]);
      } else {
        sheet.appendRow([
          "Timestamp", "Grade", "Class", "StudentName",
          "ExamId", "Score", "Correct", "Total",
          "ExitCount", "DurationSec"
        ]);
      }
    }

    if (isGame) {
      sheet.appendRow([
        new Date(),
        data.grade || "",
        data.className || "",
        data.studentName || "",
        data.gameId || "",
        data.gameTitle || "",
        data.score ?? 0,
        data.correct ?? 0,
        data.wrong ?? 0,
        data.accuracy ?? 0,
        data.durationSec ?? 0,
        data.badge || "",
        Array.isArray(data.wrongQuestionIds) ? data.wrongQuestionIds.join(",") : ""
      ]);
    } else {
      sheet.appendRow([
        new Date(),
        data.grade || "",
        data.className || "",
        data.studentName || "",
        data.examId || "",
        data.score ?? 0,
        data.correct ?? 0,
        data.total ?? 0,
        data.exitCount ?? 0,
        data.durationSec ?? 0
      ]);
    }

    return jsonOut({ ok: true });
  } catch (err) {
    return jsonOut({ ok: false, error: String(err) });
  }
}

function jsonOut(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
