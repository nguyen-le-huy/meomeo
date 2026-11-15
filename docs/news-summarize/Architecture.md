# THIẾT KẾ KIẾN TRÚC HỆ THỐNG (ARCHITECTURE.MD)
## TÍNH NĂNG: AI DAILY NEWS AGENT (MORNING BRIEFING & EXPERT ANALYSIS)
**Dự án:** Meomeo Learning App  
**Tài liệu tham chiếu:** `docs/news-summarize/PRD.md`  
**Tác giả:** Principal System Architect & Tech Lead (PSA)  
**Phiên bản:** 1.0  
**Ngày lập:** 16/11/2026  

---

## 1. Tech Stack đề xuất & Lý do lựa chọn kỹ thuật

| Thành phần | Công nghệ lựa chọn | Lý do kỹ thuật & Giá trị kiến trúc |
| :--- | :--- | :--- |
| **Data Ingestion Engine** | `rss-parser` + `cheerio` (Node.js) | Thư viện chuẩn, gọn nhẹ, phân tích cú pháp XML/RSS siêu tốc, trích xuất sạch nội dung loại bỏ quảng cáo và scripts rác mà không cần trình duyệt headless. |
| **Scheduler (Hẹn giờ)** | `node-cron` | Chạy native ngay trong Node.js server của Meomeo; không phụ thuộc hạ tầng bên ngoài, dễ debug và hỗ trợ cron expression chính xác `45 22 * * *` (05:45 AM GMT+7). |
| **Tầng 1 AI Engine** | `deepseek-flash` (`OPENAI_TRANSLATION_MODEL`) | Chi phí cực thấp với context window lớn, tốc độ xử lý nhanh, năng lực lọc tin và dịch tiếng Anh sang tiếng Việt cực kỳ tự nhiên. Tối ưu cho bước đọc 50-100 tin thô và khử trùng lặp. |
| **Tầng 2 AI Engine** | `gpt-5.4-mini-2026-03-17` (`OPENAI_DICTIONARY_MODEL`) | Năng lực suy luận logic bậc cao, xâu chuỗi sự kiện chéo (Cross-domain correlation) và tạo văn phong phân tích chuyên sâu cho "Góc nhìn chuyên gia" và "Bức tranh toàn cảnh". |
| **LLM Orchestration** | OpenAI Official SDK v4/v6 | Tận dụng wrapper và endpoint tương thích sẵn có của Meomeo để gọi cả 2 model thông qua interface thống nhất với `response_format: { type: "json_object" }`. |
| **Database & ODM** | MongoDB & Mongoose | Lưu trữ linh hoạt định dạng JSON dạng phân cấp (Daily Briefing -> Articles -> Bullets & Expert Notes), đánh index theo ngày `date` để query cực nhanh ($O(1)$). |
| **Validation Layer** | Zod v3 | Kiểm soát schema chặt chẽ ở 2 đầu: Payload HTTP API và JSON trả về từ các tầng LLM. |
| **Frontend Framework** | React 18, Vite, Tailwind CSS, TanStack Query | Sử dụng sẵn UI primitives trong `client/src/components/ui`, cache phía client với Stale-While-Revalidate, không phát sinh chi phí thư viện bên ngoài. |

---

## 2. Sơ đồ kiến trúc tổng thể hệ thống (System Architecture)

```mermaid
graph TD
    subgraph ExternalSources ["External Data Sources"]
        RSS1["Kinh tế: Reuters, FT, Bloomberg"]
        RSS2["Chính trị: BBC World, AP News"]
        RSS3["Công nghệ: TechCrunch, Wired"]
        RSS4["Khoa học: Nature, Phys.org"]
        RSS5["Sinh học & Động vật: ScienceDaily, NatGeo"]
    end

    subgraph AutomationScheduler ["Scheduler & Trigger"]
        CronJob["node-cron (05:45 AM GMT+7)"]
        AdminTrigger["Admin Manual Trigger (REST API)"]
    end

    subgraph NewsBackendModule ["server/src/modules/news"]
        Controller["news.controller.js"]
        Service["news.service.js"]
        IngestionService["newsIngestion.service.js"]
        Sanitizer["newsSanitizer.service.js"]
        
        subgraph MultiAgentEngine ["Multi-Agent Pipeline Engine"]
            Tier1Agent["Tier 1: Filter & Summarize<br/>(deepseek-flash)"]
            Tier2Agent["Tier 2: Expert Synthesis<br/>(gpt-5.4-mini-2026-03-17)"]
        end
    end

    subgraph DataStorage ["Persistence (MongoDB)"]
        BriefingCollection[("dailyNewsBriefings Collection")]
        ArticleCollection[("newsArticles Collection")]
        JobLogCollection[("newsJobLogs Collection")]
    end

    subgraph ClientLayer ["Client (React + Tailwind)"]
        NewsPage["NewsBriefingPage.jsx"]
        AdminInlineBar["NewsAdminBar.jsx"]
        CategoryTabs["NewsCategoryTabs.jsx"]
        ArticleCard["NewsArticleCard.jsx"]
        OverviewBanner["NewsOverviewBanner.jsx"]
    end

    ExternalSources -->|XML/RSS Fetch| IngestionService
    CronJob -->|Scheduled 05:45 AM| Service
    AdminTrigger -->|POST /api/news/admin/trigger-pipeline| Controller
    Controller --> Service
    Service --> IngestionService
    IngestionService --> Sanitizer
    Sanitizer --> Tier1Agent
    Tier1Agent -->|Filtered JSON Articles| Tier2Agent
    Tier2Agent -->|Synthesized JSON| Service
    Service --> BriefingCollection
    Service --> ArticleCollection
    Service --> JobLogCollection

    NewsPage --> CategoryTabs
    NewsPage --> OverviewBanner
    NewsPage --> ArticleCard
    AdminInlineBar --> NewsPage
    NewsPage -->|GET /api/news/today| Controller
```

