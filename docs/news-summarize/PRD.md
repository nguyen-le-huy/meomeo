# ĐẶC TẢ YÊU CẦU SẢN PHẨM (PRD)
## TÍNH NĂNG: AI DAILY NEWS AGENT (MORNING BRIEFING & EXPERT ANALYSIS)
**Dự án:** Meomeo Learning App  
**Tài liệu tham chiếu:** `docs/news-summarize/Product_Vision.md`  
**Tác giả:** Senior Business Analyst (BA)  
**Phiên bản:** 1.0 (MVP)  
**Ngày lập:** 16/11/2026  

---

## 1. Tổng quan & Phạm vi (Overview & Scope)

### 1.1. Mục đích tài liệu
Tài liệu này đặc tả chi tiết các yêu cầu nghiệp vụ, luồng xử lý tự động của hệ thống, thiết kế tương tác người dùng, các kịch bản ngoại lệ và tiêu chí nghiệm thu (Acceptance Criteria) cho tính năng **AI Daily News Agent** — hệ thống tổng hợp và phân tích tin tức toàn cầu tự động lúc 06:00 AM hàng ngày trên Meomeo Learning App.

### 1.2. Phạm vi hệ thống (System Scope)
* **Quy trình thu thập dữ liệu (Data Ingestion):** Tự động đọc và chuẩn hóa tin tức từ các kênh RSS Feed quốc tế (12-15 nguồn uy tín).
* **Quy trình xử lý AI đa tầng (Multi-Agent Pipeline):**
  * Tầng 1: Lọc, khử trùng lặp sự kiện, tóm tắt 3 ý chính và dịch sang tiếng Việt bằng model `deepseek-flash` (cấu hình qua `OPENAI_TRANSLATION_MODEL`).
  * Tầng 2: Phân tích chuyên gia liên ngành (Expert Note) và tổng hợp bức tranh toàn cảnh vĩ mô (Expert Overview) bằng model `gpt-5.4-mini-2026-03-17` (cấu hình qua `OPENAI_DICTIONARY_MODEL`).
* **Lập lịch tự động (Automation Scheduler):** Chạy tự động lúc 05:45 AM VN Time (22:45 UTC) để xuất bản bản tin lúc 06:00 AM.
* **Giao diện người dùng (Public UI):** Trang Daily Morning Briefing cho phép đọc theo ngày, lọc theo 6 danh mục, đọc ghi chú chuyên gia, mở nguồn báo gốc và lưu trạng thái bài đã đọc vào LocalStorage.
* **Bảng điều khiển quản trị inline (Admin Inline Controls):** Hiển thị trực tiếp cho Admin (`user?.role === 'admin'`) bao gồm: Nút kích hoạt pipeline thủ công (`Force Run`), công tắc ẩn/hiện tin tức, và dialog chỉnh sửa nội dung bài viết.

---

## 2. Sơ đồ luồng hệ thống & người dùng (System & User Flows)

### 2.1. Sơ đồ luồng tự động của hệ thống (Automated Daily Pipeline)

