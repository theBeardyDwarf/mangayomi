const mangayomiSources = [{
    "name": "Hentaila",
    "lang": "es",
    "baseUrl": "https://hentaila.com",
    "apiUrl": "",
    "iconUrl": "https://hentaila.com/favicon.ico",
    "typeSource": "single",
    "itemType": 1,
    "isNsfw": true,
    "version": "0.0.1",
    "pkgPath": "hentaila.js"
}];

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

    // 1. Populares
    async getPopular(page) {
        const url = `${this.source.baseUrl}/directorio?order=popular&p=${page}`;
        return await this.parseDirectory(url);
    }

    // 2. Últimos actualizados
    async getLatestUpdates(page) {
        const url = `${this.source.baseUrl}/directorio?order=recent&p=${page}`;
        return await this.parseDirectory(url);
    }

    // 3. Búsqueda
    async search(query, page, filters) {
        const url = `${this.source.baseUrl}/directorio?q=${encodeURIComponent(query)}&p=${page}`;
        return await this.parseDirectory(url);
    }

    async parseDirectory(url) {
        const res = await this.client.get(url, this.getHeaders(url));
        const doc = new Document(res.body);
        const list = [];

        for (const el of doc.select("article.hentai, div.grid article")) {
            const title = el.selectFirst("h2, .h-title")?.text?.trim();
            const link = el.selectFirst("a")?.attr("href");
            const img = el.selectFirst("img");
            const src = img?.attr("data-src") || img?.attr("src");
            const imageUrl = src?.startsWith("http") ? src : `${this.source.baseUrl}${src}`;
            if (title && link) {
                list.push({ name: title, imageUrl, link });
            }
        }
        return { list, hasNextPage: list.length >= 12 };
    }

    // 4. Detalles y lista de episodios
    async getDetail(url) {
        const fullUrl = url.startsWith("http") ? url : `${this.source.baseUrl}${url}`;
        const res = await this.client.get(fullUrl, this.getHeaders(fullUrl));
        const doc = new Document(res.body);

        const name = doc.selectFirst("h1")?.text?.trim();
        const img = doc.selectFirst("figure img, div.cover img");
        const src = img?.attr("data-src") || img?.attr("src");
        const imageUrl = src?.startsWith("http") ? src : `${this.source.baseUrl}${src}`;
        const description = doc.selectFirst("div.entry p, p.description")?.text?.trim() || "";
        const genre = doc.select("a[href*='/genero/']").map(g => g.text.trim());
        const chapters = [];

        for (const ep of doc.select("div.episodes-list a, ul.episodes a, article.episode a")) {
            const epUrl = ep.attr("href");
            const epTitle = ep.selectFirst("span, h3")?.text?.trim() || ep.text.trim();
            if (epUrl) {
                chapters.push({
                    name: epTitle,
                    url: epUrl,
                    dateUpload: String(Date.now()),
                    scanlator: ""
                });
            }
        }

        return {
            name,
            imageUrl,
            description,
            author: "",
            status: 0,
            genre,
            chapters
        };
    }

    // 5. Extracción de servidores de video del episodio
    async getVideoList(url) {
        const fullUrl = url.startsWith("http") ? url : `${this.source.baseUrl}${url}`;
        const res = await this.client.get(fullUrl, this.getHeaders(fullUrl));
        const videos = [];

        // Extraer enlaces de embeds desde el script interno (videos = [[...], ...]) o iframes
        const scriptMatch = res.body.match(/var\s+videos\s*=\s*(\[\[[\s\S]*?\]\]);/);
        const embedUrls = [];

        if (scriptMatch) {
            try {
                const rawList = JSON.parse(scriptMatch[1]);
                for (const item of rawList) {
                    if (item[1]) embedUrls.push(item[1]);
                }
            } catch (e) {}
        }

        // Respaldo: buscar iframes directos en el HTML
        const doc = new Document(res.body);
        for (const iframe of doc.select("iframe")) {
            const src = iframe.attr("src") || iframe.attr("data-src");
            if (src && !embedUrls.includes(src)) embedUrls.push(src);
        }

        for (const rawLink of embedUrls) {
            const link = rawLink.startsWith("//") ? `https:${rawLink}` : rawLink;
            try {
                if (link.includes("streamwish") || link.includes("wish") || link.includes("hlswish")) {
                    const extracted = await streamWishExtractor(link, "StreamWish");
                    videos.push(...extracted);
                } else if (link.includes("vidhide") || link.includes("filelions")) {
                    const extracted = await vidHideExtractor(link, "VidHide");
                    videos.push(...extracted);
                } else if (link.includes("mp4upload")) {
                    const extracted = await mp4UploadExtractor(link, this.getHeaders(link), "Mp4Upload");
                    videos.push(...extracted);
                } else if (link.includes("streamtape")) {
                    const extracted = await streamTapeExtractor(link, "StreamTape");
                    videos.push(...extracted);
                } else if (link.includes("yourupload")) {
                    const extracted = await yourUploadExtractor(link, this.getHeaders(link), "YourUpload");
                    videos.push(...extracted);
                } else if (link.endsWith(".mp4") || link.endsWith(".m3u8")) {
                    videos.push({
                        url: link,
                        originalUrl: link,
                        quality: "Directo",
                        headers: this.getHeaders(link)
                    });
                }
            } catch (e) {}
        }

        return videos;
    }

    getFilterList() { return []; }
    getSourcePreferences() { return []; }
}
