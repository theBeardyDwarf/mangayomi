const mangayomiSources = [{
    "name": "AnimeAV1",
    "lang": "es",
    "baseUrl": "https://animeav1.com",
    "apiUrl": "",
    "iconUrl": "https://animeav1.com/favicon.ico",
    "typeSource": "single",
    "itemType": 1, // 0 = Manga, 1 = Anime, 2 = Novela
    "isNsfw": false,
    "version": "0.0.1",
    "dateFormat": "",
    "dateFormatLocale": "",
    "pkgPath": "anime/src/es/animeav1.js"
}];

class DefaultExtension extends MProvider {
    getHeaders(url) {
        return {
            "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36",
            "Referer": this.source.baseUrl + "/"
        };
    }

    async request(url) {
        const res = await new Client().get(url, this.getHeaders(url));
        return res.body;
    }

    async getPopular(page) {
        // Ajusta la ruta según la URL real de catálogo/populares de animeav1
        const html = await this.request(`${this.source.baseUrl}/catalogo?order=popular&page=${page}`);
        return this.parseAnimeList(html);
    }

    async getLatestUpdates(page) {
        const html = await this.request(`${this.source.baseUrl}/catalogo?order=latest&page=${page}`);
        return this.parseAnimeList(html);
    }

    async search(query, page, filters) {
        const html = await this.request(`${this.source.baseUrl}/catalogo?search=${encodeURIComponent(query)}&page=${page}`);
        return this.parseAnimeList(html);
    }

    parseAnimeList(html) {
        const doc = new Document(html);
        const list = [];
        // TODO: Reemplaza 'article.anime-card' con el selector real de las tarjetas
        const items = doc.select("article.anime-card");

        for (const item of items) {
            const linkEl = item.selectFirst("a");
            const imgEl = item.selectFirst("img");
            if (!linkEl) continue;

            const link = linkEl.attr("href");
            const name = linkEl.attr("title") || item.selectFirst("h3")?.text?.trim() || "";
            const imageUrl = imgEl ? (imgEl.attr("data-src") || imgEl.attr("src")) : "";

            list.push({
                name: name,
                imageUrl: imageUrl.startsWith("http") ? imageUrl : `${this.source.baseUrl}${imageUrl}`,
                link: link.startsWith("http") ? link : `${this.source.baseUrl}${link}`
            });
        }

        // Verifica si existe botón de página siguiente
        const hasNextPage = doc.selectFirst("a[rel='next'], .pagination .next") !== null;
        return { list, hasNextPage };
    }

    async getDetail(url) {
        const html = await this.request(url);
        const doc = new Document(html);

        // TODO: Ajusta selectores según el HTML de la ficha del anime
        const name = doc.selectFirst("h1")?.text?.trim() || "";
        const description = doc.selectFirst(".synopsis, p.description")?.text?.trim() || "";
        const imageUrl = doc.selectFirst(".poster img")?.attr("src") || "";
        const statusText = doc.selectFirst(".status")?.text?.toLowerCase() || "";
        
        // Estados en Mangayomi: 0 = En emisión, 1 = Finalizado, 5 = Desconocido
        const status = statusText.includes("emisión") ? 0 : statusText.includes("finalizado") ? 1 : 5;

        const genre = [];
        for (const g of doc.select(".genres a")) {
            genre.push(g.text.trim());
        }

        const chapters = [];
        // TODO: Extrae los episodios (si vienen en HTML o parseando un <script> JSON)
        for (const ep of doc.select(".episodes-list a")) {
            chapters.push({
                name: ep.text.trim(),
                url: ep.attr("href").startsWith("http") ? ep.attr("href") : `${this.source.baseUrl}${ep.attr("href")}`
            });
        }

        return {
            name,
            imageUrl,
            description,
            status,
            genre,
            chapters // Mangayomi espera los episodios en orden descendente (del más nuevo al 1)
        };
    }

    async getVideoList(url) {
        const html = await this.request(url);
        const videos = [];

        // Ejemplo de cómo usar los extractores nativos de Mangayomi una vez tengas la URL del embed:
        // const streamwishVideos = await streamWishExtractor(embedUrl, "StreamWish");
        // videos.push(...streamwishVideos);
        //
        // Otros extractores globales disponibles en el entorno JS de Mangayomi:
        // filemoonExtractor(url, ""), mp4UploadExtractor(url, ""), doodExtractor(url, ""),
        // voeExtractor(url, ""), okruExtractor(url), yourUploadExtractor(url, ""), mixDropExtractor(url, "")

        return videos;
    }

    getFilterList() {
        return [];
    }
}
