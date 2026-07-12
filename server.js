const express = require("express");
const path = require("path");

const app = express();
const port = process.env.PORT || 3000;

app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));

// ---------------------------------------------------------------------------
// In-memory state — arrays stand in for a real database. Every list below
// supports full CRUD through the /api routes further down.
// ---------------------------------------------------------------------------

const businessName = "Envoya";

// ---------------------------------------------------------------------------
// N8N CHAT CONNECTION
// No Botpress — the chat widget on every page is our own UI (see
// views/partials/chatbubble.ejs), and every message is sent server-side to
// this n8n webhook via POST /api/chat below. Nothing about the bot's
// behavior is hardcoded here; the reply shown to the user is whatever this
// webhook returns.
//
// NOTE: n8n "Test URL" webhooks (path contains /webhook-test/) only fire
// once per click of "Execute workflow" in the n8n editor, and only while
// that editor tab is open and listening. For the chat to work every time,
// activate the workflow in n8n and switch this to the production URL
// (same path, but /webhook/ instead of /webhook-test/).
// ---------------------------------------------------------------------------
const chatbot = {
  // for the big FAQ assistant box
  n8nWebhook: "https://n8ngc.codeblazar.org/webhook/envoya-faq",
  faqWebhook: "https://n8ngc.codeblazar.org/webhook/envoya-faq",

  // for the small bubble booking / purchase / inquiry bot
  bubbleWebhook: "https://randyhan45.app.n8n.cloud/webhook/ccdc44e3-8a1f-41d8-a52c-791cf26f9350",

  // direct link to the Telegram bot (opens Telegram app / web, not embedded here)
  telegramBotUrl: "https://t.me/Fantastic55_bot"
};



const digest = {
  inquiriesHandled: 42,
  ordersBooked: 5,
  postsPrepped: 1,
  approved: false
};

const nodes = [
  { id: "node-shopify", name: "Shopify Inventory Watch", system: "n8n \u00b7 Shopify", status: "connected" },
  { id: "node-ig-trend", name: "Instagram Trend Scanner", system: "n8n \u00b7 Instagram / TikTok", status: "connected" },
  { id: "node-whatsapp", name: "WhatsApp Inquiry-to-Booking", system: "n8n \u00b7 WhatsApp", status: "connected" },
  { id: "node-ig-dm", name: "Instagram DM Concierge", system: "n8n \u00b7 Instagram", status: "connected" },
  { id: "node-sheets", name: "Production Capacity Sync", system: "n8n \u00b7 Google Sheets", status: "connected" },
  { id: "node-calendar", name: "Booking Calendar Sync", system: "n8n \u00b7 Google Calendar", status: "disconnected" }
];

const overviewQueries = [
  { platform: "Instagram", badge: "IG", query: '"Can you do a two-tier drip cake for a birthday?"', action: "Checked the design gallery and replied with 3 reference photos, a size guide, and a quote." },
  { platform: "WhatsApp", badge: "WA", query: '"Can I book a custom cake tasting this weekend?"', action: "Cross-checked Google Sheets capacity and Calendar availability, then sent 3 open slots." },
  { platform: "TikTok", badge: "TT", query: '"Saw this bundt cake in a video \u2014 can you make it?"', action: 'Flagged it as a trend signal and queued a matching design template plus a "limited slots" promo post.' },
  { platform: "Shopify", badge: "SP", query: "Cart abandoned \u2014 SGD 312, Custom Celebration Cake", action: "Cross-referenced recent Instagram activity and sent a personalized win-back discount DM." },
  { platform: "Google Sheets", badge: "GS", query: '"What\u2019s our baking capacity next week?"', action: "Reconciled 6 in-progress custom cake orders against oven and decorator hours automatically." },
  { platform: "Google Calendar", badge: "GC", query: '"Is Saturday at 1 PM open for a cake consultation?"', action: "Checked real-time availability and held the slot until the deposit cleared." }
];

