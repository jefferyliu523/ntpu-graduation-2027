const origin = "https://jefferyliu523.github.io";
const domain = "gm.ntpu.edu.tw";
const headers = {
  "Access-Control-Allow-Origin": origin,
  "Access-Control-Allow-Headers": "Authorization, Content-Type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Max-Age": "3600",
  "Cache-Control": "no-store"
};
const reply = (data, status = 200) => Response.json(data, { headers, status });
const bytes = s => Uint8Array.from(atob(s.replaceAll("-", "+").replaceAll("_", "/")), c => c.charCodeAt(0));
const decode = s => JSON.parse(new TextDecoder().decode(bytes(s)));
let keys, until = 0;

async function verify(token, client) {
  const parts = token.split(".");
  if (parts.length !== 3 || !client) return;
  const [head,body,sig] = parts;
  const {alg,kid} = decode(head);
  if (alg !== "RS256" || !kid) return;
  if (Date.now() >= until) {
    const res = await fetch("https://www.googleapis.com/oauth2/v3/certs");
    if (!res.ok) throw Error("keys");
    keys = (await res.json()).keys;
    until = Date.now() + 1000 * Math.min(3600, Number(res.headers.get("cache-control")?.match(/max-age=(\d+)/)?.[1] || 60));
  }
  const jwk = keys.find(k => k.kid === kid && k.alg === alg && k.kty === "RSA");
  if (!jwk) return;
  const algo = "RSASSA-PKCS1-v1_5";
  const key = await crypto.subtle.importKey("jwk", jwk, {name:algo, hash:"SHA-256"}, false, ["verify"]);
  if (!await crypto.subtle.verify(algo,key,bytes(sig),new TextEncoder().encode(head+"."+body))) return;
  const t = decode(body);
  const now = Date.now()/1000;
  if (!["https://accounts.google.com","accounts.google.com"].includes(t.iss) ||
      t.aud !== client || !Number.isFinite(t.exp) || t.exp <= now ||
      !Number.isFinite(t.iat) || t.iat > now+60 || !t.sub || typeof t.sub !== "string" ||
      t.email_verified !== true || t.hd !== domain || !/^[^@\s]+@gm\.ntpu\.edu\.tw$/i.test(t.email)) return;
  return {sub:t.sub,email:t.email.toLowerCase()};
}

function field(value,max) {
  if (typeof value !== "string" || !value.trim() || value.length > max || value.includes("\0")) throw Error("input");
  return value.trim();
}

