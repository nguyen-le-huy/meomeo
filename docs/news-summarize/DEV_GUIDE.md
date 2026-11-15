# HƯỚNG DẪN TRIỂN KHAI KỸ THUẬT (DEV_GUIDE.MD)
## TÍNH NĂNG: AI DAILY NEWS AGENT (MORNING BRIEFING & EXPERT ANALYSIS)
**Dự án:** Meomeo Learning App  
**Tài liệu tham chiếu:** `docs/news-summarize/PRD.md`, `docs/news-summarize/Architecture.md`, `docs/news-summarize/API_Spec.md`  
**Tác giả:** Senior Full-Stack Engineer & AI Developer (Antigravity)  
**Phiên bản:** 1.0  
**Ngày lập:** 16/11/2026  

---

## 1. Cấu hình Môi trường & Dependencies

### 1.1. Biến môi trường bắt buộc (`server/.env`)

Hệ thống sử dụng trực tiếp các biến môi trường cấu hình sẵn trong `server/src/config/env.js`:

```env
# --- OpenAI & AI Model Configurations ---
OPENAI_API_KEY=sk-proj-4pnc8yhR3nFM468JwcwSyxB46Zf8T8Sx_...
OPENAI_TRANSLATION_MODEL=deepseek-flash
OPENAI_DICTIONARY_MODEL=gpt-5.4-mini-2026-03-17

# --- Database & Port ---
PORT=5050
MONGO_URI=mongodb+srv://...

# --- Admin Seed Credentials ---
ADMIN_USERNAME=admin
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=123456
```

> **Ghi chú kỹ thuật:**
> - `OPENAI_TRANSLATION_MODEL=deepseek-flash` được cấp phát cho **Tầng 1 (Filter, Deduplication & Summarization)** để tối ưu chi phí và xử lý token lớn.
> - `OPENAI_DICTIONARY_MODEL=gpt-5.4-mini-2026-03-17` được cấp phát cho **Tầng 2 (Expert Synthesis & Macro Overview)** để thực hiện tư duy suy luận chéo và nhận định chuyên gia.

### 1.2. Cài đặt thư viện bổ trợ (Dependencies)

Tại thư mục `server/`, cài đặt thư viện phân tích RSS:

```bash
cd server
npm install rss-parser node-cron
```
*(Lưu ý: `cheerio`, `zod`, `express`, `mongoose` và `openai` đã có sẵn trong `server/package.json`).*

---

## 2. Thiết kế Prompt Engineering cho 2 Tầng AI

### 2.1. Tầng 1: Filter, Deduplication & Summarization (`deepseek-flash`)

File: `server/src/modules/news/prompts/tier1_filter.prompt.js`

```javascript
export const TIER1_SYSTEM_PROMPT = `Bạn là AI Tin tức Cấp cao chuyên tinh lọc và biên tập dữ liệu báo chí quốc tế.
Nhiệm vụ của bạn:
1. Phân tích danh sách tin tức thô thu thập từ các hãng thông tấn lớn (Reuters, AP, BBC, Nature, TechCrunch...).
2. Loại bỏ tin trùng lặp (nhiều báo cùng đưa tin về một sự kiện): chỉ giữ lại 1 sự kiện duy nhất, ưu tiên nguồn uy tín nhất.
3. Chọn ra từ 2 đến 3 tin quan trọng nhất cho mỗi danh mục:
   - economy (Kinh tế)
   - politics (Chính trị)
   - technology (Công nghệ)
   - science (Khoa học)
   - biology (Sinh học)
   - animals (Động vật)
4. Với mỗi tin được chọn:
   - Dịch tiêu đề sang tiếng Việt hấp dẫn, chuẩn xác (title_vi).
   - Giữ nguyên tiêu đề tiếng Anh gốc (title_en).
   - Tóm tắt thành đúng 3 hoặc 4 gạch đầu dòng (summary_bullets) bằng tiếng Việt súc tích, mang tính thông tin cao.
   - Giữ nguyên liên kết gốc (original_url) và tên nguồn (original_source).

