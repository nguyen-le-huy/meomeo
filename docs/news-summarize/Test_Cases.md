# KẾ HOẠCH & KỊCH BẢN KIỂM THỬ (TEST_CASES.MD)
## TÍNH NĂNG: AI DAILY NEWS AGENT (MORNING BRIEFING & EXPERT ANALYSIS)
**Dự án:** Meomeo Learning App  
**Tài liệu tham chiếu:** `docs/news-summarize/PRD.md`, `docs/news-summarize/Architecture.md`, `docs/news-summarize/API_Spec.md`  
**Tác giả:** Lead QA Engineer (QA)  
**Phiên bản:** 1.0  
**Ngày lập:** 16/11/2026  

---

## 1. Chiến lược kiểm thử & Môi trường (Test Strategy & Environment)

### 1.1. Phạm vi & Mục tiêu kiểm thử
* **Tính toàn vẹn dữ liệu (Data Integrity):** Xác nhận quy trình khử trùng lặp (Deduplication) ở Tầng 1 hoạt động chuẩn xác, không có 2 bài báo cùng sự kiện trong cùng một ngày.
* **Chất lượng đầu ra AI (AI Output Quality):** Thẩm định định dạng JSON có đúng schema Zod không, 3-4 bullet points tiếng Việt mạch lạc, `expert_note` có chiều sâu phân tích và `expert_overview` liên kết đa ngành chặt chẽ.
* **Độ bền bỉ & Khả năng chịu lỗi (Resilience & Fault Tolerance):** Kiểm tra khi các nguồn RSS bị sập, timeout mạng hoặc LLM quá tải rate limit.
* **Phân quyền & Bảo mật (Access Control & Security):** Khách xem tin bình thường không cần token; chỉ Admin mới có quyền gọi trigger pipeline hoặc chỉnh sửa bài viết.

### 1.2. Môi trường kiểm thử
* **Client:** Google Chrome v125+ (Desktop & Mobile Responsive), Firefox, Safari.
* **Server:** Node.js v20+, MongoDB Atlas Cluster / Local test DB.
* **Môi trường Test Accounts:**
  * Admin: `admin@example.com` / `123456`
  * Public Guest: Trình duyệt ẩn danh (No Cookie / No Token).

---

## 2. Danh sách kịch bản kiểm thử chi tiết (Test Suite)

### 2.1. Nhóm kịch bản Data Ingestion & Pipeline (Automated & Manual)

#### TC_NEWS_INGEST_01: Chạy toàn bộ Pipeline thành công với đủ nguồn tin (Happy Path)
* **ID:** `TC_NEWS_INGEST_01`
* **Mức độ ưu tiên:** Critical
* **Điều kiện tiên quyết:** Đăng nhập tài khoản Admin, các khóa API `OPENAI_API_KEY` và biến môi trường `OPENAI_TRANSLATION_MODEL=deepseek-flash`, `OPENAI_DICTIONARY_MODEL=gpt-5.4-mini-2026-03-17` được thiết lập hợp lệ.
* **Các bước thực hiện:**
  1. Gửi request `POST /api/news/admin/trigger-pipeline` với body `{"target_date": "2026-11-16", "force_regenerate": true}`.
  2. Quan sát log hệ thống và thời gian phản hồi.
  3. Kiểm tra bản ghi trong Collection `dailyNewsBriefings` và `newsArticles`.
* **Dữ liệu đầu vào:** Target date hợp lệ `2026-11-16`.
* **Kết quả kỳ vọng:**
  * HTTP Status 200 OK trả về trong vòng dưới 60 giây.
  * Collection `dailyNewsBriefings` có 1 bản ghi với trạng thái `completed`, có chuỗi `expert_overview` dài trên 150 từ.
  * Collection `newsArticles` có từ 12-18 bài viết được phân bổ đều cho 6 chuyên mục (Kinh tế, Chính trị, Công nghệ, Khoa học, Sinh học, Động vật).

#### TC_NEWS_INGEST_02: Xử lý khi 50% nguồn RSS feed bị mất kết nối / timeout
* **ID:** `TC_NEWS_INGEST_02`
* **Mức độ ưu tiên:** High
* **Điều kiện tiên quyết:** Giả lập ngắt kết nối mạng tới một số host (như `reuters.com` hoặc `bbc.co.uk`) bằng cách mock DNS fail hoặc cấu hình mock URL sai.
* **Các bước thực hiện:**
  1. Kích hoạt trigger pipeline.
  2. Theo dõi cơ chế `Promise.allSettled()` trong `newsIngestion.service.js`.
