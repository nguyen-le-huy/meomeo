# KẾ HOẠCH & KỊCH BẢN KIỂM THỬ (TEST_CASES.MD)
## TÍNH NĂNG: AI FORMAT CLEANER & READING QUIZ GENERATOR
**Dự án:** Meomeo Learning App  
**Tài liệu tham chiếu:** `docs/ai_agent/PRD.md`, `docs/ai_agent/Architecture.md`, `docs/ai_agent/API_Spec.md`  
**Tác giả:** Lead QA Engineer (QA)  
**Phiên bản:** 1.0  
**Ngày lập:** 15/11/2026  

---

## 1. Chiến lược kiểm thử & Môi trường (Test Strategy & Environment)

### 1.1. Phạm vi & Mục tiêu kiểm thử
* Đảm bảo tính toàn vẹn 100% của câu từ gốc khi thực hiện chuẩn hóa định dạng bài đọc.
* Kiểm thử độ chính xác của logic sinh câu hỏi trắc nghiệm: số lượng câu, 4 lựa chọn khác biệt, đáp án đúng nằm trong danh sách choices, và có dẫn chứng trích xuất rõ ràng.
* Kiểm tra khả năng xử lý biên (Boundary values), chống tấn công chèn mã độc (XSS / Prompt Injection), và khả năng phục hồi lỗi mạng (Fault tolerance).

### 1.2. Môi trường kiểm thử
* **Frontend:** Chrome DevTools, Safari (macOS), Firefox.
* **Backend:** Node.js v20+, MongoDB Local / Docker container.
* **Tài khoản kiểm thử:**
  * Admin: `admin@example.com` / `123456`
  * Guest: Trình duyệt ẩn danh (Không có JWT token).

---

## 2. Danh sách kịch bản kiểm thử chi tiết (Test Suite)

### 2.1. Nhóm kịch bản AI Format Cleaner & Metadata Extraction

#### TC_AI_CLEAN_01: Chuẩn hóa format bài viết chứa HTML rác (Happy Path)
* **Mức độ ưu tiên:** Critical
* **Điều kiện tiên quyết:** Đã đăng nhập Admin, đang mở modal `ReadingEditorDialog`.
* **Dữ liệu đầu vào:** 
  ```html
  <div style="background-color: #f00; font-family: 'Comic Sans'; font-size: 30px;">
    <h2>Seven Popular Breakfast Cereals</h2>
    <p style="color: blue;">Researchers found <a href="https://spam.link">health claims</a> are misleading.</p>
  </div>
  ```
* **Các bước thực hiện:**
  1. Dán dữ liệu đầu vào vào khung soạn thảo `Article body editor`.
  2. Click nút `AI Format` trên thanh công cụ.
  3. Quan sát modal `ReadingPreviewDiffModal` xuất hiện.
  4. So sánh cột bên trái (Bản gốc) và cột bên phải (Bản đã làm sạch).
  5. Click nút `Áp dụng vào bài viết`.
* **Kết quả kỳ vọng:**
  * Modal Preview hiển thị rõ 2 cột so sánh.
  * Cột bên phải và nội dung editor sau khi áp dụng đã bị bóc sạch toàn bộ inline style (`background-color`, `font-family`, `font-size`, `color`) và thẻ `<a>`.
  * Thẻ `<h2>` và `<p>` được bảo toàn chuẩn typography Meomeo.
  * **Toàn bộ câu từ gốc được giữ nguyên 100%** ("Seven Popular Breakfast Cereals", "Researchers found health claims are misleading.").
  * Các ô `Tiêu đề`, `Tóm tắt`, `Cấp độ` được tự động điền giá trị gợi ý hợp lý.

#### TC_AI_CLEAN_02: Bảo toàn 100% nguyên tác (Zero Hallucination / Text Tampering Check)
* **Mức độ ưu tiên:** Critical
* **Điều kiện tiên quyết:** Đang ở modal soạn thảo bài viết.
* **Dữ liệu đầu vào:** Đoạn văn 300 từ tiếng Anh chứa các cấu trúc phức tạp và tên riêng.
* **Các bước thực hiện:**
  1. Đếm chính xác số lượng từ và ký tự của đoạn văn bản gốc ($W_{origin}$).
  2. Bấm `AI Format`, sau đó bấm `Áp dụng`.
  3. Lấy text thuần túy (`textContent`) của bài viết sau khi làm sạch ($W_{cleaned}$).
  4. Chạy hàm so sánh diff text thuần (bỏ qua khoảng trắng xuống dòng).