```mermaid
sequenceDiagram
    autonumber
    participant Cron as Node-Cron (05:45 AM)
    participant Ingestion as RSS Ingestion Service
    participant RSS as RSS Feeds (Reuters, BBC, Nature, etc.)
    participant Agent1 as Tầng 1 Agent (deepseek-flash)
    participant Agent2 as Tầng 2 Agent (gpt-5.4-mini-2026-03-17)
    participant DB as MongoDB Database
    participant Client as Web Client (06:00 AM)

    Cron->>Ingestion: Kích hoạt job tạo tin ngày mới (YYYY-MM-DD)
    Ingestion->>RSS: Tải đồng thời các Feed XML/RSS trong 24h qua
    RSS-->>Ingestion: Trả về ~60-100 tin thô (title, pubDate, link, content)
    Ingestion->>Ingestion: Tiền xử lý: lọc rác HTML, phân loại theo 6 Category
    
    Ingestion->>Agent1: Gửi danh sách tin thô theo chuyên mục
    Note over Agent1: Khử trùng lặp sự kiện<br/>Chọn 2-3 tin nổi bật nhất<br/>Dịch & tóm tắt 3 bullet points
    Agent1-->>Ingestion: Trả về JSON bản tin tinh gọn tiếng Việt

    Ingestion->>Agent2: Gửi toàn bộ bản tin tinh gọn từ Tầng 1
    Note over Agent2: Phân tích chéo liên ngành<br/>Viết Expert Note từng tin<br/>Viết Bức tranh toàn cảnh thế giới
    Agent2-->>Ingestion: Trả về JSON tổng hợp hoàn thiện

    Ingestion->>DB: Lưu bản ghi DailyNewsBriefing & NewsArticles
    Ingestion-->>Cron: Ghi log hoàn thành (Job Success)

    Client->>DB: 06:00 AM: Người dùng truy cập /news -> Lấy bản tin hôm nay
    DB-->>Client: Trả về Daily Briefing đã hoàn thiện
```

### 2.2. Sơ đồ luồng tương tác của Người dùng (Learner Flow)

```mermaid
flowchart TD
    Start([Người dùng vào trang chủ /news]) --> CheckDate{Có bản tin hôm nay?}
    CheckDate -- Có --> RenderHero[Hiển thị Bức tranh toàn cảnh thế giới - Expert Overview]
    CheckDate -- Không/Đang tạo --> ShowFallback[Hiển thị bản tin ngày gần nhất kèm thông báo cập nhật]
    
    RenderHero --> CategoryTabs[Chọn danh mục: Tất cả, Kinh tế, Chính trị, Công nghệ, Khoa học, Sinh học, Động vật]
    CategoryTabs --> ArticleList[Hiển thị danh sách thẻ tin tức]
    
    ArticleList --> ActionRead[Đọc 3 ý chính tóm tắt & Góc nhìn chuyên gia]
    ActionRead --> MarkRead[Tự động đánh dấu Đã đọc vào LocalStorage]
    ActionRead --> ClickSource[Bấm icon mở bài báo gốc trên tab mới]
    
    subgraph AdminSection ["Nếu là Quản trị viên (Admin)"]
        CheckAdmin{user?.role === 'admin'}
        CheckAdmin -- Đúng --> ShowAdminBar[Hiển thị Admin Action Bar inline]
        ShowAdminBar --> ManualTrigger[Bấm 'Chạy lại Pipeline ngay']
        ShowAdminBar --> ToggleHide[Bật/Tắt ẩn bài viết]
        ShowAdminBar --> EditModal[Mở modal chỉnh sửa nội dung bài]
    end
```

---

## 3. Danh sách màn hình & Thành phần UI chi tiết (Screen & UI Breakdown)

### 3.1. Trang Daily Morning Briefing (`/news`)

* **Hero Section (Bức tranh toàn cảnh):**
  * Tiêu đề: *Bản tin sáng Meomeo — [Ngày định dạng: Thứ Hai, 16/11/2026]*.
  * Hộp nhận định vĩ mô (*The Big Picture / Bức tranh toàn cảnh thế giới*): Khối banner viền gradient tinh tế, hiển thị phân tích liên ngành được viết bởi GPT-5.4-mini.
  * Thông số tóm tắt: Tổng số tin chọn lọc (ví dụ: *14 tin tức tinh hoa từ 12 đầu báo quốc tế*), thời gian đọc ước tính (*~5 phút*).
* **Thanh điều hướng chuyên mục (Category Tabs Bar):**
  * Bao gồm 7 nút chọn: `Tất cả`, `Kinh tế` (Economy), `Chính trị` (Politics), `Công nghệ` (Technology), `Khoa học` (Science), `Sinh học` (Biology), `Động vật` (Wildlife).
  * Hiển thị số lượng bài trong badge nhỏ cạnh mỗi tab (ví dụ: *Kinh tế (3)*).
