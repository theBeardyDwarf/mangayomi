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
        "version": "0.0.1",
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
        "version": "0.0.1",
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
        "version": "0.0.1",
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
        "version": "0.0.1",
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
        "version": "0.0.1",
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
        "version": "0.0.1",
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
        "version": "0.0.1",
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

    // Identificador del motor según la fuente seleccionada
    getEngine() {
        const name = this.source.name;
        if (name === "TuMangaOnline" || name === "LectorManga") return "tmo";
        if (name === "Olympus Scanlation") return "olympus";
        if (name === "InManga") return "inmanga";
        return "madara"; // VisorManga, Plot Twist, Shadow Manga
    }

    // ==========================================
    // 1. POPULARES Y BÚSQUEDA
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
            const url = query
                ? `${this.source.apiUrl}/search?name=${encodeURIComponent(query)}&page=${page}`
                : `${this.source.apiUrl}/series?page=${page}&direction=desc&type=comic`;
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
            const sort = mode === "latest" ? 2 : 1; // 1: Vistos, 2: Recientes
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

        if (engine === "olympus") {
            const slug = fullUrl.split("comic-")[1]?.split("/")[0];
            const apiSeries = `${this.source.apiUrl}/series/${slug}`;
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

        if (engine === "tmo") {
            // Seguir redirección a modo cascada
            const res1 = await this.client.get(fullUrl, this.getHeaders(fullUrl));
            let cascadeUrl = fullUrl.replace("/paginated", "/cascade");
            if (!cascadeUrl.includes("/cascade")) {
                const doc1 = new Document(res1.body);
                const meta = doc1.selectFirst("meta[http-equiv='refresh']")?.attr("content");
                if (meta && meta.includes("url=")) {
                    cascadeUrl = meta.split("url=")[1].replace("/paginated", "/cascade");
                }
            }
            const res2 = await this.client.get(cascadeUrl, { ...this.getHeaders(cascadeUrl), "Referer": fullUrl });
            const doc2 = new Document(res2.body);
            const pages = [];
            for (const img of doc2.select("div.viewer-container img, img.viewer-img")) {
                const src = img.attr("data-src") || img.attr("src");
                if (src) pages.push(src.trim());
            }
            return pages;
        }

        if (engine === "olympus") {
            const capId = fullUrl.split("/capitulo/")[1]?.split("/")[0];
            const slug = fullUrl.split("comic-")[1];
            const apiUrl = `${this.source.apiUrl}/series/${slug}/chapters/${capId}?type=comic`;
            const res = await this.client.get(apiUrl, this.getHeaders(apiUrl));
            const json = JSON.parse(res.body);
            return json.data?.chapter?.pages || [];
        }

        if (engine === "inmanga") {
            const capUuid = fullUrl.split("/").pop();
            const res = await this.client.get(`${base}/chapter/chapterIndexControls?identification=${capUuid}`, this.getHeaders(fullUrl));
            const doc = new Document(res.body);
            const pages = [];
            for (const opt of doc.select("select#PageList option")) {
                const pageId = opt.attr("value");
                const pageNum = opt.text.trim();
                if (pageId) {
                    pages.push(`https://pack-yak.intomanga.com/images/manga/chapter/${capUuid}/page/${pageNum}/${pageId}`);
                }
            }
            return pages;
        }

        // Motor Madara
        const res = await this.client.get(fullUrl, this.getHeaders(fullUrl));
        const doc = new Document(res.body);
        const pages = [];
        for (const img of doc.select("div.page-break img, div.reading-content img")) {
            const src = img.attr("data-src") || img.attr("data-lazy-src") || img.attr("src");
            if (src) pages.push(src.trim());
        }
        return pages;
    }

    getFilterList() { return []; }
    getSourcePreferences() { return []; }
}
