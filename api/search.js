// Runs on the server, so your SerpApi key is never shown to visitors.
module.exports = async (req, res) => {
  const send = (code, body) => res.status(code).json(body);
  const key = process.env.SERPAPI_KEY;
  if (!key) return send(500, { error: "SERPAPI_KEY is not set. Add it in Vercel, then redeploy." });

  const { q, token } = req.query;
  const country = /^[a-z]{2}$/.test(req.query.country || "") ? req.query.country : "us";
  const params = new URLSearchParams({ api_key: key, gl: country, hl: "en" });

  if (token) {
    params.set("engine", "google_immersive_product");
    params.set("page_token", String(token));
  } else if (q && String(q).trim()) {
    params.set("engine", "google_shopping");
    params.set("q", String(q).trim().slice(0, 100));
  } else {
    return send(400, { error: "Type a product name." });
  }

  try {
    const reply = await fetch("https://serpapi.com/search.json?" + params);
    const data = await reply.json();
    if (!reply.ok) return send(502, { error: data.error || "The price service failed." });

    // Remember results for 6 hours so repeat searches use less of your quota.
    res.setHeader("Cache-Control", "s-maxage=21600");

    if (token) {
      const stores = (data.product_results && data.product_results.stores) || [];
      return send(200, { stores: stores.map(s => ({
        store: s.name, price: s.price, total: s.total, link: s.link
      })) });
    }
    return send(200, { items: (data.shopping_results || []).map(p => ({
      title: p.title, store: p.source, price: p.price, value: p.extracted_price,
      image: p.thumbnail, link: p.product_link, used: p.second_hand_condition,
      token: p.immersive_product_page_token
    })) });
  } catch (e) {
    return send(502, { error: "Could not reach the price service. Try again." });
  }
};
