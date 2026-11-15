# TẦM NHÌN SẢN PHẨM (PRODUCT VISION)
## TÍNH NĂNG: AI ASSISTED READING STUDIO (CLEAN FORMAT & QUIZ GENERATOR)
**Dự án:** Meomeo Learning App  
**Phụ trách:** Senior Product Manager (PM)  
**Ngày phê duyệt:** 15/11/2026  
**Trạng thái:** Đã thống nhất cùng CEO  

---

## 1. Tóm tắt sản phẩm (Elevator Pitch)
Dành cho **Ban biên tập Meomeo (Admin/Content Creator)** - những người cần xuất bản nhanh chóng các bài luyện đọc tiếng Anh chất lượng cao từ nhiều nguồn tài liệu trên Internet; **AI Assisted Reading Studio** là bộ công cụ trợ lý AI tích hợp trực tiếp ngay trong màn hình soạn thảo bài viết (`ReadingEditorDialog`), cung cấp hai năng lực cốt lõi:
1. **AI Format Cleaner & Metadata Extractor:** Chuẩn hóa ngay lập tức các đoạn văn bản sao chép bị lỗi định dạng rác từ bên ngoài thành định dạng chuẩn ngữ nghĩa của Meomeo (Paragraph, Subheading, Quote), bảo toàn nguyên vẹn 100% nội dung gốc và tự động trích xuất tiêu đề, tóm tắt, cấp độ bài đọc.
2. **AI Reading Quiz Generator:** Tự động tạo bộ câu hỏi trắc nghiệm đọc hiểu đa tầng kèm dẫn chứng trích xuất trực tiếp từ bài đọc với khả năng tùy biến số lượng và cấp độ khó.

Khác với việc phải định dạng thủ công từng đoạn và tự soạn câu hỏi tốn từ 15-25 phút/bài, tính năng này rút ngắn quy trình xuất bản xuống **dưới 2 phút**, giúp thư viện bài đọc phong phú và giữ chân người học hiệu quả.

---

## 2. Chân dung người dùng & Nỗi đau (Target Persona & Pain Points)

### 2.1. Chân dung người dùng (User Personas)
* **Admin / Content Editor (Người dùng tác vụ chính):**
  * Quản trị viên và người tạo nội dung học tiếng Anh trên Meomeo.
  * Thường xuyên thu thập các bài báo, bài viết thời sự, khoa học (BBC, CNN, VOA, National Geographic...) để làm học liệu đọc hiểu.
* **Learner / Học viên (Người thụ hưởng giá trị cuối):**
  * Học viên luyện kỹ năng Đọc hiểu (Reading Comprehension) cho kỳ thi TOEIC / IELTS hoặc nâng cao từ vựng.
  * Cần các câu hỏi đọc hiểu chuẩn mực, có căn cứ rõ ràng, giải thích chặt chẽ để tự học mà không cần giáo viên hỗ trợ trực tiếp.

### 2.2. Nỗi đau thực tế (Pain Points)
1. **Lỗi định dạng rác khi copy-paste:** Khi copy văn bản từ các trang báo về editor, mã HTML mang theo vô số style inline (`color`, `font-size`, `line-height`), thẻ `div` lồng nhau, thẻ quảng cáo, liên kết ngoài (hyperlinks rác)... khiến giao diện bài đọc bị vỡ, không đồng bộ với Dark Theme của Meomeo.
2. **Nguy cơ sai lệch nội dung:** Các công cụ AI thông thường hay tự tiện tóm tắt, sửa đổi từ ngữ (paraphrase/hallucination) làm mất đi cấu trúc ngữ pháp nguyên bản của bài đọc tiếng Anh.
3. **Mất nhiều thời gian soạn câu hỏi & giải thích:** Việc nghĩ ra 3-5 câu hỏi trắc nghiệm chất lượng, 4 đáp án gây nhiễu hợp lý và viết đoạn giải thích dẫn chứng chiếm hơn 70% thời gian biên tập một bài đọc.

---

## 3. Giá trị cốt lõi (Unique Value Proposition - UVP)

1. **Bảo toàn 100% nguyên tác (Zero Hallucination Content):** Cam kết giữ đúng từng từ, từng câu của tác giả gốc; chỉ xử lý tầng cấu trúc hiển thị ngữ nghĩa (Semantic HTML/Typography).
2. **Trải nghiệm kiểm soát hai lớp (Preview Diff Modal):** Admin luôn được xem bảng so sánh trực quan Trước & Sau khi chuẩn hóa, kiểm tra metadata tự trích xuất trước khi quyết định "Áp dụng" vào editor.
3. **Câu hỏi đọc hiểu có căn cứ dẫn chứng (Evidence-Based Explanations):** Mọi câu hỏi trắc nghiệm đều đi kèm trích dẫn nguyên văn từ bài đọc tại phần giải thích (`explanation`), giúp học viên hiểu sâu lý do chọn đáp án đúng.
4. **Không giới hạn sáng tạo (Unlimited AI Generations):** Cho phép biên tập viên linh hoạt tạo lại, điều chỉnh số lượng và độ khó mà không bị bóp nghẽn bởi giới hạn thao tác.

---

## 4. Phân loại tính năng theo ma trận MoSCoW (MVP Scope)