const pillars = [
  { cat: "growth", title: "Proactive Growth Ops", body: "Envoya watches inventory and social engagement together. A sudden spike triggers a restock draft and a \u201climited stock\u201d post \u2014 before you'd even notice the trend.", tag: "Trend-to-Action" },
  { cat: "growth", title: "Autonomous Win-Back", body: "Cross-references abandoned Shopify carts against Instagram activity, then sends a personalized, time-sensitive discount DM to recover the sale automatically.", tag: "Cart Recovery" },
  { cat: "omni", title: "Inquiry-to-Booking Loop", body: "A WhatsApp DM about a custom order gets checked against Google Sheets capacity and Calendar availability, then answered with real open slots and a checkout link.", tag: "Omnichannel" },
  { cat: "omni", title: "Instagram & TikTok Concierge", body: "DMs across every social channel funnel into one queue \u2014 auto-resolved where possible, escalated to you only when it genuinely needs a human call.", tag: "Omnichannel" },
  { cat: "approval", title: "One-Click Approval Routine", body: "Wake up to a single digest: \u201c42 inquiries handled, 5 orders booked, 1 post prepped.\u201d Approve everything at once, or open any item to review first.", tag: "Morning Digest" },
  { cat: "approval", title: "Capacity-Aware Scheduling", body: "Every booking Envoya offers is checked live against your actual maker hours in Google Sheets \u2014 never overpromising a slot you can't fill.", tag: "Approval Routine" }
];

// ---- Action Feed (Overview) — full CRUD ------------------------------------
let actionFeed = [
  { id: "act-1001", time: "02:14 AM", title: 'Trend surge detected \u2014 "Aurora Knit" collection', tag: "TREND", detail: "Instagram engagement and Shopify sell-through both spiked overnight. Drafted a supplier restock email and a limited-stock promo graphic.", status: "pending" },
  { id: "act-1002", time: "01:47 AM", title: "Custom order booked \u2014 WhatsApp inquiry", tag: "BOOKING", detail: "Checked Sheets capacity and Calendar availability, replied with 3 open slots plus a Shopify checkout link.", status: "pending" },
  { id: "act-1003", time: "01:02 AM", title: "Autonomous win-back \u2014 abandoned Shopify cart", tag: "WIN-BACK", detail: "Cross-referenced a SGD 312 abandoned cart against recent Instagram activity and sent a discount DM.", status: "pending" },
  { id: "act-1004", time: "12:38 AM", title: "Production capacity refreshed \u2014 Google Sheets", tag: "CAPACITY", detail: "Reconciled 6 in-progress custom orders against maker hours.", status: "approved" }
];
let actionSeq = 1005;

// ---- Supplier Details — full CRUD (the procurement/ordering pipeline) -----
let suppliers = [
  { id: "sup-1", name: "Golden Cacao Co.", product: "Belgian Couverture Chocolate", poStatus: "Delivered", progress: 100 },
  { id: "sup-2", name: "Sweetline Sugarworks", product: "Cake Flour & Sugar Blend", poStatus: "In Production", progress: 60 },
  { id: "sup-3", name: "PetalCraft Sugar Art", product: "Fondant & Edible Sugar Flowers", poStatus: "Ordered", progress: 15 },
  { id: "sup-4", name: "Cream & Crate Dairy", product: "Butter & Fresh Cream", poStatus: "Shipped", progress: 90 }
];
let supplierSeq = 5;

// ---- Our Inventory — full CRUD (what's actually on hand, separate from
// the supplier pipeline above — a product can be "In Stock" here even
// while its supplier record shows a totally different PO stage) ----------
let inventory = [
  { id: "inv-1", product: "Classic Celebration Cake", image: "/assets/products/celebration-cake.jpg", stock: 42, availability: "In Stock" },
  { id: "inv-2", product: "Chocolate Sprinkle Cake", image: "/assets/products/chocolate-sprinkle-cake.jpg", stock: 18, availability: "Low Stock" },
  { id: "inv-3", product: "Gugelhupf Bundt Cake", image: "/assets/products/gugelhupf-bundt-cake.jpg", stock: 0, availability: "Out of Stock" },
  { id: "inv-4", product: "Custom Order Cake Boxes", image: "", stock: 310, availability: "In Stock" }
];
let inventorySeq = 5;

// ---- Marketing campaigns — full CRUD ---------------------------------------
let campaigns = [
  { id: "camp-1", name: "Chocolate Sprinkle Cake Launch", channel: "Instagram", status: "Live", reach: 12400, engagement: "6.2%" },
  { id: "camp-2", name: "Weekend Tasting Reminder", channel: "WhatsApp", status: "Scheduled", reach: 340, engagement: "\u2014" },
  { id: "camp-3", name: "Gugelhupf Bundt Trend Remix", channel: "TikTok", status: "Draft", reach: 0, engagement: "\u2014" },
  { id: "camp-4", name: "Win-Back Cake Discount Wave", channel: "Email", status: "Completed", reach: 890, engagement: "18%" }
];
let campaignSeq = 5;

