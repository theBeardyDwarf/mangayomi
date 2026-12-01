const mangayomiSources = [{
    "name": "AnimeAV1",
    "lang": "es",
    "baseUrl": "https://animeav1.com",
    "apiUrl": "",
    "iconUrl": "https://animeav1.com/favicon.ico",
    "typeSource": "single",
    "itemType": 1,
    "isNsfw": false,
    "version": "0.0.2",
    "dateFormat": "",
    "dateFormatLocale": "",
    "pkgPath": "animeav1.js"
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
        const html = await this.request(`${this.source.baseUrl}/catalogo?order=popular&page=${page}`);
        return this.parseAnimeList(html);
    }

    async getLatestUpdates(page) {
        const html = await this.request(`${this.source.baseUrl}/catalogo?order=latest_released&page=${page}`);
        return this.parseAnimeList(html);
    }

    async search(query, page, filters) {
        if (query && query.trim() !== "") {
            const html = await this.request(`${this.source.baseUrl}/catalogo?search=${encodeURIComponent(query)}&page=${page}`);
            return this.parseAnimeList(html);
        }
        return this.getPopular(page);
    }

    parseAnimeList(html) {
        const doc = new Document(html);
        const list = [];
        const items = doc.select('article[class*="group/item"]');

        for (const item of items) {
            const linkEl = item.selectFirst("a");
            if (!linkEl) continue;

            const href = linkEl.attr("href");
            const link = href.startsWith("http") ? href : `${this.source.baseUrl}${href}`;
            const name = item.selectFirst("header h3")?.text?.trim() || "";
            const imgEl = item.selectFirst(".bg-current img");
            const rawImg = imgEl ? imgEl.attr("src") : "";
            const imageUrl = rawImg.startsWith("http") ? rawImg : `${this.source.baseUrl}${rawImg}`;

            list.push({ name, imageUrl, link });
        }

        const hasNextPage = doc.selectFirst('.pointer-events-none:not([class*="max-sm:hidden"]) ~ a') !== null;
        return { list, hasNextPage };
    }

    async getDetail(url) {
        const html = await this.request(url);
        const doc = new Document(html);

        const name = doc.selectFirst("h1.line-clamp-2")?.text?.trim() || "";
        const description = doc.selectFirst(".entry > p")?.text?.trim() || "";
        const rawImg = doc.selectFirst("img.object-cover")?.attr("src") || "";
        const imageUrl = rawImg.startsWith("http") ? rawImg : `${this.source.baseUrl}${rawImg}`;

        const genre = [];
        for (const g of doc.select("header > .items-center > a")) {
            genre.push(g.text.trim());
        }

        let status = 5; // Desconocido
        for (const s of doc.select("header > .items-center.text-sm span")) {
            const txt = s.text;
            if (txt.includes("Finalizado")) status = 1;
            else if (txt.includes("En emisión")) status = 0;
        }

        // Extraer episodios del <script> de SvelteKit (node_ids -> episodes:[{id:..., number:...}])
        const chapters = [];
        const cleanBaseUrl = url.split("?")[0].split("#")[0];
        let scriptData = "";
        for (const sc of doc.select("script")) {
            const content = sc.data || sc.text || "";
            if (content.includes("node_ids")) {
                scriptData = content;
                break;
            }
        }

        const episodesMatch = scriptData.match(/episodes\s*:\s*\[([^\]]*)\]/);
        if (episodesMatch && episodesMatch[1]) {
            const epRegex = /\{\s*id\s*:\s*[0-9.]+\s*,\s*number\s*:\s*([0-9.]+)\s*\}/g;
            let m;
            while ((m = epRegex.exec(episodesMatch[1])) !== null) {
                const epNum = m[1];
                chapters.push({
                    name: `Episodio ${epNum}`,
                    url: `${cleanBaseUrl}/${epNum}`
                });
            }
        }

        // Mangayomi espera los episodios del más reciente al primero
        chapters.reverse();

        return {
            name,
            imageUrl,
            description,
            status,
            genre,
            chapters
        };
    }

    async getVideoList(url) {
        const html = await this.request(url);
        const doc = new Document(html);
        const videos = [];

        let scriptData = "";
        for (const sc of doc.select("script")) {
            const content = sc.data || sc.text || "";
            if (content.includes("node_ids")) {
                scriptData = content;
                break;
            }
        }
        if (!scriptData) return videos;

        const embedsPart = (scriptData.split("embeds:")[1] || "").split("downloads:")[0] || "";
        const downloadsPart = scriptData.split("downloads:")[1] || "";

        const extractServers = (block, lang) => {
            const results = [];
            const langRegex = new RegExp(`${lang}\\s*:\\s*\\[([^\\]]*)\\]`);
            const langMatch = block.match(langRegex);
            if (!langMatch || !langMatch[1]) return results;

            const serverRegex = /\{\s*server\s*:\s*"([^"]*)"\s*,\s*url\s*:\s*"([^"]*)"\s*\}/g;
            let m;
            while ((m = serverRegex.exec(langMatch[1])) !== null) {
                let serverUrl = m[2].replace(/\\u002F/g, "/").replace(/\\\//g, "/");
                if (!serverUrl.includes("mega.nz") && !serverUrl.includes("mega.co.nz")) {
                    serverUrl = serverUrl.split("?embed")[0];
                }
                results.push({ server: m[1], url: serverUrl, lang });
            }
            return results;
        };

        const rawServers = [
            ...extractServers(embedsPart, "SUB"),
            ...extractServers(embedsPart, "DUB"),
            ...extractServers(downloadsPart, "SUB"),
            ...extractServers(downloadsPart, "DUB")
        ];

        const seen = new Set();
        for (const item of rawServers) {
            const key = `${item.url}|${item.lang}`;
            if (seen.has(key)) continue;
            seen.add(key);

            const u = item.url.toLowerCase();
            const prefix = `[${item.lang}]`;

            try {
                if (u.includes("streamwish") || u.includes("wishembed") || u.includes("strwish") || u.includes("swdyu") || u.includes("iplayerhls") || u.includes("streamgg") || u.includes("swhoi") || u.includes("kswplayer")) {
                    const extracted = await streamWishExtractor(item.url, `${prefix} StreamWish`);
                    videos.push(...extracted);
                } else if (u.includes("voe") || u.includes("tubelessceliolymph") || u.includes("simpulumlamerop") || u.includes("urochsunloath") || u.includes("nathanfromsubject") || u.includes("metagnathtuggers") || u.includes("donaldlineelse")) {
                    const extracted = await voeExtractor(item.url, `${prefix} Voe`);
                    videos.push(...extracted);
                } else if (u.includes("filelions") || u.includes("fviplions") || u.includes("vidhide") || u.includes("streamhide") || u.includes("guccihide") || u.includes("smoothpre") || u.includes("dhtpre") || u.includes("peytonepre") || u.includes("earnvids") || u.includes("ryderjet")) {
                    const extracted = await filemoonExtractor(item.url, `${prefix} FileLions/VidHide`);
                    videos.push(...extracted);
                } else if (u.includes("dood") || u.includes("ds2play") || u.includes("ds2video") || u.includes("d000d") || u.includes("d0000d")) {
                    const extracted = await doodExtractor(item.url, `${prefix} DoodStream`);
                    videos.push(...extracted);
                } else if (u.includes("streamtape") || u.includes("strtape") || u.includes("shavetape")) {
                    const extracted = await streamTapeExtractor(item.url, `${prefix} StreamTape`);
                    videos.push(...extracted);
                } else if (u.includes("mp4upload")) {
                    const extracted = await mp4UploadExtractor(item.url, `${prefix} Mp4Upload`);
                    videos.push(...extracted);
                } else if (u.includes("yourupload")) {
                    const extracted = await yourUploadExtractor(item.url, `${prefix} YourUpload`);
                    videos.push(...extracted);
                }
            } catch (e) {
                // Si un servidor falla o cayó, continúa con el siguiente sin romper la lista
            }
        }

        return videos;
    }

    getFilterList() {
        return [];
    }
}
