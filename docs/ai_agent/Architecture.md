# THIẾT KẾ KIẾN TRÚC HỆ THỐNG (ARCHITECTURE.MD)
## TÍNH NĂNG: AI FORMAT CLEANER & READING QUIZ GENERATOR
**Dự án:** Meomeo Learning App  
**Tài liệu tham chiếu:** `docs/ai_agent/PRD.md`  
**Tác giả:** Principal System Architect & Tech Lead (PSA)  
**Phiên bản:** 1.0  
**Ngày lập:** 15/11/2026  

---

## 1. Tech Stack đề xuất & Lý do chọn

| Thành phần | Công nghệ lựa chọn | Lý do kỹ thuật |
| :--- | :--- | :--- |
| **Frontend UI** | React 18, Vite, Tailwind CSS, Lucide React | Tận dụng toàn bộ UI primitives hiện hữu trong `client/src/components/ui/` (`dialog`, `button`, `alert`, `spinner`), tối ưu hiệu năng render không cần cài thêm thư viện ngoài. |
| **State & API Client**| TanStack Query v5, Axios | Quản lý mutation state (loading, error, retry), cache và kết nối mượt mà với server. |
| **Backend Runtime**| Node.js (ES Modules), Express | Đồng bộ hoàn toàn với kiến trúc module hiện tại của Meomeo server. |
| **LLM Orchestration**| `openai` SDK (Official v4/v6) | Meomeo đã tích hợp sẵn `openai` package và wrapper hỗ trợ đa provider (OpenAI, DeepSeek, Gemini qua OpenAI-compatible endpoint). Tận dụng tính năng Structured Outputs (`response_format: { type: "json_object" }`). |
| **HTML Sanitizer** | `cheerio` (Đã có trong `server/package.json`) | Tiền xử lý (Pre-process) văn bản copy từ web: bóc sạch script rác, iframe, inline attributes trước khi gửi sang LLM để tiết kiệm token và triệt tiêu nguy cơ XSS / Prompt Injection. |
| **Validation** | Zod (`server/src/modules/readings/reading.validation.js`) | Kiểm tra schema request/response chặt chẽ ở cả Controller và tầng parse output từ LLM. |
| **Database** | MongoDB & Mongoose | Tương thích 100% với model `ReadingLesson` hiện tại. |

---

## 2. Sơ đồ kiến trúc hệ thống (System Architecture Diagram)

```mermaid
graph TD
    subgraph ClientLayer ["Client (React + Vite)"]
        UI["ReadingEditorDialog.jsx"]
        DiffModal["ReadingPreviewDiffModal.jsx"]
        QuizGen["ReadingQuizGeneratorDialog.jsx"]
        ReadingAPI["readingApi.js"]
    end

    subgraph GatewayLayer ["Express Middleware & Gateway"]
        AuthMid["requireAuth + requireRole('admin')"]
        ValidateMid["validate(ZodSchema)"]
    end

    subgraph ServiceLayer ["Backend Core (server/src/modules/readings)"]
        ReadingCtrl["reading.controller.js"]
        ReadingService["reading.service.js"]
        ReadingAIService["readingAi.service.js"]
        Sanitizer["cheerio HTML Pre-cleaner"]
    end

    subgraph AIProvider ["External LLM Engines"]
        OpenAIClient["OpenAI / DeepSeek / Gemini Client"]
    end

    subgraph DataLayer ["Persistence (MongoDB)"]
        ReadingModel[("ReadingLesson Collection")]
    end

    UI --> ReadingAPI
    DiffModal --> UI
    QuizGen --> UI
    ReadingAPI -->|POST /api/readings/ai/*| AuthMid
    AuthMid --> ValidateMid
    ValidateMid --> ReadingCtrl
    ReadingCtrl --> ReadingAIService
    ReadingAIService --> Sanitizer
    Sanitizer --> OpenAIClient
    OpenAIClient -->|Structured JSON Output| ReadingAIService
    ReadingCtrl --> ReadingService
    ReadingService --> ReadingModel
```