// ---- Template suggestion — driven by the campaigns above, not a separate
// dataset. Whichever campaign has the highest reach gets matched against
// templateLibrary (by keyword in its name) to suggest a ready-made design.
const templateLibrary = [
  { keyword: "chocolate", name: "Chocolate Sprinkle Spotlight Template", image: "/assets/products/chocolate-sprinkle-cake.jpg", description: "The actual sliced-cake shot \u2014 warm natural light, sprinkle close-up, and a \u201cFresh Today\u201d ribbon." },
  { keyword: "sprinkle", name: "Chocolate Sprinkle Spotlight Template", image: "/assets/products/chocolate-sprinkle-cake.jpg", description: "The actual sliced-cake shot \u2014 warm natural light, sprinkle close-up, and a \u201cFresh Today\u201d ribbon." },
  { keyword: "bundt", name: "Gugelhupf Bundt Spotlight Template", image: "/assets/products/gugelhupf-bundt-cake.jpg", description: "The actual powdered-sugar bundt shot \u2014 rustic wood backdrop, top-down crop, and a \u201cClassic Bake\u201d ribbon." },
  { keyword: "gugelhupf", name: "Gugelhupf Bundt Spotlight Template", image: "/assets/products/gugelhupf-bundt-cake.jpg", description: "The actual powdered-sugar bundt shot \u2014 rustic wood backdrop, top-down crop, and a \u201cClassic Bake\u201d ribbon." },
  { keyword: "celebration", name: "Celebration Cake Spotlight Template", image: "/assets/products/celebration-cake.jpg", description: "The actual candle-lit celebration shot \u2014 warm party lighting, fruit-topping close-up, and a \u201cBook Now\u201d ribbon." },
  { keyword: "tasting", name: "Booking Reminder Template", icon: "\ud83d\udcc5", description: "Friendly reminder card with open tasting slots and a one-tap booking link." },
  { keyword: "discount", name: "Win-Back Offer Template", icon: "\ud83c\udff7\ufe0f", description: "Bold discount callout with a countdown timer and a \u201cCome Back\u201d headline." }
];

const defaultTemplate = { name: "Bestseller Spotlight Template", icon: "\ud83c\udf82", description: "Clean cake-on-white shot, star-rating badge, and a \u201cBestseller\u201d ribbon." };

function getSuggestedTemplate() {
  const topCampaign = campaigns.reduce((best, c) => (c.reach > best.reach ? c : best), campaigns[0]);
  const nameLower = topCampaign.name.toLowerCase();
  const match = templateLibrary.find((t) => nameLower.includes(t.keyword));
  return { topCampaign, template: match || defaultTemplate };
}

// ---- Support feedback — full CRUD ------------------------------------------
let feedback = [
  { id: "fb-1", customer: "Mei L.", channel: "WhatsApp", rating: 5, comment: "Booking was so smooth, and the reminder was a nice touch!", status: "Resolved" },
  { id: "fb-2", customer: "@thrift.aurora", channel: "Instagram", rating: 4, comment: "Wish restock alerts came a little faster.", status: "Reviewed" },
  { id: "fb-3", customer: "Priya R.", channel: "Email", rating: 5, comment: "Loved the win-back discount, brought me right back.", status: "Resolved" },
  { id: "fb-4", customer: "Anonymous", channel: "Website", rating: 2, comment: "The sizing chart on the Aria jacket was confusing.", status: "New" }
];
let feedbackSeq = 5;

const faqs = [
  { q: "How long does setup take?", a: "Connecting Shopify, Instagram, WhatsApp, and Google Sheets/Calendar takes about 10 minutes." },
  { q: "Do I have to approve every single action?", a: "No \u2014 the morning digest lets you approve everything from the night in one click, or open any item to review first." },
  { q: "Can I customize the AI assistant myself?", a: "Yes \u2014 every message goes to a single n8n workflow (see the chatbot.n8nWebhook value and the /api/chat route in server.js). Change the workflow's logic in n8n and the assistant's answers change with it." },
  { q: "What does it cost?", a: "Envoya is currently in early access for independent brands. Ask the assistant and we'll walk you through pricing." }
];