* **Danh sách thẻ tin tức (Article Card Grid):**
  * Mỗi thẻ tin đại diện cho 1 sự kiện quan trọng, bao gồm:
    1. **Header thẻ:** Tên chuyên mục (badge màu), Tên nguồn báo (kèm logo/favicon, ví dụ: *Reuters*), thời gian xuất bản gốc.
    2. **Tiêu đề tin:** Tiêu đề tiếng Việt sắc sảo, nổi bật (H3).
    3. **Khối 3 ý chính (Core Summary):** 3 bullet points gạch đầu dòng rõ ràng, dịch thoát nghĩa chuẩn ngữ cảnh.
    4. **Khối Góc nhìn chuyên gia (Expert Note):** Nền tối nhẹ (Callout box) với biểu tượng `Sparkles`, phân tích 2-3 câu về tác động thị trường hoặc xu hướng tương lai.
    5. **Footer thẻ:** Nút bấm `Đọc bài gốc ↗` dẫn thẳng tới URL của hãng thông tấn, nút đánh dấu `Đã đọc` (check icon).
* **Admin Inline Action Bar (Chỉ hiển thị khi `user?.role === 'admin'`):**
  * Nút `⚡ Chạy lại Pipeline ngay (Force Run)`: Kích hoạt tạo lại bản tin sáng bằng API backend.
  * Hiển thị trạng thái pipeline gần nhất: *Thành công lúc 05:47 AM (Thời gian chạy: 42s, Chi phí ước tính: $0.03)*.
  * Trên từng thẻ bài viết: Nút icon `Sửa` (chỉnh sửa title, summary, expert note), công tắc `Ẩn/Hiện bài`.

---

## 4. Đặc tả chức năng chi tiết (Functional Requirements)

### 4.1. FR-01: Thu thập tin tức tự động qua RSS Feeds (Data Ingestion)
* **User Story:** Là hệ thống, tôi muốn tự động quét các RSS feeds của các hãng thông tấn lớn theo lịch trình định sẵn, để có nguồn tin tức thế giới tươi mới nhất trong 24h qua.
* **Acceptance Criteria (Given-When-Then):**
  * **AC 1.1 (Quét định kỳ):** *Given* đồng hồ máy chủ điểm 05:45 AM VN Time, *When* scheduler kích hoạt, *Then* hệ thống gửi request bất đồng bộ đồng thời tới danh sách URL RSS đã cấu hình với `timeout = 10000ms`.
  * **AC 1.2 (Lọc bài viết theo mốc thời gian):** *Given* danh sách bài viết từ feed XML, *When* kiểm tra `pubDate`, *Then* hệ thống chỉ giữ lại các bài xuất bản trong vòng 24 giờ gần nhất tính từ thời điểm chạy.
  * **AC 1.3 (Dọn rác văn bản thô):** *Given* trường description/content chứa mã HTML từ RSS, *When* bóc tách dữ liệu, *Then* hệ thống dùng bộ lọc strip toàn bộ thẻ html, script, ảnh quảng cáo rác chỉ giữ lại text sạch.

### 4.2. FR-02: Lọc trùng lặp & Tóm tắt tinh gọn bằng DeepSeek (Tầng 1)
* **User Story:** Là hệ thống, tôi muốn sử dụng `OPENAI_TRANSLATION_MODEL=deepseek-flash` để loại bỏ các tin tức trùng sự kiện và tóm tắt thành 3 ý chính, nhằm tiết kiệm chi phí token và chuẩn bị dữ liệu sạch cho tầng phân tích chuyên gia.
* **Acceptance Criteria:**
  * **AC 2.1 (Khử trùng sự kiện):** *Given* nhiều nguồn báo cùng đưa tin về 1 sự kiện (ví dụ: Cục Dự trữ Liên bang Mỹ tăng lãi suất), *When* Tầng 1 xử lý, *Then* AI gom thành 1 sự kiện duy nhất, ưu tiên nguồn uy tín nhất làm link tham chiếu.
  * **AC 2.2 (Số lượng tuyển chọn):** *Given* danh sách tin thuộc mỗi chuyên mục, *When* lọc kết quả, *Then* chỉ chọn đúng từ 2 đến 3 tin tức có tầm ảnh hưởng lớn nhất.
  * **AC 2.3 (Cấu trúc đầu ra chuẩn):** *Given* tin tức được chọn, *When* dịch và tóm tắt sang tiếng Việt, *Then* AI trả về định dạng JSON nghiêm ngặt gồm: `title`, `summary_bullets` (mảng đúng 3-4 chuỗi), `original_source`, `original_url`, `category`.

