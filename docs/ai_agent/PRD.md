# ĐẶC TẢ YÊU CẦU SẢN PHẨM (PRD)
## TÍNH NĂNG: AI FORMAT CLEANER & READING QUIZ GENERATOR
**Dự án:** Meomeo Learning App  
**Tài liệu tham chiếu:** `docs/ai_agent/Product_Vision.md`  
**Tác giả:** Senior Business Analyst (BA)  
**Phiên bản:** 1.0 (MVP)  
**Ngày lập:** 15/11/2026  

---

## 1. Tổng quan & Phạm vi (Overview & Scope)

### 1.1. Mục đích tài liệu
Tài liệu này đặc tả chi tiết nghiệp vụ, luồng thao tác, giao diện và các tiêu chí nghiệm thu (Acceptance Criteria) cho hai tính năng AI hỗ trợ biên tập nội dung bài đọc trong `ReadingEditorDialog`:
1. **AI Semantic Format Cleaner & Metadata Extractor:** Chuẩn hóa nội dung sao chép từ bên ngoài thành định dạng chuẩn ngữ nghĩa của Meomeo, giữ nguyên 100% câu chữ và tự động trích xuất các thông tin phụ (Title, Summary, Level, Word Count, Reading Time) kèm giao diện Preview Diff so sánh 2 cột trước khi áp dụng.
2. **AI Reading Quiz Generator:** Tự động sinh danh sách câu hỏi trắc nghiệm đọc hiểu (tùy biến số lượng câu và độ khó) kèm lời giải thích có dẫn chứng trích xuất trực tiếp từ bài đọc.

### 1.2. Phạm vi hệ thống (In-Scope vs. Out-of-Scope)
* **Trong phạm vi (In-Scope):**
  * Tích hợp 2 nút tiện ích AI trên giao diện `ReadingEditorDialog.jsx` (Dành riêng cho quyền Admin).
  * Modal Preview Diff so sánh bản gốc vs. bản đã làm sạch.
  * Form cấu hình sinh câu hỏi đọc hiểu (Số câu: 1-10, Độ khó: A2, B1, B2, C1).
  * API backend xử lý chuẩn hóa và sinh câu hỏi trắc nghiệm với cấu trúc JSON nghiêm ngặt.
  * Đổ trực tiếp dữ liệu câu hỏi và metadata vào state của form để Admin chỉnh sửa tự do trước khi bấm Lưu.
* **Ngoài phạm vi (Out-of-Scope):**
  * Cào bài tự động từ URL (Web Scraping).
  * Hệ thống tài khoản học viên (Học viên vẫn là khách ẩn danh dùng `sessionId`).
  * Tự động sinh audio đọc bài (TTS).

---

## 2. Sơ đồ luồng người dùng (User Flows)

### 2.1. Luồng 1: Chuẩn hóa format bài viết & Trích xuất thông tin phụ
```mermaid
sequenceDiagram
    autonumber
    actor Admin
    participant UI as ReadingEditorDialog
    participant Modal as PreviewDiffModal
    participant API as Backend AI Service
    participant LLM as LLM Engine

    Admin->>UI: Paste bài viết thô (HTML/văn bản từ web khác) vào Editor
    Admin->>UI: Click nút "AI chuẩn hóa format"
    UI->>API: POST /api/readings/ai/clean-format { rawContent }
    API->>LLM: Gửi Prompt: Giữ 100% từ ngữ, clean inline CSS, trích xuất Title, Summary, Level
    LLM-->>API: Trả về JSON { cleanedHtml, paragraphs, title, summary, level, wordCount, readingMinutes }
    API-->>UI: 200 OK + payload chuẩn hóa
    UI->>Modal: Mở Modal Preview Diff (Bản gốc vs Bản chuẩn hóa)
    alt Admin bấm "Áp dụng"
        Admin->>Modal: Click "Áp dụng vào bài viết"
        Modal->>UI: Ghi đè cleanedHtml vào editor, điền Title, Summary, Level vào input
        Modal-->>UI: Đóng modal, hiển thị Toast thông báo thành công
    else Admin bấm "Hủy"
        Admin->>Modal: Click "Hủy"
        Modal-->>UI: Đóng modal, giữ nguyên nội dung editor hiện tại
    end
```