---

## 3. Sơ đồ Pipeline Multi-Agent chi tiết (Pipeline Sequence)

```mermaid
sequenceDiagram
    autonumber
    participant Pipeline as News Pipeline Orchestrator
    participant RSS as RSS Fetcher
    participant Pre as Text Sanitizer
    participant DeepSeek as Tầng 1: deepseek-flash
    participant GPT as Tầng 2: gpt-5.4-mini-2026-03-17
    participant Mongo as MongoDB Storage

    Pipeline->>RSS: Tải feeds theo 6 chuyên mục (Promise.allSettled)
    RSS-->>Pipeline: Trả về ~80 items thô
    Pipeline->>Pre: Lọc bài < 24h, bóc sạch mã HTML, chuẩn hóa URL
    Pre-->>Pipeline: Tập dữ liệu sạch (~50 items hợp lệ)

    rect rgb(235, 245, 255)
        Note over Pipeline,DeepSeek: Giai đoạn 1: Lọc, Gom Cụm & Tóm Tắt (Cost-Optimized)
        Pipeline->>DeepSeek: Gửi danh sách 50 items thô + System Prompt Tầng 1
        Note over DeepSeek: 1. Gom nhóm sự kiện trùng lặp<br/>2. Chọn 2-3 sự kiện cốt lõi / chuyên mục<br/>3. Dịch tiêu đề & 3 bullet points tiếng Việt
        DeepSeek-->>Pipeline: Trả về 14-16 bài viết tóm tắt tinh gọn (JSON)
    end

    rect rgb(255, 245, 235)
        Note over Pipeline,GPT: Giai đoạn 2: Phân Tích Chuyên Gia & Dự Báo (Deep Reasoning)
        Pipeline->>GPT: Gửi danh sách 14-16 bài từ Tầng 1 + System Prompt Tầng 2
        Note over GPT: 1. Viết Expert Note cho từng bài (Tác động thị trường, xu hướng)<br/>2. Viết Bức tranh toàn cảnh liên kết đa ngành (Macro Overview)
        GPT-->>Pipeline: Trả về JSON hoàn chỉnh (Overview + Enriched Articles)
    end

    Pipeline->>Mongo: Lưu bản ghi DailyNewsBriefing & Bulk Insert NewsArticles
    Pipeline-->>Pipeline: Hoàn tất lúc ~05:47 AM (Sẵn sàng phục vụ lúc 06:00 AM)
```

---

## 4. Thiết kế Cơ sở dữ liệu (Database Schema & Indexing)

Kiến trúc sử dụng 3 collection chính:
1. `dailyNewsBriefings`: Bản ghi tổng quan theo ngày.
2. `newsArticles`: Danh sách các bài viết chi tiết được liên kết với bản tin ngày.
3. `newsJobLogs`: Lịch sử các lần chạy tự động hoặc thủ công để giám sát hệ thống.

### 4.1. Mongoose Schema: `DailyNewsBriefing`
```javascript
import mongoose from "mongoose";

const dailyNewsBriefingSchema = new mongoose.Schema(
  {
    date: {
      type: String, // Định dạng "YYYY-MM-DD", ví dụ: "2026-11-16"
      required: true,
      unique: true,
      index: true,
    },
    title: {
      type: String,
      default: "Bản tin sáng Meomeo",
    },
    expert_overview: {
      type: String,
      required: true, // Đoạn văn tổng luận đa ngành do GPT-5.4-mini tạo
    },
    total_articles: {
      type: Number,
      default: 0,
    },
    categories_present: [
      {
        type: String,
        enum: ["economy", "politics", "technology", "science", "biology", "animals"],
      },
    ],
    status: {
      type: String,
      enum: ["generating", "completed", "failed"],
      default: "generating",
      index: true,
    },
    execution_time_ms: {
      type: Number,
      default: 0,
    },
    models_used: {
      tier1: { type: String, default: "deepseek-flash" },
      tier2: { type: String, default: "gpt-5.4-mini-2026-03-17" },
    },
    is_published: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

export const DailyNewsBriefing = mongoose.model(
  "DailyNewsBriefing",
  dailyNewsBriefingSchema
);
```