### 4.3. FR-03: Phân tích chuyên gia liên ngành bằng GPT (Tầng 2)
* **User Story:** Là người học, tôi muốn đọc góc nhìn phân tích sâu sắc từ `OPENAI_DICTIONARY_MODEL=gpt-5.4-mini-2026-03-17` để hiểu rõ ý nghĩa thực tiễn của sự kiện thay vì chỉ đọc tin tức một chiều.
* **Acceptance Criteria:**
  * **AC 3.1 (Góc nhìn chuyên gia từng bài):** *Given* bản tóm tắt từ Tầng 1, *When* Tầng 2 phân tích, *Then* bổ sung trường `expert_note` (2-3 câu) chỉ rõ nguyên nhân sâu xa hoặc tác động trực tiếp đến thị trường/xã hội.
  * **AC 3.2 (Bức tranh toàn cảnh):** *Given* toàn bộ các sự kiện thuộc cả 6 chuyên mục trong ngày, *When* hoàn tất phân tích, *Then* sinh một đoạn tổng quan `expert_overview` (150-250 từ) liên kết chéo các sự kiện (ví dụ: mối liên hệ giữa chính trị thế giới, giá năng lượng và xu hướng đầu tư công nghệ AI).

### 4.4. FR-04: Hiển thị bản tin & Tương tác công khai (Public Learner UI)
* **User Story:** Là học viên, tôi muốn truy cập trang `/news` để đọc bản tin hôm nay mà không cần đăng nhập tài khoản.
* **Acceptance Criteria:**
  * **AC 4.1 (Không bắt đăng nhập):** *Given* người dùng chưa đăng nhập (khách vãng lai), *When* truy cập URL `/news`, *Then* hệ thống hiển thị toàn bộ bản tin và cho phép tương tác bình thường.
  * **AC 4.2 (Lọc theo tab):** *Given* người dùng bấm tab `Công nghệ`, *When* UI render, *Then* danh sách bài viết lập tức lọc các bài có category là `Technology` mượt mà không load lại trang.
  * **AC 4.3 (Đánh dấu đã đọc):** *Given* người dùng đọc xong 1 thẻ bài, *When* bấm nút `Đánh dấu đã đọc`, *Then* trạng thái được lưu vào LocalStorage và thẻ bài chuyển sang opacity nhẹ hơn.

### 4.5. FR-05: Quản trị viên Inline Controls (Admin Management)
* **User Story:** Là Admin, tôi muốn có các nút điều khiển trực tiếp trên giao diện để quản lý bản tin sáng mà không cần mở trang admin riêng.
* **Acceptance Criteria:**
  * **AC 5.1 (Kích hoạt thủ công):** *Given* Admin đang xem trang tin, *When* bấm nút `⚡ Chạy lại Pipeline ngay`, *Then* hiển thị modal xác nhận và spinner loading; khi API hoàn thành, trang tự refresh dữ liệu mới.
  * **AC 5.2 (Sửa bài viết):** *Given* Admin bấm nút Sửa trên thẻ bài, *When* modal chỉnh sửa mở ra, *Then* Admin có thể sửa Tiêu đề, các bullet points, và Expert Note, bấm Lưu để cập nhật tức thì vào MongoDB.
  * **AC 5.3 (Ẩn tin nhạy cảm):** *Given* một bài viết không phù hợp, *When* Admin gạt công tắc Ẩn, *Then* bài viết lập tức không hiển thị với người dùng thông thường (`is_published: false`).

