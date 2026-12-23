#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
QURTOP — Rasmiy Telegram Bot (@qurt_savdo_bot)
- Diller savdolari, Admin zakazlari va Mijoz buyurtmalarini alohida qabul qiladi
- Sotilgan mahsulotlar (nomi, miqdori, summasi), Oylik daromad,
  Dillerlar ishlari va Admin ishlari bo'yicha alohida tugmalar va hisobotlar beradi.
Hech qanday tashqi kutubxona (pip) talab qilmaydi — faqat standart Python 3!
"""
     
import json
import os
import sys
import threading
import time
import urllib.error
import urllib.request
from datetime import datetime
from http.server import BaseHTTPRequestHandler, HTTPServer

BOT_TOKEN = "8963003455:AAHq1gW_8agH5jo68OlhgcbDmBJOnBoS-Rs"
API_BASE = f"https://api.telegram.org/bot{BOT_TOKEN}"

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
ROOT_DIR = os.path.dirname(BASE_DIR)
SUBSCRIBERS_FILE = os.path.join(BASE_DIR, "subscribers.json")
SENT_ORDERS_FILE = os.path.join(BASE_DIR, "sent_orders.json")
BOT_DB_FILE = os.path.join(BASE_DIR, "bot_db.json")
CLOUD_DB_PATHS = [
    os.path.join(ROOT_DIR, "public", "data", "cloud_db.json"),
    os.path.join(ROOT_DIR, "backend", "data", "cloud_db.json"),
    BOT_DB_FILE,
]
WEBHOOK_PORT = 8765


def load_json(path, default):
    try:
        if os.path.exists(path):
            with open(path, "r", encoding="utf-8") as f:
                return json.load(f)
    except Exception as e:
        print(f"[JSON o'qish xatosi] {path}: {e}")
    return default


def save_json(path, data):
    try:
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, "w", encoding="utf-8") as f:
            json.dump(data, f, ensure_ascii=False, indent=2)
    except Exception as e:
        print(f"[JSON saqlash xatosi] {path}: {e}")


def load_cloud_db():
    merged = {"products": [], "orders": [], "workers": [], "users": []}
    # Eng boy ma'lumotli DB ni tanlaymiz
    best = None
    best_score = -1
    for p in CLOUD_DB_PATHS:
        if os.path.exists(p):
            data = load_json(p, None)
            if isinstance(data, dict):
                score = len(data.get("orders") or []) * 10 + len(data.get("products") or [])
                if score > best_score:
                    best_score = score
                    best = data
    if best:
        merged.update(best)
    return merged


def append_order_to_bot_db(order):
    db = load_json(BOT_DB_FILE, None) or load_cloud_db()
    orders = db.get("orders") or []
    oid = str(order.get("id") or "")
    if oid and not any(str(o.get("id")) == oid for o in orders):
        orders.insert(0, order)
        db["orders"] = orders
        save_json(BOT_DB_FILE, db)


def tg_request(method, payload=None, timeout=30):
    url = f"{API_BASE}/{method}"
    data = None
    headers = {}
    if payload is not None:
        data = json.dumps(payload).encode("utf-8")
        headers["Content-Type"] = "application/json"
    req = urllib.request.Request(url, data=data, headers=headers)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            return json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        body = e.read().decode("utf-8", errors="ignore")
        if e.code == 409:
            return {"ok": False, "error_code": 409, "description": body}
        print(f"[TG API Xato] {method}: {e.code} {body}")
    except Exception as e:
        print(f"[TG Ulanish Xatosi] {method}: {e}")
    return None


def main_keyboard():
    return {
        "keyboard": [
            [{"text": "📅 Oylik Daromad"}, {"text": "📦 Sotilgan Mahsulotlar"}],
            [{"text": "🧑‍💼 Dillerlar Ishlari"}, {"text": "👑 Admin Ishlari"}],
            [{"text": "🛒 Mijoz Zakazlari"}, {"text": "🧀 Ombor & Mahsulotlar"}],
            [{"text": "📊 Umumiy Hisobot"}, {"text": "🆔 Mening Chat ID"}],
        ],
        "resize_keyboard": True,
        "one_time_keyboard": False,
    }


def send_message(chat_id, text, reply_markup=None):
    payload = {
        "chat_id": chat_id,
        "text": text,
        "parse_mode": "HTML",
        "disable_web_page_preview": True,
    }
    if reply_markup:
        payload["reply_markup"] = reply_markup
    return tg_request("sendMessage", payload)


def fmt_money(val):
    try:
        return f"{int(round(float(val or 0))):,}".replace(",", " ") + " so'm"
    except Exception:
        return f"{val} so'm"


def parse_order_date(order):
    raw = order.get("createdAt") or order.get("date") or ""
    if not raw:
        return None
    try:
        return datetime.fromisoformat(str(raw).replace("Z", "+00:00"))
    except Exception:
        return None


def classify_order(order):
    role = (
        order.get("createdByRole")
        or order.get("creatorRole")
        or order.get("sourceRole")
        or ""
    ).lower()
    if role in ("worker", "diller", "dealer") or order.get("workerId") or order.get("workerName"):
        return "diller"
    if role == "admin" or order.get("isAdminOrder"):
        return "admin"
    return "client"


def format_order_message(order):
    kind = classify_order(order)
    if kind == "diller":
        header = "🚚 <b>DILLER SAVDOSI (YANGI ZAKAZ)</b>"
        actor = order.get("workerName") or order.get("createdByName") or "Diller"
        actor_line = f"🧑‍💼 <b>Diller:</b> {actor}\n"
    elif kind == "admin":
        header = "👑 <b>ADMIN ZAKAZI (URIB KETILDI)</b>"
        actor = order.get("createdByName") or "Admin"
        actor_line = f"👑 <b>Admin:</b> {actor}\n"
    else:
        header = "🛒 <b>YANGI MIJOZ ZAKAZI</b>"
        actor_line = ""

    order_id = order.get("id", "—")
    market = order.get("marketName") or order.get("shopName") or "Do'kon"
    contact = order.get("contactPerson") or order.get("clientName") or "Mijoz"
    phone = order.get("phone") or "—"
    loc = order.get("location") or {}
    address = loc.get("address") or order.get("address") or "Manzil ko'rsatilmagan"
    lat = loc.get("lat")
    lng = loc.get("lng")

    items = order.get("items") or []
    items_lines = []
    for idx, it in enumerate(items, 1):
        name = it.get("name", "Qurt")
        qty = it.get("quantity", 0)
        unit = it.get("unit", "ta")
        s = fmt_money(it.get("sum", 0))
        items_lines.append(f"  {idx}. {name} — <b>{qty} {unit}</b> ({s})")
    items_block = "\n".join(items_lines) if items_lines else f"  • {order.get('summaryText', '—')}"

    total = fmt_money(order.get("totalSum", 0))
    paid = fmt_money(order.get("paidAmount", 0))
    debt = float(order.get("debtAmount", 0) or 0)
    debt_line = f"🔴 <b>Nasiya (Qarz):</b> {fmt_money(debt)}\n" if debt > 0 else "🟢 <b>To'lov:</b> To'liq / Naqd\n"

    map_line = ""
    if lat and lng:
        map_line = (
            f"\n🗺 <a href='https://maps.google.com/?q={lat},{lng}'>Google Xarita</a> | "
            f"<a href='https://yandex.uz/maps/?pt={lng},{lat}&z=16'>Yandex Xarita</a>"
        )

    return (
        f"{header}\n"
        f"━━━━━━━━━━━━━━━━━━━━\n"
        f"🆔 <b>ID:</b> <code>{order_id}</code>\n"
        f"{actor_line}"
        f"🏪 <b>Do'kon:</b> {market}\n"
        f"👤 <b>Mijoz:</b> {contact}\n"
        f"📞 <b>Telefon:</b> {phone}\n"
        f"📍 <b>Manzil:</b> {address}${map_line}\n\n"
        f"📦 <b>Mahsulotlar:</b>\n{items_block}\n\n"
        f"💰 <b>Jami summa:</b> {total}\n"
        f"💵 <b>To'langan:</b> {paid}\n"
        f"{debt_line}"
        f"━━━━━━━━━━━━━━━━━━━━"
    ).replace("$", "")


def broadcast_order(order):
    append_order_to_bot_db(order)
    order_id = str(order.get("id") or "")
    sent = load_json(SENT_ORDERS_FILE, [])
    if order_id and order_id in sent:
        return False

    subs = load_json(SUBSCRIBERS_FILE, [])
    if not subs:
        print("[Ogohlantirish] Hali hech kim botga /start bosmagan!")
        return False

    msg = format_order_message(order)
    delivered = False
    for cid in subs:
        res = send_message(cid, msg)
        if res and res.get("ok"):
            delivered = True

    if delivered and order_id:
        sent.append(order_id)
        save_json(SENT_ORDERS_FILE, sent[-500:])
    return delivered


def build_monthly_revenue_report(orders):
    now = datetime.now()
    cur_ym = now.strftime("%Y-%m")
    month_orders = []
    for o in orders:
        if o.get("status") == "bekor_qilindi":
            continue
        dt = parse_order_date(o)
        if dt is None or dt.strftime("%Y-%m") == cur_ym:
            month_orders.append(o)

    def calc_stats(olist):
        total = sum(float(o.get("totalSum", 0) or 0) for o in olist)
        paid = sum(float(o.get("paidAmount", 0) or 0) for o in olist)
        debt = sum(float(o.get("debtAmount", 0) or 0) for o in olist)
        return len(olist), total, paid, debt

    d_cnt, d_tot, d_paid, d_debt = calc_stats([o for o in month_orders if classify_order(o) == "diller"])
    a_cnt, a_tot, a_paid, a_debt = calc_stats([o for o in month_orders if classify_order(o) == "admin"])
    c_cnt, c_tot, c_paid, c_debt = calc_stats([o for o in month_orders if classify_order(o) == "client"])
    all_cnt, all_tot, all_paid, all_debt = calc_stats(month_orders)

    return (
        f"📅 <b>OYLIK DAROMAD HISOBOTI ({cur_ym})</b>\n"
        f"━━━━━━━━━━━━━━━━━━━━\n"
        f"💵 <b>JAMI OYLIK SAVDO:</b> {fmt_money(all_tot)}\n"
        f"✅ <b>Naqd / To'langan:</b> {fmt_money(all_paid)}\n"
        f"🔴 <b>Nasiya (Qarz):</b> {fmt_money(all_debt)}\n"
        f"🧾 <b>Jami zakazlar:</b> {all_cnt} ta\n\n"
        f"🚚 <b>DILLERLAR DAROMADI (Alohida):</b>\n"
        f"   • Zakazlar: <b>{d_cnt} ta</b>\n"
        f"   • Savdo: <b>{fmt_money(d_tot)}</b>\n"
        f"   • To'langan: {fmt_money(d_paid)} | Qarz: {fmt_money(d_debt)}\n\n"
        f"👑 <b>ADMIN DAROMADI (Alohida):</b>\n"
        f"   • Zakazlar: <b>{a_cnt} ta</b>\n"
        f"   • Savdo: <b>{fmt_money(a_tot)}</b>\n"
        f"   • To'langan: {fmt_money(a_paid)} | Qarz: {fmt_money(a_debt)}\n\n"
        f"🛒 <b>MIJOZLAR (Ilova/Sayt):</b>\n"
        f"   • Zakazlar: <b>{c_cnt} ta</b>\n"
        f"   • Savdo: <b>{fmt_money(c_tot)}</b>\n"
        f"━━━━━━━━━━━━━━━━━━━━"
    )


def build_sold_products_report(orders):
    active = [o for o in orders if o.get("status") != "bekor_qilindi"]
    # Mahsulot nomi + o'lchov birligi bo'yicha yig'amiz
    summary = {}
    for o in active:
        for it in (o.get("items") or []):
            name = it.get("name") or "Noma'lum qurt"
            unit = it.get("unit") or "ta"
            qty = float(it.get("quantity", 0) or 0)
            s = float(it.get("sum", 0) or 0)
            if name not in summary:
                summary[name] = {"units": {}, "sum": 0.0, "orders": 0}
            summary[name]["units"][unit] = summary[name]["units"].get(unit, 0) + qty
            summary[name]["sum"] += s
            summary[name]["orders"] += 1

    if not summary:
        return "📦 Hozircha sotilgan mahsulotlar yo'q."

    sorted_items = sorted(summary.items(), key=lambda x: x[1]["sum"], reverse=True)
    lines = [f"📦 <b>SOTILGAN MAHSULOTLAR RO'YXATI ({len(sorted_items)} xil)</b>\n━━━━━━━━━━━━━━━━━━━━"]
    grand_total = 0.0
    for idx, (name, info) in enumerate(sorted_items, 1):
        unit_str = ", ".join(
            f"<b>{int(q) if q == int(q) else q} {u}</b>" for u, q in info["units"].items()
        )
        grand_total += info["sum"]
        lines.append(
            f"{idx}. 🧀 <b>{name}</b>\n"
            f"   • Sotildi: {unit_str}\n"
            f"   • Summa: <b>{fmt_money(info['sum'])}</b>"
        )
    lines.append(f"━━━━━━━━━━━━━━━━━━━━\n💰 <b>Jami mahsulotlar savdosi:</b> {fmt_money(grand_total)}")
    return "\n".join(lines)


def build_diller_work_report(orders, workers):
    diller_orders = [o for o in orders if classify_order(o) == "diller" and o.get("status") != "bekor_qilindi"]
    if not diller_orders:
        return f"🧑‍💼 <b>DILLERLAR ISHLARI</b>\nJami ro'yxatdagi dillerlar: {len(workers)} nafar\nHozircha diller savdolari yo'q."

    by_diller = {}
    for o in diller_orders:
        dname = o.get("workerName") or o.get("createdByName") or "Diller"
        if dname not in by_diller:
            by_diller[dname] = {"count": 0, "total": 0.0, "paid": 0.0, "debt": 0.0, "items": 0}
        by_diller[dname]["count"] += 1
        by_diller[dname]["total"] += float(o.get("totalSum", 0) or 0)
        by_diller[dname]["paid"] += float(o.get("paidAmount", 0) or 0)
        by_diller[dname]["debt"] += float(o.get("debtAmount", 0) or 0)
        by_diller[dname]["items"] += sum(float(i.get("quantity", 0) or 0) for i in (o.get("items") or []))

    lines = [f"🧑‍💼 <b>DILLERLAR ISHLARI VA SAVDOSI ({len(diller_orders)} ta zakaz)</b>\n━━━━━━━━━━━━━━━━━━━━"]
    for dname, st in sorted(by_diller.items(), key=lambda x: x[1]["total"], reverse=True):
        lines.append(
            f"🚚 <b>{dname}</b>\n"
            f"   • Zakazlar: <b>{st['count']} ta</b> ({int(st['items'])} birlik)\n"
            f"   • Savdo: <b>{fmt_money(st['total'])}</b>\n"
            f"   • Olgan puli: {fmt_money(st['paid'])} | Nasiya: {fmt_money(st['debt'])}"
        )
    lines.append("━━━━━━━━━━━━━━━━━━━━\n<b>Oxirgi 5 ta diller zakazi:</b>")
    for o in diller_orders[:5]:
        lines.append(f"• {o.get('marketName', 'Do\'kon')} — {fmt_money(o.get('totalSum', 0))} (<i>{o.get('summaryText', '')}</i>)")
    return "\n".join(lines)


def build_admin_work_report(orders):
    admin_orders = [o for o in orders if classify_order(o) == "admin" and o.get("status") != "bekor_qilindi"]
    if not admin_orders:
        return "👑 <b>ADMIN ISHLARI</b>\nHozircha admin tomonidan urilgan zakazlar yo'q."

    total = sum(float(o.get("totalSum", 0) or 0) for o in admin_orders)
    paid = sum(float(o.get("paidAmount", 0) or 0) for o in admin_orders)
    debt = sum(float(o.get("debtAmount", 0) or 0) for o in admin_orders)
    lines = [
        f"👑 <b>ADMIN ISHLARI VA ZAKAZLARI</b>\n"
        f"━━━━━━━━━━━━━━━━━━━━\n"
        f"🧾 Jami zakazlar: <b>{len(admin_orders)} ta</b>\n"
        f"💰 Jami summa: <b>{fmt_money(total)}</b>\n"
        f"💵 To'langan: {fmt_money(paid)} | 🔴 Qarz: {fmt_money(debt)}\n\n"
        f"<b>Oxirgi 10 ta admin zakazi:</b>"
    ]
    for o in admin_orders[:10]:
        lines.append(f"• <b>{o.get('marketName', 'Do\'kon')}</b> — {fmt_money(o.get('totalSum', 0))} ({o.get('summaryText', '')})")
    return "\n".join(lines)


def handle_command(chat_id, text, user_info):
    subs = load_json(SUBSCRIBERS_FILE, [])
    if chat_id not in subs:
        subs.append(chat_id)
        save_json(SUBSCRIBERS_FILE, subs)

    cmd = text.strip()
    db = load_cloud_db()
    orders = db.get("orders") or []
    products = db.get("products") or []
    workers = db.get("workers") or []

    if cmd.startswith("/start"):
        name = user_info.get("first_name", "Foydalanuvchi")
        send_message(
            chat_id,
            f"👋 Assalomu alaykum, <b>{name}</b>!\n\n"
            f"🧀 <b>QURTOP — Rasmiy Savdo va Ombor Boti</b>\n"
            f"✅ Chat ID: <code>{chat_id}</code> (ulandi).\n\n"
            f"Pastdagi tugmalar orqali:\n"
            f"• 📅 <b>Oylik daromad</b> (Diller va Admin alohida)\n"
            f"• 📦 <b>Sotilgan mahsulotlar</b> (nomi va soni)\n"
            f"• 🧑‍💼 <b>Dillerlar ishlari</b> / 👑 <b>Admin ishlari</b>\n"
            f"• 🧀 <b>Ombor & Mahsulotlar</b>\n"
            f"ma'lumotlarini istalgan payt ko'rishingiz mumkin!",
            reply_markup=main_keyboard(),
        )
        return

    if cmd in ("🆔 Mening Chat ID", "/id"):
        send_message(chat_id, f"🆔 Sizning Telegram Chat ID: <code>{chat_id}</code>", reply_markup=main_keyboard())
        return

    if cmd in ("📅 Oylik Daromad", "/oylik", "/daromad"):
        send_message(chat_id, build_monthly_revenue_report(orders), reply_markup=main_keyboard())
        return

    if cmd in ("📦 Sotilgan Mahsulotlar", "/sotilgan"):
        send_message(chat_id, build_sold_products_report(orders), reply_markup=main_keyboard())
        return

    if cmd in ("🧑‍💼 Dillerlar Ishlari", "🚚 Diller Savdolari", "/diller"):
        send_message(chat_id, build_diller_work_report(orders, workers), reply_markup=main_keyboard())
        return

    if cmd in ("👑 Admin Ishlari", "👑 Admin Zakazlari", "/admin"):
        send_message(chat_id, build_admin_work_report(orders), reply_markup=main_keyboard())
        return

    if cmd in ("🛒 Mijoz Zakazlari", "/mijoz"):
        client_orders = [o for o in orders if classify_order(o) == "client"]
        if not client_orders:
            send_message(chat_id, "🛒 Hozircha mijoz zakazlari yo'q.", reply_markup=main_keyboard())
            return
        total = sum(float(o.get("totalSum", 0) or 0) for o in client_orders)
        lines = [f"🛒 <b>MIJOZ ZAKAZLARI ({len(client_orders)} ta)</b>\n💰 Jami: <b>{fmt_money(total)}</b>\n"]
        for o in client_orders[:10]:
            lines.append(f"• <b>{o.get('marketName', 'Do\'kon')}</b> — {fmt_money(o.get('totalSum', 0))} [<code>{o.get('id')}</code>]")
        send_message(chat_id, "\n".join(lines), reply_markup=main_keyboard())
        return

    if cmd in ("🧀 Ombor & Mahsulotlar", "📦 Mahsulotlar & Ombor", "/mahsulotlar"):
        if not products:
            send_message(chat_id, "📦 Mahsulotlar ro'yxati bo'sh.", reply_markup=main_keyboard())
            return
        lines = [f"🧀 <b>OMBOR VA MAHSULOTLAR ({len(products)} xil)</b>\n"]
        for p in products:
            sc = p.get("stockCount")
            stock_txt = f"✅ {sc} ta qoldi" if (sc is not None and float(sc) > 0) else "❌ Yo'q (0 ta)"
            karopka = next((o for o in (p.get("packageOptions") or []) if o.get("type") == "karopka"), None)
            price_txt = fmt_money(karopka.get("price", 0)) if karopka else "—"
            lines.append(f"• <b>{p.get('name')}</b>\n  Ombor: {stock_txt} | Karopka: {price_txt}")
        send_message(chat_id, "\n".join(lines), reply_markup=main_keyboard())
        return

    if cmd in ("📊 Umumiy Hisobot", "/hisobot"):
        diller_sum = sum(float(o.get("totalSum", 0) or 0) for o in orders if classify_order(o) == "diller")
        admin_sum = sum(float(o.get("totalSum", 0) or 0) for o in orders if classify_order(o) == "admin")
        client_sum = sum(float(o.get("totalSum", 0) or 0) for o in orders if classify_order(o) == "client")
        total_debt = sum(float(o.get("debtAmount", 0) or 0) for o in orders)
        msg = (
            f"📊 <b>QURTOP UMUMIY HISOBOT</b>\n"
            f"━━━━━━━━━━━━━━━━━━━━\n"
            f"📦 Mahsulotlar: <b>{len(products)} xil</b>\n"
            f"🧑‍💼 Dillerlar: <b>{len(workers)} nafar</b>\n"
            f"🧾 Jami zakazlar: <b>{len(orders)} ta</b>\n\n"
            f"🚚 Diller savdosi: <b>{fmt_money(diller_sum)}</b>\n"
            f"👑 Admin zakazlari: <b>{fmt_money(admin_sum)}</b>\n"
            f"🛒 Mijoz zakazlari: <b>{fmt_money(client_sum)}</b>\n"
            f"🔴 Jami nasiya (qarz): <b>{fmt_money(total_debt)}</b>\n"
            f"━━━━━━━━━━━━━━━━━━━━"
        )
        send_message(chat_id, msg, reply_markup=main_keyboard())
        return

    send_message(chat_id, "Quyidagi tugmalardan birini tanlang 👇", reply_markup=main_keyboard())


class NotifyHandler(BaseHTTPRequestHandler):
    def _set_headers(self, status=200):
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "POST, GET, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.end_headers()

    def do_OPTIONS(self):
        self._set_headers(200)

    def do_GET(self):
        self._set_headers(200)
        subs = load_json(SUBSCRIBERS_FILE, [])
        self.wfile.write(json.dumps({"ok": True, "subscribers": len(subs), "chatIds": subs}).encode("utf-8"))

    def do_POST(self):
        length = int(self.headers.get("Content-Length", 0))
        raw = self.rfile.read(length) if length > 0 else b"{}"
        try:
            data = json.loads(raw.decode("utf-8"))
            if self.path == "/sync" and isinstance(data, dict):
                save_json(BOT_DB_FILE, data)
                self._set_headers(200)
                self.wfile.write(json.dumps({"ok": True}).encode("utf-8"))
                return
            order = data.get("order") or data
            ok = broadcast_order(order)
            self._set_headers(200)
            self.wfile.write(json.dumps({"ok": ok}).encode("utf-8"))
        except Exception as e:
            self._set_headers(400)
            self.wfile.write(json.dumps({"ok": False, "error": str(e)}).encode("utf-8"))

    def log_message(self, format, *args):
        pass


def watch_cloud_db():
    while True:
        try:
            db = load_cloud_db()
            orders = db.get("orders") or []
            sent = load_json(SENT_ORDERS_FILE, [])
            for order in reversed(orders[:20]):
                oid = str(order.get("id") or "")
                if oid and oid not in sent:
                    broadcast_order(order)
        except Exception as e:
            print(f"[DB kuzatuv xatosi] {e}")
        time.sleep(5)


def poll_telegram():
    offset = 0
    print("🤖 QURTOP Telegram Bot (@qurt_savdo_bot) ishga tushdi! /start kutilmoqda...")
    while True:
        res = tg_request("getUpdates", {"offset": offset, "timeout": 25}, timeout=35)
        if res and res.get("ok"):
            for upd in res.get("result", []):
                offset = upd["update_id"] + 1
                msg = upd.get("message")
                if not msg:
                    continue
                chat_id = msg["chat"]["id"]
                text = msg.get("text", "")
                user_info = msg.get("from", {})
                if text:
                    handle_command(chat_id, text, user_info)
        elif res and res.get("error_code") == 409:
            time.sleep(5)
        else:
            time.sleep(3)


_LOCK_HANDLE = None


def acquire_single_instance_lock():
    global _LOCK_HANDLE
    lock_path = os.path.join(BASE_DIR, ".bot.lock")
    _LOCK_HANDLE = open(lock_path, "a+")
    try:
        if os.name == "nt":
            import msvcrt
            _LOCK_HANDLE.seek(0)
            msvcrt.locking(_LOCK_HANDLE.fileno(), msvcrt.LK_NBLCK, 1)
        else:
            import fcntl
            fcntl.flock(_LOCK_HANDLE.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
        return True
    except Exception:
        return False


if __name__ == "__main__":
    # Faqat bitta bot nusxasi ishlashini kafolatlash (OS lock + 8765-port)
    if not acquire_single_instance_lock():
        print("ℹ️ QURTOP Telegram Bot allaqachon ishlab turibdi. Ikkinchi nusxa yopildi.")
        sys.exit(0)

    try:
        HTTPServer.allow_reuse_address = False
        webhook_server = HTTPServer(("0.0.0.0", WEBHOOK_PORT), NotifyHandler)
    except OSError:
        print(f"ℹ️ QURTOP Telegram Bot allaqachon ishlab turibdi (port {WEBHOOK_PORT} band). Ikkinchi nusxa yopildi.")
        sys.exit(0)

    print(f"🌐 Webhook server ishga tushdi: http://localhost:{WEBHOOK_PORT}/notify")
    threading.Thread(target=webhook_server.serve_forever, daemon=True).start()
    threading.Thread(target=watch_cloud_db, daemon=True).start()
    poll_telegram()