const navigation = [
  { key: "home", label: "Home", icon: "H", path: "/" },
  { key: "overview", label: "Overview", icon: "O", path: "/overview" },
  { key: "integrations", label: "Integrations", icon: "I", path: "/integrations" },
  { key: "inventory", label: "Inventory", icon: "S", path: "/inventory" },
  { key: "marketing", label: "Marketing", icon: "M", path: "/marketing" },
  { key: "support", label: "Support", icon: "C", path: "/support" },
  { key: "assistant", label: "Assistant", icon: "A", path: "/assistant" }
];

const pageMeta = {
  home: { title: "Envoya \u2014 Autonomous E-Commerce Co-Pilot" },
  overview: { eyebrow: "Operating desk", title: "Run the shop from one overnight desk.", subtitle: "Metrics, the morning digest, and the latest automated actions \u2014 all in one place." },
  integrations: { eyebrow: "Connected platforms", title: "Every channel, one control board.", subtitle: "Toggle nodes on or off, and see a real query-to-action example for each connected platform." },
  inventory: { eyebrow: "Supply chain", title: "Stock levels and order progress.", subtitle: "Every supplier, how much stock is on hand, and how far each purchase order has moved.", showSearch: false },
  marketing: { eyebrow: "Campaigns", title: "What's live, scheduled, or in the works.", subtitle: "Every campaign across your channels, with reach and engagement at a glance.", showSearch: false },
  support: { eyebrow: "Customer voice", title: "Feedback and satisfaction, in one view.", subtitle: "See how customers rate their experience, and what they're telling you directly.", showSearch: false },
  assistant: { eyebrow: "AI assistant", title: "Talk to Envoya directly.", subtitle: "A live demo of the assistant, plus the FAQ it's trained to answer." }
};

function commonLocals(activePage) {
  return {
    businessName,
    navigation,
    activePage,
    page: pageMeta[activePage],
    chatbot
  };
}

function averageRating(list) {
  if (!list.length) return 0;
  const sum = list.reduce((acc, f) => acc + Number(f.rating), 0);
  return Math.round((sum / list.length) * 10) / 10;
}

// ---------------------------------------------------------------------------
// Page routes
// ---------------------------------------------------------------------------

app.get("/", (req, res) => {
  res.render("home", {
    ...commonLocals("home"),
    pillars
  });
});

app.get("/overview", (req, res) => {
  const avgSat = averageRating(feedback);
  const metrics = [
    { label: "Gross Value Cleared", value: "$184,230.50", delta: "+12.4%", tone: "good" },
    { label: "DM \u2192 Booking Conversion", value: "4.82%", delta: "+0.6pp", tone: "good" },
    { label: "Overnight Inquiries", value: "42", delta: "5 orders booked", tone: "good" },
    { label: "Avg. Customer Satisfaction", value: `${avgSat} / 5`, delta: `${feedback.length} reviews`, tone: avgSat >= 4 ? "good" : "watch" }
  ];
  res.render("overview", {
    ...commonLocals("overview"),
    metrics,
    digest,
    actionFeed
  });
});

app.get("/integrations", (req, res) => {
  res.render("integrations", {
    ...commonLocals("integrations"),
    nodes,
    overviewQueries
  });
});

app.get("/inventory", (req, res) => {
  res.render("inventory", {
    ...commonLocals("inventory"),
    suppliers,
    inventory
  });
});

app.get("/marketing", (req, res) => {
  const { topCampaign, template } = getSuggestedTemplate();
  res.render("marketing", {
    ...commonLocals("marketing"),
    campaigns,
    topCampaign,
    template
  });
});

app.get("/support", (req, res) => {
  res.render("support", {
    ...commonLocals("support"),
    feedback,
    avgRating: averageRating(feedback),
    resolvedCount: feedback.filter((f) => f.status === "Resolved").length
  });
});

app.get("/assistant", (req, res) => {
  res.render("assistant", {
    ...commonLocals("assistant"),
    faqs
  });
});

// ---------------------------------------------------------------------------
// API routes — nodes / digest
// ---------------------------------------------------------------------------

app.post("/api/nodes/:id/toggle", (req, res) => {
  const node = nodes.find((n) => n.id === req.params.id);
  if (!node) return res.status(404).json({ error: "Node not found" });
  node.status = node.status === "connected" ? "disconnected" : "connected";
  res.json({ node });
});

