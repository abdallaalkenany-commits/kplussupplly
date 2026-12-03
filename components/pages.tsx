import { catArt, prodArt } from "@/lib/art";
import { galleryFor } from "@/lib/gallery";
import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { C, CONTENT_UPDATED, D, GOVS, PRICES_MIN, T, upath, waLink, type Lang } from "@/lib/content";
import { getSiteCats, type SiteCats } from "@/lib/cats";
import { GUIDES, guideBySlug, type Guide } from "@/lib/guides";
import Calculator from "./calculator";
import { getCategoryMedia, getDesign, getOffers, getPricedProducts, getProducts, type DbDesign } from "@/lib/db";
import { CatCards, Crumbs, Faq, Icon, JsonLd, Shell, money, orgSchema } from "./site";
import QuoteForm from "./quote-form";
import Partners from "./partners";

async function Quote({ lang, preset }: { lang: Lang; preset?: string }) {
  const t = T[lang];
  const options = (await getSiteCats())[lang].all.map((c) => c[lang].nav);
  return <QuoteForm lang={lang} t={{ f_name: t.f_name, f_phone: t.f_phone, f_cat: t.f_cat, f_qty: t.f_qty, f_loc: t.f_loc, f_note: t.f_note, f_send: t.f_send, f_hint: t.f_hint, form_h: t.form_h, wa_msg: t.wa_msg, ok: t.ok, err: t.err, q_send: t.q_send, q_hint: t.q_hint, wa_follow: t.wa_follow, f_company: t.f_company, f_ctype: t.f_ctype, ctypes: t.ctypes, f_map: t.f_map, f_map_btn: t.f_map_btn, f_map_ph: t.f_map_ph, f_map_ok: t.f_map_ok, f_map_err: t.f_map_err, f_prefill: t.f_prefill, f_more: t.f_more }} options={options} preset={preset} wa={C.whatsapp} />;
}

function metaFor(lang: Lang, slug: string, title: string, description: string, noindex = false, arOnly = false, image?: string): Metadata {
  const url = D + upath(lang, slug);
  // Share/search image: the section's own photo when it has one, else the brand card.
  const img = image ? (image.startsWith("http") ? image : D + image) : D + "/assets/og.png";
  const languages: Record<string, string> = arOnly
    ? { "ar-EG": D + upath("ar", slug), "x-default": D + upath("ar", slug) }
    : { "ar-EG": D + upath("ar", slug), "en-EG": D + upath("en", slug), "x-default": D + upath("ar", slug) };
  return {
    title: { absolute: title }, description,
    alternates: { canonical: url, languages },
    openGraph: { type: arOnly && slug.startsWith("guides/") ? "article" : "website", siteName: lang === "ar" ? C.brand_ar : C.brand_en, locale: lang === "ar" ? "ar_EG" : "en_US", title, description, url, images: [img] },
    twitter: { card: "summary_large_image", images: [img] },
    robots: noindex ? { index: false } : { index: true, follow: true, "max-image-preview": "large" },
  };
}

export function pageMeta(lang: Lang, parts: string[] = []): Metadata {
  const t = T[lang];
  const slug = parts.join("/");
  if (!slug) return metaFor(lang, "", t.home_title, t.home_desc);
  if (slug === "about") return metaFor(lang, slug, t.about_title, t.about_desc);
  if (slug === "contact") return metaFor(lang, slug, t.contact_title, t.contact_desc);
  if (slug === "offers") return metaFor(lang, slug, t.offers_title, t.offers_desc);
  if (slug === "suppliers") return metaFor(lang, slug, t.suppliers_title, t.suppliers_desc);
  if (slug === "calculator") return metaFor(lang, slug, t.calc_title, t.calc_desc);
  if (lang === "ar" && slug === "guides") return metaFor(lang, slug, t.guides_title, t.guides_desc, false, true);
  if (lang === "ar" && slug === "prices") return metaFor(lang, slug, t.prices_title, t.prices_desc, true, true);
  if (lang === "ar" && slug.startsWith("guides/")) {
    const g = guideBySlug(parts[1]);
    if (g) return metaFor(lang, slug, g.title, g.desc, false, true);
  }
  return { title: t.nf_title, robots: { index: false } };
}

// Metadata for any [...slug] page: fixed pages first, then sections (built-in or added in the admin panel).
export async function sitePageMeta(lang: Lang, parts: string[] = []): Promise<Metadata> {
  const slug = parts.join("/");
  if (lang === "ar" && slug === "prices") return pricesMeta();
  const cats = await getSiteCats();
  const c = cats.by(slug, lang);
  if (c) {
    const media = await getCategoryMedia();
    const image = media[slug]?.image_url || catArt(slug);
    return metaFor(lang, slug, c[lang].title, c[lang].desc, false, !cats.en.all.some((x) => x.slug === slug), image);
  }
  return pageMeta(lang, parts);
}