---

## 5. Ma trận phân quyền (Role & Permission Matrix)

| Hành động | Khách / Học viên (Guest) | Quản trị viên (Admin) |
| :--- | :---: | :---: |
| Xem bản tin sáng hôm nay (`/news`) | ✅ Cho phép | ✅ Cho phép |
| Lọc theo chuyên mục & Đọc bài gốc | ✅ Cho phép | ✅ Cho phép |
| Đánh dấu đã đọc (Lưu LocalStorage) | ✅ Cho phép | ✅ Cho phép |
| Xem các bài viết bị ẩn (`is_published = false`) | ❌ Không được | ✅ Cho phép (kèm badge "Đã ẩn") |
| Kích hoạt Pipeline thủ công (`POST /trigger`) | ❌ Bị chặn (401/403) | ✅ Cho phép |
| Chỉnh sửa nội dung bài viết (`PATCH /articles/:id`) | ❌ Bị chặn (401/403) | ✅ Cho phép |
| Quản lý cấu hình danh sách RSS Feed | ❌ Bị chặn (401/403) | ✅ Cho phép |

---

## 6. Xử lý ngoại lệ & Ràng buộc dữ liệu (Edge Cases & Validation Rules)

### 6.1. Xử lý ngoại lệ mạng & RSS Feed
1. **Một số RSS feed bị sập / timeout (> 10s):**
   * *Giải pháp:* Hệ thống bọc `Promise.allSettled()`. Nếu một nguồn (ví dụ: BBC) bị lỗi kết nối hoặc chặn IP, hệ thống ghi log cảnh báo và tiếp tục xử lý với các nguồn tin còn lại mà không làm gãy toàn bộ pipeline.
2. **Một chuyên mục không có tin mới trong 24h:**
   * *Giải pháp:* Nếu chuyên mục Sinh học hoặc Động vật có ít hơn 2 tin, Tầng 1 nới lỏng cửa sổ thời gian lên 48h cho riêng chuyên mục đó, hoặc gộp chuyên mục gần nhất (Khoa học & Sinh học).

### 6.2. Xử lý ngoại lệ mô hình AI (LLM Resilience)
1. **DeepSeek API timeout hoặc Rate Limit (Tầng 1):**
   * *Giải pháp:* Hệ thống thực hiện tối đa 2 lần retry với Exponential Backoff (chờ 3s, sau đó 7s). Nếu vẫn thất bại, ghi log lỗi vào `NewsJobLog` và gửi email thông báo khẩn cấp cho Admin.
2. **GPT API trả về sai định dạng JSON (Tầng 2):**
   * *Giải pháp:* Bật chế độ `response_format: { type: "json_object" }` và thẩm định lại toàn bộ dữ liệu qua Zod Schema. Nếu parse thất bại, hệ thống tự động fallback sử dụng phần tóm tắt của Tầng 1 làm bản tin sơ cấp để bảo đảm lúc 06:00 AM học viên vẫn có tin đọc.

### 6.3. Ràng buộc dữ liệu đầu vào & đầu ra (Validation Rules)
* **Ngày bản tin (`date`):** Định dạng chuẩn `YYYY-MM-DD` (Ví dụ: `2026-11-16`). Mỗi ngày chỉ có duy nhất 1 bản ghi `DailyNewsBriefing` chính thức.
* **Số lượng bài viết/chuyên mục:** Tối thiểu 2 bài, tối đa 3 bài cho mỗi chuyên mục. Tổng số bài toàn bản tin dao động từ 12 đến 18 bài.
* **Độ dài tóm tắt:** Mỗi bài có từ 3 đến 4 bullet points; mỗi bullet point từ 20 đến 45 từ tiếng Việt.
* **Bức tranh toàn cảnh (`expert_overview`):** Độ dài từ 150 đến 300 từ tiếng Việt, bao hàm ít nhất 2 mối liên hệ liên ngành.
