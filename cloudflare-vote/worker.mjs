const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json; charset=utf-8" },
  });
}

function cleanText(str, maxLen = 40) {
  return String(str || "")
    .trim()
    .replace(/\s+/g, " ")
    .slice(0, maxLen);
}

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    const url = new URL(request.url);

    try {
      // 1. 取得所有舞王與舞后候選人及即時票數
      if (url.pathname === "/api/candidates" && request.method === "GET") {
        const { results } = await env.VOTE_DB.prepare(`
          SELECT
            c.id,
            c.category,
            c.name,
            c.dept,
            c.bio,
            COUNT(v.id) AS vote_count
          FROM candidates c
          LEFT JOIN votes v ON c.id = v.candidate_id
          GROUP BY c.id
          ORDER BY vote_count DESC, c.id ASC
        `).all();

        const king = results.filter((r) => r.category === "king");
        const queen = results.filter((r) => r.category === "queen");

        return jsonResponse({ king, queen });
      }

      // 2. 提名新候選人
      if (url.pathname === "/api/nominate" && request.method === "POST") {
        const body = await request.json();
        const category = body.category;
        const name = cleanText(body.name, 20);
        const dept = cleanText(body.dept, 20);
        const bio = cleanText(body.bio, 100);
        const nominatorId = cleanText(body.nominatorId, 12);

        if (category !== "king" && category !== "queen") {
          return jsonResponse({ error: "請選擇提名組別（舞王或舞后）" }, 400);
        }
        if (!name || !dept) {
          return jsonResponse({ error: "請填寫候選人姓名與系級" }, 400);
        }
        if (!/^\d{9}$/.test(nominatorId)) {
          return jsonResponse({ error: "請輸入正確的 9 碼數字學號以完成提名驗證" }, 400);
        }

        // 限制同一學號在單一組別最多提名 2 位，防止惡意洗版
        const countRow = await env.VOTE_DB.prepare(
          "SELECT COUNT(*) AS cnt FROM candidates WHERE category = ? AND nominated_by = ?"
        )
          .bind(category, nominatorId)
          .first();

        if (countRow && countRow.cnt >= 2) {
          return jsonResponse({ error: "每位同學在單一組別最多可提名 2 位候選人" }, 429);
        }

        const inserted = await env.VOTE_DB.prepare(
          "INSERT INTO candidates (category, name, dept, bio, nominated_by) VALUES (?, ?, ?, ?, ?)"
        )
          .bind(category, name, dept, bio, nominatorId)
          .run();

        return jsonResponse({
          success: true,
          message: `已成功提名「${name}」，現在可以直接為他/她投票囉！`,
          candidateId: inserted.meta?.last_row_id,
        });
      }

      // 3. 送出投票
      if (url.pathname === "/api/vote" && request.method === "POST") {
        const body = await request.json();
        const category = body.category;
        const candidateId = Number(body.candidateId);
        const voterId = cleanText(body.voterId, 12);

        if (category !== "king" && category !== "queen") {
          return jsonResponse({ error: "無效的投票組別" }, 400);
        }
        if (!Number.isInteger(candidateId) || candidateId <= 0) {
          return jsonResponse({ error: "請先選擇要投票的候選人" }, 400);
        }
        if (!/^\d{9}$/.test(voterId)) {
          return jsonResponse({ error: "請輸入正確的 9 碼數字學號" }, 400);
        }

        // 確認該候選人存在且屬於對應組別
        const candidate = await env.VOTE_DB.prepare(
          "SELECT id, name FROM candidates WHERE id = ? AND category = ?"
        )
          .bind(candidateId, category)
          .first();

        if (!candidate) {
          return jsonResponse({ error: "找不到該候選人，請重新整理頁面後再試" }, 404);
        }

        await env.VOTE_DB.prepare(
          "INSERT INTO votes (category, candidate_id, voter_id) VALUES (?, ?, ?)"
        )
          .bind(category, candidateId, voterId)
          .run();

        const label = category === "king" ? "舞王" : "舞后";
        return jsonResponse({
          success: true,
          message: `投票成功！你已將「${label}」的一票投給 ${candidate.name}。`,
        });
      }

      return jsonResponse({ error: "Not Found" }, 404);
    } catch (err) {
      const msg = String(err);
      if (msg.includes("UNIQUE")) {
        if (url.pathname === "/api/nominate") {
          return jsonResponse({ error: "這位候選人已經在名單中囉，直接在下方列表投票即可！" }, 409);
        }
        if (url.pathname === "/api/vote") {
          return jsonResponse({ error: "此學號已經投過這個組別囉！每人舞王、舞后各限投 1 票。" }, 409);
        }
      }
      return jsonResponse({ error: "系統忙碌中，請稍後再試" }, 500);
    }
  },
};