// The prices page is noindex until at least PRICES_MIN prices are published from the admin panel,
// so Google never sees a "prices" page without prices.
export async function pricesMeta(): Promise<Metadata> {
  const t = T.ar;
  const live = (await getPricedProducts()).length >= PRICES_MIN;
  return metaFor("ar", "prices", t.prices_title, t.prices_desc, !live, true);
}

export async function SitePage({ lang, parts = [] }: { lang: Lang; parts?: string[] }) {
  const slug = parts.join("/");
  const design = await getDesign();
  const cats = await getSiteCats();
  const view = cats[lang];
  let body: React.ReactNode;
  if (!slug) body = await Home({ lang, design, cats });
  else if (slug === "about") body = <About lang={lang} design={design} cats={cats} />;
  else if (slug === "contact") body = <Contact lang={lang} />;
  else if (slug === "offers") body = await Offers({ lang });
  else if (slug === "suppliers") body = <Suppliers lang={lang} cats={cats} />;
  else if (slug === "calculator") body = <CalcPage lang={lang} cats={cats} />;
  else if (lang === "ar" && slug === "guides") body = <GuidesIndex />;
  else if (lang === "ar" && slug === "prices") body = await PricesPage(cats);
  else if (lang === "ar" && slug.startsWith("guides/") && guideBySlug(parts[1])) body = <GuidePage g={guideBySlug(parts[1])!} cats={cats} />;
  else {
    if (!cats.by(slug, lang)) notFound();
    body = await CategoryPage({ lang, slug, cats });
  }
  return <Shell lang={lang} slug={slug} design={design} menu={view.menu} footerCats={view.all}>{body}</Shell>;
}

async function Home({ lang, design, cats }: { lang: Lang; design: Partial<DbDesign>; cats: SiteCats }) {
  const TOP = cats[lang].top;
  const t = T[lang];
  const media = await getCategoryMedia();
  const offers = design.show_offers === false ? [] : (await getOffers()).slice(0, 3);
  const heroH = (lang === "ar" ? design.hero_title_ar : design.hero_title_en) || t.hero_h;
  const heroP = (lang === "ar" ? design.hero_text_ar : design.hero_text_en) || t.hero_p;
  // hero collage: admin images first, then the category image (admin upload or built-in art)
  const heroImgs = (["cement", "doors", "ceramics", "ideal-standard"] as const).map((s, i) =>
    (design as Record<string, string | null | undefined>)[`hero_img_${i + 1}`] || media[s]?.image_url || catArt(s));
  const faqs = TOP.map((c) => c[lang].faq[0]).filter(Boolean);
  const site = { "@context": "https://schema.org", "@type": "WebSite", "@id": D + "/#website", url: D + upath(lang), name: lang === "ar" ? C.brand_ar : C.brand_en, inLanguage: lang + "-EG", publisher: { "@id": D + "/#business" } };
  return (
    <>
      <JsonLd data={[orgSchema(lang), site]} />
      <section className="hero"><div className="wrap">
        <h1>{heroH}</h1><p className="lead">{heroP}</p>
        <div className="actions"><a className="btn big" href="#quote">{t.contact}</a><a className="btn wa" href={waLink(t.wa_msg)} rel="noopener">{t.wa}</a></div>
        <ul className="badges"><li>{t.why_items[0][0]}</li><li>{t.why_items[2][0]}</li><li>{t.why_items[3][0]}</li></ul>
        <div className="hero-art" aria-hidden="true">{heroImgs.map((src, i) => src && <img key={i} src={src} alt="" width={800} height={600} />)}</div>
      </div></section>
      <section className="wrap"><h2>{t.cats}</h2><CatCards lang={lang} cats={TOP} media={media} /></section>
      {offers.length > 0 && (
        <section className="wrap"><div className="sechead"><h2>{t.offers}</h2><Link href={upath(lang, "offers")}>{t.browse} {lang === "ar" ? "←" : "→"}</Link></div><OfferGrid lang={lang} offers={offers} /></section>
      )}
      <section className="wrap"><h2>{t.how}</h2><ol className="steps">{t.how_items.map(([n, h, p]: string[]) => <li key={n}><span className="n">{n}</span><h3>{h}</h3><p>{p}</p></li>)}</ol></section>
      <section className="band"><div className="wrap"><h2>{t.why}</h2><div className="whys">{t.why_items.map(([h, p]: string[]) => <div className="why" key={h}><h3>{h}</h3><p>{p}</p></div>)}</div></div></section>
      {design.show_partners !== false && <Partners lang={lang} />}
      <section className="wrap prose"><h2>{t.areas}</h2><p>{t.areas_txt}</p><ul className="govs">{GOVS[lang].map((g) => <li key={g}>{g}</li>)}</ul></section>
      <section className="wrap"><div className="sechead"><h2>{lang === "ar" ? t.guides : t.calc}</h2><Link href={upath(lang, "calculator")}>{t.calc} {lang === "ar" ? "←" : "→"}</Link></div>
        {lang === "ar" ? <GuideCards guides={GUIDES.slice(0, 3)} /> : <p className="lead">{t.calc_lead} <Link href={upath(lang, "calculator")}>{t.calc}</Link></p>}
      </section>
      <Faq lang={lang} faqs={faqs} />
      <Quote lang={lang} />
    </>
  );
}