### 4.2. Mongoose Schema: `NewsArticle`
```javascript
const newsArticleSchema = new mongoose.Schema(
  {
    briefing_date: {
      type: String,
      required: true,
      index: true, // "YYYY-MM-DD" liên kết với DailyNewsBriefing
    },
    category: {
      type: String,
      required: true,
      enum: ["economy", "politics", "technology", "science", "biology", "animals"],
      index: true,
    },
    title_vi: {
      type: String,
      required: true,
      trim: true,
    },
    title_en: {
      type: String,
      trim: true,
    },
    summary_bullets: [
      {
        type: String,
        required: true, // Mảng 3-4 gạch đầu dòng tiếng Việt súc tích
      },
    ],
    expert_note: {
      type: String,
      required: true, // Đánh giá tác động chuyên gia từ GPT-5.4-mini
    },
    original_source: {
      type: String,
      required: true, // Ví dụ: "Reuters", "BBC World", "Nature"
    },
    original_url: {
      type: String,
      required: true,
    },
    published_at_source: {
      type: Date,
    },
    order: {
      type: Number,
      default: 0,
    },
    is_published: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

// Compound Index để lọc tin theo ngày và chuyên mục cực nhanh
newsArticleSchema.index({ briefing_date: 1, category: 1, order: 1 });

export const NewsArticle = mongoose.model("NewsArticle", newsArticleSchema);
```

### 4.3. Mongoose Schema: `NewsJobLog`
```javascript
const newsJobLogSchema = new mongoose.Schema(
  {
    job_type: {
      type: String,
      enum: ["cron_daily", "admin_manual"],
      required: true,
    },
    target_date: {
      type: String,
      required: true,
    },
    status: {
      type: String,
      enum: ["running", "success", "failed"],
      default: "running",
    },
    total_raw_feeds: { type: Number, default: 0 },
    total_articles_selected: { type: Number, default: 0 },
    error_message: { type: String },
    triggered_by: { type: String, default: "system_scheduler" },
    duration_ms: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export const NewsJobLog = mongoose.model("NewsJobLog", newsJobLogSchema);
```

---

## 5. Cấu trúc thư mục dự án chuẩn (Folder Structure)

```text
server/src/modules/news/
├── news.model.js               # Định nghĩa 3 Mongoose Schemas (Briefing, Article, JobLog)
├── news.routes.js              # Khai báo endpoints Public và Admin
├── news.controller.js          # Tiếp nhận HTTP request, trả JSON response
├── news.service.js             # Nghiệp vụ truy vấn và lưu trữ DB
├── news.validation.js          # Zod validation cho params, query và body
├── newsIngestion.service.js    # Tải RSS feeds từ Reuters, BBC, Nature, TechCrunch...
├── newsSanitizer.service.js    # Làm sạch text, bóc tách HTML, khử ký tự lỗi
├── newsAiPipeline.service.js   # Điều phối 2 tầng AI (DeepSeek -> GPT)
├── prompts/
│   ├── tier1_filter.prompt.js  # System Prompt & User Prompt cho deepseek-flash
│   └── tier2_expert.prompt.js  # System Prompt & User Prompt cho gpt-5.4-mini
└── cron/
    └── dailyNewsCron.js        # Cấu hình node-cron chạy lúc 05:45 AM hàng ngày

client/src/features/news/
├── api/
│   └── newsApi.js              # Gọi Axios tới /api/news
├── components/
│   ├── NewsOverviewBanner.jsx  # Banner vĩ mô "Bức tranh toàn cảnh thế giới"
│   ├── NewsCategoryTabs.jsx    # Tab bar 6 chuyên mục với badge số lượng
│   ├── NewsArticleCard.jsx     # Thẻ bài viết (3 ý chính + Expert Note + Source)
│   ├── NewsAdminBar.jsx        # Admin inline controls (Run Pipeline, Status)
│   └── NewsArticleEditModal.jsx # Modal inline cho admin sửa bài
├── hooks/
│   ├── useDailyNews.js         # TanStack Query hook lấy bản tin hôm nay
│   └── useNewsReadStatus.js    # Quản lý trạng thái bài đã đọc qua LocalStorage
└── pages/
    └── NewsBriefingPage.jsx    # Trang chính hiển thị /news
```
