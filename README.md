# AI-Powered Company Research Assistant

Welcome to the **AI-Powered Company Research Assistant**, a modern, premium ChatGPT-style web application built for Relu Consultancy. This assistant allows users to search any company by either its name or website URL, crawls the company's website pages, performs search engine queries to gather additional contexts, synthesizes insights using OpenRouter AI models, identifies competitors, and outputs a downloadable PDF report alongside Discord Bot notifications.

---

## 🚀 Key Features

1. **Intelligent Company Resolution**:
   - Accepts both company names (e.g., `Stripe`) and URL addresses (e.g., `https://tesla.com`).
   - Uses Serper.dev API to automatically resolve the official website of a company name query.

2. **Resilient Website Crawling**:
   - Automatic page discovery (finds key internal business links: About, Products, Services, Contact).
   - Scrapes homepage and up to 4 other discovered subpages in parallel.
   - Cleans HTML structures (stripping `<script>`, `<style>`, `<nav>`, `<footer>`) to extract clean, token-efficient body copy.
   - Automatic crawling fallback: if a site has Cloudflare anti-bot blocks, the backend gracefully falls back on Search Engine snippets for analysis.

3. **Multi-Source Serper.dev Search Enrichment**:
   - Pulls Contact numbers, Physical Addresses, and Competitors from search results, extracting structured answers from Google's Knowledge Graphs.

4. **OpenRouter AI Processing**:
   - Prompts chosen OpenRouter AI LLM models to generate Company Profiles, Executive Summaries, Products & Services catalogs, Customer Pain Points, and Competitor details.
   - Restricts LLM outputs to valid JSON schemas for seamless frontend parsing.

5. **Premium Client-Side PDF Generation**:
   - Single-click document compilation using `jsPDF` and `jspdf-autotable`.
   - Generates beautifully structured, professional multi-page print layouts completely client-side.

6. **Discord Bot Channel Integration**:
   - Features input fields for Bot Token, Channel ID, and Applicant details.
   - Automatically builds a Discord `multipart/form-data` payload containing the message text and uploads the PDF binary attachment to the specified Discord channel.

---

## 🛠️ Technology Stack

- **Framework**: [Next.js](https://nextjs.org/) (Pages Router)
- **Runtime**: Node.js (v24.15.0)
- **Styling**: Modern Vanilla CSS (utilizing global CSS variables, glassmorphic card stylings, and responsive layout designs)
- **Scraping**: [Cheerio](https://cheerio.js.org/) for HTML parsing
- **PDF Compiler**: [jsPDF](https://github.com/parallax/jsPDF) & [jsPDF-AutoTable](https://github.com/simonbengtsson/jsPDF-AutoTable)

---

## ⚙️ Environment Variables

Create a `.env.local` file in the root directory to define default API keys:

```env
# Serper.dev API key for search engine queries
SERPER_API_KEY=your_serper_api_key_here

# OpenRouter API key for AI generation
OPENROUTER_API_KEY=your_openrouter_api_key_here
```

*Note: The frontend settings sidebar allows inputs for both keys, overriding the environment variables for testing versatility.*

---

## 📥 Setup and Running Locally

### 1. Install Dependencies
Ensure you have Node.js and NPM installed, then run:
```bash
npm install --legacy-peer-deps
```

### 2. Configure API Keys
Either add them in `.env.local` or directly inside the settings drawer of the running application UI.

### 3. Run Development Server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser to view the application.

### 4. Build for Production
To build and optimize the application:
```bash
npm run build
npm start
```

---

## 🔍 Architecture & Implementation

### 1. Web Crawler (`pages/api/research.js`)
- Feeds the starting URL to the parser.
- Scores all links on the home page using keyword weightings (e.g. `about` gets +10 score, `pricing` +5).
- Fetches the highest-scoring internal pages concurrently with abort timers.
- Sanitizes the HTML to keep only semantic text fields, truncating content to protect the AI context window limits.

### 2. AI Reasoning System
- Constructs a professional prompt asking the LLM to output a JSON object.
- Uses `google/gemini-2.5-flash` by default for its fast execution, cost-efficiency, and large token window size.

### 3. PDF Generator (`pages/index.js`)
- Renders an auto-wrapping metadata sheet using table coordinates.
- Dynamically calculates line lengths and inserts page breaks when layout sections approach boundary limits.
- Renders competitor lists as standard zebra-striped grid panels.

### 4. Discord Bot Attachment Upload (`pages/api/discord.js`)
- Uses Node.js's native `Blob` and `FormData` interfaces.
- Generates a multipart request and sends it to `POST https://discord.com/api/v10/channels/{channel_id}/messages` containing the JSON message details and the PDF file payload.

---

## ☁️ Deployment

### Deploy on Vercel
This application is completely unified as a single project and is pre-configured to deploy on Vercel:
1. Push your repository to GitHub / GitLab / Bitbucket.
2. Sign in to [Vercel](https://vercel.com/) and click **Add New Project**.
3. Select your repository, configure environment variables (`SERPER_API_KEY` and `OPENROUTER_API_KEY`), and click **Deploy**.