function fmtDate(iso: string, lang: Lang) {
  return new Date(iso + "T12:00:00Z").toLocaleDateString(lang === "ar" ? "ar-EG" : "en-GB", { year: "numeric", month: "long", day: "numeric", timeZone: "Africa/Cairo" });
}

function GuideCards({ guides }: { guides: Guide[] }) {
  return (
    <div className="cards">
      {guides.map((g) => (
        <Link key={g.slug} className="card cat guide" href={`/guides/${g.slug}/`}>
          <h3>{g.h1}</h3>
          <p>{g.lead.slice(0, 120)}…</p>
          <span className="more">{T.ar.read_more} ←</span>
        </Link>
      ))}
    </div>
  );
}

function GuidesIndex() {
  const t = T.ar;
  return (
    <>
      <Crumbs lang="ar" items={[[t.guides, "guides"]]} />
      <JsonLd data={{ "@context": "https://schema.org", "@type": "CollectionPage", name: t.guides_h, url: D + "/guides/", inLanguage: "ar-EG",
        hasPart: GUIDES.map((g) => ({ "@type": "Article", headline: g.h1, url: D + `/guides/${g.slug}/` })) }} />
      <section className="phero"><div className="wrap"><div><h1>{t.guides_h}</h1><p className="lead">{t.guides_lead}</p>
        <div className="actions"><Link className="btn" href="/calculator/">{t.calc}</Link><a className="btn wa" href={waLink(t.wa_msg)} rel="noopener">{t.wa}</a></div></div></div></section>
      <section className="wrap"><GuideCards guides={GUIDES} /></section>
      <Quote lang="ar" />
    </>
  );
}

// Related guides: most shared categories first, then newest, so internal links stay topical.
function relatedGuides(g: Guide, n = 3) {
  const score = (x: Guide) => x.related.filter((r) => g.related.includes(r) || g.related.some((gr) => r.startsWith(gr + "/") || gr.startsWith(r + "/"))).length;
  return GUIDES.filter((x) => x.slug !== g.slug)
    .map((x) => ({ x, s: score(x) }))
    .sort((a, b) => b.s - a.s || b.x.published.localeCompare(a.x.published))
    .slice(0, n)
    .map((o) => o.x);
}

// Guide paragraphs may contain internal links written as [anchor text](/path/).
function rich(p: string) {
  const out: React.ReactNode[] = [];
  const re = /\[([^\]]+)\]\((\/[^)\s]*)\)/g;
  let last = 0, m: RegExpExecArray | null;
  while ((m = re.exec(p))) {
    if (m.index > last) out.push(p.slice(last, m.index));
    out.push(<Link key={m.index} href={m[2]}>{m[1]}</Link>);
    last = m.index + m[0].length;
  }
  if (last < p.length) out.push(p.slice(last));
  return out;
}

function GuidePage({ g, cats: sc }: { g: Guide; cats: SiteCats }) {
  const t = T.ar;
  const url = D + `/guides/${g.slug}/`;
  const cats = g.related.map((s) => sc.by(s)).filter((c): c is NonNullable<typeof c> => Boolean(c));
  const article = {
    "@context": "https://schema.org", "@type": "Article", headline: g.h1, description: g.desc, inLanguage: "ar-EG",
    datePublished: g.published, dateModified: g.updated, mainEntityOfPage: url, image: D + "/assets/og.png",
    author: { "@type": "Organization", name: C.brand_ar, url: D + "/" }, publisher: { "@id": D + "/#business" },
  };
  return (
    <>
      <Crumbs lang="ar" items={[[t.guides, "guides"], [g.h1, "guides/" + g.slug]]} />
      <JsonLd data={article} />
      <article>
        <section className="phero"><div className="wrap"><div><h1>{g.h1}</h1><p className="lead">{g.lead}</p>
          <p className="upd">{t.updated}: <time dateTime={g.updated}>{fmtDate(g.updated, "ar")}</time> · {C.brand_ar}</p></div></div></section>
        <section className="wrap prose guide-body">
          {g.sections.map((sec, i) => (
            <div key={i}>
              <h2>{sec.h}</h2>
              {sec.p.map((p, j) => <p key={j}>{rich(p)}</p>)}
              {sec.table && (
                <div className="tbl"><table>
                  <thead><tr>{sec.table.head.map((h, j) => <th key={j}>{h}</th>)}</tr></thead>
                  <tbody>{sec.table.rows.map((r, j) => <tr key={j}>{r.map((cell, k) => (k === 0 ? <th key={k} scope="row">{cell}</th> : <td key={k}>{cell}</td>))}</tr>)}</tbody>
                </table></div>
              )}
            </div>
          ))}
          <p className="cta-line">احسب كمية مشروعك بالظبط من <Link href="/calculator/">حاسبة مواد البناء</Link>، وبعدها اطلب عرض سعر شامل النقل لموقعك.</p>
        </section>
      </article>
      {cats.length > 0 && <section className="wrap"><h2>{t.products}</h2><CatCards lang="ar" cats={cats} /></section>}
      <Faq lang="ar" faqs={g.faq} />
      <Quote lang="ar" preset={cats[0]?.ar.nav} />
      <section className="wrap"><h2>{t.related_guides}</h2><GuideCards guides={relatedGuides(g)} /></section>
    </>
  );
}