### 2.2. Luồng 2: Tự động sinh câu hỏi trắc nghiệm đọc hiểu
```mermaid
sequenceDiagram
    autonumber
    actor Admin
    participant UI as ReadingEditorDialog (Quiz Section)
    participant API as Backend AI Service
    participant LLM as LLM Engine

    Admin->>UI: Cuộn xuống mục "CÂU HỎI ĐỌC HIỂU"
    Admin->>UI: Click nút "AI tạo câu hỏi"
    UI->>UI: Mở popover/mini-dialog cấu hình (Số lượng câu, Level)
    Admin->>UI: Chọn số câu (VD: 4) & Level (VD: TOEIC B1) -> Click "Bắt đầu sinh câu hỏi"
    UI->>API: POST /api/readings/ai/generate-questions { paragraphsText, count: 4, level: "TOEIC B1" }
    API->>LLM: Gửi Prompt tạo trắc nghiệm 4 đáp án + evidence citation
    LLM-->>API: Trả về JSON { questions: [{ prompt, choices, answer, explanation }] }
    API-->>UI: 200 OK + danh sách câu hỏi
    UI->>UI: Nối tiếp hoặc thay thế danh sách câu hỏi trong form hiện tại
    Admin->>UI: Kiểm tra, chỉnh sửa từng đáp án/giải thích nếu muốn
    Admin->>UI: Click "Lưu bài viết" (POST/PATCH /api/readings)
```

---

## 3. Danh sách màn hình & Thành phần UI chi tiết (Screen & UI Breakdown)

### 3.1. Nút "AI Chuẩn hóa" trên Toolbar Editor
* **Vị trí:** Đặt tại thanh công cụ (Toolbar) của phần *Nội dung bài viết*, cạnh các nút Normal, Cỡ chữ, Đoạn văn.
* **Thành phần:**
  * Nút Button variant `outline`/`secondary`, icon `<Sparkles size={15} />`, label: `AI Format`.
  * Trạng thái Loading: Hiển thị `<Spinner />` và disabled khi đang gửi request.
  * Disabled khi ô soạn thảo rỗng.

### 3.2. Modal Preview So Sánh (Side-by-Side Diff Modal)
* **Kích thước:** `max-w-5xl`, hiển thị 2 cột responsive (`grid md:grid-cols-2`):
  * **Cột trái (Bản gốc):** Hiển thị văn bản/HTML thô đang có trong editor.
  * **Cột phải (Bản AI chuẩn hóa):** Hiển thị nội dung đã bóc tách thẻ ngữ nghĩa (`<p>`, `<h2>`, `<blockquote>`), font chữ đồng bộ Meomeo, loại bỏ toàn bộ inline styles và hyperlink.
* **Khu vực Metadata Preview (Header/Drawer phụ):**
  * Hiển thị các trường AI tự động phát hiện:
    * Tiêu đề đề xuất (`Title`)
    * Tóm tắt ngắn (`Summary`)
    * Cấp độ gợi ý (`Level`: A2/B1/B2/C1)
    * Thống kê: Số từ (`wordCount`), Phút đọc (`minutes`).
  * Checkbox tùy chọn: `[x] Áp dụng cả tiêu đề và tóm tắt vào form`.
* **Footer Modal:**
  * Nút `Hủy` (Đóng modal).
  * Nút `Áp dụng vào bài viết` (Variant: `primary`, cập nhật dữ liệu vào form cha và đóng modal).

### 3.3. Khu vực AI Quiz Generator (CÂU HỎI ĐỌC HIỂU)
* **Vị trí:** Ngay cạnh nút `+ Thêm câu hỏi` hiện tại ở section *CÂU HỎI ĐỌC HIỂU*.
* **Thành phần điều khiển:**
  * Nút `AI tạo câu hỏi` (icon `<Sparkles size={15} />`).
  * Popup / Collapse cấu hình:
    * Dropdown chọn số lượng: `3 câu`, `5 câu`, `8 câu`, `Tùy chọn (1-10)`.
    * Dropdown chọn Level: Kế thừa từ Level bài viết (mặc định), hoặc chọn riêng `TOEIC A2`, `TOEIC B1`, `TOEIC B2`, `IELTS 6.0+`.
    * Chế độ chèn: Radio chọn `Ghi đè danh sách câu hỏi cũ` HOẶC `Thêm tiếp vào danh sách hiện có`.
    * Nút `Tạo câu hỏi` (Bắt đầu gọi AI).
