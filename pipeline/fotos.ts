const UA = "content-automation/0.1 (video pipeline; contact via GitHub JohnRodriguezM)";
const titulos = ["Canned Milo In Store.jpg", "Cafe Valdez 3362.JPG", "Cafe Valdez 3364.JPG", "Milo2016.jpg"];
(async () => {
  for (const [filtro, ancho] of [["LicenseShortName|Artist", "1280"], ["LicenseShortName|DateTimeOriginal", "330"]]) for (const t of titulos) {
    const u = new URL("https://commons.wikimedia.org/w/api.php");
    Object.entries({ action: "query", format: "json", prop: "imageinfo", iiprop: "url|extmetadata|mime|size", iiextmetadatafilter: filtro, titles: `File:${t}`, redirects: "1", iiurlwidth: ancho }).forEach(([k, v]) => u.searchParams.set(k, v));
    const r = await fetch(u, { headers: { "User-Agent": UA } });
    console.log("DEP", r.status, filtro, ancho, (await r.text()).slice(0, 900));
    await new Promise((s) => setTimeout(s, 1500));
  }
})();