async function handle(db, identity, action, data) {
  const q = (sql,...args) => db.prepare(sql).bind(...args);
  const {sub,email} = identity;
  let member = await q("SELECT id FROM members WHERE google_sub=?",sub).first();
  if (!member && action === "load") {
    // Only imported accounts have a null subject. Never rebind a claimed account.
    await q(`INSERT INTO members(id,email,google_sub) VALUES(?,?,?)
      ON CONFLICT(google_sub) DO NOTHING
      ON CONFLICT(email) DO UPDATE SET google_sub=excluded.google_sub
      WHERE members.google_sub IS NULL`,crypto.randomUUID(),email,sub).run();
    member = await q("SELECT id FROM members WHERE google_sub=?",sub).first();
  }
  if (!member) return reply({error:"請重新登入。"},401);
  const id = member.id;
  if (action === "inbox") {
    const row = await q("SELECT count(*) AS count FROM requests WHERE recipient=? AND status='pending'",id).first();
    return reply(row);
  }
  const page = cursor => q(`SELECT a.*,p.gender,1 AS active FROM available_profiles a
    JOIN profiles p USING(id) WHERE a.id>? AND a.id<>? ORDER BY a.id LIMIT 13`,cursor,id);
  const pack = rows => ({profiles:rows.slice(0,12), cursor:rows.length>12 ? rows[11].id : null});
  if (action === "more") return reply(pack((await page(field(data.cursor,128)).all()).results));
  if (action === "load") {
    const [own, cards, invites, pair] = await db.batch([
      q("SELECT id,nickname,department,intro,gender,active,edit_count AS editCount FROM profiles WHERE id=?",id),
      page(""),
      q(`SELECT r.id,r.sender AS senderId,r.recipient AS recipientId,
         CASE WHEN r.mutual_of IS NOT NULL THEN 'mutual' ELSE r.status END AS status,r.message,p.nickname,p.gender
         FROM requests r JOIN profiles p ON p.id=CASE WHEN r.sender=? THEN r.recipient ELSE r.sender END
         WHERE r.sender=? OR r.recipient=? ORDER BY r.updated_at`,id,id,id),
      q("SELECT partner_id AS partnerId,c.type,c.value FROM pairings JOIN contacts c ON c.id=partner_id WHERE user_id=?",id)
    ]);
    const profile = own.results[0] || null;
    if (profile) profile.active = Boolean(profile.active);
    return reply({user:{uid:id,email},profile,...pack(cards.results),requests:invites.results,pair:pair.results[0] || null});
  }
  if (action === "save") {
    const {profile:p,contact:c} = data;
    const gender = p.gender ?? "";
    if (!["","女性","男性","非二元","其他","不公開"].includes(gender)) throw Error("input");
    const fields = [field(p.nickname,24),field(p.department,40),field(p.intro,180),gender,id];
    const insert = data.create === true;
    const write = insert
      ? q("INSERT INTO profiles(nickname,department,intro,gender,id) VALUES(?,?,?,?,?)",...fields)
      : q("UPDATE profiles SET nickname=?,department=?,intro=?,gender=CASE WHEN ?='' THEN gender ELSE ? END,edit_count=edit_count+1 WHERE id=?",...fields.slice(0,4),gender,id);
    if (!["Instagram","Email","LINE"].includes(c.type)) throw Error("input");
    await db.batch([write,q("INSERT INTO contacts(id,type,value) VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET type=excluded.type,value=excluded.value",id,c.type,field(c.value,100))]);
    return reply({ok:true});
  }
  let result;
  if (action === "gender" && ["女性","男性","非二元","其他","不公開"].includes(data.gender)) {
    result = await q("UPDATE profiles SET gender=? WHERE id=? AND gender=''",data.gender,id).run();
    return result.meta.changes ? reply({ok:true}) : reply({error:"自我認同已設定，請重新整理。"},409);
  }
  if (action === "visibility" && typeof data.active === "boolean") {
    result = await q("UPDATE profiles SET active=? WHERE id=?",Number(data.active),id).run();
  } else if (action === "invite") {
    result = await q("INSERT INTO requests(id,sender,recipient,message) VALUES(?,?,?,?)",crypto.randomUUID(),id,field(data.recipient,128),data.message ? field(data.message,100) : "").run();
  } else if (action === "respond") {
    const {status} = data;
    const where = new Map([
      ["accepted","recipient=? AND status='pending' AND NOT EXISTS (SELECT 1 FROM requests o WHERE o.sender=requests.recipient AND o.status='pending')"],
      ["rejected","recipient=? AND status='pending'"],
      ["withdrawn","sender=? AND status='pending'"],
      ["unmatched","? IN (sender,recipient) AND status='accepted'"]
    ]).get(status);
    if (!where) throw Error("input");
    result = await q("UPDATE requests SET status=?,updated_at=unixepoch() WHERE id=? AND "+where,status,field(data.id,128),id).run();
  } else throw Error("input");
  return result.meta.changes ? reply({ok:true}) : reply({error:"狀態已變更，請重新整理。"},409);
}

export default {
  async fetch(request,env) {
    if (request.headers.get("Origin") !== origin) return new Response(null,{status:403});
    if (request.method === "OPTIONS") return new Response(null,{status:204,headers});
    if (request.method !== "POST") return reply({},405);
    const token = request.headers.get("Authorization")?.match(/^Bearer (\S+)$/)?.[1];
    const identity = token && await verify(token,env.GOOGLE_CLIENT_ID).catch(()=>null);
    if (!identity) return reply({error:"請使用北大 Google 帳號重新登入。"},401);
    try {
      return await handle(env.DB,identity,new URL(request.url).pathname.slice(1),await request.json());
    } catch (e) {
      if (e.message === "input" || e instanceof SyntaxError || e instanceof TypeError) return reply({error:"請確認填寫內容。"},400);
      if (/constraint|unavailable|invalid transition/i.test(e.message)) return reply({error:"無法重複儲存或邀請，請重新整理確認狀態。"},409);
      return reply({error:"資料庫暫時無法使用。"},503);
    }
  }
};