* **Kết quả kỳ vọng:**
  * Toàn bộ từ ngữ, tên riêng, thuật ngữ không bị thay đổi, không bị AI "viết lại cho hay hơn" hoặc tóm tắt tùy tiện.

#### TC_AI_CLEAN_03: Xử lý khi Admin bấm nút "Hủy" tại Preview Diff Modal
* **Mức độ ưu tiên:** Medium
* **Điều kiện tiên quyết:** Đã bấm `AI Format` và modal so sánh đang mở.
* **Các bước thực hiện:**
  1. Click nút `Hủy` (hoặc nút bấm `X` đóng dialog).
* **Kết quả kỳ vọng:**
  * Modal đóng lại.
  * Nội dung khung soạn thảo và các ô tiêu đề, tóm tắt bài viết giữ nguyên trạng thái ban đầu, không bị ghi đè bất kỳ thông tin nào.

#### TC_AI_CLEAN_04: Kiểm tra trạng thái rỗng hoặc quá ngắn (Boundary Check)
* **Mức độ ưu tiên:** High
* **Điều kiện tiên quyết:** Khung soạn thảo bài viết hoàn toàn trống hoặc chỉ chứa 1 từ ("Hello").
* **Các bước thực hiện:**
  1. Quan sát trạng thái nút `AI Format`.
  2. Thử click nút `AI Format`.
* **Kết quả kỳ vọng:**
  * Nút `AI Format` ở trạng thái disabled.
  * Nếu dùng công cụ gọi trực tiếp API `POST /api/readings/ai/clean-format` với body rỗng: Server trả về HTTP 400 Bad Request với thông báo lỗi validation rõ ràng.

---

### 2.2. Nhóm kịch bản AI Reading Quiz Generator

#### TC_AI_QUIZ_01: Tự động sinh câu hỏi trắc nghiệm kèm dẫn chứng (Happy Path)
* **Mức độ ưu tiên:** Critical
* **Điều kiện tiên quyết:** Khung soạn thảo bài viết đã có nội dung hợp lệ (> 100 từ).
* **Các bước thực hiện:**
  1. Cuộn xuống mục `CÂU HỎI ĐỌC HIỂU`.
  2. Click nút `AI tạo câu hỏi`.
  3. Chọn cấu hình: Số lượng câu = `3`, Cấp độ = `TOEIC B1`.
  4. Click `Bắt đầu sinh câu hỏi`.
  5. Đợi hệ thống xử lý xong và kiểm tra danh sách câu hỏi hiển thị trong form.
* **Kết quả kỳ vọng:**
  * Hệ thống render đúng 3 câu hỏi trắc nghiệm mới.
  * Mỗi câu hỏi có đủ:
    * `prompt`: Câu hỏi tiếng Anh rõ ràng, phù hợp bài đọc.
    * `choices`: Đủ 4 lựa chọn (A, B, C, D) không trùng lặp nhau.
    * `answer`: Khớp chính xác với 1 trong 4 lựa chọn và có index hợp lệ.
    * `explanation`: Có nội dung phân tích và có đoạn trích dẫn nguyên văn dẫn chứng từ bài đọc (ví dụ: `🔍 Căn cứ dẫn chứng: "..."`).

#### TC_AI_QUIZ_02: Tùy chỉnh số lượng câu hỏi và Level độ khó
* **Mức độ ưu tiên:** High
* **Điều kiện tiên quyết:** Bài đọc đầy đủ nội dung.
* **Các bước thực hiện:**
  1. Mở dialog cấu hình tạo câu hỏi.
  2. Thay đổi số lượng từ 3 lên `5` câu và chọn Level `TOEIC C1`.
  3. Bấm sinh câu hỏi.
* **Kết quả kỳ vọng:**
  * Đúng 5 câu hỏi được tạo ra.
  * Độ khó từ vựng và câu hỏi được nâng cấp phù hợp với trình độ C1 (câu hỏi suy luận, phân tích ngữ cảnh).