const PRICES_FAQ: [string, string][] = [
  ["الأسعار دي شاملة النقل لموقعي؟", "الأسعار المعروضة هي سعر الصنف لآخر تحديث. تكلفة النقل بتتحسب حسب الكمية ومكان الموقع، وبتتكتب بوضوح في عرض السعر النهائي."],
  ["الأسعار بتتحدث كل قد إيه؟", "بنحدّث الأسعار باستمرار مع تغيّر أسعار المصانع، وتاريخ آخر تحديث مكتوب أعلى الصفحة."],
  ["هل في سعر أقل للكميات الكبيرة؟", "أيوه، الكميات الكبيرة وطلبات المشروعات بتاخد سعر خاص. ابعت جدول الكميات ومكان الموقع ونرد عليك بعرض سعر."],
  ["إزاي أعرف الكمية اللي محتاجها؟", "استخدم حاسبة مواد البناء المجانية لحساب شكاير الأسمنت وعدد الطوب وأمتار السيراميك، وبعدها اطلب السعر على الكمية."],
];

async function PricesPage(sc: SiteCats) {
  const t = T.ar;
  const TOP = sc.ar.top, bySlug = (s: string) => sc.by(s);
  const rows = await getPricedProducts();
  const latest = rows.reduce((m, r) => (r.updated_at > m ? r.updated_at : m), "");
  const updated = latest ? latest.slice(0, 10) : CONTENT_UPDATED;
  // group by top-level category, in menu order
  const groups = TOP.map((top) => ({
    top,
    items: rows.filter((r) => r.category === top.slug || bySlug(r.category)?.parent === top.slug),
  })).filter((g) => g.items.length);
  const url = D + "/prices/";
  const list = {
    "@context": "https://schema.org", "@type": "ItemList", name: t.prices_h, url,
    itemListElement: rows.map((r, i) => ({
      "@type": "ListItem", position: i + 1,
      item: { "@type": "Product", name: r.name_ar, ...(r.spec_ar ? { description: r.spec_ar } : {}), category: bySlug(r.category)?.ar.nav,
        offers: { "@type": "Offer", price: r.price, priceCurrency: "EGP", availability: "https://schema.org/InStock", seller: { "@id": D + "/#business" }, url: D + upath("ar", r.category) } },
    })),
  };
  return (
    <>
      <Crumbs lang="ar" items={[[t.prices, "prices"]]} />
      {rows.length > 0 && <JsonLd data={list} />}
      <section className="phero"><div className="wrap"><div><h1>{t.prices_h}</h1><p className="lead">{t.prices_lead}</p>
        <div className="actions"><a className="btn big" href="#quote">{t.contact}</a><a className="btn wa" href={waLink(t.wa_msg + " " + t.prices)} rel="noopener">{t.wa}</a></div>
        <p className="upd">{t.updated}: <time dateTime={updated}>{fmtDate(updated, "ar")}</time></p></div></div></section>
      {groups.length === 0 ? (
        <section className="wrap"><p className="empty">{t.prices_empty}</p></section>
      ) : (
        <section className="wrap prose guide-body">
          {groups.map(({ top, items }) => (
            <div key={top.slug}>
              <h2>سعر {top.ar.nav} اليوم</h2>
              <div className="tbl"><table>
                <thead><tr><th>{t.prices_item}</th><th>{t.unit}</th><th>{t.price}</th><th></th></tr></thead>
                <tbody>{items.map((r) => (
                  <tr key={r.id}>
                    <th scope="row">{r.name_ar}{r.spec_ar ? <><br /><small>{r.spec_ar}</small></> : null}</th>
                    <td>{r.unit_ar || ""}</td>
                    <td>{money(r.price, "ar")}</td>
                    <td><a className="btn sm" href="#quote" data-quote={r.name_ar}>{t.prices_ask}</a></td>
                  </tr>
                ))}</tbody>
              </table></div>
              <p><Link href={upath("ar", top.slug)}>{top.ar.h1}</Link></p>
            </div>
          ))}
          <p className="cta-line">{t.prices_note}</p>
          <p className="cta-line">احسب الكمية بالظبط من <Link href="/calculator/">حاسبة مواد البناء</Link>، وبعدها اطلب عرض سعر شامل النقل لموقعك.</p>
        </section>
      )}
      <section className="wrap"><h2>{t.related_guides}</h2><GuideCards guides={GUIDES.slice(0, 3)} /></section>
      <Faq lang="ar" faqs={PRICES_FAQ} />
      <Quote lang="ar" />
      <section className="wrap"><h2>{t.cats}</h2><CatCards lang="ar" cats={TOP} /></section>
    </>
  );
}

