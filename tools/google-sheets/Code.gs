// Legacy social API only. Paid licenses are no longer supported.
function doPost(e) {
  let result;
  try {
    const request = JSON.parse(e.postData.contents);
    if (request.scope !== "social") throw new Error("Неизвестное действие");
    result = {ok: true, ...social_(request)};
  } catch (error) {
    result = {ok: false, error: error.message};
  }
  return ContentService.createTextOutput(JSON.stringify(result)).setMimeType(ContentService.MimeType.JSON);
}