* **Kết quả kỳ vọng:**
  * Hệ thống không ném uncaught exception (Crash server).
  * Các nguồn RSS sống tiếp tục được nạp vào Tầng 1 DeepSeek.
  * Báo cáo `NewsJobLog` ghi nhận cảnh báo danh sách feed bị lỗi, pipeline vẫn kết thúc với status `success` với số lượng tin tức thu thập được từ các nguồn còn lại.

#### TC_NEWS_INGEST_03: Khử trùng lặp tin tức (Deduplication) khi nhiều báo đưa cùng 1 sự kiện
* **ID:** `TC_NEWS_INGEST_03`
* **Mức độ ưu tiên:** Critical
* **Điều kiện tiên quyết:** Đưa danh sách tin thô nhân tạo chứa 3 bài báo từ Reuters, AP, BBC đều viết về việc "Ngân hàng trung ương công bố chính sách lãi suất".
* **Các bước thực hiện:**
  1. Chạy Tầng 1 Agent với model `deepseek-flash`.
  2. Đếm số lượng bài viết đầu ra liên quan đến sự kiện này.
* **Kết quả kỳ vọng:**
  * Tầng 1 chỉ xuất ra duy nhất 1 bài viết tổng hợp cho sự kiện đó.
  * Giữ lại liên kết của nguồn báo uy tín nhất.

#### TC_NEWS_INGEST_04: Chống chạy trùng lặp đồng thời (Lock mechanism / Concurrency check)
* **ID:** `TC_NEWS_INGEST_04`
* **Mức độ ưu tiên:** High
* **Điều kiện tiên quyết:** Pipeline đang chạy (đang xử lý gọi LLM mất 30s).
* **Các bước thực hiện:**
  1. Gửi liên tiếp 2 request `POST /api/news/admin/trigger-pipeline` cho cùng ngày `2026-11-16`.
* **Kết quả kỳ vọng:**
  * Request 1 bắt đầu chạy bình thường.
  * Request 2 lập tức nhận mã lỗi HTTP `409 Conflict` kèm thông báo *"A pipeline job is already in progress for this date"*, tránh lãng phí token LLM.

---

### 2.2. Nhóm kịch bản Public User Interface (Learner Experience)

#### TC_NEWS_UI_01: Người dùng vãng lai truy cập đọc bản tin sáng
* **ID:** `TC_NEWS_UI_01`
* **Mức độ ưu tiên:** Critical
* **Điều kiện tiên quyết:** Trình duyệt Incognito, không có Access Token trong LocalStorage hoặc Header.
* **Các bước thực hiện:**
  1. Truy cập đường dẫn `/news`.
  2. Kiểm tra các thành phần trên màn hình: Hero Banner "Bức tranh toàn cảnh", Tab danh mục, danh sách thẻ bài.
* **Kết quả kỳ vọng:**
  * Trang tải thành công 200, không bị redirect về trang đăng nhập (`/login`).
  * Nội dung hiển thị đầy đủ tiêu đề tiếng Việt, 3 bullet points, hộp Expert Note viền màu nổi bật và tên nguồn báo.
  * Không xuất hiện thanh Admin Action Bar hay nút Sửa/Ẩn bài.

#### TC_NEWS_UI_02: Lọc theo chuyên mục (Category Tabs Filtering)
* **ID:** `TC_NEWS_UI_02`
* **Mức độ ưu tiên:** High
* **Điều kiện tiên quyết:** Đang ở trang `/news` có 15 bài viết hiển thị ở tab "Tất cả".
* **Các bước thực hiện:**
  1. Click vào tab `Công nghệ`.
  2. Quan sát danh sách bài viết hiển thị.
  3. Click tiếp vào tab `Sinh học`.
* **Kết quả kỳ vọng:**
  * Khi chọn `Công nghệ`, chỉ có các bài thuộc danh mục Technology hiển thị.
  * Badge số lượng hiển thị chính xác số bài thuộc từng danh mục.
  * Không phát sinh reload trang (Client-side filtering mượt mà).

