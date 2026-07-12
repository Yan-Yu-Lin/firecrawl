import axios from "axios";
import { config } from "../../config";
import { SearchV2Response, WebSearchResult } from "../../lib/entities";
import { logger } from "../../lib/logger";

interface SearchOptions {
  tbs?: string;
  filter?: string;
  lang?: string;
  country?: string;
  location?: string;
  num_results: number;
  page?: number;
}

export async function searxng_search(
  q: string,
  options: SearchOptions,
): Promise<SearchV2Response> {
  const url = config.SEARXNG_ENDPOINT!;
  // Remove trailing slash if it exists
  const cleanedUrl = url.endsWith("/") ? url.slice(0, -1) : url;
  const finalUrl = cleanedUrl + "/search";

  const allResults: WebSearchResult[] = [];
  const seenUrls = new Set<string>();
  const targetCount = options.num_results || 10;
  let page = 1;
  // Safety limit: fetch at most ceil(targetCount/10) + 1 pages
  const maxPages = Math.ceil(targetCount / 10) + 1;

  // Track unresponsive engines across all pages
  let unresponsiveEngines: Array<[string, string]> | undefined;

  try {
    while (allResults.length < targetCount && page <= maxPages) {
      const params = {
        q: q,
        language: options.lang,
        // gl: options.country, //not possible with SearXNG
        // location: options.location, //not possible with SearXNG
        engines: config.SEARXNG_ENGINES ?? "",
        categories: config.SEARXNG_CATEGORIES ?? "",
        pageno: page,
        format: "json",
      };

      const response = await axios.get(finalUrl, {
        headers: {
          "Content-Type": "application/json",
        },
        params: params,
      });

      const data = response.data;

      // Capture unresponsive engines from first page (they're the same across pages)
      if (page === 1 && data.unresponsive_engines) {
        unresponsiveEngines = data.unresponsive_engines;
      }

      // No more results from SearXNG
      if (!data || !Array.isArray(data.results) || data.results.length === 0) {
        break;
      }

      // Add results, deduplicating by URL
      for (const a of data.results) {
        if (allResults.length >= targetCount) break;
        if (!seenUrls.has(a.url)) {
          seenUrls.add(a.url);
          allResults.push({
            url: a.url,
            title: a.title,
            description: a.content,
            // Include engine metadata
            engine: a.engine,
            engines: a.engines,
            score: a.score,
          });
        }
      }

      page++;
    }

    if (allResults.length > 0) {
      return {
        web: allResults,
        unresponsiveEngines,
      };
    }
    return { unresponsiveEngines };
  } catch (error) {
    logger.error(`There was an error searching for content`, { error });
    return {};
  }
}
