# BA Template & Rule Retriever — MCP Server

MCP server cung cấp cho Claude quyền truy cập kho **template tài liệu chuẩn**, **bộ rule Main Flow**, **thư viện Business Rule**, và **quy tắc đặt tên màn hình** của team BA/PO.

Cập nhật rule chỉ cần sửa file trong thư mục `data/` — không cần đụng tới code.

## Yêu cầu
- Node.js 18 trở lên (khuyến nghị 20+)

## Cài đặt & build

```bash
npm install
npm run build
```

## Test nhanh bằng MCP Inspector

```bash
npm run inspect
```

Mở giao diện inspector trên trình duyệt, thử gọi các tool.

## Cấu hình vào Claude Desktop

Mở file config của Claude Desktop:
- **macOS:** `~/Library/Application Support/Claude/claude_desktop_config.json`
- **Windows:** `%APPDATA%\Claude\claude_desktop_config.json`

Thêm vào (đổi `/duong/dan/tuyet-doi` thành đường dẫn thật tới thư mục project):

```json
{
  "mcpServers": {
    "ba-template": {
      "command": "node",
      "args": ["/duong/dan/tuyet-doi/ba-template-server/build/index.js"]
    }
  }
}
```

Khởi động lại Claude Desktop. Server sẽ xuất hiện trong danh sách công cụ.

## Các tool có sẵn

| Tool | Chức năng |
|---|---|
| `get_template` | Lấy template URD/PRD/SRS |
| `get_mainflow_rules` | Lấy bộ rule Main Flow, lọc theo keyword/category |
| `search_business_rules` | Tra cứu BR theo domain/keyword |
| `get_screen_naming` | Lấy quy tắc đặt tên màn hình theo project |

## Các resource có sẵn

| URI | Nội dung |
|---|---|
| `template://urd/detail` | Template URD Detail |
| `rules://mainflow` | Toàn bộ rule Main Flow |

## Cập nhật dữ liệu

- **Thêm/sửa template:** sửa file trong `data/templates/`
- **Cập nhật rule Main Flow:** sửa `data/rules/mainflow-rules.json`
- **Thêm Business Rule:** sửa `data/rules/business-rules.json`
- **Thêm quy tắc đặt tên:** sửa `data/conventions/screen-naming.json`

Không cần build lại sau khi sửa file data (chỉ build lại khi sửa code trong `src/`).

## Mở rộng

Để thêm tool mới: thêm một file dữ liệu vào `data/` và một block `server.registerTool(...)` trong `src/index.ts`, rồi `npm run build`.

## Lưu ý kỹ thuật quan trọng
- Dự án dùng **ESM** với `moduleResolution: NodeNext` — import nội bộ phải có đuôi `.js`.
- **Không bao giờ dùng `console.log`** trong code server (stdout là kênh JSON-RPC). Chỉ dùng `console.error` để log ra stderr.