```mermaid
flowchart TD
    subgraph MustHave [MUST-HAVE: Phạm vi MVP]
        A[AI Format Cleaner & Extractor]
        B[Preview Diff Modal]
        C[AI Quiz Generator]
        D[Evidence Citation trong Quiz]
    end

    subgraph ShouldHave [SHOULD-HAVE: Giai đoạn 1.1]
        E[Highlight dẫn chứng trên bài đọc của học viên]
        F[Tùy chọn giữ lại thẻ ảnh gốc hợp lệ]
    end

    subgraph CouldHave [COULD-HAVE: Giai đoạn tương lai]
        G[Dạng câu hỏi True/False/Not Given]
        H[Dịch thuật song ngữ từng đoạn]
    end

    subgraph WontHave [WON'T-HAVE: Ngoài phạm vi]
        I[Tự cào dữ liệu từ URL trực tiếp]
        J[AI Text-to-Speech phát âm bài viết]
        K[Chatbot đối thoại với bài viết]
    end
```

### 4.1. MUST-HAVE (Bắt buộc hoàn thiện trong MVP)
* **[M1] Trợ lý chuẩn hóa format (AI Semantic Cleaner):**
  * Nút bấm tiện ích *"AI chuẩn hóa format"* trên toolbar của editor.
  * Làm sạch 100% inline CSS, class lạ, font lộn xộn, xóa triệt để hyperlinks ngoài.
  * Tái cấu trúc văn bản về chuẩn ngữ nghĩa của Meomeo (`<p>`, `<h2>` cho tiêu đề phụ, `<blockquote>` cho đoạn trích).
  * Giữ nguyên 100% nội dung chữ, không lược bỏ, không viết lại.
* **[M2] Tự động trích xuất thông tin phụ (Metadata Extractor):**
  * Tự động đề xuất: Tiêu đề bài viết (`title`), Tóm tắt ngắn gọn (`summary`), Cấp độ phù hợp (`level` như TOEIC A2, B1, B2, C1).
  * Tính toán tự động số lượng từ (`wordCount`) và thời gian đọc ước tính (`estimatedReadingMinutes`).
* **[M3] Modal Preview So Sánh (Side-by-Side Diff):**
  * Modal hiển thị 2 cột: Cột trái (Bản gốc vừa dán), Cột phải (Bản AI đã làm sạch + metadata trích xuất).
  * Nút *"Áp dụng"* để ghi đè vào Editor và các input form; nút *"Hủy"* để giữ nguyên hiện trạng.
* **[M4] AI tạo câu hỏi trắc nghiệm tùy biến (AI Quiz Generator):**
  * Nút *"AI tạo câu hỏi"* tại khu vực `CÂU HỎI ĐỌC HIỂU`.
  * Bộ điều khiển cho phép cấu hình: **Số lượng câu hỏi** (mặc định 3, tùy chọn 1-10 câu) và **Level mục tiêu** (A2, B1, B2, C1...).
  * Cấu trúc mỗi câu hỏi sinh ra đạt chuẩn `readingQuestionSchema`: `prompt`, 4 `choices`, `answer` đúng, `explanation` có trích dẫn câu văn làm căn cứ trong bài đọc.
  * Tự động điền danh sách câu hỏi vào form hiện có để Admin toàn quyền sửa đổi, xóa, thêm bớt trước khi lưu bài.
  * Không giới hạn số lần gọi sinh lại (No rate-limit cho Admin).

### 4.2. SHOULD-HAVE (Nên có ngay sau MVP)
* Hiển thị highlight màu vàng nhạt tại câu dẫn chứng trên bài đọc khi học viên ấn xem giải thích câu hỏi ở giao diện `ReadingPracticePage`.
* Tự động phát hiện và giữ lại các URL ảnh hợp lệ nếu bài viết gốc có ảnh chèn giữa bài.

### 4.3. COULD-HAVE (Xem xét khi có thêm phản hồi)
* Đa dạng hóa loại câu hỏi: Điền từ vào chỗ trống (Fill in blank), Đúng/Sai/Không đề cập (True/False/Not Given).
* AI tự động phân tích và tạo danh sách từ vựng trọng tâm (Key Vocabulary & Collocations) của bài đọc.

### 4.4. WON'T-HAVE (Không làm trong phạm vi này)
* Web scraping tự động từ link URL (Admin vẫn chủ động copy/paste nội dung).
* Hệ thống quản lý tài khoản người học hoặc bảng xếp hạng học viên (Tuân thủ nguyên tắc không tài khoản học viên của Meomeo).
* AI Voice đọc bài đọc (TTS).

---

## 5. Chỉ số đo lường thành công (Success Metrics)

| Nhóm chỉ số | Chỉ số cụ thể (KPI) | Mục tiêu kỳ vọng |
| :--- | :--- | :--- |
| **Hiệu suất biên tập** | Thời gian trung bình để đăng 1 bài đọc hoàn chỉnh | Giảm từ **~20 phút** xuống **< 2 phút** |
| **Độ chính xác nội dung**| Tỷ lệ giữ nguyên từ ngữ gốc của bài viết | **100%** (0 sai lệch nội dung gốc) |
| **Mức độ tương tác** | Tỷ lệ người học làm quiz đọc hiểu sau khi đọc bài | Đạt **> 60%** lượt truy cập bài đọc |
| **Độ tin cậy câu hỏi** | Tỷ lệ câu hỏi có dẫn chứng giải thích rõ ràng | **100%** câu hỏi sinh ra có evidence citation |

---
*Tài liệu này là cơ sở đầu vào chính thức để **Senior Business Analyst (BA)** xây dựng bản Đặc tả Yêu cầu Sản phẩm (`PRD.md`).*