const CALC_GUIDES = ["concrete-mix-quantities", "cement-bags-per-cubic-meter", "how-to-calculate-bricks", "plaster-mortar-quantities", "how-to-calculate-tiles", "cement-bricks-vs-red-bricks"];
const CALC_HOW_AR = [
  "الخرسانة: الحاسبة بتضرب حجم الخرسانة (الطول × العرض × السمك) في كمية الأسمنت لكل متر مكعب: 350 كجم للمسلحة و250 كجم للعادية، وبتحسب الرمل حوالي 0.4 م³ والزلط حوالي 0.8 م³ لكل متر خرسانة، وبتحوّل الأسمنت لشكاير 50 كجم.",
  "الطوب والمونة: بتضرب مساحة الحيطة في عدد الطوب لكل متر مربع حسب نوع الطوب وسمك الحيطة (مثلًا 60 طوبة مصمت 25×12×6 لحيطة 12 سم، و12.5 بلوكة 20×40)، وبتحسب حجم المونة وتحوّله لأسمنت ورمل.",
  "الأرقام تقريبية للتخطيط والتسعير المبدئي. زوّد 5% إلى 10% للهالك، والكميات النهائية بيعتمدها المهندس المشرف حسب الرسومات.",
];
const CALC_FAQ_AR: [string, string][] = [
  ["متر الخرسانة محتاج كام شكارة أسمنت؟", "حوالي 7 شكاير (350 كجم) للخرسانة المسلحة العادية، و4 إلى 5 شكاير لخرسانة النظافة."],
  ["متر المباني محتاج كام طوبة أسمنتي؟", "الطوب الأسمنتي المصمت 25×12×6 سم محتاج حوالي 60 طوبة لمتر حيطة 12 سم و120 طوبة لحيطة 25 سم، والبلوك 20×40 حوالي 12.5 بلوكة للمتر. اختار النوع في الحاسبة وهي تحسب الباقي."],
  ["الحاسبة بتحسب الهالك؟", "الحاسبة بتطلع الكمية الصافية تقريبًا. زوّد 5% إلى 10% احتياطي للهالك والكسر والفروق في الموقع."],
  ["أقدر أطلب الكمية اللي طلعت في الحاسبة؟", "أيوه، دوس على زرار واتساب تحت النتيجة وابعت الكمية ومكان الموقع، وهنرد عليك بعرض سعر شامل النقل."],
];

function CalcPage({ lang, cats }: { lang: Lang; cats: SiteCats }) {
  const t = T[lang];
  const TOP = cats[lang].top;
  const app = { "@context": "https://schema.org", "@type": "WebApplication", name: t.calc_h, url: D + upath(lang, "calculator"), applicationCategory: "UtilitiesApplication", operatingSystem: "Any", inLanguage: lang + "-EG",
    offers: { "@type": "Offer", price: 0, priceCurrency: "EGP" }, publisher: { "@id": D + "/#business" } };
  return (
    <>
      <Crumbs lang={lang} items={[[t.calc, "calculator"]]} />
      <JsonLd data={app} />
      <section className="phero"><div className="wrap"><div><h1>{t.calc_h}</h1><p className="lead">{t.calc_lead}</p></div></div></section>
      <section className="wrap"><Calculator lang={lang} wa={C.whatsapp} /></section>
      {lang === "ar" && (
        <section className="wrap prose">
          <h2>إزاي الحاسبة بتحسب الكميات؟</h2>
          {CALC_HOW_AR.map((p, i) => <p key={i}>{p}</p>)}
        </section>
      )}
      {lang === "ar" && <section className="wrap"><h2>{t.related_guides}</h2><GuideCards guides={CALC_GUIDES.map((s) => guideBySlug(s)).filter((g): g is Guide => !!g)} /></section>}
      {lang === "ar" && <Faq lang={lang} faqs={CALC_FAQ_AR} />}
      <section className="wrap"><h2>{t.cats}</h2><CatCards lang={lang} cats={TOP.slice(0, 4)} /></section>
      <Quote lang={lang} />
    </>
  );
}

function About({ lang, design, cats }: { lang: Lang; design: Partial<DbDesign>; cats: SiteCats }) {
  const t = T[lang];
  const TOP = cats[lang].top;
  return (
    <>
      <Crumbs lang={lang} items={[[t.about, "about"]]} />
      <JsonLd data={orgSchema(lang)} />
      <section className="phero"><div className="wrap"><div><h1>{t.about_h}</h1></div></div></section>
      <section className="wrap prose">{t.about_p.map((p: string, i: number) => <p key={i}>{p}</p>)}</section>
      {design.show_partners !== false && <Partners lang={lang} />}
      <section className="wrap"><h2>{t.products}</h2><CatCards lang={lang} cats={TOP} /></section>
    </>
  );
}