* **Hiển thị kết quả:**
  * Mỗi câu hỏi sinh ra hiển thị đầy đủ dưới dạng card câu hỏi hiện tại:
    * `prompt`: Nội dung câu hỏi.
    * `choicesText`: 4 dòng tương ứng 4 lựa chọn A, B, C, D.
    * `answerIndex`: Lựa chọn số thứ tự đáp án đúng (0, 1, 2, 3).
    * `explanation`: Giải thích chi tiết, bắt buộc có đoạn: `🔍 Căn cứ dẫn chứng: "...[trích đoạn văn bản gốc]..."`.

---

## 4. Đặc tả chức năng chi tiết (Functional Requirements)

### 4.1. [US_01] Chuẩn hóa định dạng và làm sạch bài viết bằng AI
* **User Story:** Là một Admin, tôi muốn dán nội dung bài viết từ bất kỳ trang web nào và yêu cầu AI tự động định dạng lại theo đúng quy chuẩn hiển thị của Meomeo, để tôi không phải tốn thời gian xóa từng thẻ rác hay căn chỉnh font chữ thủ công.
* **Acceptance Criteria (AC):**
  * **AC_01.1:** *Given* Admin dán nội dung chứa inline style (`style="color:red; font-size:18px"`), thẻ `span`, thẻ `div` lồng nhau, thẻ `a` (hyperlink ngoài); *When* Admin bấm nút "AI Format"; *Then* Hệ thống gửi nội dung lên backend xử lý và loại bỏ 100% inline CSS, giữ lại cấu trúc semantic hợp lệ (`p`, `h2`, `blockquote`).
  * **AC_01.2 (Bảo toàn nội dung):** *Given* Văn bản gốc gồm $N$ từ tiếng Anh; *When* AI xử lý; *Then* Toàn bộ từ ngữ và trật tự câu văn bản phải được giữ nguyên 100%, không được phép lược dịch, tóm tắt hoặc thêm bớt từ ngữ trong các đoạn văn bản.
  * **AC_01.3 (Preview trước khi áp dụng):** *Given* AI xử lý thành công; *When* Kết quả trả về giao diện; *Then* Hệ thống bật Modal so sánh song song 2 cột (Gốc vs Đã làm sạch). Nội dung editor chính CHƯA bị thay đổi cho đến khi Admin bấm nút "Áp dụng vào bài viết".

### 4.2. [US_02] Tự động trích xuất metadata bài viết
* **User Story:** Là một Admin, tôi muốn AI tự động đọc hiểu bài viết để đề xuất Tiêu đề, Tóm tắt ngắn gọn và Cấp độ TOEIC/CEFR, để tôi không cần tự nghĩ tóm tắt hay ước lượng trình độ.
* **Acceptance Criteria (AC):**
  * **AC_02.1:** *Given* Bài viết có nội dung hoàn chỉnh; *When* Quá trình AI Clean Format hoàn tất; *Then* Kết quả trả về kèm `title` (<= 180 ký tự), `summary` (<= 500 ký tự), `level` (gợi ý trong tập: `TOEIC A2`, `TOEIC B1`, `TOEIC B2`, `TOEIC C1`).
  * **AC_02.2:** *Given* Admin bật checkbox "Áp dụng cả tiêu đề và tóm tắt"; *When* Admin bấm "Áp dụng"; *Then* Các trường `title`, `summary`, `level` trong form `ReadingEditorDialog` được tự động cập nhật tương ứng.

### 4.3. [US_03] Tự động sinh bộ câu hỏi đọc hiểu kèm dẫn chứng trích xuất
* **User Story:** Là một Admin, tôi muốn AI tự động sinh câu hỏi trắc nghiệm đọc hiểu 4 lựa chọn dựa trên nội dung bài đọc với số lượng và độ khó tôi yêu cầu, để học viên có bài tập thực hành ngay sau khi đọc.
* **Acceptance Criteria (AC):**
  * **AC_03.1:** *Given* Bài đọc có ít nhất 1 đoạn văn bản; *When* Admin chọn số lượng câu hỏi $K$ ($1 \le K \le 10$) và Level rồi bấm "Tạo câu hỏi"; *Then* Hệ thống trả về đúng $K$ câu hỏi, mỗi câu có 4 đáp án loại trừ rõ ràng.
  * **AC_03.2 (Evidence Citation):** *Given* Một câu hỏi được sinh ra; *When* Admin xem trường `explanation`; *Then* Trường giải thích phải nêu rõ lý do tại sao đáp án đúng và trích dẫn trực tiếp câu văn nguyên tác trong bài đọc làm bằng chứng.
  * **AC_03.3 (Khả năng can thiệp):** *Given* Bộ câu hỏi AI sinh ra thành công; *When* Đổ vào form danh sách câu hỏi; *Then* Admin có thể trực tiếp sửa lại câu hỏi, đổi đáp án đúng, thêm bớt lựa chọn hoặc xóa bỏ câu hỏi không ưng ý trước khi bấm "Lưu bài viết".
  * **AC_03.4 (Không giới hạn):** *Given* Admin không hài lòng với bộ câu hỏi vừa tạo; *When* Admin bấm tạo lại; *Then* Hệ thống cho phép sinh lại ngay lập tức mà không bị chặn giới hạn số lượt (No rate limit restriction cho Admin).

