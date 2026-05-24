#!/usr/bin/env node
/**
 * BA Template & Rule Retriever — MCP Server
 *
 * Cung cấp cho Claude (qua bất kỳ MCP client nào) quyền truy cập vào
 * kho template tài liệu chuẩn, bộ rule Main Flow, thư viện Business Rule,
 * và quy tắc đặt tên màn hình của team BA/PO.
 *
 * Dữ liệu nằm trong thư mục ./data — cập nhật rule chỉ cần sửa file,
 * không cần đụng tới code này.
 */

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { readFileSync, existsSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

// Xác định đường dẫn thư mục data (relative tới file build)
const __dirname = dirname(fileURLToPath(import.meta.url));
const DATA_DIR = join(__dirname, "..", "data");

// Helper: đọc file an toàn, trả về thông báo lỗi rõ ràng nếu không tồn tại
function readData(relativePath: string): string {
  const fullPath = join(DATA_DIR, relativePath);
  if (!existsSync(fullPath)) {
    throw new Error(`Không tìm thấy file dữ liệu: ${relativePath}`);
  }
  return readFileSync(fullPath, "utf-8");
}

const server = new McpServer({
  name: "ba-template-server",
  version: "1.0.0",
});

// ============================================================
// TOOL 1: Lấy template tài liệu theo loại
// ============================================================
server.registerTool(
  "get_template",
  {
    title: "Lấy template tài liệu",
    description:
      "Trả về nội dung template chuẩn cho một loại tài liệu BA. " +
      "Dùng khi cần khung tài liệu chuẩn để bắt đầu viết URD/PRD/SRS.",
    inputSchema: {
      docType: z
        .enum(["urd-detail", "prd-detail", "srs"])
        .describe("Loại tài liệu: urd-detail, prd-detail, hoặc srs"),
    },
  },
  async ({ docType }) => {
    try {
      const content = readData(join("templates", `${docType}.md`));
      return { content: [{ type: "text", text: content }] };
    } catch (err) {
      return {
        content: [{ type: "text", text: `Lỗi: ${(err as Error).message}` }],
        isError: true,
      };
    }
  }
);

// ============================================================
// TOOL 2: Lấy bộ rule Main Flow / Alternative Flow
// ============================================================
server.registerTool(
  "get_mainflow_rules",
  {
    title: "Lấy rule Main Flow",
    description:
      "Trả về bộ rule chuẩn cho bảng Main Flow / Alternative Flow trong URD Detail. " +
      "Có thể lọc theo từ khóa hoặc category. Dùng khi viết hoặc review luồng.",
    inputSchema: {
      keyword: z
        .string()
        .optional()
        .describe("Từ khóa lọc rule (tìm trong tất cả trường). Để trống = lấy tất cả."),
      category: z
        .string()
        .optional()
        .describe("Lọc theo nhóm rule, ví dụ: 'Cấu trúc bảng', 'Business Rule'"),
    },
  },
  async ({ keyword, category }) => {
    try {
      const data = JSON.parse(readData(join("rules", "mainflow-rules.json")));
      let rules = data.rules as any[];

      if (category) {
        rules = rules.filter(
          (r) => r.category?.toLowerCase() === category.toLowerCase()
        );
      }
      if (keyword) {
        const kw = keyword.toLowerCase();
        rules = rules.filter((r) =>
          JSON.stringify(r).toLowerCase().includes(kw)
        );
      }

      return {
        content: [
          {
            type: "text",
            text:
              `Bộ rule Main Flow (${data.version}) — ${rules.length} rule:\n\n` +
              JSON.stringify(rules, null, 2),
          },
        ],
      };
    } catch (err) {
      return {
        content: [{ type: "text", text: `Lỗi: ${(err as Error).message}` }],
        isError: true,
      };
    }
  }
);

// ============================================================
// TOOL 3: Tra cứu Business Rule theo domain
// ============================================================
server.registerTool(
  "search_business_rules",
  {
    title: "Tra cứu Business Rule",
    description:
      "Tìm Business Rule trong thư viện theo domain nghiệp vụ và/hoặc từ khóa. " +
      "Dùng khi cần tái sử dụng BR có sẵn cho một tính năng.",
    inputSchema: {
      domain: z
        .string()
        .optional()
        .describe("Domain nghiệp vụ, ví dụ: 'authentication', 'transaction'"),
      keyword: z
        .string()
        .optional()
        .describe("Từ khóa tìm trong nội dung rule"),
    },
  },
  async ({ domain, keyword }) => {
    try {
      const data = JSON.parse(readData(join("rules", "business-rules.json")));
      let rules = data.rules as any[];

      if (domain) {
        rules = rules.filter(
          (r) => r.domain?.toLowerCase() === domain.toLowerCase()
        );
      }
      if (keyword) {
        const kw = keyword.toLowerCase();
        rules = rules.filter((r) =>
          r.content?.toLowerCase().includes(kw)
        );
      }

      return {
        content: [
          {
            type: "text",
            text:
              `Tìm thấy ${rules.length} Business Rule:\n\n` +
              JSON.stringify(rules, null, 2),
          },
        ],
      };
    } catch (err) {
      return {
        content: [{ type: "text", text: `Lỗi: ${(err as Error).message}` }],
        isError: true,
      };
    }
  }
);

// ============================================================
// TOOL 4: Lấy quy tắc đặt tên màn hình theo project
// ============================================================
server.registerTool(
  "get_screen_naming",
  {
    title: "Lấy quy tắc đặt tên màn hình",
    description:
      "Trả về quy tắc đặt tên Screen ID cho một project. " +
      "Dùng khi cần xác định tên/ID màn hình trong tài liệu URD/PRD.",
    inputSchema: {
      project: z
        .string()
        .optional()
        .describe("Mã project, ví dụ: 'VBA-Card'. Để trống = liệt kê tất cả project."),
    },
  },
  async ({ project }) => {
    try {
      const data = JSON.parse(readData(join("conventions", "screen-naming.json")));
      let conventions = data.conventions as any[];

      if (project) {
        conventions = conventions.filter(
          (c) => c.project?.toLowerCase() === project.toLowerCase()
        );
      }

      return {
        content: [
          { type: "text", text: JSON.stringify(conventions, null, 2) },
        ],
      };
    } catch (err) {
      return {
        content: [{ type: "text", text: `Lỗi: ${(err as Error).message}` }],
        isError: true,
      };
    }
  }
);

// ============================================================
// RESOURCE 1: Template URD Detail (đọc trực tiếp, URI cố định)
// ============================================================
server.registerResource(
  "urd-detail-template",
  "template://urd/detail",
  {
    title: "Template URD Detail",
    description: "Template chuẩn cho tài liệu URD Detail",
    mimeType: "text/markdown",
  },
  async (uri) => ({
    contents: [
      {
        uri: uri.href,
        text: readData(join("templates", "urd-detail.md")),
      },
    ],
  })
);

// ============================================================
// RESOURCE 2: Bộ rule Main Flow (đọc trực tiếp)
// ============================================================
server.registerResource(
  "mainflow-rules",
  "rules://mainflow",
  {
    title: "Bộ rule Main Flow",
    description: "Toàn bộ rule chuẩn cho bảng Main Flow / Alternative Flow",
    mimeType: "application/json",
  },
  async (uri) => ({
    contents: [
      {
        uri: uri.href,
        text: readData(join("rules", "mainflow-rules.json")),
      },
    ],
  })
);

// ============================================================
// Khởi động server qua stdio transport
// ============================================================
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  // LƯU Ý: không bao giờ dùng console.log (ghi vào stdout sẽ phá JSON-RPC).
  // Chỉ dùng console.error để log ra stderr.
  console.error("BA Template Server đang chạy trên stdio...");
}

main().catch((err) => {
  console.error("Lỗi khởi động server:", err);
  process.exit(1);
});