function Contact({ lang }: { lang: Lang }) {
  const t = T[lang]; const ar = lang === "ar";
  const items: [string, string, string][] = [
    [ar ? "التسعير وعروض الأسعار" : "Pricing & quotes", ar ? "ابعت جدول الكميات أو طلب التوريد ونرد بعرض سعر." : "Send your bill of quantities or supply request for a quote.", C.email_sales],
    [ar ? "خدمة العملاء والاستفسارات والشكاوى" : "Customer care, enquiries & complaints", ar ? "أي استفسار عن طلب أو توريد أو شكوى، ونرد خلال يوم عمل." : "Questions about an order or delivery, or a complaint. We reply within one business day.", C.email_support],
    [ar ? "تسجيل الموردين" : "Supplier registration", ar ? "مصنع أو وكيل وعايز تورد لنا؟ سجّل من صفحة الموردين أو ابعت ملف الشركة." : "Manufacturer or agent? Register on the suppliers page or email your company profile.", C.email_suppliers],
  ];
  return (
    <>
      <Crumbs lang={lang} items={[[t.contact, "contact"]]} />
      <JsonLd data={orgSchema(lang)} />
      <section className="phero"><div className="wrap"><div><h1>{t.contact}</h1><p className="lead">{t.f_hint}</p>
        <div className="actions"><a className="btn wa" href={waLink(t.wa_msg)} rel="noopener">{t.wa}</a><a className="btn ghost" href={`tel:${C.phone_e164}`} dir="ltr">{C.phone_display}</a></div></div></div></section>
      <section className="wrap"><h2>{ar ? "راسلنا" : "Email us"}</h2><div className="cards">
        {items.map(([h, p, m]) => <div className="card" key={m}><h3>{h}</h3><p>{p}</p><a className="mail" href={`mailto:${m}`} dir="ltr">{m}</a></div>)}
      </div></section>
      <Quote lang={lang} />
    </>
  );
}

function OfferGrid({ lang, offers }: { lang: Lang; offers: Awaited<ReturnType<typeof getOffers>> }) {
  const t = T[lang];
  return (
    <div className="cards">
      {offers.map((o) => {
        const title = lang === "ar" ? o.title_ar : o.title_en || o.title_ar;
        const body = lang === "ar" ? o.body_ar : o.body_en || o.body_ar;
        const unit = lang === "ar" ? o.unit_ar : o.unit_en || o.unit_ar;
        return (
          <article className="card offer" key={o.id}>
            {o.image_url && <img className="pimg" src={o.image_url} alt={title} loading="lazy" />}
            {o.discount_label && <span className="tag">{o.discount_label}</span>}
            <h3>{title}</h3>
            {body && <p>{body}</p>}
            {o.new_price != null && <p className="price">{o.old_price != null && <s>{money(o.old_price, lang)}</s>} {money(o.new_price, lang)}{unit ? ` / ${unit}` : ""}</p>}
            {o.ends_on && <p className="unit">{t.until} {o.ends_on}</p>}
            <a className="btn sm" href="#quote" data-quote={title}>{t.quote}</a>
          </article>
        );
      })}
    </div>
  );
}

async function Offers({ lang }: { lang: Lang }) {
  const t = T[lang];
  const offers = await getOffers();
  return (
    <>
      <Crumbs lang={lang} items={[[t.offers, "offers"]]} />
      <section className="phero"><div className="wrap"><span className="ic big"><Icon name="tile" size={56} /></span><div><h1>{t.offers_h}</h1><p className="lead">{t.offers_lead}</p>
        <div className="actions"><a className="btn big" href="#quote">{t.contact}</a><a className="btn wa" href={waLink(t.wa_msg + " " + t.offers)} rel="noopener">{t.wa}</a></div></div></div></section>
      <section className="wrap">{offers.length ? <OfferGrid lang={lang} offers={offers} /> : <p className="empty">{t.offers_empty}</p>}</section>
      <Quote lang={lang} />
    </>
  );
}

function Suppliers({ lang, cats }: { lang: Lang; cats: SiteCats }) {
  const t = T[lang];
  const TOP = cats[lang].top;
  const steps = String(t.sup_steps).split("|");
  return (
    <>
      <Crumbs lang={lang} items={[[t.suppliers, "suppliers"]]} />
      <section className="phero"><div className="wrap"><span className="ic big"><Icon name="brick" size={56} /></span><div><h1>{t.suppliers_h}</h1><p className="lead">{t.suppliers_lead}</p>
        <div className="actions"><Link className="btn" href={upath(lang, "account") + "?type=supplier"}>{t.sup_cta}</Link><a className="btn ghost" href={`mailto:${C.email_suppliers}`} dir="ltr">{C.email_suppliers}</a></div></div></div></section>
      <section className="wrap"><ol className="steps">{steps.map((s, i) => <li key={i}><span className="n">{i + 1}</span><h3>{s}</h3></li>)}</ol></section>
      <section className="wrap"><h2>{t.cats}</h2><CatCards lang={lang} cats={TOP} /></section>
    </>
  );
}