app.post("/api/digest/approve", (req, res) => {
  digest.approved = true;
  actionFeed.forEach((a) => { if (a.status === "pending") a.status = "approved"; });
  res.json({ digest });
});

// ---------------------------------------------------------------------------
// API route — chat, proxied server-side to the n8n webhook. The browser
// never talks to n8n directly: it POSTs to /api/chat, this route forwards
// the message to chatbot.n8nWebhook, and returns whatever n8n replies with.
// Adjust the request/response shape below to match your actual workflow.
// ---------------------------------------------------------------------------

async function sendToN8n(webhookUrl, message, sessionId = "web") {
  const n8nRes = await fetch(webhookUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      message,
      sessionId
    })
  });

  if (!n8nRes.ok) {
    const bodyText = await n8nRes.text().catch(() => "");
    console.error(`n8n webhook responded ${n8nRes.status}:`, bodyText);
    throw new Error(`n8n workflow returned ${n8nRes.status}`);
  }

  const contentType = n8nRes.headers.get("content-type") || "";

  if (contentType.includes("application/json")) {
    const data = await n8nRes.json();

    // n8n may return different field names depending on the workflow
    return (
      data.reply ||
      data.output ||
      data.text ||
      data.message ||
      JSON.stringify(data)
    );
  }

  return await n8nRes.text();
}

// Big assistant box: FAQ chatbot
app.post("/api/faq-chat", async (req, res) => {
  const { message, sessionId } = req.body;

  if (!message || !message.trim()) {
    return res.status(400).json({
      reply: "Please type a message first."
    });
  }

  try {
    const reply = await sendToN8n(
      chatbot.faqWebhook,
      message,
      sessionId || "faq"
    );

    res.json({
      reply: reply || "(The FAQ workflow responded with no message.)"
    });
  } catch (err) {
    console.error("FAQ chatbot error:", err.message);

    res.status(502).json({
      reply: "Could not reach the FAQ workflow. Check the webhook URL and that the workflow is active."
    });
  }
});

// Small bubble: booking / purchase / inquiry bot
app.post("/api/chat", async (req, res) => {
  const { message, sessionId } = req.body;

  if (!message || !message.trim()) {
    return res.status(400).json({
      reply: "Please type a message first."
    });
  }

  try {
    const reply = await sendToN8n(
      chatbot.bubbleWebhook,
      message,
      sessionId || "bubble"
    );

    res.json({
      reply: reply || "(The bubble workflow responded with no message.)"
    });
  } catch (err) {
    console.error("Bubble chatbot error:", err.message);

    res.status(502).json({
      reply: "Could not reach the booking workflow. Check the webhook URL and that the workflow is active."
    });
  }
});
// ---------------------------------------------------------------------------
// API routes — Action Feed (full CRUD)
// ---------------------------------------------------------------------------

app.post("/api/actions", (req, res) => {
  const { title, tag, detail } = req.body;
  if (!title || !detail) return res.status(400).json({ error: "Title and detail are required" });
  const action = {
    id: `act-${actionSeq++}`,
    time: new Date().toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" }),
    title,
    tag: tag || "OTHER",
    detail,
    status: "pending"
  };
  actionFeed.unshift(action);
  res.redirect("/overview");
});

app.post("/api/actions/:id/update", (req, res) => {
  const action = actionFeed.find((a) => a.id === req.params.id);
  if (!action) return res.status(404).json({ error: "Action not found" });
  const { title, tag, detail } = req.body;
  if (title) action.title = title;
  if (tag) action.tag = tag;
  if (detail) action.detail = detail;
  res.redirect("/overview");
});

app.post("/api/actions/:id/approve", (req, res) => {
  const action = actionFeed.find((a) => a.id === req.params.id);
  if (!action) return res.status(404).json({ error: "Action not found" });
  action.status = "approved";
  res.json({ action });
});

app.post("/api/actions/:id/delete", (req, res) => {
  actionFeed = actionFeed.filter((a) => a.id !== req.params.id);
  res.redirect("/overview");
});

// ---------------------------------------------------------------------------
// API routes — Supplier Details (full CRUD) — the procurement pipeline
// ---------------------------------------------------------------------------

app.post("/api/suppliers", (req, res) => {
  const { name, product, poStatus, progress } = req.body;
  suppliers.push({
    id: `sup-${supplierSeq++}`,
    name, product,
    poStatus: poStatus || "Ordered",
    progress: Number(progress) || 0
  });
  res.redirect("/inventory");
});

