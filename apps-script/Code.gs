function doGet() {
  return HtmlService.createHtmlOutputFromFile("Index")
    .addMetaTag("viewport", "width=device-width, initial-scale=1");
}