#### TC_AI_QUIZ_03: Chỉnh sửa thủ công câu hỏi AI sau khi sinh
* **Mức độ ưu tiên:** High
* **Điều kiện tiên quyết:** AI đã sinh 3 câu hỏi trắc nghiệm vào form.
* **Các bước thực hiện:**
  1. Sửa nội dung câu hỏi số 1 trong ô input.
  2. Thay đổi đáp án đúng sang lựa chọn khác.
  3. Xóa câu hỏi số 3.
  4. Bấm `Lưu bài viết`.
  5. F5 tải lại trang chi tiết bài viết đó.
* **Kết quả kỳ vọng:**
  * Hệ thống lưu chính xác các thay đổi của Admin vào MongoDB.
  * Câu hỏi 1 lưu đúng nội dung vừa sửa, câu hỏi 3 đã biến mất hoàn toàn.

#### TC_AI_QUIZ_04: Sinh lại nhiều lần liên tục (No Rate-Limit Check)
* **Mức độ ưu tiên:** Medium
* **Điều kiện tiên quyết:** Đang ở phần câu hỏi đọc hiểu.
* **Các bước thực hiện:**
  1. Bấm sinh câu hỏi lần 1.
  2. Ngay sau khi xong, tiếp tục bấm sinh câu hỏi lần 2, lần 3, lần 4.
* **Kết quả kỳ vọng:**
  * Tất cả các lần gọi đều được xử lý bình thường, không bị báo lỗi `429 Too Many Requests` (tuân thủ chỉ thị No Limit của CEO).

---

### 2.3. Nhóm kịch bản Bảo mật & Xử lý sự cố (Security & Fault Tolerance)

#### TC_SEC_01: Kiểm tra phân quyền Admin (RBAC Check)
* **Mức độ ưu tiên:** Critical
* **Các bước thực hiện:**
  1. Sử dụng Postman hoặc Fetch API mà không đính kèm JWT token (hoặc dùng token của user thường).
  2. Gửi request `POST` tới `/api/readings/ai/clean-format` và `/api/readings/ai/generate-questions`.
* **Kết quả kỳ vọng:**
  * Server trả về mã lỗi HTTP `401 Unauthorized` hoặc `403 Forbidden`.
  * Không làm tiêu tốn tài nguyên LLM.

#### TC_SEC_02: Ngăn chặn XSS Injection trong nội dung sao chép
* **Mức độ ưu tiên:** Critical
* **Dữ liệu đầu vào:**
  ```html
  <p>Normal text</p><script>alert('Hacked')</script><img src="x" onerror="alert(document.cookie)" />
  ```
* **Các bước thực hiện:**
  1. Dán đoạn mã trên vào editor và bấm `AI Format`.
* **Kết quả kỳ vọng:**
  * Cheerio sanitizer trên backend và UI frontend bóc sạch toàn bộ thẻ `<script>` và event handler `onerror`.
  * Không có bất kỳ hộp thoại alert nào bị kích hoạt trên trình duyệt.

#### TC_SEC_03: Xử lý khi nhà cung cấp AI bị timeout / mất kết nối
* **Mức độ ưu tiên:** High
* **Các bước thực hiện:**
  1. Giả lập ngắt kết nối Internet hoặc set sai API Key trên backend.
  2. Bấm `AI Format` hoặc `Tạo câu hỏi`.
* **Kết quả kỳ vọng:**
  * UI tắt loading spinner sau timeout.
  * Hiển thị Alert thông báo thân thiện: *"Không thể kết nối với dịch vụ AI. Vui lòng thử lại sau giây lát."*
  * Không làm crash app (White screen of death) và dữ liệu bài viết chưa lưu không bị mất.

---

## 3. Danh sách kiểm tra bảo mật & Hiệu năng (Checklist)

- [x] **Zero Content Hallucination:** Prompt được ràng buộc chặt chẽ với nhiệt độ thấp (`temperature <= 0.2`) để đảm bảo không bịa từ.
- [x] **XSS Prevention:** Toàn bộ HTML đầu vào đều được lọc qua bộ lọc sanitization trước và sau khi xử lý.
- [x] **Rate Limit Exemption:** Quyền Admin được bỏ qua giới hạn tần suất gọi API sinh câu hỏi.
- [x] **Token Efficiency:** Pre-clean loại bỏ các thẻ div/css thừa trước khi gửi prompt lên LLM, giúp tiết kiệm hơn 60% lượng token tiêu thụ.
- [x] **Responsive UI:** Modal Preview Diff co giãn tối ưu trên cả màn hình Desktop lớn và Laptop nhỏ.