app.post("/api/suppliers/:id/update", (req, res) => {
  const supplier = suppliers.find((s) => s.id === req.params.id);
  if (!supplier) return res.status(404).json({ error: "Supplier not found" });
  const { name, product, poStatus, progress } = req.body;
  if (name) supplier.name = name;
  if (product) supplier.product = product;
  if (poStatus) supplier.poStatus = poStatus;
  if (progress !== undefined) supplier.progress = Number(progress);
  res.redirect("/inventory");
});

app.post("/api/suppliers/:id/delete", (req, res) => {
  suppliers = suppliers.filter((s) => s.id !== req.params.id);
  res.redirect("/inventory");
});

// ---------------------------------------------------------------------------
// API routes — Our Inventory (full CRUD) — what's actually on hand
// ---------------------------------------------------------------------------

app.post("/api/inventory", (req, res) => {
  const { product, image, stock, availability } = req.body;
  inventory.push({
    id: `inv-${inventorySeq++}`,
    product,
    image: image || "",
    stock: Number(stock) || 0,
    availability: availability || "In Stock"
  });
  res.redirect("/inventory");
});

app.post("/api/inventory/:id/update", (req, res) => {
  const item = inventory.find((i) => i.id === req.params.id);
  if (!item) return res.status(404).json({ error: "Inventory item not found" });
  const { product, image, stock, availability } = req.body;
  if (product) item.product = product;
  if (image !== undefined) item.image = image;
  if (stock !== undefined) item.stock = Number(stock);
  if (availability) item.availability = availability;
  res.redirect("/inventory");
});

app.post("/api/inventory/:id/delete", (req, res) => {
  inventory = inventory.filter((i) => i.id !== req.params.id);
  res.redirect("/inventory");
});

// ---------------------------------------------------------------------------
// API routes — Marketing campaigns (full CRUD)
// ---------------------------------------------------------------------------

app.post("/api/campaigns", (req, res) => {
  const { name, channel, status, reach, engagement } = req.body;
  campaigns.push({
    id: `camp-${campaignSeq++}`,
    name, channel: channel || "Instagram",
    status: status || "Draft",
    reach: Number(reach) || 0,
    engagement: engagement || "\u2014"
  });
  res.redirect("/marketing");
});

app.post("/api/campaigns/:id/update", (req, res) => {
  const campaign = campaigns.find((c) => c.id === req.params.id);
  if (!campaign) return res.status(404).json({ error: "Campaign not found" });
  const { name, channel, status, reach, engagement } = req.body;
  if (name) campaign.name = name;
  if (channel) campaign.channel = channel;
  if (status) campaign.status = status;
  if (reach !== undefined) campaign.reach = Number(reach);
  if (engagement) campaign.engagement = engagement;
  res.redirect("/marketing");
});

app.post("/api/campaigns/:id/delete", (req, res) => {
  campaigns = campaigns.filter((c) => c.id !== req.params.id);
  res.redirect("/marketing");
});

// ---------------------------------------------------------------------------
// API routes — Support feedback (full CRUD)
// ---------------------------------------------------------------------------

app.post("/api/feedback", (req, res) => {
  const { customer, channel, rating, comment, status } = req.body;
  feedback.push({
    id: `fb-${feedbackSeq++}`,
    customer, channel: channel || "Website",
    rating: Number(rating) || 5,
    comment,
    status: status || "New"
  });
  res.redirect("/support");
});

app.post("/api/feedback/:id/update", (req, res) => {
  const entry = feedback.find((f) => f.id === req.params.id);
  if (!entry) return res.status(404).json({ error: "Feedback not found" });
  const { customer, channel, rating, comment, status } = req.body;
  if (customer) entry.customer = customer;
  if (channel) entry.channel = channel;
  if (rating !== undefined) entry.rating = Number(rating);
  if (comment) entry.comment = comment;
  if (status) entry.status = status;
  res.redirect("/support");
});

app.post("/api/feedback/:id/delete", (req, res) => {
  feedback = feedback.filter((f) => f.id !== req.params.id);
  res.redirect("/support");
});

if (require.main === module) {
  app.listen(port, () => {
    console.log(`Envoya dashboard running at http://localhost:${port}`);
  });
}

module.exports = app;


