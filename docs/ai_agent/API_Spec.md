# QUY CHUẨN GIAO TIẾP API (API_SPEC.MD)
## TÍNH NĂNG: AI FORMAT CLEANER & READING QUIZ GENERATOR
**Dự án:** Meomeo Learning App  
**Tài liệu tham chiếu:** `docs/ai_agent/PRD.md`, `docs/ai_agent/Architecture.md`  
**Tác giả:** Principal System Architect & Tech Lead (PSA)  
**Phiên bản:** 1.0  
**Ngày lập:** 15/11/2026  

---

## 1. Danh sách Endpoints tổng quan

Tất cả các endpoints phục vụ tính năng AI của biên tập viên đều yêu cầu quyền Quản trị viên (`requireAuth` + `requireRole('admin')`).

| STT | Phương thức | Đường dẫn (Endpoint) | Quyền hạn | Mục đích |
| :---: | :---: | :--- | :---: | :--- |
| 1 | `POST` | `/api/readings/ai/clean-format` | Admin | Làm sạch HTML rác, chuẩn hóa semantic tags, giữ 100% từ ngữ và trích xuất metadata |
| 2 | `POST` | `/api/readings/ai/generate-questions` | Admin | Sinh câu hỏi trắc nghiệm đọc hiểu (tùy biến số câu, level) kèm dẫn chứng |

---

## 2. Chi tiết từng Endpoint

### 2.1. POST `/api/readings/ai/clean-format`

#### Mô tả
Nhận nội dung HTML hoặc văn bản thô (thường do Admin copy từ trang khác), làm sạch toàn bộ style inline rác, chuẩn hóa thẻ `<p>`, `<h2>`, `<blockquote>`, giữ nguyên vẹn 100% câu chữ, đồng thời trích xuất tự động Tiêu đề đề xuất, Tóm tắt ngắn, Gợi ý cấp độ và thống kê từ vựng.

#### Headers
```http
Authorization: Bearer <JWT_ADMIN_TOKEN>
Content-Type: application/json
```

#### Request Body (JSON)
```json
{
  "rawContent": "<div style=\"color: red; font-size: 24px;\"><h1>A closer look at seven popular breakfast cereals</h1><p>Researchers examined <a href=\"https://ads.com\">popular breakfast cereals</a> and discovered little connection between health claims and overall nutritional content.</p></div>"
}
```

#### Ràng buộc dữ liệu (Zod Schema)
* `rawContent`: `z.string().min(30, "Nội dung cần tối thiểu 30 ký tự để xử lý").max(100000)`

#### Response Success (200 OK)
```json
{
  "success": true,
  "data": {
    "cleanedHtml": "<h2>A closer look at seven popular breakfast cereals</h2>\n<p>Researchers examined popular breakfast cereals and discovered little connection between health claims and overall nutritional content.</p>",
    "paragraphs": [
      "A closer look at seven popular breakfast cereals",
      "Researchers examined popular breakfast cereals and discovered little connection between health claims and overall nutritional content."
    ],
    "metadata": {
      "suggestedTitle": "A closer look at seven popular breakfast cereals",
      "suggestedSummary": "Researchers examined popular breakfast cereals and discovered little connection between health claims and overall nutritional content.",
      "suggestedLevel": "TOEIC B1",
      "wordCount": 24,
      "estimatedReadingMinutes": 1
    }
  }
}
```

#### Error Responses
* **400 Bad Request:** Payload rỗng hoặc không đúng schema.
  ```json
  {
    "success": false,
    "message": "Nội dung cần tối thiểu 30 ký tự để xử lý"
  }
  ```
* **401 / 403 Forbidden:** Chưa đăng nhập hoặc không có quyền Admin.
  ```json
  {
    "success": false,
    "message": "Forbidden. Admin role required."
  }
  ```
* **502 Bad Gateway / 500 Internal Error:** LLM service không phản hồi hoặc timeout.
  ```json
  {
    "success": false,
    "message": "Không thể kết nối với dịch vụ AI. Vui lòng thử lại sau giây lát."
  }
  ```

---

### 2.2. POST `/api/readings/ai/generate-questions`

#### Mô tả
Nhận nội dung bài đọc và tham số cấu hình để sinh tự động danh sách câu hỏi trắc nghiệm đọc hiểu 4 lựa chọn có đáp án và giải thích trích dẫn câu văn làm bằng chứng (`evidence citation`).

#### Headers
```http
Authorization: Bearer <JWT_ADMIN_TOKEN>
Content-Type: application/json
```

#### Request Body (JSON)
```json
{
  "content": "Researchers examined popular breakfast cereals and discovered little connection between health claims and overall nutritional content. Many cereals marketed as high-fiber or fortified with essential vitamins contained excessive amounts of refined sugar, equivalent to eating a dessert for breakfast.",
  "count": 3,
  "level": "TOEIC B1"
}
```

#### Ràng buộc dữ liệu (Zod Schema)
* `content`: `z.string().min(50, "Nội dung bài viết cần tối thiểu 50 từ để tạo câu hỏi")`
* `count`: `z.number().int().min(1).max(10).default(3)`
* `level`: `z.enum(["TOEIC A2", "TOEIC B1", "TOEIC B2", "TOEIC C1", "IELTS 5.0-6.0", "IELTS 6.5+"]).default("TOEIC B1")`

#### Response Success (200 OK)
```json
{
  "success": true,
  "data": {
    "questions": [
      {
        "prompt": "What did the researchers discover about popular breakfast cereals?",
        "choices": [
          "They are extremely healthy and low in sugar",
          "There is little connection between health claims and actual nutritional content",
          "They have completely stopped making health claims",
          "They contain no refined sugars or vitamins"
        ],
        "answer": "There is little connection between health claims and actual nutritional content",
        "explanation": "🔍 Dẫn chứng trong bài: \"Researchers examined popular breakfast cereals and discovered little connection between health claims and overall nutritional content.\" Do đó, các tuyên bố về sức khỏe không phản ánh đúng giá trị dinh dưỡng thực tế."
      },
      {
        "prompt": "Why are some cereals compared to eating a dessert?",
        "choices": [
          "Because they are served with ice cream",
          "Because they contain excessive amounts of refined sugar",
          "Because they lack essential vitamins",
          "Because they are baked in special ovens"
        ],
        "answer": "Because they contain excessive amounts of refined sugar",
        "explanation": "🔍 Dẫn chứng trong bài: \"...contained excessive amounts of refined sugar, equivalent to eating a dessert for breakfast.\" Lượng đường tinh luyện quá cao khiến chúng tương đương như món tráng miệng."
      }
    ]
  }
}
```

#### Error Responses
* **400 Bad Request:** Nội dung bài đọc rỗng hoặc số lượng câu hỏi ngoài khoảng cho phép.
* **403 Forbidden:** Không phải Admin.
* **502 Bad Gateway:** LLM Engine trả về cấu trúc không khớp schema hoặc bị gián đoạn.