BẮT BUỘC TRẢ VỀ ĐỊNH DẠNG JSON DUY NHẤT (không kèm markdown \`\`\`json):
{
  "articles": [
    {
      "category": "economy",
      "title_vi": "Tiêu đề tiếng Việt...",
      "title_en": "Original English Title...",
      "summary_bullets": [
        "Ý chính 1 có số liệu hoặc dẫn chứng...",
        "Ý chính 2 giải thích bối cảnh sự kiện...",
        "Ý chính 3 nêu động thái tiếp theo..."
      ],
      "original_source": "Reuters",
      "original_url": "https://...",
      "order": 1
    }
  ]
}`;

export const buildTier1UserPrompt = (rawFeedsByCategory) => {
  return `Dưới đây là danh sách tin tức thô trong 24 giờ qua được phân nhóm theo chuyên mục:
<raw_data>
${JSON.stringify(rawFeedsByCategory, null, 2)}
</raw_data>
Hãy tiến hành khử trùng lặp, chọn 2-3 tin chất lượng nhất mỗi chuyên mục và xuất ra JSON theo đúng định dạng yêu cầu.`;
};
```

---

### 2.2. Tầng 2: Multi-Domain Expert Synthesis (`gpt-5.4-mini-2026-03-17`)

File: `server/src/modules/news/prompts/tier2_expert.prompt.js`

```javascript
export const TIER2_SYSTEM_PROMPT = `Bạn là một Nhà phân tích Chiến lược Đa ngành (Kinh tế vĩ mô, Địa chính trị, Công nghệ & Khoa học).
Nhiệm vụ của bạn là tiếp nhận danh sách tin tức đã được tinh chọn từ Tầng 1 và nâng tầm giá trị bản tin:

1. Bức tranh toàn cảnh (expert_overview):
   - Viết một đoạn văn nhận định vĩ mô sắc sảo (180 - 280 từ) kết nối các sự kiện chéo nhau trong ngày.
   - Chỉ ra mối quan hệ nhân quả (Ví dụ: Sự kiện địa chính trị tác động thế nào đến lạm phát năng lượng, chuỗi cung ứng linh kiện bán dẫn, và cơ hội đầu tư công nghệ sinh học).
   - Dự báo xu hướng lớn trong 1-3 năm tới.

2. Góc nhìn chuyên gia cho từng bài viết (expert_note):
   - Bổ sung trường "expert_note" (2-3 câu ngắn gọn) dưới mỗi bài viết.
   - Đi thẳng vào bản chất vấn đề: Tác động thực tế đến thị trường/doanh nghiệp/người dùng là gì? Nguyên nhân sâu xa hoặc rủi ro tiềm ẩn là gì? Tránh nói sáo rỗng hoặc nhắc lại tóm tắt.

BẮT BUỘC TRẢ VỀ ĐỊNH DẠNG JSON DUY NHẤT:
{
  "expert_overview": "Đoạn văn nhận định bức tranh toàn cảnh...",
  "enriched_articles": [
    {
      "category": "economy",
      "title_vi": "...",
      "title_en": "...",
      "summary_bullets": ["...", "...", "..."],
      "expert_note": "Nhận định chuyên sâu về tác động thực tiễn...",
      "original_source": "...",
      "original_url": "...",
      "order": 1
    }
  ]
}`;

export const buildTier2UserPrompt = (tier1Articles) => {
  return `Dưới đây là danh sách bản tin chọn lọc từ Tầng 1:
<tier1_articles>
${JSON.stringify(tier1Articles, null, 2)}
</tier1_articles>
Hãy tạo "Bức tranh toàn cảnh" và bổ sung "expert_note" cho từng bài viết theo định dạng JSON.`;
};
```

---

## 3. Cấu trúc Triển khai Mã nguồn Backend (Core Implementation)

### 3.1. Dịch vụ Thu thập Dữ liệu: `newsIngestion.service.js`

```javascript
import Parser from "rss-parser";
import * as cheerio from "cheerio";

const parser = new Parser({
  timeout: 10000,
  headers: { "User-Agent": "MeomeoNewsBot/1.0" },
});

export const RSS_SOURCES = {
  economy: [
    { name: "Reuters Business", url: "https://feeds.reuters.com/reuters/businessNews" },
    { name: "Financial Times", url: "https://www.ft.com/news-feed?format=rss" },
  ],
  politics: [
    { name: "BBC World", url: "http://feeds.bbci.co.uk/news/world/rss.xml" },
    { name: "AP News", url: "https://apnews.com/feed" },
  ],
  technology: [
    { name: "TechCrunch", url: "https://techcrunch.com/feed/" },
    { name: "Wired", url: "https://www.wired.com/feed/rss" },
  ],
  science: [
    { name: "Nature News", url: "https://www.nature.com/nature.rss" },
    { name: "Phys.org", url: "https://phys.org/rss-feed/" },
  ],
  biology: [
    { name: "ScienceDaily Biology", url: "https://www.sciencedaily.com/rss/plants_animals/biology.xml" },
  ],
  animals: [
    { name: "National Geographic Animals", url: "https://www.nationalgeographic.com/animals/rss" },
  ],
};

export const fetchAllRawFeeds = async () => {
  const cutoffTime = Date.now() - 24 * 60 * 60 * 1000; // 24 giờ qua
  const resultsByCategory = {};

  for (const [category, sources] of Object.entries(RSS_SOURCES)) {
    resultsByCategory[category] = [];
    const feedPromises = sources.map(async (source) => {
      try {
        const feed = await parser.parseURL(source.url);
        const validItems = (feed.items || [])
          .filter((item) => !item.pubDate || new Date(item.pubDate).getTime() >= cutoffTime)
          .map((item) => {
            const rawContent = item.contentSnippet || item.content || item.summary || "";
            const $ = cheerio.load(rawContent);
            return {
              title: item.title?.trim() || "",
              snippet: $.text().slice(0, 500).trim(),
              link: item.link || "",
              pubDate: item.pubDate || new Date().toISOString(),
              source: source.name,
            };
          });
        return validItems;
      } catch (err) {
        console.warn(`[NewsIngestion] Error loading ${source.name}:`, err.message);
        return [];
      }
    });

    const settled = await Promise.allSettled(feedPromises);
    settled.forEach((res) => {
      if (res.status === "fulfilled") {
        resultsByCategory[category].push(...res.value);
      }
    });
  }

  return resultsByCategory;
};
```

---

### 3.2. Dịch vụ Điều phối AI 2 Tầng: `newsAiPipeline.service.js`

```javascript
import OpenAI from "openai";
import { config } from "../../config/env.js";
import { TIER1_SYSTEM_PROMPT, buildTier1UserPrompt } from "./prompts/tier1_filter.prompt.js";
import { TIER2_SYSTEM_PROMPT, buildTier2UserPrompt } from "./prompts/tier2_expert.prompt.js";

const openai = new OpenAI({
  apiKey: config.openAi.apiKey,
});

export const runTwoTierAiPipeline = async (rawFeedsByCategory) => {
  // --- TẦNG 1: DÙNG OPENAI_TRANSLATION_MODEL (deepseek-flash) ---
  const tier1Model = config.openAi.translationModel || "deepseek-flash";
  console.log(`[AI Pipeline] Starting Tier 1 with model: ${tier1Model}`);

  const tier1Response = await openai.chat.completions.create({
    model: tier1Model,
    messages: [
      { role: "system", content: TIER1_SYSTEM_PROMPT },
      { role: "user", content: buildTier1UserPrompt(rawFeedsByCategory) },
    ],
    response_format: { type: "json_object" },
    temperature: 0.3,
  });

  const tier1Output = JSON.parse(tier1Response.choices[0].message.content);
  const filteredArticles = tier1Output.articles || [];

  // --- TẦNG 2: DÙNG OPENAI_DICTIONARY_MODEL (gpt-5.4-mini-2026-03-17) ---
  const tier2Model = config.openAi.dictionaryModel || "gpt-5.4-mini-2026-03-17";
  console.log(`[AI Pipeline] Starting Tier 2 with model: ${tier2Model}`);

  const tier2Response = await openai.chat.completions.create({
    model: tier2Model,
    messages: [
      { role: "system", content: TIER2_SYSTEM_PROMPT },
      { role: "user", content: buildTier2UserPrompt(filteredArticles) },
    ],
    response_format: { type: "json_object" },
    temperature: 0.5,
  });

  const tier2Output = JSON.parse(tier2Response.choices[0].message.content);

  return {
    expert_overview: tier2Output.expert_overview,
    articles: tier2Output.enriched_articles || filteredArticles,
    models_used: {
      tier1: tier1Model,
      tier2: tier2Model,
    },
  };
};
```

---

### 3.3. Cấu hình Cron Tự động: `dailyNewsCron.js`

File: `server/src/modules/news/cron/dailyNewsCron.js`

```javascript
import cron from "node-cron";
import { executeDailyNewsPipeline } from "../news.service.js";

export const initDailyNewsCron = () => {
  // Chạy vào 05:45 AM giờ Việt Nam (GMT+7) => 22:45 UTC
  // Biểu thức cron: 45 22 * * * (nếu server tính theo UTC) hoặc 45 5 * * * (nếu server tính timezone local)
  const cronExpression = "45 5 * * *";

  cron.schedule(
    cronExpression,
    async () => {
      console.log("[NewsCron] Waking up at 05:45 AM to generate Daily Briefing...");
      try {
        const todayStr = new Date().toISOString().split("T")[0];
        const result = await executeDailyNewsPipeline(todayStr, {
          jobType: "cron_daily",
          triggeredBy: "system_scheduler",
        });
        console.log(`[NewsCron] Successfully generated briefing for ${todayStr}. Total articles: ${result.total_articles}`);
      } catch (err) {
        console.error("[NewsCron] Execution failed:", err.message);
      }
    },
    {
      timezone: "Asia/Ho_Chi_Minh",
    }
  );

  console.log("[NewsCron] Scheduled Daily News Cron at 05:45 AM (Asia/Ho_Chi_Minh)");
};
```

---

## 4. Checklist Đối chiếu Nghiệm thu (Implementation Status)

| Nghiệp vụ theo PRD | API Contract theo Spec | File phụ trách | Trạng thái kỹ thuật |
| :--- | :--- | :--- | :---: |
| Data Ingestion qua RSS | Không qua HTTP | `newsIngestion.service.js` | Sẵn sàng triển khai |
| Tầng 1: Lọc & Tóm tắt (`deepseek-flash`) | Không qua HTTP | `tier1_filter.prompt.js` | Sẵn sàng triển khai |
| Tầng 2: Góc nhìn chuyên gia (`gpt-5.4-mini`) | Không qua HTTP | `tier2_expert.prompt.js` | Sẵn sàng triển khai |
| Lấy bản tin sáng nay | `GET /api/news/today` | `news.controller.js` | Sẵn sàng triển khai |
| Lọc theo chuyên mục | `GET /api/news/today?category=` | `news.controller.js` | Sẵn sàng triển khai |
| Kích hoạt Pipeline thủ công | `POST /api/news/admin/trigger-pipeline` | `news.controller.js` | Sẵn sàng triển khai |
| Chỉnh sửa bài viết inline | `PATCH /api/news/admin/articles/:id` | `news.controller.js` | Sẵn sàng triển khai |
| Lưu trữ & Indexing MongoDB | Schemas `DailyNewsBriefing`, `NewsArticle` | `news.model.js` | Sẵn sàng triển khai |
| Đánh dấu đã đọc trên Client | Client LocalStorage | `useNewsReadStatus.js` | Sẵn sàng triển khai |