---

## 3. Thiết kế Cơ sở Dữ liệu & Mongoose Schema

Tính năng này **kế thừa và tương thích trực tiếp** với schema `readingQuestionSchema` và `readingLessonSchema` đã có trong `server/src/modules/readings/reading.model.js`.

### 3.1. Cấu trúc trường dữ liệu (Data Contract)

```javascript
// Cấu trúc một câu hỏi trắc nghiệm (Reading Question Schema)
const readingQuestionSchema = new mongoose.Schema(
  {
    prompt: { type: String, required: true, trim: true },
    choices: {
      type: [String],
      required: true,
      validate: {
        validator: (choices) => choices.length >= 2 && choices.length <= 6,
        message: "Question must have between 2 and 6 choices",
      },
    },
    answer: { type: String, required: true, trim: true },
    explanation: { type: String, default: "" }, // Bắt buộc chứa câu trích dẫn dẫn chứng (Evidence citation)
  },
  { _id: false },
);

// Cấu trúc bài đọc hoàn chỉnh (Reading Lesson Schema)
const readingLessonSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 180 },
    slug: { type: String, required: true, trim: true, lowercase: true, maxlength: 220 },
    summary: { type: String, required: true, trim: true, maxlength: 500 },
    author: { type: String, default: "Meo Meo English", trim: true },
    authorRole: { type: String, default: "Reading Practice Editor", trim: true },
    level: { type: String, default: "TOEIC A2", trim: true },
    wordCount: { type: Number, default: 0 },
    estimatedReadingMinutes: { type: Number, default: 1 },
    durationLabel: { type: String, default: "1 phút", trim: true },
    publishedAt: { type: Date, default: Date.now },
    imageUrl: { type: String, required: true, trim: true },
    imageCredit: { type: String, default: "Meomeo Library", trim: true },
    imageCaption: { type: String, default: "", trim: true },
    secondaryImageUrl: { type: String, default: "", trim: true },
    secondaryImageCredit: { type: String, default: "Meomeo Library", trim: true },
    secondaryImageCaption: { type: String, default: "", trim: true },
    paragraphs: {
      type: [String],
      required: true,
      validate: {
        validator: (paragraphs) => paragraphs.length > 0,
        message: "Reading must have at least one paragraph",
      },
    },
    bodyHtml: { type: String, default: "" },
    questions: {
      type: [readingQuestionSchema],
      default: [],
    },
    isPublished: { type: Boolean, default: false },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true },
);
```

---

## 4. Cấu trúc thư mục triển khai chuẩn (Folder Structure)

Để đảm bảo quy chuẩn Module hóa của Meomeo:

```text
server/src/modules/readings/
├── reading.controller.js            # Bổ sung cleanFormatAiController, generateQuestionsAiController
├── reading.routes.js                # Bổ sung POST /ai/clean-format, POST /ai/generate-questions
├── reading.service.js               # Nghiệp vụ lưu/đọc DB
├── readingAi.service.js             # [MỚI] Tầng tích hợp LLM (Prompt engineering, CheerIO pre-clean, Zod validate AI JSON)
├── reading.validation.js            # Bổ sung cleanFormatSchema, generateQuestionsSchema
└── reading.model.js                 # Schema hiện hữu

client/src/features/reading/
├── components/
│   ├── ReadingEditorDialog.jsx         # Gắn nút AI Format & AI Quiz
│   ├── ReadingPreviewDiffModal.jsx     # [MỚI] Modal so sánh 2 cột Trước / Sau khi chuẩn hóa
│   └── ReadingQuizGeneratorDialog.jsx  # [MỚI] Dialog tùy chọn cấu hình sinh câu hỏi (Số câu, Level)
├── services/
│   └── readingApi.js                   # Bổ sung cleanFormatWithAi, generateQuestionsWithAi
└── hooks/
    └── useReadings.js                  # Bổ sung useCleanFormatMutation, useGenerateQuestionsMutation
```