---

## 5. Ma trận phân quyền (Role & Permission Matrix)

| Chức năng | Khách vãng lai (Guest) | Admin (Đã xác thực JWT) |
| :--- | :---: | :---: |
| Xem bài đọc & Làm quiz trắc nghiệm | ✅ Cho phép | ✅ Cho phép |
| Xem giải thích & trích dẫn dẫn chứng khi làm bài | ✅ Cho phép | ✅ Cho phép |
| Truy cập `ReadingEditorDialog` | ❌ Bị chặn (403) | ✅ Cho phép |
| Gọi API AI Clean Format | ❌ Bị chặn (403) | ✅ Cho phép |
| Gọi API AI Generate Questions | ❌ Bị chặn (403) | ✅ Cho phép |
| Chỉnh sửa & Lưu bài viết vào Database | ❌ Bị chặn (403) | ✅ Cho phép |

---

## 6. Xử lý ngoại lệ & Ràng buộc dữ liệu (Edge Cases & Validation Rules)

### 6.1. Ràng buộc dữ liệu đầu vào (Validation Rules)
1. **API Clean Format:**
   * `rawContent`: Bắt buộc, chuỗi string không rỗng, tối thiểu 50 ký tự, tối đa 50,000 ký tự.
2. **API Generate Questions:**
   * `content`: Bắt buộc, tối thiểu 100 từ tiếng Anh để đủ dữ liệu sinh câu hỏi có ý nghĩa.
   * `count`: Số nguyên từ 1 đến 10 (mặc định: 3).
   * `level`: Chuỗi thuộc danh sách enum [`TOEIC A2`, `TOEIC B1`, `TOEIC B2`, `TOEIC C1`, `IELTS 5.0-6.0`, `IELTS 6.5+`].

### 6.2. Xử lý trường hợp ngoại lệ (Edge Cases)
| Tình huống ngoại lệ | Hành vi hệ thống | Phản hồi giao diện (UI) |
| :--- | :--- | :--- |
| **Admin bấm AI Format khi editor rỗng** | Nút bấm bị disabled ở frontend. Nếu bypass gọi API: trả về mã `400 Bad Request`. | Hiển thị Toast cảnh báo: *"Vui lòng nhập nội dung bài viết trước khi chuẩn hóa."* |
| **Bài viết quá ngắn (< 50 từ)** | API từ chối sinh câu hỏi trắc nghiệm vì không đủ ngữ cảnh để tạo câu hỏi đọc hiểu chuẩn. | Hiển thị Toast: *"Bài viết quá ngắn để sinh câu hỏi trắc nghiệm (tối thiểu 50 từ)."* |
| **API AI (OpenAI/Gemini) bị timeout hoặc lỗi mạng** | Backend retry tối đa 1 lần, nếu vẫn lỗi trả về `502 Bad Gateway` hoặc `504 Gateway Timeout`. | Tắt loading spinner, hiển thị Alert lỗi: *"Không thể kết nối đến dịch vụ AI. Vui lòng thử lại sau giây lát."* Dữ liệu hiện tại trong editor không bị mất. |
| **Nội dung copy chứa mã độc/XSS (`<script>`, `<iframe>`)** | Backend và Frontend sử dụng HTML Sanitizer để bóc sạch toàn bộ thẻ script, iframe, onload attributes trước khi đưa vào LLM và lưu DB. | Chỉ hiển thị văn bản an toàn, triệt tiêu mọi script nguy hại. |
| **AI trả về JSON sai format hoặc thiếu trường** | Backend sử dụng Zod schema để parse. Nếu Zod fail, fallback retry hoặc trả về lỗi có cấu trúc. | Thông báo lỗi cụ thể cho Admin và gợi ý bấm thử lại. |