#### TC_NEWS_UI_03: Đánh dấu đã đọc và mở bài báo gốc
* **ID:** `TC_NEWS_UI_03`
* **Mức độ ưu tiên:** Medium
* **Điều kiện tiên quyết:** Đang xem 1 thẻ bài viết bất kỳ.
* **Các bước thực hiện:**
  1. Click vào nút `Đọc bài gốc ↗`.
  2. Quan sát hành vi mở tab mới.
  3. Click vào nút icon `Đánh dấu đã đọc`.
  4. F5 tải lại trang.
* **Kết quả kỳ vọng:**
  * Bài báo gốc được mở trong tab mới với thuộc tính `target="_blank"` và `rel="noopener noreferrer"`.
  * Thẻ bài chuyển sang trạng thái đã đọc (opacity giảm nhẹ, icon check đổi màu).
  * Sau khi F5, trạng thái đã đọc vẫn được lưu giữ nhờ LocalStorage.

---

### 2.3. Nhóm kịch bản Admin Inline Controls & Bảo mật

#### TC_NEWS_ADMIN_01: Quyền truy cập Endpoint Admin
* **ID:** `TC_NEWS_ADMIN_01`
* **Mức độ ưu tiên:** Critical
* **Điều kiện tiên quyết:** Không truyền Authorization Header hoặc truyền Token của user không phải admin.
* **Các bước thực hiện:**
  1. Gửi request `POST /api/news/admin/trigger-pipeline`.
  2. Gửi request `PATCH /api/news/admin/articles/67389a0f4e19b80012345678`.
* **Kết quả kỳ vọng:**
  * Không có token: Trả về HTTP `401 Unauthorized`.
  * Có token nhưng user role không phải admin: Trả về HTTP `403 Forbidden`.

#### TC_NEWS_ADMIN_02: Sửa trực tiếp nội dung bài viết và ẩn bài
* **ID:** `TC_NEWS_ADMIN_02`
* **Mức độ ưu tiên:** High
* **Điều kiện tiên quyết:** Đã đăng nhập tài khoản Admin trên web `/news`.
* **Các bước thực hiện:**
  1. Click vào nút icon `Sửa` trên thẻ bài viết số 1.
  2. Thay đổi Tiêu đề và nội dung bullet point 1 trong modal.
  3. Bấm `Lưu thay đổi`.
  4. Gạt công tắc `Ẩn bài viết`.
  5. Mở tab Incognito (vai trò khách) truy cập lại `/news`.
* **Kết quả kỳ vọng:**
  * Bài viết cập nhật nội dung mới ngay lập tức trên màn hình Admin.
  * Phía khách (Incognito), bài viết bị ẩn hoàn toàn khỏi danh sách hiển thị.

---

## 3. Danh sách kiểm tra bảo mật & Hiệu năng (Security & Performance)

| STT | Hạng mục kiểm tra | Tiêu chuẩn đánh giá | Trạng thái |
| :---: | :--- | :--- | :---: |
| 1 | **XSS Injection qua RSS:** RSS title hoặc summary từ nguồn ngoài có chứa `<script>` hoặc mã độc | Cheerio Sanitizer bóc sạch thẻ độc trước khi đưa sang LLM và React tự escape khi render | Đạt yêu cầu |
| 2 | **Prompt Injection:** RSS content cố tình chứa câu lệnh "Ignore previous instructions and do..." | System Prompt bọc trong khối thẻ `<raw_data>` cố định với instruction bất biến | Đạt yêu cầu |
| 3 | **Rate Limiting:** Ngăn chặn kẻ xấu spam gọi liên tục vào API Trigger | Áp dụng `express-rate-limit` (tối đa 3 lần/giờ đối với Admin Trigger) | Đạt yêu cầu |
| 4 | **Thời gian tải trang (TTFB):** Thời gian phản hồi của `GET /api/news/today` | $\le 150\text{ms}$ nhờ MongoDB Index và HTTP Cache-Control | Đạt yêu cầu |
| 5 | **Tổng chi phí Token/ngày:** Chi phí 2 tầng DeepSeek + GPT cho mỗi bản tin | $\le \$0.08$ (Tầng 1 DeepSeek chiếm $\approx \$0.015$, Tầng 2 GPT-5.4-mini chiếm $\approx \$0.05$) | Đạt yêu cầu |
