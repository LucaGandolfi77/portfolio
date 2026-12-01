/*
 * EMICICLO · Client SPARQL opzionale verso dati.camera.it
 * ---------------------------------------------------------
 * Tenta un aggiornamento live con timeout breve (6s) e fallback silenzioso
 * allo snapshot offline se l'endpoint è irraggiungibile o bloccato da CORS.
 */

const ENDPOINT = "https://dati.camera.it/sparql";

export async function tryLiveCameraSync(timeoutMs = 6000) {
  const query = `
    PREFIX ocd: <http://dati.camera.it/ocd/>
    PREFIX dc:  <http://purl.org/dc/elements/1.1/>
    SELECT ?titolo (COUNT(DISTINCT ?dep) AS ?seggi)
    WHERE {
      ?dep a ocd:deputato ;
           ocd:rif_leg <http://dati.camera.it/ocd/legislatura.rdf/repubblica_19> ;
           ocd:aderisce ?ad .
      ?ad ocd:rif_gruppoParlamentare ?gruppo .
      OPTIONAL { ?ad ocd:endDate ?end . }
      FILTER(!BOUND(?end))
      ?gruppo dc:title ?titolo .
    }
    GROUP BY ?titolo
    ORDER BY DESC(?seggi)
  `;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(`${ENDPOINT}?query=${encodeURIComponent(query)}`, {
      headers: { Accept: "application/sparql-results+json" },
      signal: ctrl.signal
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const rows = data?.results?.bindings || [];
    if (!rows.length) throw new Error("Risposta vuota");
    return {
      ok: true,
      groupsCount: rows.length,
      rows: rows.map((r) => ({
        name: r.titolo?.value || "",
        seats: parseInt(r.seggi?.value || "0", 10)
      }))
    };
  } catch (err) {
    return {
      ok: false,
      reason: err?.name === "AbortError" ? "Timeout endpoint SPARQL" : (err?.message || "Offline / CORS")
    };
  } finally {
    clearTimeout(timer);
  }
}
