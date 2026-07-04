import * as cheerio from 'cheerio';

// Helper to clean and format URLs
function formatUrl(url) {
  if (!url) return '';
  let clean = url.trim();
  if (!/^https?:\/\//i.test(clean)) {
    clean = 'https://' + clean;
  }
  return clean;
}

// Helper to extract domain name for search filtering
function getDomain(url) {
  try {
    const parsed = new URL(formatUrl(url));
    return parsed.hostname.replace('www.', '');
  } catch (e) {
    return '';
  }
}

// Perform a Serper.dev search
async function serperSearch(query, apiKey) {
  if (!apiKey) {
    throw new Error('Serper.dev API key is missing. Please configure it in Settings.');
  }

  try {
    const res = await fetch('https://google.serper.dev/search', {
      method: 'POST',
      headers: {
        'X-API-KEY': apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ q: query }),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Serper API error: ${res.status} - ${errText}`);
    }

    return await res.json();
  } catch (err) {
    console.error(`Serper search failed for query "${query}":`, err);
    return null;
  }
}

// Crawl a single page and extract text
async function crawlPage(url) {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 4000); // 4 second timeout per page

    const res = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.5',
      },
      signal: controller.signal,
    });
    
    clearTimeout(timeoutId);

    if (!res.ok) return null;

    const html = await res.text();
    const $ = cheerio.load(html);

    // Clean up elements that don't contain content
    $('script, style, nav, footer, header, iframe, noscript, svg, symbol, link, meta').remove();

    // Extract page metadata
    const title = $('title').text().trim();
    
    // Extract main text content
    const text = $('body').text().replace(/\s+/g, ' ').trim();

    return {
      title,
      text: text.slice(0, 1500), // Limit characters to prevent context window overflow
    };
  } catch (err) {
    console.error(`Failed to crawl page: ${url}`, err.message);
    return null;
  }
}

// Core crawler handler to find and crawl relevant pages
async function crawlWebsite(startUrl) {
  const formattedStartUrl = formatUrl(startUrl);
  const domain = getDomain(formattedStartUrl);
  if (!domain) return { homepage: null, subpages: [] };

  const homepageData = await crawlPage(formattedStartUrl);
  if (!homepageData) {
    return { homepage: null, subpages: [] };
  }

  // To find internal links, fetch the page again or parse it
  // Let's scrape the homepage HTML to find subpages
  let html = '';
  try {
    const res = await fetch(formattedStartUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      }
    });
    if (res.ok) html = await res.text();
  } catch (e) {}

  const subpages = [];
  if (html) {
    const $ = cheerio.load(html);
    const links = new Set();

    $('a').each((_, elem) => {
      const href = $(elem).attr('href');
      if (!href) return;

      try {
        const absoluteUrl = new URL(href, formattedStartUrl).toString();
        const linkDomain = getDomain(absoluteUrl);

        // Filter: same domain, http(s) protocol, no hashes, avoid login/signup, avoid images/assets
        if (
          linkDomain === domain &&
          /^https?:\/\//i.test(absoluteUrl) &&
          !absoluteUrl.includes('#') &&
          !/login|signup|signin|logout|cart|checkout|wp-admin/i.test(absoluteUrl) &&
          !/\.(pdf|png|jpe?g|gif|svg|zip|mp4)$/i.test(absoluteUrl)
        ) {
          links.add(absoluteUrl);
        }
      } catch (e) {}
    });

    // Score links to find standard business pages: About, Contact, Products, Services, Solutions, Pricing
    const targetPages = Array.from(links).map(link => {
      let score = 0;
      if (/about/i.test(link)) score += 10;
      if (/contact/i.test(link)) score += 9;
      if (/product/i.test(link)) score += 8;
      if (/service/i.test(link)) score += 7;
      if (/solution/i.test(link)) score += 6;
      if (/pricing/i.test(link)) score += 5;
      if (/team/i.test(link)) score += 4;
      if (/faq/i.test(link)) score += 3;
      return { link, score };
    });

    // Sort by score descending and take top 4 unique page types
    targetPages.sort((a, b) => b.score - a.score);
    
    // Choose up to 4 high-scoring subpages (excluding the homepage itself)
    const selectedLinks = [];
    const normalizedHomepage = formattedStartUrl.replace(/\/+$/, '');
    
    for (const item of targetPages) {
      const normalizedLink = item.link.replace(/\/+$/, '');
      if (normalizedLink !== normalizedHomepage && !selectedLinks.includes(normalizedLink)) {
        selectedLinks.push(normalizedLink);
        if (selectedLinks.length >= 4) break;
      }
    }

    // Crawl subpages in parallel
    const crawlPromises = selectedLinks.map(async (link) => {
      const data = await crawlPage(link);
      if (data) {
        return { url: link, ...data };
      }
      return null;
    });

    const results = await Promise.all(crawlPromises);
    for (const r of results) {
      if (r) subpages.push(r);
    }
  }

  return {
    homepage: homepageData,
    subpages,
  };
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { query, openRouterApiKey, serperApiKey, model } = req.body;

  if (!query) {
    return res.status(400).json({ error: 'Company Name or URL query is required' });
  }

  // Determine API Keys (check body first, then fallback to environment variables)
  const activeSerperKey = serperApiKey || process.env.SERPER_API_KEY;
  const activeOpenRouterKey = openRouterApiKey || process.env.OPENROUTER_API_KEY;
  const activeModel = model || 'google/gemini-2.5-flash'; // Good default speed/quality/cost model

  if (!activeSerperKey) {
    return res.status(400).json({ error: 'Serper.dev API key is missing. Please configure it in settings.' });
  }
  if (!activeOpenRouterKey) {
    return res.status(400).json({ error: 'OpenRouter API key is missing. Please configure it in settings.' });
  }

  try {
    let resolvedUrl = '';
    let isUrl = false;

    // Check if input is already a URL
    if (/^https?:\/\//i.test(query) || (query.includes('.') && !query.includes(' '))) {
      resolvedUrl = formatUrl(query);
      isUrl = true;
    }

    let companyName = query;
    let serperData = null;

    if (!isUrl) {
      // Step 1: Resolve Company Name to website using Serper
      console.log(`Resolving company name "${query}" via Serper...`);
      const searchRes = await serperSearch(`${query} official website`, activeSerperKey);
      if (searchRes && searchRes.organic && searchRes.organic.length > 0) {
        resolvedUrl = formatUrl(searchRes.organic[0].link);
        companyName = searchRes.knowledgeGraph?.title || searchRes.organic[0].title.split('-')[0].split('|')[0].trim();
      } else {
        // Fallback to searching without "official website"
        const searchRes2 = await serperSearch(query, activeSerperKey);
        if (searchRes2 && searchRes2.organic && searchRes2.organic.length > 0) {
          resolvedUrl = formatUrl(searchRes2.organic[0].link);
        }
      }
    } else {
      // If it's a URL, extract a clean company name from the domain
      const domain = getDomain(resolvedUrl);
      companyName = domain.split('.')[0];
      companyName = companyName.charAt(0).toUpperCase() + companyName.slice(1);
    }

    if (!resolvedUrl) {
      return res.status(400).json({ error: `Could not resolve website URL for: "${query}". Please check the spelling or enter the URL directly.` });
    }

    // Step 2: Crawl website (Homepage + Subpages)
    console.log(`Crawling website: ${resolvedUrl}`);
    let crawledData = { homepage: null, subpages: [] };
    try {
      crawledData = await crawlWebsite(resolvedUrl);
    } catch (e) {
      console.error('Crawling error, continuing with search data only:', e);
    }

    // Step 3: Run search queries for additional info & competitor analysis
    console.log(`Searching additional info for company: ${companyName}`);
    const searchPromises = [
      serperSearch(`${companyName} contact number address phone email`, activeSerperKey),
      serperSearch(`${companyName} competitors alternatives`, activeSerperKey),
    ];
    const [contactSearch, competitorSearch] = await Promise.all(searchPromises);

    // Step 4: Process with OpenRouter AI
    console.log(`Sending data to OpenRouter using model: ${activeModel}`);
    
    // Assemble context for the AI prompt
    const homepageContext = crawledData.homepage 
      ? `Homepage Title: ${crawledData.homepage.title}\nHomepage Content: ${crawledData.homepage.text}` 
      : 'No direct homepage content available.';

    const subpageContext = crawledData.subpages && crawledData.subpages.length > 0
      ? crawledData.subpages.map(p => `Page URL: ${p.url}\nTitle: ${p.title}\nContent: ${p.text}`).join('\n\n')
      : 'No subpage content available.';

    const contactSearchContext = contactSearch?.organic 
      ? contactSearch.organic.slice(0, 3).map(o => `${o.title}: ${o.snippet}`).join('\n')
      : 'No contact search results.';
    
    const knowledgeGraphContext = contactSearch?.knowledgeGraph
      ? JSON.stringify(contactSearch.knowledgeGraph)
      : '';

    const competitorSearchContext = competitorSearch?.organic
      ? competitorSearch.organic.slice(0, 4).map(o => `${o.title}: ${o.snippet} (${o.link})`).join('\n')
      : 'No competitor search results.';

    const systemPrompt = `You are a professional business research analyst. Your job is to research companies, analyze details, and return a clean, comprehensive structured report.
You must return your output strictly in JSON format. Do not write any explanations or conversational introduction. Just return the raw JSON object.

Your JSON output must follow this exact structure:
{
  "companyName": "Official Company Name",
  "website": "Official Website URL",
  "phone": "Phone number if found, else 'Not available'",
  "address": "Full physical address if found, else 'Not available'",
  "summary": "A high-quality 2-3 paragraph summary detailing what the company does, its main product/service offering, target market, and value proposition.",
  "productsServices": [
    {
      "name": "Product/Service Name",
      "description": "Clear 1-2 sentence description of the product or service"
    }
  ],
  "painPoints": [
    "Pain point 1: description of an issue the company solves for its customers or a challenge it faces in the industry",
    "Pain point 2: description...",
    "Pain point 3: description..."
  ],
  "competitors": [
    {
      "name": "Competitor 1 Name",
      "website": "Competitor 1 Website URL (Must be a valid absolute HTTP or HTTPS URL)"
    },
    {
      "name": "Competitor 2 Name",
      "website": "Competitor 2 Website URL (Must be a valid absolute HTTP or HTTPS URL)"
    },
    {
      "name": "Competitor 3 Name",
      "website": "Competitor 3 Website URL (Must be a valid absolute HTTP or HTTPS URL)"
    }
  ]
}

Guidelines for JSON content:
- Use all available information (website text, search results, and knowledge graph).
- If phone/address are not found in crawling, search the contact search snippet or knowledge graph details carefully (e.g. phone, address, founder).
- Competitors MUST have valid website URLs. Look up competitor websites or infer them based on your knowledge (e.g., if competitor is Microsoft, website is https://microsoft.com).
- Ensure the JSON is valid and can be parsed immediately.`;

    const userPrompt = `Please research the company "${companyName}".
Here is the information collected:

--- OFFICIAL WEBSITE URL ---
${resolvedUrl}

--- WEBSITE HOMEPAGE TEXT ---
${homepageContext}

--- WEBSITE SUBPAGE TEXTS ---
${subpageContext}

--- SEARCH ENGINE KNOWLEDGE GRAPH ---
${knowledgeGraphContext}

--- SEARCH ENGINE DETAILS FOR CONTACT INFO ---
${contactSearchContext}

--- SEARCH ENGINE DETAILS FOR COMPETITORS ---
${competitorSearchContext}

Analyze the above data and generate the JSON report.`;

    const openRouterRes = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${activeOpenRouterKey}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': 'https://relu-consultancy.com', // Required by OpenRouter
        'X-Title': 'Relu Company Research Assistant',
      },
      body: JSON.stringify({
        model: activeModel,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        response_format: { type: 'json_object' }, // Force JSON response
        max_tokens: 3500
      }),
    });

    if (!openRouterRes.ok) {
      const errText = await openRouterRes.text();
      throw new Error(`OpenRouter API error: ${openRouterRes.status} - ${errText}`);
    }

    const aiData = await openRouterRes.json();
    const rawContent = aiData.choices?.[0]?.message?.content;

    if (!rawContent) {
      throw new Error('AI returned an empty response.');
    }

    // Parse the JSON output from OpenRouter
    let parsedReport;
    try {
      parsedReport = JSON.parse(rawContent);
    } catch (e) {
      // In case json_object response format was ignored, try regex extraction
      console.warn('JSON parsing failed, attempting regex extraction of JSON block:', rawContent);
      const jsonMatch = rawContent.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        parsedReport = JSON.parse(jsonMatch[0]);
      } else {
        throw new Error('Could not parse JSON report from AI content.');
      }
    }

    // Post-process to ensure website fields are formatted
    parsedReport.website = formatUrl(parsedReport.website || resolvedUrl);
    if (parsedReport.competitors && Array.isArray(parsedReport.competitors)) {
      parsedReport.competitors = parsedReport.competitors.map(c => ({
        name: c.name || 'Unknown Competitor',
        website: formatUrl(c.website || '')
      }));
    }

    // Return the report
    return res.status(200).json(parsedReport);

  } catch (err) {
    console.error('Research API processing error:', err);
    return res.status(500).json({ error: err.message || 'An error occurred during company research.' });
  }
}
