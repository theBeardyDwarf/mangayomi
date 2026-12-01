La captura muestra el error exacto en `getPageList` (línea 488):
`TypeError: not a function`

Esto ocurre porque dentro de `gg.js`, el archivo original de Hitomi inicia con `var gg = {};` en lugar de usar el parámetro `gg` que le pasamos a `new Function("gg", ...)`, por lo que al ejecutar `evalFn(gg)` se crea una variable local `var gg = {}` que sombrea el argumento y deja vacío el objeto externo (`gg.s` queda `undefined`).

Para corregirlo sin depender de variables globales ni de `new Function`, reemplaza `var gg = {};` por `return` en `ggBody` o parsea `gg.js` directamente de forma limpia.

### Archivo completo: `mangas.js` (Versión `0.0.8`)

Aquí tienes el archivo **`mangas.js` completo** actualizado a **`0.0.8`** con esa línea corregida (recuerda subir también `"version": "0.0.8"` en tu `index.json`):

```javascript
const mangayomiSources = [
    {
        "name": "TuMangaOnline",
        "lang": "es",
        "baseUrl": "https://zonatmo.com",
        "apiUrl": "",
        "iconUrl": "https://zonatmo.com/favicon.ico",
        "typeSource": "multi",
        "itemType": 0,
        "isNsfw": false,
        "version": "0.0.8",
        "pkgPath": "mangas.js"
    },
    {
        "name": "LectorManga",
        "lang": "es",
        "baseUrl": "https://lectormanga.com",
        "apiUrl": "",
        "iconUrl": "https://lectormanga.com/favicon.ico",
        "typeSource": "multi",
        "itemType": 0,
        "isNsfw": false,
        "version": "0.0.8",
        "pkgPath": "mangas.js"
    },
    {
        "name": "Olympus Scanlation",
        "lang": "es",
        "baseUrl": "https://olympusbiblioteca.com",
        "apiUrl": "https://dashboard.olympusbiblioteca.com/api",
        "iconUrl": "https://olympusbiblioteca.com/favicon.ico",
        "typeSource": "multi",
        "itemType": 0,
        "isNsfw": false,
        "version": "0.0.8",
        "pkgPath": "mangas.js"
    },
    {
        "name": "InManga",
        "lang": "es",
        "baseUrl": "https://inmanga.com",
        "apiUrl": "",
        "iconUrl": "https://inmanga.com/favicon.ico",
        "typeSource": "multi",
        "itemType": 0,
        "isNsfw": false,
        "version": "0.0.8",
        "pkgPath": "mangas.js"
    },
    {
        "name": "VisorManga",
        "lang": "es",
        "baseUrl": "https://visormanga.com",
        "apiUrl": "",
        "iconUrl": "https://visormanga.com/favicon.ico",
        "typeSource": "multi",
        "itemType": 0,
        "isNsfw": false,
        "version": "0.0.8",
        "pkgPath": "mangas.js"
    },
    {
        "name": "Plot Twist No Fansub",
        "lang": "es",
        "baseUrl": "https://www.plottwistnofansub.com",
        "apiUrl": "",
        "iconUrl": "https://www.plottwistnofansub.com/favicon.ico",
        "typeSource": "multi",
        "itemType": 0,
        "isNsfw": false,
        "version": "0.0.8",
        "pkgPath": "mangas.js"
    },
    {
        "name": "Shadow Manga",
        "lang": "es",
        "baseUrl": "https://shadowmangas.com",
        "apiUrl": "",
        "iconUrl": "https://shadowmangas.com/favicon.ico",
        "typeSource": "multi",
        "itemType": 0,
        "isNsfw": false,
        "version": "0.0.8",
        "pkgPath": "mangas.js"
    },
    {
        "name": "Hitomi",
        "lang": "all",
        "baseUrl": "https://hitomi.la",
        "apiUrl": "https://ltn.gold-usergeneratedcontent.net",
        "iconUrl": "https://hitomi.la/favicon-32x32.png",
        "typeSource": "multi",
        "itemType": 0,
        "isNsfw": true,
        "version": "0.0.8",
        "pkgPath": "mangas.js"
    }
];

class DefaultExtension extends MProvider {
    constructor() {
        super();
        this.client = new Client();
    }

    getHeaders(url) {
        return {
            "User-Agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1",
            "Referer": this.source.baseUrl + "/"
        };
    }

    getEngine() {
        const name = this.source.name;
        if (name === "TuMangaOnline" || name === "LectorManga") return "tmo";
        if (name === "Olympus Scanlation") return "olympus";
        if (name === "InManga") return "inmanga";
        if (name === "Hitomi") return "hitomi";
        return "madara";
    }

    // ==========================================
    // 1. POPULARES, ÚLTIMOS Y BÚSQUEDA
    // ==========================================
    async getPopular(page) {
        return await this.fetchDirectory("", page, "popular");
    }

    async getLatestUpdates(page) {
        return await this.fetchDirectory("", page, "latest");
    }

    async search(query, page, filters) {
        return await this.fetchDirectory(query, page, "search");
    }

    async fetchDirectory(query, page, mode) {
        const engine = this.getEngine();
        const base = this.source.baseUrl;
        const list = [];

        if (engine === "tmo") {
            const order = mode === "latest" ? "updated" : "likes_count";
            const url = `${base}/library?order_item=${order}&order_dir=desc&title=${encodeURIComponent(query)}&_pg=1&page=${page}`;
            const res = await this.client.get(url, this.getHeaders(url));
            const doc = new Document(res.body);

            for (const el of doc.select("div.element")) {
                const title = el.selectFirst("h4.text-truncate")?.text?.trim();
                const link = el.selectFirst("a")?.attr("href");
                const style = el.selectFirst("style")?.text || "";
                const bgMatch = style.match(/url\(['"]?(.*?)['"]?\)/);
                const imageUrl = bgMatch ? bgMatch[1] : el.selectFirst("img")?.attr("src");
                if (title && link) list.push({ name: title, imageUrl, link });
            }
            return { list, hasNextPage: list.length >= 24 };
        }

        if (engine === "olympus") {
            const olympusApi = "https://dashboard.olympusbiblioteca.com/api";
            const url = query
                ? `${olympusApi}/search?name=${encodeURIComponent(query)}&page=${page}`
                : `${olympusApi}/series?page=${page}&direction=desc&type=comic`;
            const res = await this.client.get(url, this.getHeaders(url));
            const json = JSON.parse(res.body);
            const items = json.data?.series?.data || json.data || [];

            for (const item of items) {
                list.push({
                    name: item.name,
                    imageUrl: item.cover,
                    link: `/series/comic-${item.slug}`
                });
            }
            return { list, hasNextPage: items.length > 0 };
        }

        if (engine === "inmanga") {
            const skip = (page - 1) * 10;
            const sort = mode === "latest" ? 2 : 1;
            const url = `${base}/manga/getMangasConsultResult`;
            const body = `filter%5Bgeneres%5D%5B%5D=-1&filter%5BqueryString%5D=${encodeURIComponent(query)}&filter%5Bskip%5D=${skip}&filter%5Btake%5D=10&filter%5Bsortby%5D=${sort}`;
            const headers = { ...this.getHeaders(url), "Content-Type": "application/x-www-form-urlencoded" };
            const res = await this.client.post(url, headers, body);
            const doc = new Document(res.body);

            for (const el of doc.select("a.manga-result-container")) {
                const title = el.selectFirst("h4.m0")?.text?.trim();
                const link = el.attr("href");
                const img = el.selectFirst("img")?.attr("data-src") || el.selectFirst("img")?.attr("src");
                const imageUrl = img?.startsWith("http") ? img : `${base}${img}`;
                if (title && link) list.push({ name: title, imageUrl, link });
            }
            return { list, hasNextPage: list.length >= 10 };
        }

        if (engine === "hitomi") {
            const ltnUrl = "https://ltn.gold-usergeneratedcontent.net";
            const perPage = 25;
            const start = (page - 1) * perPage;
            const end = start + perPage - 1;
            const nozomiUrl = query
                ? `${ltnUrl}/tag/${encodeURIComponent(query.toLowerCase().trim().replace(/\s+/g, "_"))}-all.nozomi`
                : `${ltnUrl}/index-spanish.nozomi`;

            const headers = {
                ...this.getHeaders(nozomiUrl),
                "Range": `bytes=${start * 4}-${(end * 4) + 3}`
            };
            const res = await this.client.get(nozomiUrl, headers);

            let bytes = [];
            if (res.bodyBytes && res.bodyBytes.length > 0) {
                bytes = res.bodyBytes;
            } else if (res.body && res.body.length > 0) {
                for (let k = 0; k < res.body.length; k++) {
                    bytes.push(res.body.charCodeAt(k) & 0xFF);
                }
            }

            const ids = [];
            for (let i = 0; i + 3 < bytes.length; i += 4) {
                const id = ((bytes[i] << 24) | (bytes[i + 1] << 16) | (bytes[i + 2] << 8) | bytes[i + 3]) >>> 0;
                if (id > 0) ids.push(id);
            }

            for (const id of ids) {
                const blockUrl = `${ltnUrl}/galleryblock/${id}.html`;
                const bRes = await this.client.get(blockUrl, this.getHeaders(blockUrl));
                const bDoc = new Document(bRes.body);
                const a = bDoc.selectFirst("h1.lillie a, h1 a");
                const title = a?.text?.trim();
                const rawLink = a?.attr("href") || "";
                const link = rawLink.startsWith("http") ? rawLink : `https://hitomi.la${rawLink}`;

                const sourceEl = bDoc.selectFirst("picture source");
                const imgEl = bDoc.selectFirst("img");
                let rawImg = sourceEl?.attr("srcset")?.split(" ")[0] || imgEl?.attr("data-src") || imgEl?.attr("src") || "";
                if (rawImg.startsWith("//")) rawImg = `https:${rawImg}`;
                else if (rawImg.startsWith("/")) rawImg = `https://tn.gold-usergeneratedcontent.net${rawImg}`;

                if (title && rawLink) {
                    list.push({ name: title, imageUrl: rawImg, link });
                }
            }
            return { list, hasNextPage: ids.length === perPage };
        }

        // Motor Madara (VisorManga, Plot Twist No Fansub, Shadow Manga)
        const sort = mode === "latest" ? "latest" : "views";
        const url = `${base}/page/${page}/?s=${encodeURIComponent(query)}&post_type=wp-manga&m_orderby=${sort}`;
        const res = await this.client.get(url, this.getHeaders(url));
        const doc = new Document(res.body);

        const selector = query ? "div.c-tabs-item__content" : "div.page-item-detail";
        for (const el of doc.select(selector)) {
            const a = el.selectFirst("div.post-title a, h3 a");
            const title = a?.text?.trim();
            const link = a?.attr("href");
            const img = el.selectFirst("img");
            const imageUrl = img?.attr("data-src") || img?.attr("data-lazy-src") || img?.attr("src");
            if (title && link) list.push({ name: title, imageUrl, link });
        }
        return { list, hasNextPage: list.length > 0 };
    }

    // ==========================================
    // 2. DETALLES Y LISTA DE CAPÍTULOS
    // ==========================================
    async getDetail(url) {
        const engine = this.getEngine();
        const base = this.source.baseUrl;
        const fullUrl = url.startsWith("http") ? url : `${base}${url}`;

        if (engine === "olympus") {
            const olympusApi = "https://dashboard.olympusbiblioteca.com/api";
            const slug = fullUrl.split("comic-")[1]?.split("/")[0];
            const apiSeries = `${olympusApi}/series/${slug}`;
            const sRes = await this.client.get(apiSeries, this.getHeaders(apiSeries));
            const sData = JSON.parse(sRes.body).data;

            const chRes = await this.client.get(`${apiSeries}/chapters?page=1&direction=desc`, this.getHeaders(apiSeries));
            const chData = JSON.parse(chRes.body).data?.data || [];

            const chapters = chData.map(c => ({
                name: `Capítulo ${c.name}`,
                url: `/capitulo/${c.id}/comic-${slug}`,
                dateUpload: String(Date.parse(c.published_at) || Date.now()),
                scanlator: "Olympus"
            }));

            return {
                name: sData.name,
                imageUrl: sData.cover,
                description: sData.summary || "",
                author: "",
                status: 0,
                genre: (sData.genres || []).map(g => g.name),
                chapters
            };
        }

        if (engine === "hitomi") {
            const ltnUrl = "https://ltn.gold-usergeneratedcontent.net";
            const idMatch = fullUrl.match(/(\d+)\.html/);
            const id = idMatch ? idMatch[1] : fullUrl.split("-").pop().replace(".html", "");
            const infoUrl = `${ltnUrl}/galleries/${id}.js`;
            const iRes = await this.client.get(infoUrl, this.getHeaders(infoUrl));
            const jsonStr = iRes.body.replace(/^var\s+galleryinfo\s*=\s*/, "").replace(/;?\s*$/, "");
            const info = JSON.parse(jsonStr);

            const hash = info.files[0].hash;
            const sub = hash.slice(-1);
            const dir = hash.slice(-3, -1);
            const imageUrl = `https://tn.gold-usergeneratedcontent.net/webpbigtn/${sub}/${dir}/${hash}.webp`;
            const genre = (info.tags || []).map(t => t.tag);
            const author = (info.artists || []).map(a => a.artist).join(", ");

            return {
                name: info.title,
                imageUrl,
                description: `Tipo: ${info.type || "doujinshi"} | Idioma: ${info.language || "N/A"} | Páginas: ${info.files.length}`,
                author,
                status: 1,
                genre,
                chapters: [{
                    name: `Galería completa (${info.files.length} págs.)`,
                    url: `https://hitomi.la/reader/${id}.html`,
                    dateUpload: String(Date.parse(info.date) || Date.now()),
                    scanlator: ""
                }]
            };
        }

        const res = await this.client.get(fullUrl, this.getHeaders(fullUrl));
        const doc = new Document(res.body);

        if (engine === "tmo") {
            const name = doc.selectFirst("h1.element-title")?.text?.trim();
            const imageUrl = doc.selectFirst("img.book-thumbnail")?.attr("src");
            const description = doc.selectFirst("p.element-description")?.text?.trim();
            const genre = doc.select("a.badge").map(e => e.text.trim());
            const chapters = [];

            for (const ch of doc.select("li.upload-link")) {
                const chTitle = ch.selectFirst("div.col-10")?.text?.trim() || "Capítulo";
                const scan = ch.selectFirst("div.col-6 a")?.text?.trim() || "";
                const btn = ch.selectFirst("a.btn-sm");
                const chUrl = btn?.attr("href");
                if (chUrl) {
                    chapters.push({
                        name: chTitle,
                        url: chUrl,
                        dateUpload: String(Date.now()),
                        scanlator: scan
                    });
                }
            }
            return { name, imageUrl, description, author: "", status: 0, genre, chapters };
        }

        if (engine === "inmanga") {
            const name = doc.selectFirst("h1")?.text?.trim();
            const imageUrl = doc.selectFirst("div.thumbnail img")?.attr("src");
            const description = doc.selectFirst("div.panel-body")?.text?.trim();
            const uuid = fullUrl.split("/").pop();
            const chRes = await this.client.get(`${base}/chapter/getall?mangaIdentification=${uuid}`, this.getHeaders(fullUrl));
            const chJson = JSON.parse(JSON.parse(chRes.body).data);
            const chapters = (chJson.result || []).sort((a, b) => b.Number - a.Number).map(c => ({
                name: `Capítulo ${c.Number}`,
                url: `/ver/manga/${name}/${c.Number}/${c.Identification}`,
                dateUpload: String(Date.now()),
                scanlator: "InManga"
            }));
            return { name, imageUrl, description, author: "", status: 0, genre: [], chapters };
        }

        // Motor Madara
        const name = doc.selectFirst("div.post-title h1")?.text?.trim();
        const imgEl = doc.selectFirst("div.summary_image img");
        const imageUrl = imgEl?.attr("data-src") || imgEl?.attr("src");
        const description = doc.selectFirst("div.summary__content")?.text?.trim();
        const genre = doc.select("div.genres-content a").map(e => e.text.trim());
        const chapters = [];

        for (const ch of doc.select("li.wp-manga-chapter a")) {
            const chName = ch.text.trim();
            const chUrl = ch.attr("href");
            if (chName && chUrl) {
                chapters.push({
                    name: chName,
                    url: chUrl,
                    dateUpload: String(Date.now()),
                    scanlator: ""
                });
            }
        }
        return { name, imageUrl, description, author: "", status: 0, genre, chapters };
    }

    // ==========================================
    // 3. PÁGINAS DEL LECTOR
    // ==========================================
    async getPageList(url) {
        const engine = this.getEngine();
        const base = this.source.baseUrl;
        const fullUrl = url.startsWith("http") ? url : `${base}${url}`;
        const defaultHeaders = this.getHeaders(fullUrl);

        if (engine === "tmo") {
            const res1 = await this.client.get(fullUrl, defaultHeaders);
            let cascadeUrl = fullUrl.replace("/paginated", "/cascade");
            if (!cascadeUrl.includes("/cascade")) {
                const doc1 = new Document(res1.body);
                const meta = doc1.selectFirst("meta[http-equiv='refresh']")?.attr("content");
                if (meta && meta.includes("url=")) {
                    cascadeUrl = meta.split("url=")[1].replace("/paginated", "/cascade");
                }
            }
            const res2 = await this.client.get(cascadeUrl, { ...defaultHeaders, "Referer": fullUrl });
            const doc2 = new Document(res2.body);
            const pages = [];
            for (const img of doc2.select("div.viewer-container img, img.viewer-img")) {
                const src = img.attr("data-src") || img.attr("src");
                if (src) {
                    pages.push({
                        url: src.trim(),
                        headers: { ...defaultHeaders, "Referer": cascadeUrl }
                    });
                }
            }
            return pages;
        }

        if (engine === "olympus") {
            const olympusApi = "https://dashboard.olympusbiblioteca.com/api";
            const capId = fullUrl.split("/capitulo/")[1]?.split("/")[0];
            const slug = fullUrl.split("comic-")[1];
            const apiUrl = `${olympusApi}/series/${slug}/chapters/${capId}?type=comic`;
            const res = await this.client.get(apiUrl, defaultHeaders);
            const json = JSON.parse(res.body);
            const rawPages = json.data?.chapter?.pages || [];
            return rawPages.map(p => ({
                url: p,
                headers: defaultHeaders
            }));
        }

        if (engine === "inmanga") {
            const capUuid = fullUrl.split("/").pop();
            const res = await this.client.get(`${base}/chapter/chapterIndexControls?identification=${capUuid}`, defaultHeaders);
            const doc = new Document(res.body);
            const pages = [];
            for (const opt of doc.select("select#PageList option")) {
                const pageId = opt.attr("value");
                const pageNum = opt.text.trim();
                if (pageId) {
                    pages.push({
                        url: `https://pack-yak.intomanga.com/images/manga/chapter/${capUuid}/page/${pageNum}/${pageId}`,
                        headers: defaultHeaders
                    });
                }
            }
            return pages;
        }

        if (engine === "hitomi") {
            const ltnUrl = "https://ltn.gold-usergeneratedcontent.net";
            const id = fullUrl.match(/(\d+)\.html/)[1];
            const ggRes = await this.client.get(`${ltnUrl}/gg.js`, defaultHeaders);
            const ggBody = ggRes.body;

            // Eliminar "var gg = {};" del script de Hitomi para que use el objeto 'gg' inyectado
            const cleanGg = ggBody.replace(/var\s+gg\s*=\s*\{\s*\}\s*;?/, "");
            const gg = {};
            const evalFn = new Function("gg", cleanGg + "; return gg;");
            evalFn(gg);

            const infoRes = await this.client.get(`${ltnUrl}/galleries/${id}.js`, defaultHeaders);
            const info = JSON.parse(infoRes.body.replace(/^var\s+galleryinfo\s*=\s*/, "").replace(/;?\s*$/, ""));

            const hitomiImgHeaders = {
                "User-Agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1",
                "Referer": `https://hitomi.la/reader/${id}.html`
            };

            return info.files.map(file => {
                const hash = file.hash;
                const s = gg.s ? gg.s(hash) : parseInt(hash.slice(-1) + hash.slice(-3, -1), 16);
                const m = gg.m ? gg.m(s) : 0;
                const ext = file.haswebp ? "webp" : (file.hasavif ? "avif" : "webp");
                const prefix = ext === "avif" ? "a" : "w";
                const subdomain = `${prefix}${m + 1}`;
                return {
                    url: `https://${subdomain}.gold-usergeneratedcontent.net/${ext}/${gg.b}${s}/${hash}.${ext}`,
                    headers: hitomiImgHeaders
                };
            });
        }

        // Motor Madara
        const res = await this.client.get(fullUrl, defaultHeaders);
        const doc = new Document(res.body);
        const pages = [];
        for (const img of doc.select("div.page-break img, div.reading-content img")) {
            const src = img.attr("data-src") || img.attr("data-lazy-src") || img.attr("src");
            if (src) {
                pages.push({
                    url: src.trim(),
                    headers: defaultHeaders
                });
            }
        }
        return pages;
    }

    getFilterList() { return []; }
    getSourcePreferences() { return []; }
}

```
