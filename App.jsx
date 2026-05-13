
import React, { useMemo, useRef, useState } from "react";

export default function App() {
  const [file, setFile] = useState(null);
  const [imageUrl, setImageUrl] = useState("");
  const [ocrText, setOcrText] = useState("");
  const [isReading, setIsReading] = useState(false);
  const [verified, setVerified] = useState(false);
  const resultRef = useRef(null);

  const [form, setForm] = useState({
    fgNo: "",
    country: "",
    product: "",
    sku: "",
    codingFormat: "",
    obsPage: "p.3, p.17",
  });

  const updateForm = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const normalize = (txt) => (txt || "").replace(/\s+/g, " ").trim();

  const extractValues = (text) => {
    const t = normalize(text);

    const fgMatch =
      t.match(/\bFG[-\s]?\d{4,10}\b/i) ||
      t.match(/FG\s*Spec(?:ification)?\s*(?:No\.?|Number)?\s*[:\-]?\s*(FG?[-\s]?\d{4,10})/i);

    const regionMatch =
      t.match(/(?:Country|Region|Market|Destination)\s*[:\-]?\s*(CN|CHINA|TH|THAILAND|ASEAN)\b/i) ||
      t.match(/\b(CN|CHINA|TH|THAILAND|ASEAN)\b/i);

    const formatPatterns = [
      /\b(?:YYYY|YY)[\-\/.\s]?(?:MM)[\-\/.\s]?(?:DD)(?:[\-\/.\s]?[A-Z0-9]{1,8})?\b/i,
      /\b(?:DD)[\-\/.\s]?(?:MM)[\-\/.\s]?(?:YYYY|YY)(?:[\-\/.\s]?[A-Z0-9]{1,8})?\b/i,
      /\b(?:MM)[\-\/.\s]?(?:DD)[\-\/.\s]?(?:YYYY|YY)(?:[\-\/.\s]?[A-Z0-9]{1,8})?\b/i,
    ];

    let coding = "";
    for (const p of formatPatterns) {
      const m = t.match(p);
      if (m) {
        coding = m[0].replace(/\s+/g, "").toUpperCase();
        break;
      }
    }

    let country = regionMatch ? regionMatch[1].toUpperCase() : "";
    if (country === "CHINA") country = "CN";
    if (country === "THAILAND") country = "TH";

    let fgNo = fgMatch ? fgMatch[0].replace(/\s+/g, "").toUpperCase() : "";
    fgNo = fgNo.replace(/^FG(\d)/, "FG-$1");

    setForm((prev) => ({
      ...prev,
      fgNo: fgNo || prev.fgNo,
      country: country || prev.country,
      codingFormat: coding || prev.codingFormat,
    }));
  };

  const handleUpload = async (e) => {
    const uploaded = e.target.files?.[0];
    if (!uploaded) return;

    setFile(uploaded);
    setVerified(false);
    setOcrText("");
    setImageUrl(URL.createObjectURL(uploaded));

    setIsReading(true);
    try {
      const Tesseract = await import("tesseract.js");
      const result = await Tesseract.recognize(uploaded, "eng");
      const text = result?.data?.text || "";
      setOcrText(text);
      extractValues(text);
    } catch (err) {
      setOcrText("OCR failed. You can still enter the values manually.\\n\\n" + String(err));
    } finally {
      setIsReading(false);
    }
  };

  const formatDescription = useMemo(() => {
    const fmt = (form.codingFormat || "").toUpperCase();
    const desc = [];
    const tokens = [
      ["YYYY", "Manufacturing year"],
      ["YY", "Manufacturing year"],
      ["MM", "Manufacturing month"],
      ["DD", "Manufacturing day"],
      ["XXX", "Batch No."],
      ["XX", "Batch No."],
      ["X", "Batch No."],
      ["LOT", "Lot No."],
    ];
    for (const [token, meaning] of tokens) {
      if (fmt.includes(token) && !desc.find((d) => d.token === token)) {
        desc.push({ token, meaning });
      }
    }
    return desc.length ? desc : [{ token: "N/A", meaning: "Verify against FG Specification" }];
  }, [form.codingFormat]);

  const downloadResultAsHtml = () => {
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>OBS Coding Format</title><style>
      body{font-family:Arial,sans-serif;padding:24px}
      .page{width:900px;border:4px solid #111;padding:40px;margin:auto}
      .header{display:flex;justify-content:space-between;border-bottom:2px solid #111;padding-bottom:20px;margin-bottom:25px}
      .title{font-size:36px;font-weight:800}.sub{color:#555;margin-top:8px}
      .grid{display:grid;grid-template-columns:1fr 1fr;gap:12px;font-size:18px}
      .box{background:#f3f4f6;padding:12px;border-radius:8px}
      .format{border:2px solid #111;padding:30px;text-align:center;margin:30px 0}
      .format .big{font-size:64px;font-weight:900;letter-spacing:2px;margin-top:16px}
      .desc{display:grid;grid-template-columns:1fr 1fr;gap:12px;font-size:20px}
      .desc div{border:1px solid #ccc;padding:12px;border-radius:8px}
      .note{border-top:1px solid #ccc;margin-top:30px;padding-top:14px;color:#666;font-size:14px}
    </style></head><body>${resultRef.current?.outerHTML || ""}</body></html>`;
    const blob = new Blob([html], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `OBS_Coding_Format_${form.country || "NA"}_${form.fgNo || "FG"}.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="app">
      <header className="hero">
        <div>
          <h1>FG Spec Coding Format Generator</h1>
          <p>Upload FG Spec screenshot → extract FG No. / Country / Coding Format → generate OBS coding page.</p>
        </div>
        <div className="warning">OCR output must be verified against the original FG Spec before use.</div>
      </header>

      <main className="grid2">
        <section className="card">
          <h2>1. Upload FG Spec Screenshot</h2>
          <label className="upload">
            <div className="uploadIcon">🖼️</div>
            <b>Click to upload PNG/JPG</b>
            <span>PDF support can be added later. Use screenshot first.</span>
            <input type="file" accept="image/png,image/jpeg,image/jpg" onChange={handleUpload} />
          </label>

          {imageUrl && (
            <div className="previewBox">
              <img src={imageUrl} alt="FG Spec preview" />
            </div>
          )}

          <div className="ocrBox">
            <b>{isReading ? "⏳ Reading..." : "✨ OCR Text"}</b>
            <textarea
              value={isReading ? "Reading FG Spec screenshot..." : ocrText}
              onChange={(e) => setOcrText(e.target.value)}
              placeholder="OCR result will appear here. You can also paste text manually."
            />
            <button className="secondary" onClick={() => extractValues(ocrText)} disabled={!ocrText || isReading}>
              Extract Again
            </button>
          </div>
        </section>

        <section className="card">
          <h2>2. Verify Extracted Values</h2>
          <div className="fields">
            <Field label="FG Spec No." value={form.fgNo} onChange={(v) => updateForm("fgNo", v)} placeholder="FG-000000" />
            <Field label="Country / Region" value={form.country} onChange={(v) => updateForm("country", v)} placeholder="CN" />
            <Field label="Product Name" value={form.product} onChange={(v) => updateForm("product", v)} placeholder="Watergel 5g" />
            <Field label="SKU / Code" value={form.sku} onChange={(v) => updateForm("sku", v)} placeholder="Optional" />
            <Field label="Coding Format" value={form.codingFormat} onChange={(v) => updateForm("codingFormat", v)} placeholder="YYYYMMDD" />
            <Field label="OBS Reflected Page" value={form.obsPage} onChange={(v) => updateForm("obsPage", v)} placeholder="p.3, p.17" />
          </div>

          <label className="verify">
            <input type="checkbox" checked={verified} onChange={(e) => setVerified(e.target.checked)} />
            <span>I verified the extracted information against the original FG Specification.</span>
          </label>

          {!verified && <div className="warning full">⚠️ Verification is required before using the generated output.</div>}
        </section>
      </main>

      <section className="card">
        <div className="row">
          <div>
            <h2>3. Generated OBS Coding Page</h2>
            <p className="muted">This preview can be copied, printed, or downloaded as an HTML proof page.</p>
          </div>
          <button className="primary" onClick={downloadResultAsHtml} disabled={!verified}>⬇️ Download HTML</button>
        </div>

        <div className="resultWrap">
          <div ref={resultRef} className="page">
            <div className="header">
              <div>
                <div className="title">Coding Format - {form.country || "N/A"}</div>
                <div className="sub">OBS Coding Format Page</div>
              </div>
              <div className="right">
                <div><b>FG Spec No.</b>: {form.fgNo || "-"}</div>
                <div><b>Country</b>: {form.country || "-"}</div>
              </div>
            </div>

            <div className="infoGrid">
              <Info label="Product Name" value={form.product} />
              <Info label="SKU / Code" value={form.sku} />
              <Info label="OBS Reflected Page" value={form.obsPage} />
              <Info label="Verification" value={verified ? "Verified" : "Not verified"} />
            </div>

            <div className="formatBox">
              <div className="formatTitle">Coding Format</div>
              <div className="formatBig">{form.codingFormat || "-"}</div>
            </div>

            <h3>Format Description</h3>
            <div className="descGrid">
              {formatDescription.map((item, idx) => (
                <div key={`${item.token}-${idx}`}><b>{item.token}</b> = {item.meaning}</div>
              ))}
            </div>

            <div className="note">Note: Generated output must be verified against the original customer FG Specification before OBS use.</div>
          </div>
        </div>
      </section>
    </div>
  );
}

function Field({ label, value, onChange, placeholder }) {
  return (
    <label className="field">
      <span>{label}</span>
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />
    </label>
  );
}

function Info({ label, value }) {
  return (
    <div className="info"><b>{label}: </b>{value || "-"}</div>
  );
}