async function CategoryPage({ lang, slug, cats }: { lang: Lang; slug: string; cats: SiteCats }) {
  const t = T[lang];
  const TOP = cats[lang].top;
  const c = cats.by(slug, lang)!;
  const d = c[lang];
  const crumbs: [string, string][] = [];
  const parent = c.parent ? cats.by(c.parent, lang) : undefined;
  if (parent) crumbs.push([parent[lang].nav, parent.slug]);
  crumbs.push([d.nav, slug]);
  const children = cats[lang].all.filter((x) => x.parent === slug);
  const media = await getCategoryMedia();
  const db = await getProducts(slug);
  type P = { name: string; spec: string; unit: string; image?: string | null; price?: string };
  const products: P[] = db && db.length
    ? db.map((p) => ({
        name: lang === "ar" ? p.name_ar : p.name_en || p.name_ar,
        spec: (lang === "ar" ? p.spec_ar : p.spec_en || p.spec_ar) || "",
        unit: (lang === "ar" ? p.unit_ar : p.unit_en || p.unit_ar) || "",
        image: p.image_url || prodArt(slug, d.products.findIndex(([n]) => n === (lang === "ar" ? p.name_ar : p.name_en || p.name_ar))) || catArt(slug),
        price: p.show_price && p.price != null ? money(p.price, lang) : undefined,
      }))
    : d.products.map(([name, spec, unit], i) => ({ name, spec, unit, image: prodArt(slug, i) }));
  // A section with no products of its own (e.g. /spc-flooring/) previews up to 12 products of each sub-section,
  // so the page shows real models like the shops that rank for it, each linked to its sub-section page.
  type CP = P & { href: string; from: string };
  const childProducts: CP[] = products.length || !children.length ? [] : (await Promise.all(children.map(async (ch): Promise<CP[]> => {
    const rows = await getProducts(ch.slug);
    const cd = ch[lang];
    const href = upath(lang, ch.slug);
    const list: CP[] = rows && rows.length
      ? rows.map((p) => ({
          name: lang === "ar" ? p.name_ar : p.name_en || p.name_ar,
          spec: (lang === "ar" ? p.spec_ar : p.spec_en || p.spec_ar) || "",
          unit: (lang === "ar" ? p.unit_ar : p.unit_en || p.unit_ar) || "",
          image: p.image_url || catArt(ch.slug), href, from: cd.nav,
        }))
      : cd.products.map(([name, spec, unit], i) => ({ name, spec, unit, image: prodArt(ch.slug, i), href, from: cd.nav }));
    return list.slice(0, 12);
  }))).flat();
  const url = D + upath(lang, slug);
  const schemas: object[] = [orgSchema(lang)];
  // Google requires a price on Product offers; list unpriced items by name only.
  if (products.length) schemas.push({
    "@context": "https://schema.org", "@type": "ItemList", name: d.h1,
    itemListElement: products.map((p, i) => {
      const raw = db?.find((x) => (lang === "ar" ? x.name_ar : x.name_en || x.name_ar) === p.name);
      const priced = raw && raw.show_price && raw.price != null;
      return priced
        ? { "@type": "ListItem", position: i + 1,
            item: { "@type": "Product", name: p.name, description: p.spec, ...(p.image ? { image: p.image.startsWith("/") ? D + p.image : p.image } : {}), brand: { "@type": "Brand", name: C.brand_en }, category: d.nav,
              offers: { "@type": "Offer", price: raw!.price, priceCurrency: "EGP", availability: "https://schema.org/InStock", seller: { "@id": D + "/#business" }, url } } }
        : { "@type": "ListItem", position: i + 1, name: p.name };
    }),
  });
  const galS = galleryFor(slug);
  if (galS) schemas.push({
    "@context": "https://schema.org", "@type": "ImageGallery", name: lang === "ar" ? galS.title_ar : galS.title_en, url: url + "#models",
    image: galS.items.map((g) => ({ "@type": "ImageObject", contentUrl: D + g.src, name: lang === "ar" ? g.ar : g.en, width: g.w, height: g.h })),
  });
  const rel = TOP.filter((x) => x.slug !== slug && x.slug !== c.parent).slice(0, 4);
  // All related guides; guides whose main topic is this section come first.
  const guides = lang === "ar" ? GUIDES.filter((g) => g.related.includes(slug) || (c.parent && g.related[0] === c.parent))
    .sort((a, b) => Number(b.related[0] === slug) - Number(a.related[0] === slug)) : [];
  const m = media[slug];
  const gal = galleryFor(slug);
  const pricesLive = lang === "ar" && (await getPricedProducts()).length >= PRICES_MIN;
  return (
    <>
      <Crumbs lang={lang} items={crumbs} />
      <JsonLd data={schemas} />
      <section className="phero"><div className="wrap">
        <span className="ic big">{m?.icon_url ? <img src={m.icon_url} alt="" width={56} height={56} /> : <Icon name={c.icon} size={56} />}</span>
        <div><h1>{d.h1}</h1><p className="lead">{d.lead}</p>
          <div className="actions"><a className="btn big" href="#quote">{t.contact}</a><a className="btn wa" href={waLink(t.wa_msg + " " + d.nav)} rel="noopener">{t.wa}</a></div>
          <p className="upd">{t.updated}: <time dateTime={CONTENT_UPDATED}>{fmtDate(CONTENT_UPDATED, lang)}</time></p></div>
        {(m?.image_url || catArt(slug)) && <img className="hero-img" src={m?.image_url || catArt(slug)} alt={d.h1} width={800} height={600} fetchPriority="high" />}
      </div></section>
      {children.length > 0 && <section className="wrap"><h2>{t.products}</h2><CatCards lang={lang} cats={children} media={media} /></section>}
      {products.length > 0 && (
        <section className="wrap"><h2>{t.products}</h2><div className="cards">
          {products.map((p, i) => (
            <article className="card prod" key={i}>
              {p.image && <img className="pimg" src={p.image} alt={p.name} width={800} height={600} loading="lazy" decoding="async" />}
              <h3>{p.name}</h3><p>{p.spec}</p>
              {p.price && <p className="price">{p.price}{p.unit ? ` / ${p.unit}` : ""}</p>}
              <div className="pfoot"><span className="unit">{t.unit}: {p.unit}</span><a className="btn sm" href="#quote" data-quote={p.name}>{t.quote}</a></div>
            </article>
          ))}
        </div></section>
      )}
      {childProducts.length > 0 && (
        <section className="wrap" id="catalog"><h2>{lang === "ar" ? `موديلات ${d.nav} المتاحة` : `${d.nav}: available models`}</h2><div className="cards">
          {childProducts.map((p, i) => (
            <article className="card prod" key={i}>
              {p.image && <img className="pimg" src={p.image} alt={`${p.name} - ${p.from}`} width={800} height={600} loading="lazy" decoding="async" />}
              <h3>{p.name}</h3><p>{p.spec}</p>
              <div className="pfoot"><Link className="unit" href={p.href}>{p.from}</Link><a className="btn sm" href="#quote" data-quote={p.name}>{t.quote}</a></div>
            </article>
          ))}
        </div>
          {children.map((ch) => <p className="cta-line" key={ch.slug}><Link href={upath(lang, ch.slug)}>{lang === "ar" ? `كل موديلات ${ch[lang].nav} ←` : `All ${ch[lang].nav} models →`}</Link></p>)}
        </section>
      )}
      {gal && (
        <section className="wrap" id="models"><h2>{lang === "ar" ? gal.title_ar : gal.title_en}</h2>
          <p className="lead">{lang === "ar" ? gal.note_ar : gal.note_en}</p>
          {(gal.pdfs?.length || gal.pdf) && (
            <div className="catdls">
              {(gal.pdfs ?? [{ pdf: gal.pdf!, ar: gal.title_ar, en: gal.title_en }]).map((f) => (
                <a className="catdl" href={f.pdf} target="_blank" rel="noopener" key={f.pdf}>
                  <img src={f.pdf.replace(/^\/files\/([\w-]+)-catalog\.pdf$/, "/img/catalogs/$1/p01.webp")} alt={lang === "ar" ? f.ar : f.en} width={140} height={198} loading="lazy" />
                  <span><b>{gal.pdfs ? (lang === "ar" ? "تحميل الكتالوج (PDF)" : "Download catalogue (PDF)") : (lang === "ar" ? "تحميل الكتالوج كامل (PDF)" : "Download the full catalogue (PDF)")}</b><small>{lang === "ar" ? f.ar : f.en}</small></span>
                </a>
              ))}
            </div>
          )}
          <div className={gal.pages ? "gallery pages" : gal.items.every((g) => g.h > g.w * 1.4) ? "gallery tall" : "gallery"}>
            {gal.items.map((g, i) => {
              const name = lang === "ar" ? g.ar : g.en;
              return (
                <figure className="gitem" key={i}>
                  <a href={g.src} target="_blank" rel="noopener"><img src={g.src} alt={`${name}${g.code ? " " + g.code : ""}`} width={g.w} height={g.h} loading="lazy" decoding="async" /></a>
                  <figcaption><b>{name}</b>{g.code && <small>{lang === "ar" ? "كود" : "Code"} <bdi>{g.code}</bdi></small>}<a className="btn sm" href="#quote" data-quote={`${name}${g.code ? ` (${lang === "ar" ? "كود" : "code"} ${g.code})` : ""}`}>{t.quote}</a></figcaption>
                </figure>
              );
            })}
          </div>
        </section>
      )}
      <section className="wrap prose">{d.body.map(([h, p], i) => <div key={i}>{h && <h2>{h}</h2>}{p && <p>{p}</p>}</div>)}
        {pricesLive && <p className="cta-line"><Link href="/prices/">{t.prices_more}</Link></p>}</section>
      {guides.length > 0 && <section className="wrap"><h2>{t.related_guides}</h2><GuideCards guides={guides} /></section>}
      <Faq lang={lang} faqs={d.faq} />
      <Quote lang={lang} preset={d.nav} />
      <section className="wrap"><h2>{t.related}</h2><CatCards lang={lang} cats={rel} media={media} /></section>
    </>
  );
}
